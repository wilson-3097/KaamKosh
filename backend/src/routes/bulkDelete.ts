import type { SayResponse } from "@kaamkosh/shared/types";
import type { Deps } from "../app.ts";
import { MAX_ID } from "../config.ts";
import { ApiException, badRequest, notAllowed, notFound } from "../errors.ts";
import { modeFor } from "../mode.ts";
import { applyRemove, type LastChange } from "../say/apply.ts";
import { readUndoStack, storeOn, UNDO_DEPTH } from "../say/pipeline.ts";
import { shopDb } from "../shopdb.ts";
import type { Auth } from "./auth.ts";

/** Most jobs one request may remove. */
export const BULK_MAX = 200;

/** The body's job_ids: 1 to BULK_MAX whole numbers, repeats dropped. Not a list, empty, or not whole numbers: 400.
 * An id above MAX_ID is no row: 404, as the path routes answer. More than BULK_MAX: 413 too_many. */
export function jobIdsOf(body: unknown): number[] {
  const ids = (body as { job_ids?: unknown } | null)?.job_ids;
  if (!Array.isArray(ids) || ids.length === 0) throw badRequest();
  if (ids.length > BULK_MAX) throw new ApiException(413, "too_many");
  for (const id of ids)
    if (typeof id !== "number" || !Number.isInteger(id) || id < 1) throw badRequest();
  if (ids.some((id) => id > MAX_ID)) throw notFound();
  return [...new Set(ids as number[])];
}

/**
 * POST /api/jobs/bulk-delete: soft-delete several jobs in one transaction (all or none) and leave ONE last change, so
 * one /api/undo brings every job back. The caller holds the once-only claim for (session, clientId, token).
 */
export async function runBulkRemove(
  ids: number[],
  clientId: string,
  token: string,
  auth: Auth,
  deps: Deps,
): Promise<SayResponse> {
  if (auth.role === "technician") throw notAllowed();
  const started = performance.now();
  const mode = await modeFor(deps, { id: auth.userId });
  return deps.db.tx(auth.shopId, async (q): Promise<SayResponse> => {
    const shop = shopDb(q, auth.shopId, deps.now);
    const now = deps.now();
    const req = {
      sessionId: auth.sessionId,
      userId: auth.userId,
      clientId,
      transcript: "",
      source: "tap",
      role: auth.role,
    };
    const logIds: number[] = [];
    for (const id of ids) {
      if ((await shop.jobFacts(id)) === null) throw notFound();
      const out = await applyRemove({ kind: "job", job_id: id, chosen_by: "page" }, req, shop, now);
      // a locked job: nothing is removed, the whole batch is rolled back
      if (!out.change) throw notAllowed();
      logIds.push(...(out.change.log_ids ?? []));
    }
    const last: LastChange = {
      kind: "hataya",
      job_ids: ids,
      update_id: 0,
      at: now.toISOString(),
      made_job: false,
      log_ids: logIds,
      ...(await shop.undoMark(ids[0] as number)),
    };
    // as every save does: it is the session's newest undo step (named by its client_id), and the old bank is closed
    const stack = [
      { ...last, client_id: clientId },
      ...(await readUndoStack(q, auth.sessionId)),
    ].slice(0, UNDO_DEPTH);
    await q.query(
      "UPDATE session SET context = (context - 'bank') || jsonb_build_object('last', $2::jsonb, 'undo_stack', $3::jsonb) WHERE id = $1",
      [auth.sessionId, JSON.stringify(stack[0]), JSON.stringify(stack)],
    );
    const n = ids.length;
    const res: SayResponse = {
      mode,
      transcript: null,
      intent: "remove_job",
      reply: {
        en: `${n} jobs removed. Say undo to bring them back.`,
        hi: `${n} जॉब हटा दिए। वापस लाने के लिए undo बोलिए।`,
        kn: `${n} job ತೆಗೆದಿದೆ. ಮರಳಿ ತರಲು undo ಎಂದು ಹೇಳಿ.`,
        bn: `${n}টি job সরানো হয়েছে। ফিরিয়ে আনতে undo বলুন।`,
        ta: `${n} job நீக்கப்பட்டது. மீண்டும் கொண்டுவர undo என்று சொல்லுங்கள்.`,
      },
      card: { kind: "done", can_undo: true },
      ms: { stt: 0, nlu: 0, total: Math.max(0, Math.round(performance.now() - started)) },
    };
    await storeOn(q, { sessionId: auth.sessionId, clientId, token }, res, {
      mode: `${mode.speech}/${mode.nlu}`,
      source: "tap",
      transcript: null,
      intent: "remove_job",
      outcome: "done",
    });
    return res;
  });
}
