// The receipt of every reply (voice-first plan, Phase 4): what happened, what was updated, whether it worked, why
// not, and what to do next. Built from the response itself, so no reply can lack one.
import type { Line } from "@kaamkosh/shared/strings";
import type { Heard, JobSummary, NextAction, Receipt, SayResponse } from "@kaamkosh/shared/types";
import { findNumbers, phoneSpans, tokenize } from "./numbers.ts";

const L = (en: string, hi: string): Line => ({ en, hi });
const FIELD_LABEL: Record<string, Line> = {
  diagnosis: L("Finding", "समस्या"),
  work_done: L("Work done", "काम"),
  needs: L("Needs", "ज़रूरत"),
  amount: L("Amount", "रकम"),
  amount_kind: L("Amount type", "रकम का प्रकार"),
  payment: L("Payment", "पेमेंट"),
  status: L("Status", "स्थिति"),
  assignee: L("With", "किसके पास"),
  due: L("Due", "कब तक"),
  customer: L("Customer", "ग्राहक"),
  vehicle: L("Vehicle", "गाड़ी"),
  complaint: L("Complaint", "शिकायत"),
};

type Reason = { code: string; next: NextAction[] };
const SAY_AGAIN: NextAction = {
  action: "say",
  label: L("Say it again", "दोबारा बोलिए"),
  hint: L(
    "Sharma ji ki Swift, brake pad lagaye, 1500 liye",
    "शर्मा जी की स्विफ्ट, ब्रेक पैड लगाए, 1500 लिए",
  ),
};
const TYPE: NextAction = { action: "type", label: L("Type it instead", "लिखकर बताइए") };

