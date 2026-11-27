import { readFileSync } from "node:fs";
import fastifyStatic from "@fastify/static";
import type { Health } from "@kaamkosh/shared/types";
import Fastify, { type FastifyInstance } from "fastify";
import type { Db } from "./db.ts";
import { ApiException, type ErrorCode } from "./errors.ts";
import { modeFor } from "./mode.ts";
import { registerAuth } from "./routes/auth.ts";
import { registerJobs } from "./routes/jobs.ts";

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

function errorBody(code: ErrorCode) {
  return { error: code };
}

export function buildApp(deps: Deps, opts: { logger?: boolean } = {}): FastifyInstance {
  const { env } = deps;
  const app = Fastify({
    logger: opts.logger ?? false,
    bodyLimit: JSON_BODY_LIMIT,
    trustProxy: env.TRUST_PROXY === "true",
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
    if (req.method === "OPTIONS") {
      reply.header("Access-Control-Allow-Methods", "GET, POST, PATCH");
      reply.header("Access-Control-Allow-Headers", "Authorization, Content-Type");
      return reply.code(204).send();
    }
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ApiException) return reply.code(err.status).send(errorBody(err.code));
    const status = (err as { statusCode?: number }).statusCode;
    if ((err as { validation?: unknown }).validation)
      return reply.code(400).send(errorBody("bad_request"));
    if (status === 413) return reply.code(413).send(errorBody("too_large"));
    if (status !== undefined && status >= 400 && status < 500)
      return reply.code(400).send(errorBody("bad_request"));
    req.log.error(err);
    return reply.code(500).send(errorBody("server_error"));
  });

  app.get("/api/health", async (_req, reply) => {
    try {
      await deps.db.query("SELECT 1");
    } catch (err) {
      app.log.error(err);
      return reply.code(503).send(errorBody("server_error"));
    }
    const health: Health = { mode: await modeFor(deps, null), version: VERSION };
    return health;
  });

  const { authHook } = registerAuth(app, deps);
  registerJobs(app, deps, authHook);

  // The web app: a GET outside /api returns the matching file, or index.html when there is none.
  const webDir = env.WEB_DIR?.trim();
  if (webDir) {
    app.register(fastifyStatic, { root: webDir, wildcard: false, index: "index.html" });
  }
  app.setNotFoundHandler((req, reply) => {
    if (webDir && req.method === "GET" && !req.url.startsWith("/api")) {
      return reply.sendFile("index.html");
    }
    return reply.code(404).send(errorBody("not_found"));
  });

  return app;
}
