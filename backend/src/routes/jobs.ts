import type { SayResponse } from "@kaamkosh/shared/types";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Deps } from "../app.ts";
import { MAX_TEXT_CHARS } from "../config.ts";
import { ApiException, badRequest, notFound } from "../errors.ts";
import { summaryOf } from "../say/apply.ts";
import { claim, release, runConfirm, runDecision, runEdit, runPayment } from "../say/pipeline.ts";
import { shopDb } from "../shopdb.ts";
import type { AuthHook } from "./auth.ts";

const EDIT_FIELDS = ["customer", "vehicle", "complaint"] as const;
const DECISIONS = ["approved", "sent_back"] as const;
const REASONS = ["customer_refused", "wrong_amount", "not_needed"] as const;

/** The job id of the path: digits that fit a Postgres integer, else 400. */
function pathId(req: { params: unknown }): number {
  const raw = (req.params as { id: string }).id;
  if (!/^\d+$/.test(raw)) throw badRequest();
  return Number(raw);
}

const MAX_ID = 2_147_483_647; // a Postgres integer

/** The body's client_id: 1 to 64 characters, else 400. */
function clientIdOf(req: { body: unknown }): string {
  const clientId = (req.body as { client_id?: unknown } | null)?.client_id;
  if (typeof clientId !== "string" || clientId.length < 1 || clientId.length > 64)
    throw badRequest();
  return clientId;
}

export function registerJobs(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const scoped = (shopId: number) => shopDb(deps.db, shopId, deps.now);

  /** The once-only rule of /api/undo for a tap route: replay a stored response, 409 while one runs. */
  async function once(
    req: FastifyRequest,
    clientId: string,
    run: (token: string) => Promise<SayResponse>,
  ): Promise<SayResponse> {
    const auth = req.auth;
    const c = await claim(
      deps.db,
      auth.sessionId,
      clientId,
      auth.userId,
      deps.now(),
      req.routeOptions.url ?? req.url,
    );
    if (c.state === "done") return c.response;
    if (c.state === "busy") throw new ApiException(409, "in_progress");
    try {
      return await run(c.token);
    } catch (err) {
      await release(deps.db, auth.sessionId, clientId, c.token).catch(() => {});
      throw err;
    }
  }

  app.get("/api/jobs", { onRequest: authHook }, async (req) => {
    return { jobs: await scoped(req.auth.shopId).listJobs() };
  });

  app.get("/api/jobs/:id", { onRequest: authHook }, async (req) => {
    const id = pathId(req);
    const job = id > MAX_ID ? null : await scoped(req.auth.shopId).getJob(id);
    if (!job) throw notFound();
    return job;
  });

  // P1 item 3: the manager's tiles and today's line.
  app.get("/api/summary", { onRequest: authHook }, async (req) => {
    return summaryOf(scoped(req.auth.shopId), deps.now());
  });

  // P1 item 3: the OK by tap. ConfirmRequest in, SayResponse out, once only per client_id.
  app.post("/api/jobs/:id/confirm", { onRequest: authHook }, async (req) => {
    const id = pathId(req);
    const clientId = clientIdOf(req);
    if (id > MAX_ID) throw notFound();
    return once(req, clientId, (token) => runConfirm(id, clientId, token, req.auth, deps));
  });

  // H1's "All good": the OK on every job awaiting it, as "Sab theek hai" does.
  app.post("/api/jobs/confirm", { onRequest: authHook }, async (req) => {
    const clientId = clientIdOf(req);
    return once(req, clientId, (token) => runConfirm(null, clientId, token, req.auth, deps));
  });

  // P1 item 6: the manager's answer to a cost request. DecisionRequest in, SayResponse out, once per client_id.
  app.post("/api/updates/:id/decision", { onRequest: authHook }, async (req) => {
    const id = pathId(req);
    const clientId = clientIdOf(req);
    const body = req.body as Partial<Record<string, unknown>>;
    const decision = DECISIONS.find((d) => d === body.decision);
    const reason = REASONS.find((r) => r === body.reason) ?? null;
    // A reason with sent_back and only then.
    if (!decision || (decision === "sent_back") !== (reason !== null)) throw badRequest();
    if (body.reason != null && reason === null) throw badRequest();
    if (id > MAX_ID) throw notFound();
    return once(req, clientId, (token) =>
      runDecision(id, decision, reason, clientId, token, req.auth, deps),
    );
  });

  // P1 item 5: the मिले button. PaymentRequest in, SayResponse out, once only per client_id.
  app.post("/api/jobs/:id/payment", { onRequest: authHook }, async (req) => {
    const id = pathId(req);
    const clientId = clientIdOf(req);
    if (id > MAX_ID) throw notFound();
    return once(req, clientId, (token) => runPayment(id, clientId, token, req.auth, deps));
  });

  // P1 item 2: a field fixed by typing. JobEdit in, SayResponse out, once only per client_id like /api/undo.
  app.patch("/api/jobs/:id", { onRequest: authHook }, async (req) => {
    const id = pathId(req);
    const body = req.body as Partial<Record<string, unknown>> | null;
    const field = EDIT_FIELDS.find((f) => f === body?.field);
    const value = typeof body?.value === "string" ? body.value.trim() : "";
    const clientId = body?.client_id;
    if (
      !field ||
      value === "" ||
      typeof clientId !== "string" ||
      clientId.length < 1 ||
      clientId.length > 64
    )
      throw badRequest();
    if (Array.from(value).length > MAX_TEXT_CHARS) throw new ApiException(413, "too_large");
    if (id > MAX_ID) throw notFound();
    return once(req, clientId, (token) =>
      runEdit(id, { field, value }, clientId, token, req.auth, deps),
    );
  });
}
