import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import { badRequest, notFound } from "../errors.ts";
import { shopDb } from "../shopdb.ts";
import type { AuthHook } from "./auth.ts";

const MAX_ID = 2_147_483_647; // a Postgres integer

export function registerJobs(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const scoped = (shopId: number) => shopDb(deps.db, shopId, deps.now);

  app.get("/api/jobs", { onRequest: authHook }, async (req) => {
    return { jobs: await scoped(req.auth.shopId).listJobs() };
  });

  app.get("/api/jobs/:id", { onRequest: authHook }, async (req) => {
    const raw = (req.params as { id: string }).id;
    if (!/^\d+$/.test(raw)) throw badRequest();
    const id = Number(raw);
    const job = id > MAX_ID ? null : await scoped(req.auth.shopId).getJob(id);
    if (!job) throw notFound();
    return job;
  });
}
