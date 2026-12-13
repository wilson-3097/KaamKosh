import { readFileSync } from "node:fs";
import { relative, sep } from "node:path";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import websocket from "@fastify/websocket";
import type { Health } from "@kaamkosh/shared/types";
import Fastify, { type FastifyInstance } from "fastify";
import { FEATURES, LIMITS, MAX_AUDIO_BYTES } from "./config.ts";
import type { Db } from "./db.ts";
import { ApiException, textOk } from "./errors.ts";
import { modeFor } from "./mode.ts";
import type { OtpProvider } from "./otp/provider.ts";
import { registerAsk } from "./routes/ask.ts";
import { registerAssist } from "./routes/assist.ts";
import { limiterOf, registerAuth } from "./routes/auth.ts";
import { registerCommunity } from "./routes/community.ts";
import { registerHisaab } from "./routes/hisaab.ts";
import { registerJobs } from "./routes/jobs.ts";
import { registerProfile } from "./routes/profile.ts";
import { registerSay } from "./routes/say.ts";
import { registerSignup } from "./routes/signup.ts";
import { registerSttStream } from "./routes/sttStream.ts";
import { registerTts } from "./routes/tts.ts";
import { registerWebHome } from "./routes/webHome.ts";
import { registerWords } from "./routes/words.ts";
import { registerWork } from "./routes/work.ts";
import type { OpenSocket, StreamLimits } from "./sttStream.ts";

// The app loads everything from its own origin (fonts and icons are bundled); styles are inline in the components.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self' blob: data:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

export type Deps = {
  db: Db;
  now: () => Date;
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
  /** The upstream speech socket (the live words); the built-in WebSocket when absent. A test passes a fake. */
  openSocket?: OpenSocket;
  /** The SMS provider; a test passes a fake. Absent: built from the env when OTP_PROVIDER is a real one. */
  otp?: OtpProvider;
};

const VERSION: string = (
  JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
    version: string;
  }
).version;

const JSON_BODY_LIMIT = 10 * 1024;

