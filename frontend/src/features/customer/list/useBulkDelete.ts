import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/api";
import { KEYS } from "@/data/keys.js";
import { refresh } from "@/data/mutations.js";
import { failedWords } from "@/features/jobs/web/soloTable.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { newestUndoId } from "@/lib/undoStack.ts";
import { canSelect, type ListJob, toggled } from "./jobList.ts";

type T = (key: string, vars?: Record<string, unknown>) => string;

/** How long the Undo stays open. */
export const UNDO_MS = 10_000;
/** The slide-out of the deleted rows. */
const LEAVE_MS = 290;

export type Toast = { text: string; undo: boolean; bad: boolean; id: number };

const reduced = (): boolean => {
  try {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  } catch {
    return false;
  }
};

/**
 * Select mode and delete for the customer's jobs: the ticks, the confirm, one batch request, the rows sliding out, and one
 * combined Undo. `enabled` is false for a technician (and for one job or none): then nothing starts.
 */
export function useBulkDelete(customerId: number, jobs: ListJob[], enabled: boolean) {
  const t = useT() as T;
  const { lang } = useLang();
  const client = useQueryClient();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<ReadonlySet<number>>(new Set());
  const [arrived, setArrived] = useState<ReadonlySet<number>>(new Set());
  const [toast, setToast] = useState<Toast | null>(null);
  const last = useRef<{ ids: number[]; undoId: string | null }>({ ids: [], undoId: null });
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const allowed = enabled && jobs.length > 1;
  const ticked = useMemo(() => jobs.filter((job) => selected.has(job.id)), [jobs, selected]);
  const selectable = useMemo(() => jobs.filter(canSelect), [jobs]);

  // the list shrank to one job (or the viewer lost the right): nothing is left to select
  useEffect(() => {
    if (!allowed && selecting) {
      setSelecting(false);
      setSelected(new Set());
    }
  }, [allowed, selecting]);

  // the Undo closes by itself after UNDO_MS; an error notice after a shorter while
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), toast.undo ? UNDO_MS : 4000);
    return () => clearTimeout(id);
  }, [toast]);

  const start = useCallback(
    (first?: number) => {
      if (!allowed) return;
      setSelecting(true);
      setSelected(new Set(first === undefined ? [] : [first]));
    },
    [allowed],
  );
  const cancel = useCallback(() => {
    setSelecting(false);
    setSelected(new Set());
    setAsking(false);
    setProblem(null);
  }, []);
  const toggle = useCallback((id: number) => setSelected((set) => toggled(set, id)), []);
  const selectAll = useCallback(
    () => setSelected(new Set(selectable.map((job) => job.id))),
    [selectable],
  );
  const clear = useCallback(() => setSelected(new Set()), []);
  const ask = useCallback(() => {
    if (selected.size > 0) {
      setProblem(null);
      setAsking(true);
    }
  }, [selected]);
  const closeAsk = useCallback(() => {
    if (!busy) setAsking(false);
  }, [busy]);

  const confirm = useCallback(async () => {
    if (busy || ticked.length === 0) return;
    const ids = ticked.map((job) => job.id);
    setBusy(true);
    setProblem(null);
    try {
      await api.removeJobs(ids);
    } catch (error) {
      setProblem(failedWords(error, t));
      setBusy(false);
      return;
    }
    last.current = { ids, undoId: newestUndoId() };
    setAsking(false);
    setLeaving(new Set(ids));
    if (!reduced()) await new Promise((resolve) => setTimeout(resolve, LEAVE_MS));
    // take them out of the page now, so a slow refresh cannot bring them back for a moment
    client.setQueryData(KEYS.customer(customerId), (page: { jobs?: ListJob[] } | undefined) =>
      page ? { ...page, jobs: (page.jobs ?? []).filter((job) => !ids.includes(job.id)) } : page,
    );
    refresh(client);
    if (!live.current) return;
    setLeaving(new Set());
    setSelecting(false);
    setSelected(new Set());
    setBusy(false);
    setToast({
      id: Date.now(),
      undo: true,
      bad: false,
      text: t(ids.length === 1 ? "cp.deletedOne" : "cp.deletedMany", { n: ids.length }),
    });
  }, [busy, ticked, client, customerId, t]);

  const undo = useCallback(async () => {
    const { ids, undoId } = last.current;
    setToast(null);
    try {
      const out = (await api.undo(undoId ?? undefined)) as {
        card?: { kind?: string };
        reply?: unknown;
      };
      if (out?.card?.kind === "error") {
        setToast({
          id: Date.now(),
          undo: false,
          bad: true,
          text: pickLine(lang, out.reply) || t("err.tryAgain"),
        });
        return;
      }
    } catch (error) {
      setToast({ id: Date.now(), undo: false, bad: true, text: failedWords(error, t) });
      return;
    }
    refresh(client);
    if (!live.current) return;
    setArrived(new Set(ids));
    setTimeout(() => live.current && setArrived(new Set()), 800);
  }, [client, lang, t]);

  return {
    allowed,
    selecting,
    selected,
    ticked,
    selectableCount: selectable.length,
    leaving,
    arrived,
    asking,
    busy,
    problem,
    toast,
    start,
    cancel,
    toggle,
    selectAll,
    clear,
    ask,
    closeAsk,
    confirm,
    undo,
    dismiss: () => setToast(null),
  };
}

export type BulkDelete = ReturnType<typeof useBulkDelete>;
