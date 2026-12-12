// Phase 5: the spellings a shop has fixed ("Sharman ji" for "Sharma ji"), so its owner can see and delete them.
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import { badRequest, notAllowed } from "../errors.ts";
import { shopDb } from "../shopdb.ts";
import type { AuthHook } from "./auth.ts";

export type LearnedWord = {
  entity: "customer" | "vehicle";
  id: number;
  name: string;
  alias: string;
};

export function registerWords(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const scoped = (shopId: number) => shopDb(deps.db, shopId, deps.now);

  app.get("/api/words", { onRequest: authHook }, async (req): Promise<{ words: LearnedWord[] }> => {
    if (req.auth.role === "technician") throw notAllowed();
    return { words: await scoped(req.auth.shopId).learnedWords() };
  });

  app.delete("/api/words", { onRequest: authHook }, async (req) => {
    if (req.auth.role === "technician") throw notAllowed();
    const q = req.query as { entity?: unknown; id?: unknown; alias?: unknown };
    const id = Number(q.id);
    if (
      (q.entity !== "customer" && q.entity !== "vehicle") ||
      !Number.isInteger(id) ||
      id < 1 ||
      id > 2_147_483_647
    )
      throw badRequest();
    if (typeof q.alias !== "string" || q.alias === "") throw badRequest();
    await scoped(req.auth.shopId).removeAlias(
      q.entity === "customer" ? "customer" : "machine",
      id,
      q.alias,
    );
    return { ok: true };
  });
}
