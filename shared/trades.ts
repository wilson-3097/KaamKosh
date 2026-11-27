// The trades a shop can have (design 7, `shop.trade`), with their labels for the sign-up picker and the passport.
import type { Line } from "./strings.ts";

export const TRADES = [
  { id: "vehicle", label: { hi: "गाड़ी मैकेनिक", en: "Vehicle technician" } },
  { id: "electrician", label: { hi: "इलेक्ट्रीशियन", en: "Electrician" } },
  { id: "general", label: { hi: "दूसरा काम", en: "Other work" } },
] as const satisfies readonly { id: string; label: Line }[];

export type Trade = (typeof TRADES)[number]["id"];
