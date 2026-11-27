// GET /api/hisaab (P1 item 10, design 6.7): the six insights, for the solo owner and the manager only.
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import { notAllowed } from "../errors.ts";
import { hisaab } from "../insights/metrics.ts";
import type { AuthHook } from "./auth.ts";
import { etag } from "./jobs.ts";

export function registerHisaab(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  app.get("/api/hisaab", { onRequest: authHook, onSend: etag }, async (req) => {
    // The shop's money is the manager's; a technician has Mera kaam instead (specs 9).
    if (req.auth.role === "technician") throw notAllowed();
    return hisaab(deps.db, req.auth.shopId, deps.now());
  });
}
