// The chat's no-key reading (design 6.7 step 1, Appendix B "Hisaab questions", P1 item 11): a measure word, an
// optional period word or two (two make a comparison) and an optional grouping. Anything without a measure word is
// "other" (reply 47), or a "work_sentence" (reply 48) when the say parser reads it as work. Follow-ups are left to
// the model: the rules never read one.

import type { GroupBy, InsightQuery, Measure, PeriodAsked } from "@kaamkosh/shared/types";
import { workTypeOf } from "../recompute.ts";
import { devaEnglish } from "../say/devaEnglish.ts";
import { EARNED_Q, findPhrase, matchAt, type Phrase, phrases } from "../say/lexicon.ts";
import { nameKey } from "../say/names.ts";
import { type Tok, tokenize } from "../say/numbers.ts";
import { parse } from "../say/parser.ts";
import { INDIC_HISAAB } from "./hisaabIndic.ts";
import { MR_HISAAB } from "./hisaabMr.ts";
import { TE_HISAAB } from "./hisaabTe.ts";

export type Read = { kind: "insight" | "work_sentence" | "other"; query: InsightQuery | null };

const MEASURES: [Measure, Phrase[]][] = [
  [
    "jobs",
    phrases(
      "kitne job, kitne kaam, sabse zyada kaam, kisne kaam kiya, kaam kisne kiya, kitna kaam hua, kitna kaam kiya, how many jobs, how many job, number of jobs",
      "कितने job, कितने जॉब, कितने काम, कितना काम हुआ, कितना काम किया",
    ),
  ],
  [
    "earned",
    [
      ...EARNED_Q,
      ...phrases(
        "paisa diya, paise diye, kisne diya, ne kitna diya, ne kitne diye, total kitna, kul kitna, kitna total",
        "पैसा दिया, पैसे दिए, किसने दिया, ने कितना दिया, ने कितने दिए, टोटल कितना, कुल कितना",
      ),
      ...phrases(
        "kamaya, kamaai, kamai, kamayi, kitna mila, kitna paisa aaya, kitne paise aaye, paisa aaya, paise aaye, paisa mila, paise mile, ka hisaab, ka hisab, earn, earned, earnings, income, revenue, how much did we make",
        "कमाया, कमाई, कितना मिला, कितना पैसा आया, कितने पैसे आए, का हिसाब",
      ),
    ],
  ],
  [
    "spent",
    phrases(
      "kharcha hua, kharch hua, kharcha, kharch, saamaan pe, saaman pe, saamaan par, kitna laga, spent, spend, spending, expense, expenses, parts cost, my cost, cost",
      "खर्चा हुआ, खर्च हुआ, खर्चा, खर्च, सामान पे, सामान पर, कितना लगा",
    ),
  ],
  [
    "kept",
    phrases("bacha, bache, profit, kept, loss, munafa, fayda", "बचा, बचे, मुनाफा, मुनाफ़ा, फायदा"),
  ],
  [
    "pending",
    phrases(
      "baaki, baki, udhaar, pending, unpaid, outstanding, owed, owes, owe, dues",
      "बाकी, उधार",
    ),
  ],
  ["average", phrases("ausat, average", "औसत")],
];

const named = (name: Extract<PeriodAsked, { kind: "named" }>["name"]): PeriodAsked => ({
  kind: "named",
  name,
});
const MONTHS: [string, string][] = [
  ["january, jan, janvari", "जनवरी"],
  ["february, feb, farvari", "फ़रवरी, फरवरी"],
  ["march", "मार्च"],
  ["april", "अप्रैल"],
  ["may", "मई"],
  ["june", "जून"],
  ["july, julai", "जुलाई"],
  ["august, agast", "अगस्त"],
  ["september, sitambar", "सितंबर, सितम्बर"],
  ["october, oct, aktubar, oktobar", "अक्टूबर, अक्तूबर"],
  ["november, nov, navambar", "नवंबर, नवम्बर"],
  ["december, dec, disambar", "दिसंबर, दिसम्बर"],
];
const PERIODS: [PeriodAsked, Phrase[]][] = [
  [named("today"), phrases("aaj, today", "आज")],
  [named("yesterday"), phrases("kal, yesterday", "कल")],
  [named("this_week"), phrases("is hafte, is hafta, this week", "इस हफ्ते, इस हफ़्ते")],
  [named("last_week"), phrases("pichhle hafte, pichle hafte, last week", "पिछले हफ्ते, पिछले हफ़्ते")],
  [named("this_month"), phrases("is mahine, is mahina, this month", "इस महीने")],
  [named("last_month"), phrases("pichhle mahine, pichle mahine, last month", "पिछले महीने")],
  [named("this_year"), phrases("is saal, is sal, this year", "इस साल")],
  ...MONTHS.map(([latin, deva], i): [PeriodAsked, Phrase[]] => [
    { kind: "month", month: i + 1, year: null },
    phrases(latin, deva),
  ]),
];
const GROUPS: [GroupBy, Phrase[]][] = [
  [
    "month",
    phrases(
      "har mahine, mahine ke hisaab se, each month, every month, per month, monthly, month by month",
      "हर महीने, महीने के हिसाब से",
    ),
  ],
  [
    "week",
    phrases(
      "har hafte, hafte ke hisaab se, each week, every week, per week, weekly, week by week",
      "हर हफ्ते, हर हफ़्ते",
    ),
  ],
  ["work_type", phrases("kis kaam, kaam ke hisaab se", "किस काम, काम के हिसाब से")],
  [
    "customer",
    phrases(
      "kis customer, kiska, kiske, kisne diya, kisne paise diye, who owes, who has to pay, which customer, which customers, best customers, top customers, by customer, per customer",
      "किस customer, किसका, किसके, किसने दिया",
    ),
  ],
  [
    "technician",
    phrases(
      "kisne, kis technician, kaun sa technician, kaun technician, kis mechanic, kaun sa mechanic",
      "किसने, किस technician, कौन सा technician",
    ),
  ],
];

