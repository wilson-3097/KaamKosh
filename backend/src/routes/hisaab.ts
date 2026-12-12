// GET /api/hisaab (P1 item 10, design 6.7): the six insights, for the solo owner and the manager only.
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import { badRequest, notAllowed } from "../errors.ts";
import { addMonths, hisaab } from "../insights/metrics.ts";
import { istDay } from "../time.ts";
import type { AuthHook } from "./auth.ts";
import { etag } from "./jobs.ts";

export function registerHisaab(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  app.get("/api/hisaab", { onRequest: authHook, onSend: etag }, async (req) => {
    // The shop's money is the manager's; a technician has Mera kaam instead (specs 9).
    if (req.auth.role === "technician") throw notAllowed();
    // The web month picker: ?month=2026-10. Any month up to this one; a later or malformed one is a 400.
    const asked = (req.query as { month?: string }).month;
    if (asked !== undefined) {
      if (
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ||
        asked < "2000-01" ||
        asked > istDay(deps.now()).slice(0, 7)
      )
        throw badRequest();
    }
    // A range: ?from=2026-06-01&to=2026-11-29 (India days, at most 24 months; days to come are cut at today).
    const { from, to } = req.query as { from?: string; to?: string };
    let span: { from: string; to: string } | undefined;
    if (from !== undefined || to !== undefined) {
      const day = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
      const today = istDay(deps.now());
      if (
        !from ||
        !to ||
        !day.test(from) ||
        !day.test(to) ||
        from > to ||
        from > today ||
        from < "2000-01-01"
      )
        throw badRequest();
      // a phone whose clock runs ahead asks for days to come: they are cut at today
      // biome-ignore lint/complexity/useMathMinMax: ISO date strings; Math.min on them is NaN
      const end = to > today ? today : to;
      if (from < `${addMonths(end.slice(0, 7), -23)}-01`) throw badRequest();
      span = { from, to: end };
    }
    return hisaab(deps.db, req.auth.shopId, deps.now(), asked, span);
  });
}