// The failure replies of say/reply.ts, by their English text (the set is closed): code, and what to do about it.
const REASONS: [RegExp, Reason][] = [
  [
    /^No open job by that name/,
    {
      code: "no_open_job",
      next: [
        {
          action: "say",
          label: L("Start a new job", "नया जॉब बनाइए"),
          hint: L("Naya job, <name>, <vehicle>, <complaint>", "नया जॉब, <नाम>, <गाड़ी>, <शिकायत>"),
        },
      ],
    },
  ],
  [
    /^Which job\?/,
    {
      code: "job_unclear",
      next: [
        {
          action: "say",
          label: L("Open the job, or say the customer's name", "जॉब खोलिए, या ग्राहक का नाम बोलिए"),
          hint: L("Sharma ji ki Swift ...", "शर्मा जी की स्विफ्ट ..."),
        },
      ],
    },
  ],
  [
    /^Whose\?/,
    {
      code: "name_missing",
      next: [
        {
          action: "say",
          label: L("Say the customer's name", "ग्राहक का नाम बोलिए"),
          hint: L("Sharma ji ...", "शर्मा जी ..."),
        },
      ],
    },
  ],
  [
    /^Say the customer or the vehicle/,
    {
      code: "name_missing",
      next: [
        {
          action: "say",
          label: L("Say the customer or the vehicle", "ग्राहक या गाड़ी बोलिए"),
          hint: L("Sharma ji ki Swift ...", "शर्मा जी की स्विफ्ट ..."),
        },
      ],
    },
  ],
  [/^Not understood|^Didn't understand/, { code: "not_understood", next: [SAY_AGAIN, TYPE] }],
  [
    /^Nothing heard|^No sound/,
    {
      code: "no_audio",
      next: [
        {
          action: "retry",
          label: L("Try again, closer to the mic", "माइक के पास बोलकर फिर कोशिश कीजिए"),
        },
        TYPE,
      ],
    },
  ],
  [
    /^No network/,
    {
      code: "no_network",
      next: [
        {
          action: "retry",
          label: L("Retry when the network is back", "नेटवर्क आने पर फिर कोशिश कीजिए"),
        },
        TYPE,
      ],
    },
  ],
  [/^No microphone here/, { code: "no_mic", next: [TYPE] }],
  [
    /^Only the manager/,
    {
      code: "not_allowed",
      next: [{ action: "ask_manager", label: L("Ask the manager", "मैनेजर से कहिए") }],
    },
  ],
  [
    /^This job is closed/,
    {
      code: "job_locked",
      next: [
        {
          action: "say",
          label: L("You can still note a payment", "पेमेंट नोट कर सकते हैं"),
          hint: L("1200 rupaye liye", "1200 रुपये लिए"),
        },
        {
          action: "ask_manager",
          label: L("Ask the manager to change it", "बदलने के लिए मैनेजर से कहिए"),
        },
      ],
    },
  ],
  [
    /^That job changed since/,
    {
      code: "undo_refused",
      next: [
        {
          action: "say",
          label: L("Say a new update", "नया अपडेट बोलिए"),
          hint: L("Nahi, 1200", "नहीं, 1200"),
        },
      ],
    },
  ],
  [
    /^Nothing to remove/,
    {
      code: "nothing_to_undo",
      next: [{ action: "ok", label: L("Nothing to do", "कुछ करना नहीं है") }],
    },
  ],
  [/^Nothing to change/, { code: "nothing_to_change", next: [SAY_AGAIN] }],
  [
    /can't be made by voice yet/,
    {
      code: "not_by_voice",
      next: [{ action: "ok", label: L("Open the job and edit it by tap", "जॉब खोलकर टैप से बदलिए") }],
    },
  ],
  [
    /^Not available yet|^No answer for that yet|doesn't work yet/,
    {
      code: "not_available",
      next: [
        {
          action: "ok",
          label: L("Ask about earnings, spending or pending money", "कमाई, खर्च या बाकी पैसे पूछिए"),
        },
      ],
    },
  ],
  [
    /^This cost request is already answered/,
    {
      code: "already_answered",
      next: [{ action: "ok", label: L("Nothing more to do", "कुछ करना नहीं है") }],
    },
  ],
  [
    /^Not sent back/,
    {
      code: "reason_needed",
      next: [
        {
          action: "say",
          label: L("Say why", "वजह बोलिए"),
          hint: L(
            "Customer ne mana kar diya / amount galat hai / zaroorat nahi",
            "ग्राहक ने मना कर दिया / रकम गलत है / ज़रूरत नहीं",
          ),
        },
      ],
    },
  ],
  [
    /^Nothing to decide here/,
    {
      code: "nothing_to_decide",
      next: [{ action: "ok", label: L("Nothing waits for you", "आपके लिए कुछ बाकी नहीं") }],
    },
  ],
  [/^Not saved\./, { code: "timed_out", next: [SAY_AGAIN] }],
];

const WARNINGS: [RegExp, string][] = [
  [/Amount not understood/, "amount_unclear"],
  [/Two amounts heard/, "two_amounts"],
];

const jobLabel = (j: JobSummary): Line => ({
  en: `Job ${j.number}${j.customer ? ` · ${j.customer}` : ""}${j.vehicle ? ` · ${j.vehicle}` : ""}`,
  hi: `जॉब ${j.number}${j.customer_hi ? ` · ${j.customer_hi}` : ""}${j.vehicle_hi ? ` · ${j.vehicle_hi}` : ""}`,
});

const moneyOf = (j: JobSummary) => ({
  total: j.total,
  paid: j.paid,
  advance: j.advance,
  due_amount: j.due_amount,
  payment: j.payment,
});

const WAS_SAID_OPTIONAL: Line = L(
  "Say more for this job, no name needed",
  "इसी जॉब के बारे में और बोलिए, नाम नहीं चाहिए",
);

/** The receipt of a response. `items` are the job's line items (read by the caller for a saved card). */
export function receiptOf(res: SayResponse, items: Receipt["items"] = []): Receipt | undefined {
  const card = res.card;
  if (!card) return undefined;
  const what: Line = res.reply ?? L("", "");
  const base: Receipt = {
    status: "done",
    ok: true,
    saved: false,
    what,
    changes: [],
    created: [],
    updated: [],
    removed: [],
    reason: null,
    warnings: [],
    next: [],
    job: null,
    items: [],
    money: null,
  };

  if (card.kind === "saved") {
    const j = card.job;
    const label = jobLabel(j);
    const changes = card.changes.map((c) => ({
      field: c.field,
      label: FIELD_LABEL[c.field] ?? L(c.field, c.field),
      from: c.field === "amount" ? card.old_amount : null,
      to: c.value,
    }));
    const warnings = WARNINGS.filter(([re]) => re.test(what.en)).map(([, code]) => ({
      code,
      text:
        code === "amount_unclear"
          ? L(
              "The amount was not clear, so none was saved.",
              "रकम साफ़ नहीं थी, इसलिए रकम सेव नहीं हुई।",
            )
          : L("Two amounts were said; the first was kept.", "दो रकम सुनीं; पहली रखी।"),
    }));
    const next: NextAction[] = [];
    if (card.can_undo) next.push({ action: "undo", label: L("Undo this", "यह हटाइए") });
    for (const w of warnings)
      next.push(
        w.code === "amount_unclear"
          ? {
              action: "say",
              label: L("Say the amount again", "रकम दोबारा बोलिए"),
              hint: L("1500 rupaye", "1500 रुपये"),
            }
          : {
              action: "say",
              label: L("To change it, say the right amount", "बदलना हो तो सही रकम बोलिए"),
              hint: L("Nahi, 700", "नहीं, 700"),
            },
      );
    if (j.payment !== "received" && j.total > 0 && j.due_amount > 0)
      next.push({
        action: "say",
        label: L(
          `₹${j.due_amount} is due: say when it is received`,
          `₹${j.due_amount} बाकी है: मिलने पर बोलिए`,
        ),
        hint: L(`${j.due_amount} rupaye liye`, `${j.due_amount} रुपये लिए`),
      });
    next.push({
      action: "say",
      label: WAS_SAID_OPTIONAL,
      hint: L("Brake pad lagaye, 1500", "ब्रेक पैड लगाए, 1500"),
    });
    next.push({ action: "open_job", label: label, job_id: j.id });
    return {
      ...base,
      status: "saved",
      saved: true,
      changes,
      created: [
        ...(card.is_new ? [{ type: "job" as const, id: j.id, label }] : []),
        ...(items.length > 0
          ? [
              {
                type: "items" as const,
                id: null,
                label: L(`${items.length} priced tasks`, `${items.length} काम कीमत के साथ`),
              },
            ]
          : []),
        ...(card.changes.some((c) => c.field === "amount_kind" && c.value === "payment")
          ? [{ type: "payment" as const, id: null, label: L("A payment note", "पेमेंट नोट") }]
          : []),
      ],
      updated: card.is_new ? [] : [{ type: "job", id: j.id, label }],
      warnings,
      next,
      job: j,
      items,
      money: moneyOf(j),
    };
  }

  if (card.kind === "answer") {
    const next: NextAction[] = [];
    for (const r of card.list.slice(0, 5))
      if (r.job_id !== null)
        next.push({ action: "open_job", label: L(r.title, r.title), job_id: r.job_id });
    return { ...base, status: "answered", next };
  }

  if (card.kind === "question") {
    return {
      ...base,
      status: "needs_input",
      ok: null,
      next: card.choices.map((c) => ({
        action: "choose" as const,
        label: L(c.title_t?.en ?? c.title, c.title_t?.hi ?? c.title),
        text: c.text,
        ...(c.job_id !== undefined && { job_id: c.job_id }),
        ...(c.create !== undefined && { create: c.create }),
      })),
    };
  }

  if (card.kind === "open_chat") {
    return {
      ...base,
      status: "answered",
      next: [{ action: "open_chat", label: L("See the answer", "जवाब देखिए"), text: card.text }],
    };
  }

  if (card.kind === "done") {
    const next: NextAction[] = [];
    if (card.can_undo) next.push({ action: "undo", label: L("Undo this", "यह हटाइए") });
    const jobs = card.jobs ?? [];
    return {
      ...base,
      status: "done",
      updated: jobs.map((j) => ({ type: "job" as const, id: j.id, label: jobLabel(j) })),
      removed: res.intent === "undo" ? [{ type: "update", id: null, label: what }] : [],
      next,
    };
  }

  // error
  const hit = REASONS.find(([re]) => re.test(what.en))?.[1];
  const next = [...(hit?.next ?? [SAY_AGAIN, TYPE])];
  if (card.retry && !next.some((n) => n.action === "retry"))
    next.unshift({ action: "retry", label: L("Try again", "फिर कोशिश कीजिए") });
  return {
    ...base,
    status: "failed",
    ok: false,
    reason: { code: hit?.code ?? "failed", text: what },
    next,
  };
}

/** The same receipt for a sentence that is read back and not yet saved: nothing is written, commit or cancel. */
export function heldReceipt(r: Receipt, heldId: string): Receipt {
  return {
    ...r,
    status: "held",
    saved: false,
    what: r.what,
    next: [
      { action: "commit", label: L("Save it", "सेव कीजिए"), held_id: heldId },
      { action: "cancel", label: L("Cancel", "रहने दीजिए"), held_id: heldId },
      ...r.next.filter((n) => n.action === "say"),
    ],
  };
}

/** The sentence as heard, with the parts the app should mark so a wrong amount or name is caught at a glance: each
 * amount (with its value), each phone number, and the customer's name when it was said. Null without a transcript. */
export function heardOf(transcript: string | null, card: SayResponse["card"]): Heard | null {
  if (!transcript) return null;
  const { tokens } = tokenize(transcript);
  const spans: Heard["spans"] = [];
  const phones = phoneSpans(
    tokens,
    transcript,
    /(phone|number|नंबर|नम्बर|mobile|मोबाइल)/i.test(transcript),
  );
  const inPhone = (i: number) => phones.some((p) => i >= p.start && i < p.end);
  for (const p of phones) {
    const a = tokens[p.start];
    const b = tokens[p.end - 1];
    if (a && b) spans.push({ start: a.start, end: b.end, kind: "phone" });
  }
  for (const n of findNumbers(tokens)) {
    if (inPhone(n.start)) continue;
    const a = tokens[n.start];
    const b = tokens[n.end - 1];
    if (!a || !b) continue;
    // not money: a time or a count ("3 din", "10 baje"), a job number ("job 142"), the digits of a number plate
    const next = tokens[n.end]?.norm ?? "";
    const prev = tokens[n.start - 1]?.norm ?? "";
    const plate = n.end - n.start === 1 && /^\d{4}$/.test(a.norm) && /^[a-z]{1,2}$/.test(prev);
    if (!n.hasCurrencyMark && (NOT_MONEY_AFTER.has(next) || NOT_MONEY_BEFORE.has(prev) || plate))
      continue;
    spans.push({ start: a.start, end: b.end, kind: "money", value: n.value });
  }
  const lower = transcript.toLowerCase();
  const named = (said: string | null | undefined) => {
    const bare = (said ?? "").replace(/\s+(ji|जी)$/i, "").trim();
    if (!bare) return false;
    const at = lower.indexOf(bare.toLowerCase());
    if (at < 0) return false;
    const letter = /[\p{L}\p{M}]/u;
    if (letter.test(transcript[at - 1] ?? "") || letter.test(transcript[at + bare.length] ?? ""))
      return false;
    spans.push({ start: at, end: at + bare.length, kind: "name" });
    return true;
  };
  if (card?.kind === "saved" && !named(card.job.customer)) named(card.job.customer_hi);
  return { text: transcript, spans: spans.sort((x, y) => x.start - y.start) };
}
const NOT_MONEY_AFTER = new Set(
  "din dino ghante ghanta minute min mins hafte hafta mahine mahina saal baje o'clock am pm days day hours hour weeks week दिन घंटे घंटा मिनट हफ्ते महीने साल बजे नंबर".split(
    " ",
  ),
);
const NOT_MONEY_BEFORE = new Set([
  "job",
  "jobs",
  "no",
  "number",
  "नंबर",
  "जॉब",
  "sector",
  "block",
  "phase",
  "gali",
  "सेक्टर",
]);

/** Which half of a two-script reply suits the speaker: Devanagari in the sentence is "hi", anything else "en"; null
 * when nothing was said (the app keeps its own setting). */
export function replyLangOf(transcript: string | null): "hi" | "en" | null {
  if (!transcript?.trim()) return null;
  const deva = (transcript.match(/[ऀ-ॿ]/g) ?? []).length;
  const latin = (transcript.match(/[A-Za-z]/g) ?? []).length;
  // Kannada, Bengali and Tamil are understood, but replies are written in Hindi and English only: those get English
  const other = (transcript.match(/[ঀ-৿ಀ-೿஀-௿]/g) ?? []).length;
  if (deva === 0 && latin === 0 && other === 0) return null;
  if (other > deva && other > latin) return "en";
  return deva >= latin ? "hi" : "en";
}
