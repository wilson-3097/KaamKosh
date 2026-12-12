// The live speech socket: a real client (Node's WebSocket) against the app on a free port, a fake Sarvam socket.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { buildApp, type Deps } from "../app.ts";
import type { SocketLike, StreamLimits } from "../sttStream.ts";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

const KEY = "sarvam-secret-key-123";

class FakeUp implements SocketLike {
  readyState = 1;
  sent: Record<string, unknown>[] = [];
  closed = false;
  private fns: Record<string, ((ev: never) => void)[]> = {};
  url: string;
  headers: Record<string, string>;
  constructor(url: string, headers: Record<string, string>) {
    this.url = url;
    this.headers = headers;
  }
  send(d: string) {
    this.sent.push(JSON.parse(d));
    if (this.autoEnd && JSON.parse(d).event === "end") this.emit({ event: "session.end" });
  }
  autoEnd = true;
  close() {
    this.closed = true;
    this.readyState = 3;
  }
  addEventListener(t: string, fn: (ev: never) => void) {
    this.fns[t] = [...(this.fns[t] ?? []), fn];
  }
  emit(o: object) {
    for (const f of this.fns.message ?? []) f({ data: JSON.stringify(o) } as never);
  }
  drop() {
    this.readyState = 3;
    for (const f of this.fns.close ?? []) f({} as never);
  }
  audio() {
    return this.sent.filter((m) => m.event === "audio_input");
  }
}

async function rig(
  env: Record<string, string> = { SARVAM_API_KEY: KEY },
  limits?: Partial<StreamLimits>,
) {
  const kit = await makeKit({ env });
  const ups: FakeUp[] = [];
  const deps: Deps = {
    db: kit.db,
    now: () => new Date(kit.clock.get()),
    env: { SIGNUP_OTP_IN_REPLY: "true", ...env },
    fetch: (async () => new Response("no")) as typeof fetch,
    openSocket: (url, headers) => {
      const u = new FakeUp(url, headers);
      ups.push(u);
      return u;
    },
  };
  const app = buildApp(deps, { streamLimits: limits });
  await app.listen({ port: 0, host: "127.0.0.1" });
  const port = (app.server.address() as { port: number }).port;
  const token = await kit.login("9000000001", "111111");
  const token2 = await kit.login("9000000002", "222222");

  function client(origin: string | null = `http://127.0.0.1:${port}`) {
    const headers: Record<string, string> = origin ? { origin } : {};
    const ws = new WebSocket(`ws://127.0.0.1:${port}/api/stt/stream`, { headers } as never);
    ws.binaryType = "arraybuffer";
    const msgs: Record<string, unknown>[] = [];
    const raw: string[] = [];
    const waiters: (() => void)[] = [];
    let closeCode: number | null = null;
    ws.addEventListener("message", (e) => {
      raw.push(String(e.data));
      msgs.push(JSON.parse(String(e.data)));
      for (const w of waiters) w();
    });
    const closed = new Promise<number>((ok) =>
      ws.addEventListener("close", (e) => {
        closeCode = e.code;
        for (const w of waiters) w();
        ok(e.code);
      }),
    );
    const opened = new Promise<void>((ok) => ws.addEventListener("open", () => ok()));
    const until = (pred: () => boolean) =>
      new Promise<void>((ok, bad) => {
        const t = setTimeout(() => bad(new Error(`timeout; got ${JSON.stringify(msgs)}`)), 3000);
        const check = () => {
          if (pred()) {
            clearTimeout(t);
            ok();
          }
        };
        waiters.push(check);
        check();
      });
    return {
      ws,
      msgs,
      raw,
      closed,
      opened,
      until,
      code: () => closeCode,
      start: (tok: string | null, lang: string | null = "hi") =>
        ws.send(JSON.stringify({ type: "start", token: tok, lang })),
      types: () => msgs.map((m) => m.type),
    };
  }
  const stop = async () => {
    await app.close();
  };
  const upReady = async () => {
    for (let i = 0; i < 200 && ups.length === 0; i++) await new Promise((r) => setTimeout(r, 10));
    const u = ups[ups.length - 1] as FakeUp;
    u.emit({ event: "session.begin" });
    return u;
  };
  const waitUp = async (n = 1) => {
    for (let i = 0; i < 200 && ups.length < n; i++) await new Promise((r) => setTimeout(r, 10));
    return ups[n - 1] as FakeUp;
  };
  return { kit, ups, token, token2, client, stop, upReady, waitUp, port };
}

