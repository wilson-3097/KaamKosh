// Ask opens clean: what was asked before this visit is tucked into "Earlier questions", and only
// what is asked now (or was answered since the page opened) shows in the thread.
import { useRef } from "react";

/**
 * Split the chat into earlier messages and this visit's. The baseline is the newest message the
 * server had when the page first got the chat; a later (or just-sent, negative id) message is this
 * visit's.
 * @param {{ id: number }[]} messages oldest first
 * @param {boolean} loaded the chat has arrived
 */
export function useVisitSplit(messages, loaded) {
  const baseline = useRef(null);
  if (loaded && baseline.current === null) {
    baseline.current = messages.reduce((top, m) => Math.max(top, m.id), 0);
  }
  const base = baseline.current ?? Number.POSITIVE_INFINITY;
  return {
    earlier: messages.filter((m) => m.id >= 0 && m.id <= base),
    current: messages.filter((m) => m.id < 0 || m.id > base),
  };
}
