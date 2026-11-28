import { readFileSync } from "node:fs";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import type { Health } from "@kaamkosh/shared/types";
import Fastify, { type FastifyInstance } from "fastify";
import { FEATURES, MAX_AUDIO_BYTES } from "./config.ts";
import type { Db } from "./db.ts";
import { ApiException, textOk } from "./errors.ts";
import { modeFor } from "./mode.ts";
import { registerAsk } from "./routes/ask.ts";
import { registerAuth } from "./routes/auth.ts";
import { registerHisaab } from "./routes/hisaab.ts";
import { registerJobs } from "./routes/jobs.ts";
import { registerSay } from "./routes/say.ts";
import { registerSignup } from "./routes/signup.ts";
import { registerWork } from "./routes/work.ts";

export type Deps = {
  db: Db;
  now: () => Date;
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
};

const VERSION: string = (
  JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
    version: string;
  }
).version;

const JSON_BODY_LIMIT = 10 * 1024;

export function buildApp(deps: Deps, opts: { logger?: boolean } = {}): FastifyInstance {
  const { env } = deps;
  const app = Fastify({
    logger: opts.logger ?? false,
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
      reply.header("Access-Control-Allow-Methods", "GET, POST, PATCH");
      reply.header("Access-Control-Allow-Headers", "Authorization, Content-Type, If-None-Match");
      return reply.code(204).send();
    }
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
      await deps.db.query("SELECT 1");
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

  const { authHook } = registerAuth(app, deps);
  registerSignup(app, deps);
  registerJobs(app, deps, authHook);
  registerHisaab(app, deps, authHook);
  registerWork(app, deps, authHook);
  // Only /api/say reads multipart. The file limit is the audio limit; text fields are small.
  app.register(multipart, {
    limits: { fileSize: MAX_AUDIO_BYTES, files: 1, fields: 12, fieldSize: 8 * 1024 },
  });
  registerSay(app, deps, authHook);
  registerAsk(app, deps, authHook);

  // The web app: a GET outside /api returns the matching file, or index.html when there is none.
  const webDir = env.WEB_DIR?.trim();
  if (webDir) {
    app.register(fastifyStatic, { root: webDir, wildcard: false, index: "index.html" });
  }
  app.setNotFoundHandler((req, reply) => {
    if (webDir && req.method === "GET" && !req.url.startsWith("/api")) {
      return reply.sendFile("index.html");
    }
    return reply.code(404).send({ error: "not_found" });
  });

  return app;
}
