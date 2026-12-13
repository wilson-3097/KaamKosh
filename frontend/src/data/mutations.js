// The writes the gap screens make, as hooks: each a thin `useMutation` on a seam call that
// refreshes the reads it makes stale. (The mic's own saves are the voice provider's.)

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/index.js";
import { KEYS } from "./keys.js";

/** What a saved sentence makes stale: the lists, the job pages, the money and the day's counts. */
export const SAVED_KEYS = [
  KEYS.jobs,
  ["job"],
  KEYS.summary,
  KEYS.homeDay,
  KEYS.mywork,
  ["hisaab"],
  ["customer"],
  KEYS.brief,
  KEYS.today,
  KEYS.community, // a spoken Community command (free, a post, an offer) changes it
];

/** Whether a reply wrote something (a save, an undo, the OK): then the reads are stale. */
export function didChange(response) {
  const receipt = response?.receipt;
  if (receipt) return receipt.saved === true || receipt.status === "done";
  return response?.card?.kind === "saved" || response?.card?.kind === "done";
}

/** What a "no such job" answer makes stale: the lists and every open job page. */
export const GONE_KEYS = [KEYS.jobs, ["job"]];

/** Refreshes every read of `keys` (a save's, by default): the one place a write says what it made stale. */
export function refresh(client, keys = SAVED_KEYS) {
  for (const queryKey of keys) client.invalidateQueries({ queryKey });
}

/** `mutate({ id, field, value })`: fix a customer, vehicle, complaint or amount by typing. */
export function useEditJob() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, field, value }) => api.editJob(id, { field, value }),
    onSuccess: (response) => {
      // A fixed name may be learned as a spelling too.
      if (didChange(response)) refresh(client, [...SAVED_KEYS, KEYS.words]);
    },
  });
}

/** `mutate({ jobId, field: "phone" | "place", value })`: the customer's phone or place. */
export function useEditContact() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ jobId, field, value }) => api.editContact(jobId, { field, value }),
    onSuccess: (response) => {
      if (didChange(response)) refresh(client, SAVED_KEYS);
    },
  });
}

/** `mutate({ jobId, description, amount })`: one more cost line on a job (parts, "Capacitor", 150). */
export function useAddCost() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ jobId, description, amount }) => api.addCost(jobId, { description, amount }),
    onSuccess: (response) => {
      if (didChange(response)) refresh(client, SAVED_KEYS);
    },
  });
}

/** `mutate(jobId)`: the manager's OK on one job. */
export function useConfirmJob() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (jobId) => api.confirmJob(jobId),
    onSuccess: (response) => {
      if (didChange(response)) refresh(client, SAVED_KEYS);
    },
  });
}

/** `mutate()`: the OK on every job awaiting it. */
export function useConfirmAll() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.confirmAll(),
    onSuccess: (response) => {
      if (didChange(response)) refresh(client, SAVED_KEYS);
    },
  });
}

/** `mutate(heldId)`: save a held sentence now. Read `outcome` of the result. */
export function useCommitHeld() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (heldId) => api.commitHeld(heldId),
    onSuccess: (result) => {
      if (result?.outcome === "saved") refresh(client, [...SAVED_KEYS, KEYS.words]);
    },
  });
}

/** `mutate(heldId)`: drop a held sentence. */
export function useCancelHeld() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (heldId) => api.cancelHeld(heldId),
    onSuccess: (result) => {
      // A cancel that finds the sentence already saved changed the books.
      if (result?.outcome === "saved") refresh(client, SAVED_KEYS);
    },
  });
}

/** `mutate({ entity, id, alias })`: forget one learned spelling. */
export function useDeleteWord() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (word) => api.deleteWord(word),
    onSuccess: () => refresh(client, [KEYS.words]),
  });
}

/** `mutate(filters)`: the jobs as a CSV file, with the filters on screen. Resolves `{ filename, blob }`. */
export function useExportJobs() {
  return useMutation({ mutationFn: (filters) => api.exportJobs(filters) });
}
