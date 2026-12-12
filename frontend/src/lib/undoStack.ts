// The saves this session can still take back, newest first, at most UNDO_DEPTH: the server keeps the same stack and
// each undo takes one off. An id is the save's client_id when this tab made it, so a toast can undo its own save.
export const UNDO_DEPTH = 5;
let stack: (string | null)[] = [];

const listeners = new Set<() => void>();
const set = (next: (string | null)[]): void => {
  if (next.length === stack.length && next.every((id, i) => id === stack[i])) return;
  stack = next;
  for (const listener of listeners) listener();
};

export const undoDepth = (): number => stack.length;
/** The client_id of the newest save, for an Undo toast made right after it (null: unknown or nothing to undo). */
export const newestUndoId = (): string | null => stack[0] ?? null;
export const clearUndo = (): void => set([]);
/** Call `listener` whenever the stack changes (an Undo bar or ring hides itself when it empties). */
export function subscribeUndo(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

type Answer = {
  card?: { kind?: string; can_undo?: boolean } | null;
  held?: unknown;
  refused?: { code?: string } | null;
  response?: Answer | null;
  intent?: string;
};

/**
 * Keep the stack right after any server answer: a save that can be undone pushes, a finished undo pops (the targeted
 * save, else the newest), a refusal keeps everything, any other undo answer ("nothing to undo") empties it.
 */
export function noteAnswer(
  name: string,
  result: unknown,
  clientId?: string,
  target?: string,
): void {
  const answer = result as Answer | null;
  if (!answer || typeof answer !== "object") return;
  if (name === "undo" || answer.intent === "undo") {
    if (answer.refused?.code === "undo_refused") return;
    const done = answer.card?.kind === "done";
    const at = target ? stack.indexOf(target) : 0;
    set(done && at >= 0 ? stack.filter((_, i) => i !== at) : done ? stack : []);
    return;
  }
  const done = answer.response ?? answer; // commitHeld answers { outcome, response }
  if (done.card?.can_undo === true && !done.held)
    set([clientId ?? null, ...stack].slice(0, UNDO_DEPTH));
}