const pcm = (n: number, v = 1) => new Uint8Array(n).fill(v);

test("no start message in time: bad_request and closed", async () => {
  const r = await rig(undefined, { startMs: 150 });
  const c = r.client();
  await c.closed;
  assert.deepEqual(c.msgs, [{ type: "error", code: "bad_request" }]);
  assert.equal(c.code(), 1008);
  assert.equal(r.ups.length, 0);
  await r.stop();
});

test("a bad token: no_session, 1008, and no upstream", async () => {
  const r = await rig();
  const c = r.client();
  await c.opened;
  c.start("nope");
  await c.closed;
  assert.deepEqual(c.msgs, [{ type: "error", code: "no_session" }]);
  assert.equal(c.code(), 1008);
  assert.equal(r.ups.length, 0);
  await r.stop();
});

test("a wrong Origin is forbidden, before the token is looked at", async () => {
  const r = await rig();
  for (const origin of ["https://evil.example", null]) {
    const c = r.client(origin);
    await c.opened;
    c.start(r.token);
    await c.closed;
    assert.deepEqual(c.msgs, [{ type: "error", code: "forbidden" }]);
    assert.equal(c.code(), 1008);
  }
  assert.equal(r.ups.length, 0);
  await r.stop();
});

test("an Origin in CORS_ORIGINS is allowed", async () => {
  const r = await rig({ SARVAM_API_KEY: KEY, CORS_ORIGINS: "https://app.example" });
  const c = r.client("https://app.example");
  await c.opened;
  c.start(r.token);
  await r.waitUp();
  assert.equal(r.ups.length, 1);
  c.ws.close();
  await c.closed;
  await r.stop();
});

test("a language outside the list is bad_request", async () => {
  const r = await rig();
  const c = r.client();
  await c.opened;
  c.start(r.token, "xx");
  await c.closed;
  assert.deepEqual(c.msgs, [{ type: "error", code: "bad_request" }]);
  await r.stop();
});

test("speech off (no Sarvam key): unavailable, 1008", async () => {
  const r = await rig({});
  const c = r.client();
  await c.opened;
  c.start(r.token);
  await c.closed;
  assert.deepEqual(c.msgs, [{ type: "error", code: "unavailable" }]);
  assert.equal(c.code(), 1008);
  assert.equal(r.ups.length, 0);
  await r.stop();
});

test("a user over 40 streams a minute gets slow_down", async () => {
  const r = await rig();
  let last: ReturnType<typeof r.client> | undefined;
  for (let i = 0; i < 41; i++) {
    const c = r.client();
    await c.opened;
    c.start(r.token);
    if (i < 40) {
      await r.waitUp(i + 1);
      c.ws.close();
      await c.closed;
    } else last = c;
  }
  await last?.closed;
  assert.deepEqual(last?.msgs, [{ type: "error", code: "slow_down" }]);
  await r.stop();
});

test("happy path: ready, partial, final, a second utterance, stop, done with the whole text", async () => {
  const r = await rig();
  const c = r.client();
  await c.opened;
  c.start(r.token, "hi");
  const up = await r.upReady();
  assert.match(up.url, /^wss:\/\/api\.sarvam\.ai\/speech-to-text-realtime\/ws\?/);
  const q = new URL(up.url).searchParams;
  assert.equal(q.get("language_code"), "hi-IN");
  assert.equal(q.get("model"), "saaras:v4");
  assert.equal(q.get("mode"), "codemix");
  assert.equal(q.get("stream_type"), "fast");
  assert.equal(q.get("endpointing"), "vad");
  assert.equal(q.get("encoding"), "linear16");
  assert.equal(q.get("sample_rate"), "16000");
  assert.equal(up.headers["api-subscription-key"], KEY);
  await c.until(() => c.types().includes("ready"));
  c.ws.send(pcm(3200));
  up.emit({ event: "transcript.partial", utterance_idx: 0, text: "ek chai" });
  up.emit({ event: "transcript.final", utterance_idx: 0, text: "ek chai" });
  up.emit({ event: "transcript.partial", utterance_idx: 1, text: "aur  samosa" });
  c.ws.send(JSON.stringify({ type: "stop" }));
  await c.closed;
  assert.deepEqual(c.msgs, [
    { type: "ready" },
    { type: "partial", text: "ek chai" },
    { type: "final", text: "ek chai" },
    { type: "partial", text: "ek chai aur samosa" },
    { type: "done", text: "ek chai aur samosa" },
  ]);
  assert.equal(c.code(), 1000);
  assert.equal(up.audio().length, 1);
  assert.equal(up.audio()[0]?.audio, Buffer.from(pcm(3200)).toString("base64"));
  assert.ok(up.sent.some((m) => m.event === "end"));
  assert.ok(up.closed, "the upstream is closed too");
  await r.stop();
});

