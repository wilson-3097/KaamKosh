import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/api";
import { refresh } from "@/data/mutations.js";
import { prefersReducedMotion } from "@/lib/motion.ts";
import { newestUndoId, subscribeUndo, undoDepth } from "@/lib/undoStack.ts";

export const UNDO_SECONDS = 10;

/**
 * Marks the rest of a job as received and keeps the 10 s window to undo it. The server write is immediate; Undo calls
 * the server's own undo (the person's last write), then every read is refreshed, so the page shows server truth.
 * `failure` is the raw error or refusal of the last call.
 */
export function useReceived(jobId: number) {
  const client = useQueryClient();
  const [got, setGot] = useState<{ amount: number; endsAt: number } | null>(null);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const alive = useRef(true);
  const saveId = useRef<string | null>(null); // this tick's save: the ring undoes it, not whatever is newest
  useEffect(() => {
    alive.current = true; // StrictMode runs the cleanup once before the page is really used
    return () => {
      alive.current = false;
    };
  }, []);

  // Any other write (add part, Confirm job, Assign, an edit) replaces the server's last change: Undo would undo it.
  useEffect(
    () => client.getMutationCache().subscribe((event) => event.type === "added" && setGot(null)),
    [client],
  );

  // An undo made elsewhere (Ctrl+Z, the voice panel) ends the ring too.
  useEffect(() => subscribeUndo(() => undoDepth() === 0 && setGot(null)), []);

  useEffect(() => {
    if (!got) return undefined;
    setNow(Date.now());
    const id = setInterval(
      () => {
        const t = Date.now();
        setNow(t);
        if (t >= got.endsAt) setGot(null);
      },
      prefersReducedMotion() ? 1000 : 100,
    );
    return () => clearInterval(id);
  }, [got]);

  const run = useCallback(
    async (call: () => Promise<{ refused?: unknown } | undefined>, after?: () => void) => {
      setBusy(true);
      setFailure(null);
      try {
        const response = await call();
        if (response?.refused) return setFailure(response);
        refresh(client);
        after?.();
      } catch (error) {
        setFailure(error);
      } finally {
        if (alive.current) setBusy(false);
      }
    },
    [client],
  );

  const mark = useCallback(
    (amount: number) =>
      run(
        () => api.markPaid(jobId),
        () => {
          saveId.current = newestUndoId();
          setGot({ amount, endsAt: Date.now() + UNDO_SECONDS * 1000 });
        },
      ),
    [run, jobId],
  );
  const undo = useCallback(
    () =>
      run(
        () => api.undo(saveId.current ?? undefined),
        () => setGot(null),
      ),
    [run],
  );

  const msLeft = got ? Math.max(0, got.endsAt - (now || Date.now())) : 0;
  return {
    mark,
    undo,
    busy,
    failure,
    amount: got?.amount ?? 0,
    counting: got !== null,
    secondsLeft: Math.ceil(msLeft / 1000),
    fraction: msLeft / (UNDO_SECONDS * 1000),
  };
}
