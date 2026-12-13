import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/api/index.js";
import { KEYS } from "@/data/keys.js";
import { useT } from "@/i18n/index.jsx";
import { buzz } from "@/lib/haptic.ts";
import type { Action, Community, Post, Profile } from "./types.ts";

// api/index.js is untyped JS: these casts are the contract in types.ts.
const calls = api as unknown as {
  community: () => Promise<Community>;
  communityActions: () => Promise<{ actions: Action[] }>;
  communityPerson: (id: number) => Promise<Profile>;
  communityFree: (free: boolean) => Promise<unknown>;
  communityPhone: (show: boolean) => Promise<unknown>;
  communityPost: (post: Post) => Promise<unknown>;
  communityTake: (id: number) => Promise<unknown>;
  communityHave: (id: number) => Promise<unknown>;
};

/** useT with a typed signature (i18n is untyped JS). */
export const useTx = () =>
  useT() as unknown as (key: string, vars?: Record<string, string | number>) => string;

export const useCommunity = () =>
  useQuery({ queryKey: KEYS.community, queryFn: () => calls.community() });

/** The "Do this next" card's actions; a failed read just means no card. */
export const useCommunityActions = () =>
  useQuery({
    queryKey: KEYS.communityActions,
    queryFn: () => calls.communityActions(),
    select: (answer) => answer.actions ?? [],
    retry: false,
  });

export const useProfile = (id: number | null) =>
  useQuery({
    queryKey: KEYS.communityPerson(id),
    queryFn: () => calls.communityPerson(id as number),
    enabled: id !== null,
  });

/** One line of feedback that fades after 2 s. */
export function useNote() {
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const say = useCallback((text: string) => {
    setNote(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(""), 2000);
  }, []);
  return { note, say };
}

/**
 * Every write of the tab. Each refetches /api/community; `say` gets the success words, or
 * `conflict` on a 409 (someone took it first).
 */
export function useActions(
  say: (text: string) => void,
  words: { ok: Record<string, string>; conflict: string },
) {
  const client = useQueryClient();
  const done = (key: string) => () => {
    buzz(15);
    say(words.ok[key] ?? "");
    return Promise.all([
      client.invalidateQueries({ queryKey: KEYS.community }),
      client.invalidateQueries({ queryKey: KEYS.communityActions }),
    ]);
  };
  const failed = (error: unknown) => {
    if ((error as { status?: number })?.status === 409) {
      say(words.conflict);
      void client.invalidateQueries({ queryKey: KEYS.community });
    }
  };
  const mutation = <V>(key: string, fn: (v: V) => Promise<unknown>) =>
    // biome-ignore lint/correctness/useHookAtTopLevel: always called, in the same order
    useMutation({ mutationFn: fn, onSuccess: done(key), onError: failed });
  return {
    free: mutation("free", (v: boolean) => calls.communityFree(v)),
    phone: mutation("phone", (v: boolean) => calls.communityPhone(v)),
    post: mutation("post", (v: Post) => calls.communityPost(v)),
    take: mutation("take", (v: number) => calls.communityTake(v)),
    have: mutation("have", (v: number) => calls.communityHave(v)),
  };
}
