// One way for the details page to write: show the change at once, ask the server, and on a refusal or a failed
// call put the page back and say why. A save leaves a toast with Undo (the server's one "last change").
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/api";
import { KEYS } from "@/data/keys.js";
import { didChange, refresh } from "@/data/mutations.js";
import { failedWords } from "@/features/jobs/web/soloTable.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import type { Detail, T } from "./types.ts";

export interface ToastState {
  id: number;
  text: string;
  bad: boolean;
  undo: (() => void) | null;
}

interface Reply {
  refused?: { text?: unknown } | null;
  reply?: unknown;
}

export interface Edit {
  /** The page ahead of the answer. */
  patch: (d: Detail) => Detail;
  call: () => Promise<unknown>;
  /** The toast on success ("Amount saved"). */
  saved: string;
}

const TOAST_MS = 8000;

export function useJobEdit(jobId: number) {
  const t = useT() as T;
  const { lang } = useLang();
  const client = useQueryClient();
  const [toast, setToast] = useState<ToastState | null>(null);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((text: string, bad: boolean, undo: (() => void) | null) => {
    if (timer.current) clearTimeout(timer.current);
    seq.current += 1;
    const id = seq.current;
    setToast({ id, text, bad, undo });
    timer.current = setTimeout(() => setToast((now) => (now?.id === id ? null : now)), TOAST_MS);
  }, []);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const dismiss = useCallback(() => setToast(null), []);

  const words = useCallback(
    (error: unknown): string => {
      const reply = (error as { reply?: Reply }).reply;
      if (reply?.refused) return pickLine(lang, reply.refused.text) || t("jd.err.save");
      return failedWords(error, t);
    },
    [lang, t],
  );

  const undo = useCallback(async () => {
    setToast(null);
    try {
      const reply = (await api.undo()) as Reply;
      if (reply?.refused) throw Object.assign(new Error("refused"), { reply });
      refresh(client);
      show(t("jd.undone"), false, null);
    } catch (error) {
      show(words(error), true, null);
    }
  }, [client, show, t, words]);

  const run = useCallback(
    async ({ patch, call, saved }: Edit): Promise<boolean> => {
      const key = KEYS.job(jobId);
      // the page polls the job: a read that lands mid-save would undo the change on screen
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<Detail>(key);
      if (before) client.setQueryData(key, patch(before));
      try {
        const reply = (await call()) as Reply;
        if (reply?.refused) throw Object.assign(new Error("refused"), { reply });
        // a reply that changed nothing ("it is already so") is no save: the page goes back and says so
        if (!didChange(reply)) {
          if (before) client.setQueryData(key, before);
          refresh(client);
          show(pickLine(lang, reply?.reply) || t("jd.err.save"), true, null);
          return false;
        }
        refresh(client);
        show(saved, false, () => void undo());
        return true;
      } catch (error) {
        if (before) client.setQueryData(key, before);
        refresh(client);
        show(words(error), true, null);
        return false;
      }
    },
    [client, jobId, lang, show, t, undo, words],
  );

  return { run, toast, dismiss };
}
