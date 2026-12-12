// Shared by the web and phone answer cards: the state word of a card and the profit/loss colour.
import { TONE } from "@/components/ts/tokens.js";

/** A "who owes me" table is in the Pending state: its one chip is the card's one help bulb. */
export const isPending = (result) => result?.kind === "table" && result.measure === "pending";

/** The pending chip's colours for StateChip. */
export const PENDING_TONE = { bg: TONE.warning.soft, fg: TONE.warning.text };

/** Kept money is profit (green) or loss (red); any other measure keeps the ink colour. */
export function keptColor(measure, value) {
  if (measure !== "kept" || value === null || value === undefined) return undefined;
  return value < 0 ? "var(--danger-text)" : "var(--success-text)";
}
