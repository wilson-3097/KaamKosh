// "Mark received" with a 10 s Undo, held for the whole page (the phone's sheet closes and the web pane re-keys).
// api.undo() takes back the LAST write, so the offer is withdrawn as soon as any other write starts.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/api";
import { refresh } from "@/data/mutations.js";

const MARK = "markReceived";
const UNDO = "undoReceived";
export const UNDO_MS = 10_000;

/** Returns `{ mark(job), undo(), offer, busy, failed }`; `offer` is `{ jobId, who, amount }` while Undo is open. */
export function useMarkReceived() {
  const client = useQueryClient();
  const [offer, setOffer] = useState(null);
  const timer = useRef(0);
  const drop = useCallback(() => {
    clearTimeout(timer.current);
    setOffer(null);
  }, []);
  useEffect(() => {
    const unsubscribe = client.getMutationCache().subscribe((event) => {
      const key = event.mutation?.options.mutationKey?.[0];
      if (event.type === "added" && key !== MARK && key !== UNDO) drop();
    });
    return () => {
      unsubscribe();
      clearTimeout(timer.current);
    };
  }, [client, drop]);
  const markMutation = useMutation({
    mutationKey: [MARK],
    mutationFn: ({ job }) => api.markPaid(job.id),
    onSuccess: (_response, { job, amount }) => {
      refresh(client);
      clearTimeout(timer.current);
      setOffer({ jobId: job.id, who: job.customer ?? "", amount });
      timer.current = setTimeout(() => setOffer(null), UNDO_MS);
    },
  });
  const undoMutation = useMutation({
    mutationKey: [UNDO],
    mutationFn: () => api.undo(),
    onSuccess: () => {
      refresh(client);
      drop();
    },
  });
  return {
    mark: (job) =>
      markMutation.mutate({ job, amount: job.due_amount > 0 ? job.due_amount : job.total }),
    undo: () => undoMutation.mutate(),
    offer,
    busy: markMutation.isPending || undoMutation.isPending,
    failed: markMutation.isError || undoMutation.isError,
  };
}
