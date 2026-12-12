// GET /api/stt/stream (WebSocket): the live words on screen while a person is still speaking. The browser sends raw
// 16 kHz 16-bit mono PCM; this relays it to Sarvam's realtime speech to text and sends the growing text back. The
// saved sentence still comes from the clip posted to /api/say, so nothing here is stored and no voice cap is spent.
import type { FastifyInstance, FastifyReply } from "fastify";
import type { Deps } from "../app.ts";
import { LIMITS, SPEECH_LANGS, type SpeechLang } from "../config.ts";
import { modeFor } from "../mode.ts";
import { sttKeyed } from "../stt.ts";
import {
  OPEN,
  openBuiltin,
  openUpstream,
  STREAM_LIMITS,
  type StreamLimits,
  type Upstream,
} from "../sttStream.ts";
import { isOff } from "../switches.ts";
import { type AuthOf, limiterOf } from "./auth.ts";

/** The part of the `ws` socket the route uses. */
type Client = {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  terminate(): void;
  on(event: "message", fn: (data: Buffer, isBinary: boolean) => void): void;
  on(event: "close" | "error", fn: () => void): void;
};

type Error_ =
  | "forbidden"
  | "no_session"
  | "bad_request"
  | "unavailable"
  | "slow_down"
  | "replaced"
  | "upstream"
  | "too_large";

const noReply = { header: () => noReply } as unknown as FastifyReply;

