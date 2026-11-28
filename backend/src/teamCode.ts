import { randomInt } from "node:crypto";

const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0 or 1, which read alike
/** A team's join code (P1 item 9): six random characters. Random, never fixed, so the public seed code cannot
 * be used to join a judge kit's shop. */
export function newTeamCode(): string {
  return Array.from({ length: 6 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
}
