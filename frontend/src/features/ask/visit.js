// Ask opens on the last 4 questions with their answers; anything older is tucked into "Earlier
// questions".
import { useRef } from "react";

/**
 * Split the chat into earlier messages and this visit's. The baseline is the message just before the
 * 4th-newest question when the page first got the chat; a later (or just-sent, negative id) message is this
 * visit's.
 * @param {{ id: number, role?: string }[]} messages oldest first
 * @param {boolean} loaded the chat has arrived
 */
export function useVisitSplit(messages, loaded) {
  const baseline = useRef(null);
  if (loaded && baseline.current === null) {
    // the newest 4 questions (and their answers) stay in view; older chat is "earlier"
    const first = messages.filter((m) => m.id >= 0 && m.role === "user").at(-4);
    baseline.current = first ? first.id - 1 : 0;
  }
  const base = baseline.current ?? Number.POSITIVE_INFINITY;
  return {
    earlier: messages.filter((m) => m.id >= 0 && m.id <= base),
    current: messages.filter((m) => m.id < 0 || m.id > base),
  };
}
