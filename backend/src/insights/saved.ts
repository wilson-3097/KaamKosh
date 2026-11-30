// The questions asked most (the Ask screen's own examples among them) with their queries written once here: read
// without the model, so they are always right and always fast (owner, 30 Nov). Matched on the words alone.
import type { InsightQuery } from "@kaamkosh/shared/types";
import { devaEnglish } from "../say/devaEnglish.ts";

const q = (
  measures: InsightQuery["measures"],
  group_by: InsightQuery["group_by"],
  period: InsightQuery["period"],
): InsightQuery => ({ measures, group_by, period, compare_to: null, filter: {}, limit: null });
const named = (name: "today" | "this_month" | "last_month" | "this_week") =>
  ({ kind: "named", name }) as const;

const SAVED: [string[], InsightQuery][] = [
  [
    [
      "pichhle mahine kitna kamaya",
      "pichle mahine kitna kamaya",
      "पिछले महीने कितना कमाया",
      "how much did i earn last month",
      "last months billing",
      "last month earnings",
    ],
    q(["earned"], "none", named("last_month")),
  ],
  [
    [
      "is mahine kitna kamaya",
      "इस महीने कितना कमाया",
      "how much did i earn this month",
      "this month earnings",
      "this months billing",
    ],
    q(["earned"], "none", named("this_month")),
  ],
  [
    [
      "kiska paisa baaki hai",
      "किसका पैसा बाकी है",
      "who owes me money",
      "who owes me",
      "pending money",
      "who has to pay me",
    ],
    q(["pending"], "customer", null),
  ],
  [
    [
      "har mahine kitna bacha",
      "हर महीने कितना बचा",
      "profit each month",
      "monthly profit",
      "profit every month",
    ],
    q(["kept"], "month", null),
  ],
  [
    [
      "kis customer se sabse zyada kamaya",
      "किस customer से सबसे ज्यादा कमाया",
      "my best customers",
      "best customers",
      "top customers",
    ],
    q(["earned"], "customer", null),
  ],
  [
    [
      "is mahine kitna bacha",
      "इस महीने कितना बचा",
      "what is my profit this month",
      "profit this month",
    ],
    q(["earned", "spent", "kept"], "none", named("this_month")),
  ],
  [
    ["aaj kitne kaam hue", "आज कितने काम हुए", "how many jobs today", "jobs today"],
    q(["jobs"], "none", named("today")),
  ],
];

const key = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFC")
    .replace(/[’']/g, "")
    .replace(/[?.!,।]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const BY_WORDS = new Map(
  SAVED.flatMap(([asks, query]) => asks.map((a) => [key(a), query] as const)),
);

/** The saved query for a question asked in one of these words, else null. */
export function savedQuery(text: string): InsightQuery | null {
  const hit = BY_WORDS.get(key(text)) ?? BY_WORDS.get(key(devaEnglish(text)));
  return hit ? structuredClone(hit) : null;
}