test("no language asks the upstream for auto", async () => {
  const r = await rig();
  const c = r.client();
  await c.opened;
  c.start(r.token, null);
  const up = await r.waitUp();
  assert.equal(new URL(up.url).searchParams.get("language_code"), "auto");
  c.ws.close();
  await c.closed;
  await r.stop();
});

test("frames before ready are held and flushed in order; the held audio is capped at 3 s", async () => {
  const r = await rig();
  const c = r.client();
  await c.opened;
  c.start(r.token);
  const up = await r.waitUp();
  c.ws.send(pcm(100, 1));
  c.ws.send(pcm(100, 2));
  c.ws.send(pcm(100, 3));
  await new Promise((ok) => setTimeout(ok, 150));
  assert.equal(up.audio().length, 0, "nothing goes up before session.begin");
  up.emit({ event: "session.begin" });
  await c.until(() => c.types().includes("ready"));
  assert.deepEqual(
    up.audio().map((m) => Buffer.from(String(m.audio), "base64")[0]),
    [1, 2, 3],
  );
  c.ws.close();
  await c.closed;

  // Over 96,000 bytes before ready: the oldest are dropped.
  const c2 = r.client();
  await c2.opened;
  c2.start(r.token);
  const up2 = await r.waitUp(2);
  for (let i = 0; i < 14; i++) c2.ws.send(pcm(8000, i + 1)); // 112,000 bytes
  await new Promise((ok) => setTimeout(ok, 200));
  up2.emit({ event: "session.begin" });
  await c2.until(() => c2.types().includes("ready"));
  const first = Buffer.from(String(up2.audio()[0]?.audio), "base64")[0];
  assert.equal(up2.audio().length, 12);
  assert.equal(first, 3);
  c2.ws.close();
  await c2.closed;
  await r.stop();
});

test("a frame over 8000 bytes closes the socket with 1009", async () => {
  const r = await rig();
  const c = r.client();
  await c.opened;
  c.start(r.token);
  const up = await r.upReady();
  await c.until(() => c.types().includes("ready"));
  c.ws.send(pcm(8001));
  await c.closed;
  assert.equal(c.code(), 1009);
  assert.equal(up.audio().length, 0);
  assert.ok(up.closed);
  await r.stop();
});

test("a second start for the same session replaces the older stream", async () => {
  const r = await rig();
  const a = r.client();
  await a.opened;
  a.start(r.token);
  const upA = await r.upReady();
  const b = r.client();
  await b.opened;
  b.start(r.token);
  await a.closed;
  assert.deepEqual(a.msgs.at(-1), { type: "error", code: "replaced" });
  assert.ok(upA.closed);
  const upB = await r.waitUp(2);
  upB.emit({ event: "session.begin" });
  await b.until(() => b.types().includes("ready"));
  // another user is not affected
  const c = r.client();
  await c.opened;
  c.start(r.token2);
  await r.waitUp(3);
  assert.equal(b.code(), null);
  b.ws.close();
  c.ws.close();
  await Promise.all([b.closed, c.closed]);
  await r.stop();
});

test("an upstream error event: error upstream, 1011", async () => {
  const r = await rig();
  const c = r.client();
  await c.opened;
  c.start(r.token);
  const up = await r.upReady();
  up.emit({ event: "error", code: "invalid_subscription_key", is_fatal: true });
  await c.closed;
  assert.deepEqual(c.msgs.at(-1), { type: "error", code: "upstream" });
  assert.equal(c.code(), 1011);
  assert.ok(up.closed);
  await r.stop();
});