// Kannada, Bengali, Tamil, Marathi and Telugu words join the lists above (hisaabIndic.ts, hisaabMr.ts, hisaabTe.ts)
const addTo = (list: Phrase[], text: string | undefined) => {
  const have = new Set(list.map((p) => p.join(" ")));
  for (const p of phrases(text ?? "")) if (!have.has(p.join(" "))) list.push(p);
};
for (const H of [INDIC_HISAAB, MR_HISAAB, TE_HISAAB]) {
  for (const [m, list] of MEASURES) addTo(list, H.MEASURES[m]);
  for (const [p, list] of PERIODS)
    addTo(
      list,
      p.kind === "named"
        ? H.PERIODS[p.name]
        : p.kind === "month"
          ? H.MONTHS[String(p.month)]
          : undefined,
    );
  for (const [g, list] of GROUPS) addTo(list, H.GROUPS[g]);
}

/** Every match of a list, with where it starts, in sentence order. */
function hits<T>(tokens: Tok[], lists: [T, Phrase[]][]): { what: T; at: number }[] {
  const out: { what: T; at: number }[] = [];
  for (let i = 0; i < tokens.length; i++)
    for (const [what, list] of lists) if (matchAt(tokens, i, list) > 0) out.push({ what, at: i });
  return out;
}

/** True when the sentence has a measure word: on the Jobs mic it then opens the chat (ask_hisaab). */
export function hasMeasure(text: string): boolean {
  const { tokens } = tokenize(text);
  return MEASURES.some(([, list]) => findPhrase(tokens, list) !== null);
}

export type RulesCtx = {
  trade: string;
  shopKind: "solo" | "team";
  /** This shop's customers with their refs ("c" + id), for a name said in the question. */
  customers: { ref: string; name: string; spoken: string | null }[];
};

/**
 * One day said with its month: "27th of November", "26 Nov", "November 27", "27 नवंबर". The range is that day alone
 * (a day still ahead of `today` is last year's). Null when no day is said; the month alone stays a month.
 */
export function daySaid(text: string, today: string): PeriodAsked | null {
  const { tokens } = tokenize(text);
  const dayOf = (i: number): number | null => {
    const m = /^(\d{1,2})(st|nd|rd|th)?$/.exec(tokens[i]?.norm ?? "");
    const n = m ? Number(m[1]) : 0;
    return n >= 1 && n <= 31 ? n : null;
  };
  for (const { what, at } of hits(tokens, PERIODS)) {
    if (what.kind !== "month") continue;
    const before =
      dayOf(at - 1) ??
      (["of", "ka", "ke", "का", "के"].includes(tokens[at - 1]?.norm ?? "") ? dayOf(at - 2) : null);
    const day = before ?? dayOf(at + 1);
    if (day === null) continue;
    const year = Number(today.slice(0, 4));
    const pad = (n: number) => String(n).padStart(2, "0");
    let ymd = `${year}-${pad(what.month)}-${pad(day)}`;
    if (new Date(`${ymd}T00:00:00Z`).toISOString().slice(0, 10) !== ymd) continue; // 31 Feb
    if (ymd > today) ymd = `${year - 1}-${pad(what.month)}-${pad(day)}`;
    return { kind: "range", from: ymd, to: ymd };
  }
  return null;
}

/** True when the question names a period in the words the rules know (a month, "this week", "last_n" counts are left to the model). */
export function saysPeriod(text: string): boolean {
  const { tokens } = tokenize(text);
  return (
    hits(tokens, PERIODS).length > 0 ||
    tokens.some(
      (t, i) =>
        /^\d+$/.test(t.norm) ||
        // "har mahine" (every month) groups the answer; it does not name a period
        (!["har", "हर", "every", "each", "per"].includes(tokens[i - 1]?.norm ?? "") &&
          ["din", "hafte", "mahine", "days", "weeks", "months", "saal", "year", "years"].includes(
            t.norm,
          )),
    )
  );
}

export function readByRules(said: string, ctx: RulesCtx): Read {
  // "इस महीने का प्रॉफिट": English said into the Hindi recogniser comes back in Devanagari
  const text = devaEnglish(said);
  const { tokens } = tokenize(text);
  const measures = [...new Set(hits(tokens, MEASURES).map((h) => h.what))];
  if (measures.length === 0) {
    const u = parse(text, {
      shopKind: ctx.shopKind,
      onJobPage: false,
      entries: [],
      members: [],
      jobNumbers: [],
    });
    const work = ["update_job", "new_job", "correct"].includes(u.intent);
    return { kind: work ? "work_sentence" : "other", query: null };
  }
  const periods: PeriodAsked[] = [];
  for (const h of hits(tokens, PERIODS))
    if (!periods.some((p) => JSON.stringify(p) === JSON.stringify(h.what))) periods.push(h.what);
  const group = hits(tokens, GROUPS)[0]?.what ?? "none";

  const filter: InsightQuery["filter"] = {};
  const keys = new Set(tokens.map((t) => nameKey(t.text)));
  const customer = ctx.customers.find(
    (c) => keys.has(nameKey(c.name)) || (c.spoken !== null && keys.has(nameKey(c.spoken))),
  );
  if (customer) filter.customer_ref = customer.ref;
  const type = workTypeOf(ctx.trade, [text]);
  if (group !== "work_type" && type !== "other") filter.work_type = type;

  return {
    kind: "insight",
    query: {
      measures,
      group_by: group,
      period: periods[0] ?? null,
      compare_to: periods[1] ?? null,
      filter,
      limit: null,
    },
  };
}