/** A request's URL as logged. A passport link's token is the link's whole secret, so it never reaches the log. */
export function logUrl(url: string): string {
  return url.replace(/^(\/api\/passport\/|\/p\/)[^/?#]+/, "$1[token]");
}

/** `logStream`: where the log lines go, for a test; the process's own stdout when absent. */
export function buildApp(
  deps: Deps,
  opts: {
    logger?: boolean;
    logStream?: { write(line: string): void };
    /** The speech socket's ceilings, shortened by a test. */
    streamLimits?: Partial<StreamLimits>;
  } = {},
): FastifyInstance {
  const { env } = deps;
  const app = Fastify({
    logger: opts.logger
      ? {
          ...(opts.logStream && { stream: opts.logStream }),
          // Fastify's own request line, with the URL through logUrl.
          serializers: {
            req: (req) => ({
              method: req.method,
              url: logUrl(req.url),
              host: req.host,
              remoteAddress: req.ip,
              remotePort: req.socket?.remotePort,
            }),
          },
        }
      : false,
    bodyLimit: JSON_BODY_LIMIT,
    // One proxy hop (a load balancer such as an AWS ALB): its address is the last entry of X-Forwarded-For, the one a client cannot forge.
    trustProxy: env.TRUST_PROXY === "true" ? (_addr: string, hop: number) => hop < 1 : false,
  });

  // An empty body with a JSON content type (a fetch wrapper that sets it on every call) is no body, not an error.
  app.addContentTypeParser("application/json", { parseAs: "string" }, (_req, body, done) => {
    if (body === "") return done(null, undefined);
    try {
      // Every string, keys included, goes through the one text check (a NUL byte is a 400, never a 500).
      done(
        null,
        JSON.parse(body as string, (k, v) => {
          textOk(k);
          return typeof v === "string" ? textOk(v) : v;
        }),
      );
    } catch {
      const err = new Error("malformed JSON") as Error & { statusCode: number };
      err.statusCode = 400;
      done(err, undefined);
    }
  });

  // On every response, the API's and the web app's files: no sniffing a type, no Referer (a passport page's link must
  // not leak to a site it links to), and no framing by another site.
  app.addHook("onRequest", async (_req, reply) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("Referrer-Policy", "no-referrer");
    reply.header("X-Frame-Options", "SAMEORIGIN");
    // Browsers ignore HSTS over plain http, so it is safe on localhost; the public link is https only.
    reply.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    reply.header("Content-Security-Policy", CSP);
    // The microphone is this site's own; no camera or location.
    reply.header("Permissions-Policy", "microphone=(self), camera=(), geolocation=()");
  });

  // An API answer is the user's own data: a shared cache never keeps it, and the browser revalidates (the ETag polls
  // still get their 304). A route that sets its own rule (/api/tts) keeps it.
  app.addHook("onSend", async (req, reply) => {
    if (req.url.startsWith("/api/") && !reply.hasHeader("cache-control"))
      reply.header("Cache-Control", "private, no-cache");
  });

  // CORS for a fixed list of origins. Never "*".
  const origins = (env.CORS_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  app.addHook("onRequest", async (req, reply) => {
    const origin = req.headers.origin;
    if (!origin || !origins.includes(origin)) return;
    reply.header("Access-Control-Allow-Origin", origin);
    reply.header("Vary", "Origin");
    reply.header("Access-Control-Expose-Headers", "Retry-After, ETag"); // a 429's wait, the poll's tag
    if (req.method === "OPTIONS") {
      reply.header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE");
      reply.header("Access-Control-Allow-Headers", "Authorization, Content-Type, If-None-Match");
      return reply.code(204).send();
    }
  });

  // Every API call counts per address, so one script cannot flood the server. Login, sign-up and health are open.
  const takeApi = limiterOf(deps.now, LIMITS.apiAddress);
  app.addHook("onRequest", async (req, reply) => {
    if (!req.url.startsWith("/api/") || /^\/api\/(login|signup|health)(\/|\?|$)/.test(req.url))
      return;
    takeApi(req.ip, reply);
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ApiException) return reply.code(err.status).send({ error: err.code });
    const status = (err as { statusCode?: number }).statusCode;
    if ((err as { validation?: unknown }).validation)
      return reply.code(400).send({ error: "bad_request" });
    if (status === 413) return reply.code(413).send({ error: "too_large" });
    if (status !== undefined && status >= 400 && status < 500)
      return reply.code(400).send({ error: "bad_request" });
    req.log.error(err);
    return reply.code(500).send({ error: "server_error" });
  });

  app.get("/api/health", async (_req, reply) => {
    try {
      // A pool busy with saves is not a dead database: after 3 seconds of waiting the server says it is up, so the
      // load balancer does not replace a busy task. A refused or broken connection still throws at once.
      await Promise.race([
        deps.db.query("SELECT 1"),
        new Promise((ok) => setTimeout(ok, 3000).unref()),
      ]);
    } catch (err) {
      app.log.error(err);
      return reply.code(503).send({ error: "server_error" });
    }
    const health: Health = {
      mode: await modeFor(deps, null),
      version: VERSION,
      features: FEATURES,
    };
    return health;
  });

  const { authHook, authOf, daySignup } = registerAuth(app, deps);
  registerSignup(app, deps, daySignup);
  registerJobs(app, deps, authHook);
  registerWebHome(app, deps, authHook);
  registerHisaab(app, deps, authHook);
  registerWork(app, deps, authHook);
  registerAssist(app, deps, authHook);
  registerWords(app, deps, authHook);
  registerProfile(app, deps, authHook);
  registerCommunity(app, deps, authHook);
  registerTts(app, deps, authHook);
  // Only /api/say reads multipart. The file limit is the audio limit; text fields are small.
  app.register(multipart, {
    limits: { fileSize: MAX_AUDIO_BYTES, files: 1, fields: 12, fieldSize: 8 * 1024 },
  });
  registerSay(app, deps, authHook);
  registerAsk(app, deps, authHook);
  // The live speech socket. Frames are small (the route refuses over 8000 bytes), so the plugin's own cap is 16 KB.
  // The route goes in a child so the plugin is loaded before it is added.
  app.register(websocket, { options: { maxPayload: 16 * 1024 } });
  app.register(async (child) =>
    registerSttStream(child, deps, authOf, { limits: opts.streamLimits }),
  );

  // The web app, as nginx serves it: files from WEB_DIR, hashed /assets/* cached for a year, everything else
  // no-cache, a .br or .gz file next to the original sent when the request accepts it (infra/compress-web.mjs
  // writes them). A GET or HEAD outside /api with no file gets index.html, but a missing script or manifest is a 404,
  // so a stale service worker never stores HTML where it asked for JavaScript.
  const webDir = env.WEB_DIR?.trim();
  if (webDir) {
    app.register(fastifyStatic, {
      root: webDir,
      wildcard: false,
      // A list, not one name: with preCompressed the plugin finds "/"'s index.html.br only in a list.
      index: ["index.html"],
      preCompressed: true,
      setHeaders: (reply, file) => {
        // A .br or .gz variant has the same cache rule as its original.
        const rel = relative(webDir, file).split(sep).join("/");
        const hashed = rel.startsWith("assets/");
        reply.header("cache-control", hashed ? "public, max-age=31536000, immutable" : "no-cache");
      },
    });
  }
  app.setNotFoundHandler((req, reply) => {
    if (webDir && (req.method === "GET" || req.method === "HEAD") && !req.url.startsWith("/api")) {
      const path = req.url.split("?")[0] ?? "";
      const mustExist =
        path.startsWith("/assets/") ||
        [
          "/index.html",
          "/sw.js",
          "/registerSW.js",
          "/manifest.webmanifest",
          "/robots.txt",
          "/sitemap.xml",
        ].includes(path) ||
        /^\/workbox-[^/]*\.js$/.test(path);
      if (!mustExist) return reply.sendFile("index.html");
    }
    return reply.code(404).send({ error: "not_found" });
  });

  return app;
}