test("a non-fatal upstream error is ignored; the upstream dropping is an error", async () => {
  const r = await rig();
  const c = r.client();
  await c.opened;
  c.start(r.token);
  const up = await r.upReady();
  up.emit({ event: "error", code: "chunk_too_large", is_fatal: false });
  up.drop();
  await c.closed;
  assert.deepEqual(c.msgs, [{ type: "ready" }, { type: "error", code: "upstream" }]);
  assert.equal(c.code(), 1011);
  await r.stop();
});

test("the 35 s ceiling (shortened): done with the text so far, then closed", async () => {
  const r = await rig(undefined, { totalMs: 250 });
  const c = r.client();
  await c.opened;
  c.start(r.token);
  const up = await r.upReady();
  up.emit({ event: "transcript.final", utterance_idx: 0, text: "ek chai" });
  await c.closed;
  assert.deepEqual(c.msgs.at(-1), { type: "done", text: "ek chai" });
  assert.equal(c.code(), 1000);
  assert.ok(up.closed);
  await r.stop();
});

test("the byte ceiling and the idle ceiling end the turn with done", async () => {
  const r = await rig(undefined, { totalBytes: 5000, idleMs: 200 });
  const a = r.client();
  await a.opened;
  a.start(r.token);
  const upA = await r.upReady();
  await a.until(() => a.types().includes("ready"));
  a.ws.send(pcm(3000));
  a.ws.send(pcm(3000));
  await a.closed;
  assert.equal(a.msgs.at(-1)?.type, "done");
  assert.equal(upA.audio().length, 1, "the frame over the ceiling is not forwarded");

  const b = r.client();
  await b.opened;
  b.start(r.token2);
  (await r.waitUp(2)).emit({ event: "session.begin" });
  await b.closed; // no audio at all
  assert.equal(b.msgs.at(-1)?.type, "done");
  await r.stop();
});

test("a frame sent in the same tick as start does not leave a stray idle timer", async () => {
  const r = await rig(undefined, { idleMs: 400 });
  const a = r.client();
  await a.opened;
  a.start(r.token);
  a.ws.send(pcm(3200));
  const up = await r.upReady();
  await a.until(() => a.types().includes("ready"));
  for (let i = 0; i < 8; i++) {
    a.ws.send(pcm(3200));
    await new Promise((ok) => setTimeout(ok, 100));
  }
  assert.ok(!a.types().includes("done"), "still live after idleMs of steady audio");
  a.ws.send(JSON.stringify({ type: "stop" }));
  await a.closed;
  assert.equal(a.msgs.at(-1)?.type, "done");
  assert.ok(up.audio().length >= 9);
  await r.stop();
});

test("stop with no last final from the upstream: done after the wait", async () => {
  const r = await rig(undefined, { stopWaitMs: 150 });
  const c = r.client();
  await c.opened;
  c.start(r.token);
  const up = await r.upReady();
  up.autoEnd = false;
  up.emit({ event: "transcript.partial", utterance_idx: 0, text: "hello" });
  await c.until(() => c.types().includes("partial"));
  c.ws.send(JSON.stringify({ type: "stop" }));
  await c.closed;
  assert.deepEqual(c.msgs.at(-1), { type: "done", text: "hello" });
  await r.stop();
});

test("a closed browser socket closes the upstream", async () => {
  const r = await rig();
  const c = r.client();
  await c.opened;
  c.start(r.token);
  const up = await r.upReady();
  c.ws.close();
  await c.closed;
  for (let i = 0; i < 50 && !up.closed; i++) await new Promise((ok) => setTimeout(ok, 10));
  assert.ok(up.closed);
  await r.stop();
});

test("the Sarvam key and the token never reach the browser", async () => {
  const r = await rig();
  const c = r.client();
  await c.opened;
  c.start(r.token);
  const up = await r.upReady();
  up.emit({ event: "transcript.final", utterance_idx: 0, text: "ek chai" });
  up.emit({ event: "error", code: "invalid_subscription_key", is_fatal: true });
  await c.closed;
  const all = c.raw.join("\n");
  assert.ok(!all.includes(KEY));
  assert.ok(!all.includes(r.token));
  await r.stop();
});

test("closing the app closes open streams", async () => {
  const r = await rig();
  const c = r.client();
  await c.opened;
  c.start(r.token);
  const up = await r.upReady();
  await c.until(() => c.types().includes("ready"));
  await r.stop();
  await c.closed;
  assert.ok(up.closed);
});
