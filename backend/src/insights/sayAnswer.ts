// A money question said on the main mic is answered in the same reply (Phase 3), by the same reader and the same
// checked counts as the chat, so the app needs no second round trip. Rules read it; the model is not asked.
import type { Line } from "@kaamkosh/shared/strings";
import type { InsightResult } from "@kaamkosh/shared/types";
import type { Db } from "../db.ts";
import { istDay } from "../time.ts";
import { type AskCtx, checkedAnswer, checkRead } from "./ask.ts";
import { daySaid, readByRules } from "./askRules.ts";
import { metrics } from "./metrics.ts";

/** The answer to a Hisaab question, or null when the rules cannot read it as one (the caller then keeps its own
 * way: the chat hand-over). Never for a technician. Runs the counts on `q`; a failed count is null, not an error. */
export async function insightAnswer(
  q: Db,
  shopId: number,
  role: AskCtx["role"],
  text: string,
  now: Date,
): Promise<{ reply: Line; result: InsightResult } | null> {
  if (role === "technician") return null;
  const m = metrics(q, shopId);
  const shop = (
    await q.query<{ kind: "solo" | "team"; trade: string }>(
      "SELECT kind, trade FROM shop WHERE id = $1",
      [shopId],
    )
  )[0];
  if (!shop) return null;
  const [customers, technicians] = await Promise.all([m.names("customer"), m.names("technician")]);
  const ctx: AskCtx = { today: istDay(now), role, trade: shop.trade, customers, technicians };
  let read = readByRules(text, {
    trade: shop.trade,
    shopKind: shop.kind,
    customers: customers.map((x) => ({ ref: `c${x.id}`, name: x.name, spoken: null })),
  });
  const day = daySaid(text, ctx.today);
  if (day && read.query) read = { ...read, query: { ...read.query, period: day } };
  if (read.query) read = checkRead(read, ctx) ?? read;
  if (read.kind !== "insight" || !read.query) return null;
  try {
    const a = await checkedAnswer(read.query, m, ctx);
    return a.result ? { reply: a.reply, result: a.result } : null;
  } catch {
    return null;
  }
}