export function registerSttStream(
  app: FastifyInstance,
  deps: Deps,
  authOf: AuthOf,
  opts: { limits?: Partial<StreamLimits> } = {},
): void {
  const lim = { ...STREAM_LIMITS, ...opts.limits };
  const openSocket = deps.openSocket ?? openBuiltin;
  const take = limiterOf(deps.now, [LIMITS.sayPerUser[0], 60_000]); // 40 streams a minute per user
  const origins = (deps.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  // One live stream per session: a new start closes the older one.
  const live = new Map<string, (why: Error_) => void>();
  const all = new Map<Client, () => void>();

  // On shutdown no socket may keep the process alive.
  app.addHook("preClose", async () => {
    for (const [c, stop] of all) {
      stop();
      setTimeout(() => c.terminate(), 500).unref();
    }
  });

  const originOk = (origin: unknown, host: unknown): boolean => {
    if (typeof origin !== "string" || origin === "") return false;
    if (origins.includes(origin)) return true;
    try {
      return typeof host === "string" && new URL(origin).host === host;
    } catch {
      return false;
    }
  };

  app.get("/api/stt/stream", { websocket: true }, (socket: Client, req) => {
    const t0 = Date.now();
    let bytes = 0;
    let ended = "browser_closed";
    let logged = false;
    let phase: "start" | "checking" | "connecting" | "live" | "finishing" | "closed" = "start";
    const isClosed = () => phase === "closed";
    let ready = false;
    let stopping = false;
    let upstream: Upstream | null = null;
    let sessionId: string | null = null;
    let held: Buffer[] = [];
    let heldBytes = 0;
    const timers: {
      start?: NodeJS.Timeout;
      total?: NodeJS.Timeout;
      idle?: NodeJS.Timeout;
      stop?: NodeJS.Timeout;
    } = {};

    const sendJson = (m: object) => {
      if (socket.readyState === OPEN) socket.send(JSON.stringify(m));
    };
    const text = () => upstream?.turn.text() ?? "";
    const clearTimers = () => {
      for (const t of Object.values(timers)) clearTimeout(t);
    };
    const shut = (why: string, code: number) => {
      if (phase === "closed") return;
      phase = "closed";
      ended = why;
      clearTimers();
      upstream?.close();
      if (sessionId && live.get(sessionId) === replaced) live.delete(sessionId);
      try {
        socket.close(code);
      } catch {
        // gone already
      }
      // One line per stream; the token and the words never go in it.
      if (!logged) {
        logged = true;
        app.log.info({
          stream: {
            ms: Date.now() - t0,
            bytes,
            utterances: upstream?.turn.utterances ?? 0,
            end: why,
          },
        });
      }
    };
    const fail = (code: Error_, close: number) => {
      sendJson({ type: "error", code });
      shut(code, close);
    };
    const replaced = (why: Error_) => fail(why, 1008);
    const done = (why: string) => {
      sendJson({ type: "done", text: text() });
      shut(why, 1000);
    };

    // Ask the upstream to finish, wait a little for the last final, then say done.
    const finish = (why: string) => {
      if (phase === "closed" || phase === "finishing") return;
      if (phase !== "live" && phase !== "connecting") return done(why);
      ended = why;
      stopping = true;
      phase = "finishing";
      for (const k of ["total", "idle", "start"] as const) clearTimeout(timers[k]);
      timers.stop = setTimeout(() => done(why), lim.stopWaitMs);
      if (ready) upstream?.end();
    };

    const flush = () => {
      for (const b of held) upstream?.sendAudio(b);
      held = [];
      heldBytes = 0;
    };

    const onAudio = (frame: Buffer) => {
      if (frame.length > lim.frameBytes) return fail("too_large", 1009);
      if (phase === "finishing") return;
      bytes += frame.length;
      if (bytes > lim.totalBytes) return finish("ceiling_bytes");
      clearTimeout(timers.idle);
      timers.idle = setTimeout(() => finish("idle"), lim.idleMs);
      if (ready) return upstream?.sendAudio(frame);
      held.push(frame);
      heldBytes += frame.length;
      // Older audio is dropped first.
      while (heldBytes > lim.bufferBytes && held.length > 1)
        heldBytes -= (held.shift() as Buffer).length;
    };

    const begin = async (msg: Record<string, unknown>) => {
      const { token, lang } = msg;
      const bad =
        typeof token !== "string" ||
        token === "" ||
        token.length > 200 ||
        !(lang === null || (typeof lang === "string" && Object.hasOwn(SPEECH_LANGS, lang)));
      // Order: origin, token, language, speech, limiter.
      if (!originOk(req.headers.origin, req.headers.host)) return fail("forbidden", 1008);
      if (typeof token !== "string" || token === "" || token.length > 200)
        return fail("no_session", 1008);
      const auth = await authOf(token).catch(() => null);
      if (isClosed()) return;
      if (!auth) return fail("no_session", 1008);
      if (bad) return fail("bad_request", 1008);
      const key = (deps.env.SARVAM_API_KEY ?? "").trim();
      const mode = await modeFor(deps, { id: auth.userId });
      if (isClosed()) return;
      if (mode.speech !== "sarvam" || !sttKeyed(deps.env, "sarvam") || isOff(deps, "sarvam"))
        return fail("unavailable", 1008);
      try {
        take(`u${auth.userId}`, noReply);
      } catch {
        return fail("slow_down", 1008);
      }
      sessionId = auth.sessionId;
      live.get(sessionId)?.("replaced");
      live.set(sessionId, replaced);
      phase = "connecting";
      // A frame sent during the checks may have armed it already.
      clearTimeout(timers.idle);
      timers.idle = setTimeout(() => finish("idle"), lim.idleMs);
      upstream = openUpstream({
        openSocket,
        key,
        lang: lang as SpeechLang | null,
        on: {
          onReady: () => {
            if (phase !== "connecting" && phase !== "finishing") return;
            ready = true;
            if (phase === "connecting") phase = "live";
            flush();
            sendJson({ type: "ready" });
            if (stopping) upstream?.end();
          },
          onText: (kind, t) => {
            if (phase === "live" || phase === "finishing") sendJson({ type: kind, text: t });
          },
          onEnd: () => {
            if (stopping) done(ended);
          },
          onError: () => fail("upstream", 1011),
          onClose: () => {
            if (phase === "finishing") done(ended);
            else fail("upstream", 1011);
          },
        },
      });
    };

    all.set(socket, () => shut("server_closing", 1001));
    timers.start = setTimeout(() => fail("bad_request", 1008), lim.startMs);
    timers.total = setTimeout(() => finish("ceiling_time"), lim.totalMs);

    socket.on("message", (data, isBinary) => {
      if (phase === "closed") return;
      if (isBinary) {
        if (phase === "start") return fail("bad_request", 1008);
        return onAudio(data);
      }
      let msg: unknown;
      try {
        msg = JSON.parse(data.toString("utf8"));
      } catch {
        return fail("bad_request", 1008);
      }
      const type =
        typeof msg === "object" && msg !== null ? (msg as { type?: unknown }).type : null;
      if (type === "start" && phase === "start") {
        phase = "checking";
        clearTimeout(timers.start);
        begin(msg as Record<string, unknown>).catch((err) => {
          app.log.error({ err: (err as Error).name }, "stream start failed");
          if (!isClosed()) fail("upstream", 1011);
        });
      } else if (type === "stop" && phase !== "start") {
        finish("stop");
      } else {
        fail("bad_request", 1008);
      }
    });
    socket.on("close", () => {
      all.delete(socket);
      shut(ended, 1000);
    });
    socket.on("error", () => {
      all.delete(socket);
      shut("browser_error", 1011);
    });
  });
}
