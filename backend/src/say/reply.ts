// One template function per reply number of design 4.5. The model never words a reply.
// Hindi is in Devanagari only, loan words included (जॉब, अपडेट, सेव), as the v2 screens are: no Latin letter
// but the digits and a name that has no Devanagari form. Free text ({what}, {work}, {text}) comes in as its
// Hindi side. Tests compare the English line.
// kn, bn, ta: draft, needs native review. They follow the English line: free text (work, finding) is never put in,
// names stay as stored, money is a parameter. Parts that were not said are left out, with their commas.
import { type Line, REASONS, REPLY_22, REPLY_23 } from "@kaamkosh/shared/strings";
import type { JobStatus } from "@kaamkosh/shared/types";
import { grouped } from "../display.ts";
import { type L3, STATUS_3, STOP, type Tri, tri } from "./lang3.ts";

export { REPLY_22, REPLY_23 };

const STATUS_HI: Record<JobStatus, string> = {
  new: "नया",
  in_progress: "काम चालू",
  waiting_parts: "पार्ट्स का इंतज़ार",
  completed: "पूरा",
};
const STATUS_EN: Record<JobStatus, string> = {
  new: "new",
  in_progress: "in progress",
  waiting_parts: "waiting for parts",
  completed: "completed",
};

const rec = (kn: string, bn: string, ta: string): Tri => ({ kn, bn, ta });
const FIELDS_3 = {
  finding: rec("ದೋಷ", "সমস্যা", "கோளாறு"),
  work: rec("ಮಾಡಿದ ಕೆಲಸ", "করা কাজ", "செய்த வேலை"),
  need: rec("ಬೇಕಾದದ್ದು", "দরকার", "தேவை"),
};
const KIND_3: Record<"charged" | "estimate" | "total", Tri> = {
  charged: rec("ಚಾರ್ಜ್", "চার্জ", "கட்டணம்"),
  estimate: rec("ಅಂದಾಜು", "আন্দাজ", "மதிப்பீடு"),
  total: rec("ಒಟ್ಟು", "মোট", "மொத்தம்"),
};
const PAY_3: Record<"received" | "pending", Tri> = {
  received: rec("ಬಂದಿದೆ", "পাওয়া গেছে", "வந்தது"),
  pending: rec("ಬಾಕಿ", "বাকি", "பாக்கி"),
};
const PAYMENT_3 = rec("ಪಾವತಿ", "পেমেন্ট", "பேமெண்ட்");
const PAYNOTE_3 = rec("ಪಾವತಿ ಟಿಪ್ಪಣಿ", "পেমেন্ট নোট", "பேமெண்ட் குறிப்பு");
const PARTSCOST_3 = rec("ಪಾರ್ಟ್ಸ್ ಖರ್ಚು", "পার্টসের খরচ", "பார்ட்ஸ் செலவு");
const LABOUR_3 = rec("ಕೂಲಿ", "মজুরি", "கூலி");
const SAVED_3 = rec("ಸೇವ್ ಆಯಿತು", "সেভ হয়েছে", "சேவ் ஆனது");
const NEWJOB_3 = rec("ಹೊಸ job", "নতুন job", "புதிய job");
const ADDED_3 = rec(" ಗೆ ಸೇರಿಸಲಾಗಿದೆ", "-এ যোগ করা হয়েছে", "-இல் சேர்க்கப்பட்டது");

/** The money of a save in kn, bn, ta: the English line's parts, in words of that language. */
function money3(f: SaveFacts, l: L3): string[] {
  const m = `₹${f.amount === null ? "" : grouped(f.amount)}`;
  const priced =
    f.amount === null
      ? f.payment
        ? [`${PAYMENT_3[l]} ${PAY_3[f.payment][l]}`]
        : []
      : f.kind === "payment"
        ? [PAYNOTE_3[l], join([m, f.payment && PAY_3[f.payment][l]], " ")]
        : [
            join([m, f.kind && KIND_3[f.kind][l]], " "),
            ...(f.payment ? [PAY_3[f.payment][l]] : []),
          ];
  const word = (f.labour ? LABOUR_3 : PARTSCOST_3)[l];
  return [...priced, ...(f.cost != null ? [`${word} ₹${grouped(f.cost)}`] : [])];
}
const fields3 = (f: SaveFacts, l: L3): string[] =>
  [
    f.diagnosis && FIELDS_3.finding[l],
    f.work && FIELDS_3.work[l],
    f.needs && FIELDS_3.need[l],
  ].filter((x): x is string => typeof x === "string");

export type SaveFacts = {
  customer: string | null;
  customerSpoken?: string | null;
  vehicle?: string | null;
  vehicleSpoken?: string | null;
  jobNumber?: number | null;
  /** A job made from this update: reply 1 starts with "New job n." (P1) */
  newJob?: boolean;
  diagnosis: string | null;
  work: string | null;
  needs: string | null;
  amount: number | null;
  kind: "charged" | "estimate" | "total" | "payment" | null;
  payment: "received" | "pending" | null;
  status: JobStatus | null;
  /** P1 item 10: a parts cost, read after the money: "सामान 250 रुपये". */
  cost?: number | null;
  /** The cost said was the speaker's labour ("labour 500"), not parts: read back as labour. */
  labour?: boolean;
};

const join = (parts: (string | null | false | undefined)[], sep = ", "): string =>
  parts.filter((p): p is string => typeof p === "string" && p !== "").join(sep);

/** "1 job", "2 jobs": an English count line. */
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
const spokenOr = (name: string | null | undefined, spoken: string | null | undefined) =>
  spoken ?? name ?? null;

function moneyHi(f: SaveFacts): string | null {
  const cost = f.cost != null ? `${f.labour ? "मज़दूरी" : "सामान"} ${grouped(f.cost)} रुपये` : null;
  return join([priceHi(f), cost]) || null;
}

function priceHi(f: SaveFacts): string | null {
  const pay = f.payment === "received" ? "मिले" : f.payment === "pending" ? "बाकी" : null;
  if (f.amount === null) return pay ? `पैसे ${pay}` : null;
  const base =
    f.kind === "estimate"
      ? `खर्चा ${grouped(f.amount)} रुपये`
      : f.kind === "total"
        ? `कुल ${grouped(f.amount)} रुपये`
        : `${grouped(f.amount)} रुपये`;
  return join([base, pay], " ");
}

function moneyEn(f: SaveFacts): string[] {
  const word = f.labour ? "labour" : "parts cost";
  return [...priceEn(f), ...(f.cost != null ? [`₹${grouped(f.cost)} ${word}`] : [])];
}

function priceEn(f: SaveFacts): string[] {
  if (f.amount === null) return f.payment ? [`payment ${f.payment}`] : [];
  if (f.kind === "payment")
    return ["payment note", join([`₹${grouped(f.amount)}`, f.payment], " ")];
  return [join([`₹${grouped(f.amount)}`, f.kind], " "), ...(f.payment ? [f.payment] : [])];
}

function fieldsEn(f: SaveFacts): string[] {
  return [f.diagnosis && "finding", f.work && "work done", f.needs && "need"].filter(
    (x): x is string => typeof x === "string",
  );
}

/** {what}: the work done, else the finding. A need, if one was said, follows it. */
const whatHi = (f: SaveFacts): string | null => join([f.work ?? f.diagnosis, f.needs]) || null;

/** Reply 1: an update saved on a job in a shop. */
export function r1(f: SaveFacts): Line {
  const who =
    join([spokenOr(f.customer, f.customerSpoken), spokenOr(f.vehicle, f.vehicleSpoken)]) ||
    (f.jobNumber ? `जॉब ${f.jobNumber}` : "");
  const body = join([whatHi(f), moneyHi(f), f.status && STATUS_HI[f.status]]);
  const hi = join(
    [
      f.newJob && f.jobNumber ? `नया जॉब ${f.jobNumber}।` : null,
      `${who ? `${who}: ` : ""}${body}। सेव हो गया।`,
    ],
    " ",
  );

  const enWho = join([f.customer, f.vehicle]);
  const enBody = join([...fieldsEn(f), ...moneyEn(f), f.status && STATUS_EN[f.status]]);
  const enHead = `Saved on job${f.jobNumber ? ` ${f.jobNumber}` : ""}${enWho ? ` (${enWho})` : ""}`;
  const en = join(
    [
      f.newJob && f.jobNumber ? `New job ${f.jobNumber}.` : null,
      `${enHead}${enBody ? `: ${enBody}` : ""}.`,
    ],
    " ",
  );
  const t3 = tri((l) => {
    const head = join([f.jobNumber ? `job ${f.jobNumber}` : "job", enWho && `(${enWho})`], " ");
    const b3 = join([...fields3(f, l), ...money3(f, l), f.status && STATUS_3[f.status][l]]);
    return join(
      [
        f.newJob && f.jobNumber ? `${NEWJOB_3[l]} ${f.jobNumber}${STOP[l]}` : null,
        `${head}${b3 ? `: ${b3}` : ""}${STOP[l]} ${SAVED_3[l]}${STOP[l]}`,
      ],
      " ",
    );
  });
  return { hi, en, ...t3 };
}

/** Reply 2: a job saved for a solo worker. */
export function r2(f: SaveFacts): Line {
  const who = spokenOr(f.customer, f.customerSpoken) ?? "काम";
  const hi = `${who}: ${join([whatHi(f), moneyHi(f)])}। सेव हो गया।`;
  const enBody = join([...fieldsEn(f), ...moneyEn(f)]);
  const en = `Saved${f.customer ? ` for ${f.customer}` : ""}${enBody ? `: ${enBody}` : ""}.`;
  const t3 = tri((l) => {
    const b3 = join([...fields3(f, l), ...money3(f, l)]);
    return `${f.customer ? `${f.customer}: ` : ""}${b3 ? `${b3}${STOP[l]} ` : ""}${SAVED_3[l]}${STOP[l]}`;
  });
  return { hi, en, ...t3 };
}

/** Reply 2 for a sentence that went onto the customer's job of today instead of a new one (solo). */
export function rAdd(f: SaveFacts): Line {
  const who = spokenOr(f.customer, f.customerSpoken) ?? "";
  const n = f.jobNumber ?? "";
  const hiBody = join([whatHi(f), moneyHi(f)]);
  const enBody = join([...fieldsEn(f), ...moneyEn(f)]);
  const t3 = tri((l) => {
    const b3 = join([...fields3(f, l), ...money3(f, l)]);
    const head = join([`job ${n}`, f.customer && `(${f.customer})`], " ");
    return `${head}${ADDED_3[l]}${b3 ? `: ${b3}` : ""}${STOP[l]} ${SAVED_3[l]}${STOP[l]}`;
  });
  return {
    hi: `जॉब ${n}${who ? ` (${who})` : ""} में जोड़ दिया${hiBody ? `: ${hiBody}` : ""}। सेव हो गया।`,
    en: `Added to job ${n}${f.customer ? ` (${f.customer})` : ""}${enBody ? `: ${enBody}` : ""}.`,
    ...t3,
  };
}

/** The same line read back before it is saved: "Adding to today's job 140 ...". Other lines pass unchanged. */
export function addedReadBack<T extends Partial<Line>>(line: T): T {
  if (!line.en?.startsWith("Added to job ")) return line;
  const out = { ...line };
  out.en = line.en.replace("Added to job ", "Adding to today's job ");
  if (out.hi) out.hi = out.hi.replace(/^जॉब /u, "आज के जॉब ").replace(" में जोड़ दिया", " में जोड़ रहे हैं");
  if (out.kn) out.kn = `ಇಂದಿನ ${out.kn}`.replace(ADDED_3.kn, " ಗೆ ಸೇರಿಸಲಾಗುತ್ತಿದೆ");
  if (out.bn) out.bn = `আজকের ${out.bn}`.replace(ADDED_3.bn, "-এ যোগ করা হচ্ছে");
  if (out.ta) out.ta = `இன்றைய ${out.ta}`.replace(ADDED_3.ta, "-இல் சேர்க்கப்படுகிறது");
  return out;
}

/** The note when today's job of the customer was confirmed by the manager, so this became a new job. */
export const addedConfirmed = (n: number): Line => ({
  hi: `आज का जॉब ${n} मैनेजर पक्का कर चुके हैं, इसलिए यह नया जॉब बना।`,
  en: `Today's job ${n} is already confirmed, so this is a new job.`,
  kn: `ಇಂದಿನ job ${n} ಈಗಾಗಲೇ ದೃಢೀಕರಿಸಲಾಗಿದೆ, ಆದ್ದರಿಂದ ಇದು ಹೊಸ job.`,
  bn: `আজকের job ${n} আগেই নিশ্চিত করা হয়েছে, তাই এটা নতুন job।`,
  ta: `இன்றைய job ${n} ஏற்கனவே உறுதி செய்யப்பட்டது, அதனால் இது புதிய job.`,
});

export const r3 = (total: number): Line => ({
  hi: `कुल ${grouped(total)} रुपये।`,
  en: `Job total ₹${grouped(total)}.`,
  kn: `job ಒಟ್ಟು ₹${grouped(total)}.`,
  bn: `job-এর মোট ₹${grouped(total)}।`,
  ta: `job மொத்தம் ₹${grouped(total)}.`,
});
export const r4 = (): Line => ({
  hi: "रकम समझ नहीं आई, दोबारा बोलिए।",
  en: "Amount not understood. Say it again.",
  kn: "ಮೊತ್ತ ಅರ್ಥವಾಗಲಿಲ್ಲ, ಮತ್ತೆ ಹೇಳಿ.",
  bn: "অঙ্কটা বুঝতে পারিনি, আবার বলুন।",
  ta: "தொகை புரியவில்லை, மீண்டும் சொல்லுங்கள்.",
});
export const r5 = (first: number): Line => ({
  hi: `दो रकम सुनीं, ${first} रखी।`,
  en: `Two amounts heard. Kept ₹${grouped(first)}.`,
  kn: `ಎರಡು ಮೊತ್ತ ಕೇಳಿಸಿತು, ₹${grouped(first)} ಇಟ್ಟಿದ್ದೇನೆ.`,
  bn: `দুটো টাকার অঙ্ক শুনলাম, ₹${grouped(first)} রাখলাম।`,
  ta: `இரண்டு தொகை கேட்டது, ₹${grouped(first)} வைத்தேன்.`,
});

/** Reply 6: history of the active job. `status` may also be "new". `earlier` counts earlier visits. */
export function r6(
  author: string,
  text: string,
  status: JobStatus,
  earlier: number,
  authorHi: string = author,
): Line {
  return {
    hi: join(
      [
        `${authorHi} ने बताया: ${text}। अभी: ${STATUS_HI[status]}।`,
        earlier > 0 ? `पहले ${earlier} बार आई थी।` : null,
      ],
      " ",
    ),
    en: join(
      [
        `${author} reported this. Status: ${STATUS_EN[status]}.`,
        earlier > 0 ? `${count(earlier, "earlier visit")}.` : null,
      ],
      " ",
    ),
    ...tri((l) =>
      join(
        [
          {
            kn: `${author} ಹೇಳಿದ್ದಾರೆ. ಈಗಿನ ಸ್ಥಿತಿ: ${STATUS_3[status][l]}.`,
            bn: `${author} জানিয়েছেন। এখন: ${STATUS_3[status][l]}।`,
            ta: `${author} சொன்னார். இப்போது: ${STATUS_3[status][l]}.`,
          }[l],
          earlier > 0
            ? {
                kn: `ಹಿಂದೆ ${earlier} ಬಾರಿ ಬಂದಿತ್ತು.`,
                bn: `আগে ${earlier} বার এসেছিল।`,
                ta: `முன்பு ${earlier} முறை வந்தது.`,
              }[l]
            : null,
        ],
        " ",
      ),
    ),
  };
}

export const r7 = (k: number, work: string | null): Line => ({
  hi: work ? `${k} बार आई थी, पिछली बार ${work}।` : `${k} बार आई थी।`,
  en: `${count(k, "earlier visit")}. The last one is read out.`,
  kn: `ಹಿಂದೆ ${k} ಬಾರಿ ಬಂದಿತ್ತು. ಕೊನೆಯದನ್ನು ಓದುತ್ತಿದ್ದೇನೆ.`,
  bn: `আগে ${k} বার এসেছিল। শেষবারেরটা পড়ে শোনাচ্ছি।`,
  ta: `முன்பு ${k} முறை வந்தது. கடைசியை படிக்கிறேன்.`,
});
export const r8 = (k: number, work: string | null): Line => ({
  hi: work ? `${k} बार गए थे, पिछली बार ${work}।` : `${k} बार गए थे।`,
  en: `${count(k, "earlier job")}. The last one is read out.`,
  kn: `ಹಿಂದೆ ${k} job ಆಗಿದೆ. ಕೊನೆಯದನ್ನು ಓದುತ್ತಿದ್ದೇನೆ.`,
  bn: `আগে ${k}টা job হয়েছে। শেষবারেরটা পড়ে শোনাচ্ছি।`,
  ta: `முன்பு ${k} job இருந்தது. கடைசியை படிக்கிறேன்.`,
});
export const r9 = (): Line => ({
  hi: "पहली बार है, कोई पुराना काम नहीं मिला।",
  en: "First visit. No earlier work found.",
  kn: "ಮೊದಲ ಬಾರಿ, ಹಳೆಯ ಕೆಲಸ ಸಿಗಲಿಲ್ಲ.",
  bn: "প্রথমবার, আগের কোনো কাজ পাওয়া যায়নি।",
  ta: "முதல் முறை, பழைய வேலை எதுவும் கிடைக்கவில்லை.",
});
export const r10 = (): Line => ({
  hi: "इस नाम का कोई काम नहीं मिला।",
  en: "No work found under that name.",
  kn: "ಆ ಹೆಸರಿನ ಕೆಲಸ ಸಿಗಲಿಲ್ಲ.",
  bn: "ওই নামে কোনো কাজ পাওয়া যায়নি।",
  ta: "அந்த பெயரில் வேலை எதுவும் கிடைக்கவில்லை.",
});
export const r11 = (): Line => ({
  hi: "किसका? नाम बोलिए।",
  en: "Whose? Say the name.",
  kn: "ಯಾರದು? ಹೆಸರು ಹೇಳಿ.",
  bn: "কার? নাম বলুন।",
  ta: "யாருடையது? பெயரைச் சொல்லுங்கள்.",
});
/** Reply 12 in its two parts, drawn apart on D1: the title, then the line. */
export const r12Parts = (n: number): { title: Line; line: Line } => ({
  title: {
    hi: `${n} जॉब मिले`,
    en: `${count(n, "job")} ${n === 1 ? "matches" : "match"}`,
    kn: `${n} job ಸಿಕ್ಕಿದೆ`,
    bn: `${n}টা job পাওয়া গেছে`,
    ta: `${n} job கிடைத்தது`,
  },
  line: {
    hi: "जॉब खोलकर बोलिए।",
    en: "Open one and say it again.",
    kn: "ಒಂದು job ತೆರೆದು ಮತ್ತೆ ಹೇಳಿ.",
    bn: "একটা job খুলে আবার বলুন।",
    ta: "ஒரு job-ஐ திறந்து மீண்டும் சொல்லுங்கள்.",
  },
});
export const r12 = (n: number): Line => {
  const { title, line } = r12Parts(n);
  return {
    hi: `${title.hi}। ${line.hi}`,
    en: `${title.en}. ${line.en}`,
    ...tri((l) => `${title[l]}${STOP[l]} ${line[l]}`),
  };
};
export const r13 = (): Line => ({
  hi: "इस नाम का खुला जॉब नहीं मिला।",
  en: "No open job by that name.",
  kn: "ಆ ಹೆಸರಿನ ತೆರೆದ job ಇಲ್ಲ.",
  bn: "ওই নামে কোনো খোলা job নেই।",
  ta: "அந்த பெயரில் திறந்த job இல்லை.",
});
export const r14 = (): Line => ({
  hi: "कौन सा जॉब? जॉब खोलकर बोलिए, या नाम बोलिए।",
  en: "Which job? Open one, or say the customer's name.",
  kn: "ಯಾವ job? ಒಂದು job ತೆರೆಯಿರಿ, ಅಥವಾ ಗ್ರಾಹಕರ ಹೆಸರು ಹೇಳಿ.",
  bn: "কোন job? একটা job খুলুন, অথবা কাস্টমারের নাম বলুন।",
  ta: "எந்த job? ஒரு job-ஐ திறக்கவும், அல்லது வாடிக்கையாளர் பெயரைச் சொல்லுங்கள்.",
});

const CHANGE_HI = {
  update: "अपडेट",
  "naya job": "नया जॉब",
  badlav: "बदलाव",
  confirm: "पक्का",
} as const;
export type ChangeKind = keyof typeof CHANGE_HI;

/** Reply 15: undo done. */
export function r15(customer: string | null, spoken: string | null, change: ChangeKind): Line {
  const who = spokenOr(customer, spoken);
  return {
    hi: `${who ? `${who}: ` : ""}${CHANGE_HI[change]} हटा दिया।`,
    en: `Removed the last change${customer ? ` on ${customer}` : ""}.`,
    kn: `${customer ? `${customer}: ` : ""}ಕೊನೆಯ ಬದಲಾವಣೆ ತೆಗೆದಿದೆ.`,
    bn: `${customer ? `${customer}: ` : ""}শেষ বদলটা সরিয়ে দিয়েছি।`,
    ta: `${customer ? `${customer}: ` : ""}கடைசி மாற்றம் நீக்கப்பட்டது.`,
  };
}
export const r16 = (): Line => ({
  hi: "हटाने को कुछ नहीं है।",
  en: "Nothing to remove.",
  kn: "ತೆಗೆಯಲು ಏನೂ ಇಲ್ಲ.",
  bn: "সরানোর মতো কিছু নেই।",
  ta: "நீக்க எதுவும் இல்லை.",
});
export const r17 = (customer: string | null, spoken: string | null): Line => ({
  hi: `${spokenOr(customer, spoken) ?? "इस"} के जॉब में बाद में बदलाव हुआ है, नया अपडेट बोलिए।`,
  en: "That job changed since. Say a new update.",
  kn: "ಆ job ನಂತರ ಬದಲಾಗಿದೆ, ಹೊಸ ಅಪ್ಡೇಟ್ ಹೇಳಿ.",
  bn: "ওই job-এ তারপর বদল হয়েছে, নতুন আপডেট বলুন।",
  ta: "அந்த job பிறகு மாறியுள்ளது, புதிய அப்டேட் சொல்லுங்கள்.",
});
export const r19 = (): Line => ({
  hi: "समझ नहीं आया, दोबारा बोलिए।",
  en: "Not understood. Nothing was saved.",
  kn: "ಅರ್ಥವಾಗಲಿಲ್ಲ, ಏನೂ ಸೇವ್ ಆಗಿಲ್ಲ.",
  bn: "বুঝতে পারিনি, কিছু সেভ হয়নি।",
  ta: "புரியவில்லை, எதுவும் சேவ் ஆகவில்லை.",
});
export const r20 = (): Line => ({
  hi: "आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए।",
  en: "Nothing heard. Hold the phone closer.",
  kn: "ಧ್ವನಿ ಕೇಳಿಸಲಿಲ್ಲ, ಫೋನ್ ಬಾಯಿಯ ಹತ್ತಿರ ತಂದು ಹೇಳಿ.",
  bn: "আওয়াজ আসেনি, ফোন মুখের কাছে এনে বলুন।",
  ta: "சத்தம் கேட்கவில்லை, போனை வாய் அருகில் வைத்துச் சொல்லுங்கள்.",
});
export const r21 = (): Line => ({
  hi: "यह अभी नहीं आता।",
  en: "Not available yet.",
  kn: "ಇದು ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ.",
  bn: "এটা এখনো হয় না।",
  ta: "இது இன்னும் கிடைக்கவில்லை.",
});

// ---------------------------------------------------------------- P1 item 1: new job and the questions

export const r24 = (n: number, customer: string | null, spoken: string | null): Line => {
  const who = spokenOr(customer, spoken);
  return {
    hi: who ? `${who} का नया जॉब बन गया, नंबर ${n}।` : `नया जॉब बन गया, नंबर ${n}।`,
    en: `New job ${n}${customer ? ` for ${customer}` : ""}.`,
    kn: `ಹೊಸ job ${n}${customer ? ` (${customer})` : ""}.`,
    bn: `নতুন job ${n}${customer ? ` (${customer})` : ""}।`,
    ta: `புதிய job ${n}${customer ? ` (${customer})` : ""}.`,
  };
};

type Named = {
  customer: string | null;
  customerSpoken?: string | null;
  vehicle: string | null;
  vehicleSpoken?: string | null;
};
/** "{customer} की {vehicle}", or the one that is known. */
const whoseHi = (f: Named) =>
  join([spokenOr(f.customer, f.customerSpoken), spokenOr(f.vehicle, f.vehicleSpoken)], " की ");
/** "Verma ji's Activa", or the one that is known. */
const whoseEn = (f: Named) =>
  f.customer && f.vehicle
    ? `${f.customer}'s ${f.vehicle}`
    : (f.customer ?? (f.vehicle ? `the ${f.vehicle}` : "this vehicle"));

/** "Verma ji Activa", or the one that is known, for kn, bn, ta: names as stored. */
const whose3 = (f: Named): Tri => {
  const w = join([f.customer, f.vehicle], " ");
  return w ? { kn: w, bn: w, ta: w } : rec("ಈ ವಾಹನ", "এই গাড়ি", "இந்த வாகனம்");
};

export const r25 = (f: Named): Line => ({
  hi: `${whoseHi(f) || "इस"} का खुला जॉब नहीं है। नया जॉब बनाऊँ?`,
  en: `No open job for ${whoseEn(f)}. Start a new one?`,
  kn: `${whose3(f).kn} ಗೆ ತೆರೆದ job ಇಲ್ಲ. ಹೊಸದು ಮಾಡಲೇ?`,
  bn: `${whose3(f).bn}: খোলা job নেই। নতুন বানাব?`,
  ta: `${whose3(f).ta}: திறந்த job இல்லை. புதியது உருவாக்கவா?`,
});
/** A new job with work done but no bill said: nothing saved, the amount is asked for (the next figure completes it). */
export const askAmount = (): Line => ({
  hi: "कितने पैसे लिए? रकम बोलिए।",
  en: "How much for this work? Say the amount.",
  kn: "ಈ ಕೆಲಸಕ್ಕೆ ಎಷ್ಟು? ಮೊತ್ತ ಹೇಳಿ.",
  bn: "এই কাজের কত টাকা? অঙ্কটা বলুন।",
  ta: "இந்த வேலைக்கு எவ்வளவு? தொகையைச் சொல்லுங்கள்.",
});
/** Two figures said side by side with no money word ("500 600"): nothing saved, the bill is asked for. */
export const askWhichAmount = (): Line => ({
  hi: "दो रकम सुनीं। बिल कितना है? बोलिए।",
  en: "Two amounts heard: which is the bill? Say it.",
  kn: "ಎರಡು ಮೊತ್ತ ಕೇಳಿಸಿತು: ಬಿಲ್ ಯಾವುದು? ಹೇಳಿ.",
  bn: "দুটো অঙ্ক শুনলাম: বিল কোনটা? বলুন।",
  ta: "இரண்டு தொகை கேட்டது: பில் எது? சொல்லுங்கள்.",
});
/** Nobody named, soon after a customer's job (focus.ts): asked once, that customer offered as the likely one. */
export const forThem = (f: Named): Line => ({
  hi: `${whoseHi(f) || "इसी"} के लिए?`,
  en: `For ${whoseEn(f)}?`,
  kn: `${whose3(f).kn} ಅವರಿಗಾಗಿ?`,
  bn: `${whose3(f).bn}-এর জন্য?`,
  ta: `${whose3(f).ta}-க்காகவா?`,
});
export const r26 = (customerSaid: string, vehicleSaid: string | null): Line => ({
  hi: `${join([customerSaid, vehicleSaid], " की ")} नहीं मिली। नया जॉब बनाऊँ?`,
  en: `Not found. Start a new job for ${customerSaid}?`,
  kn: `ಸಿಗಲಿಲ್ಲ. ${customerSaid} ಗೆ ಹೊಸ job ಮಾಡಲೇ?`,
  bn: `পাওয়া যায়নি। ${customerSaid}-এর জন্য নতুন job বানাব?`,
  ta: `கிடைக்கவில்லை. ${customerSaid}-க்கு புதிய job உருவாக்கவா?`,
});
export const r27 = (f: Named): Line => ({
  hi: `${whoseHi(f) || "इस"} का जॉब पहले से खुला है। उसी में जोड़ूँ?`,
  en: `A job is already open for ${whoseEn(f)}. Add to it?`,
  kn: `${whose3(f).kn} ಗೆ job ಈಗಾಗಲೇ ತೆರೆದಿದೆ. ಅದಕ್ಕೇ ಸೇರಿಸಲೇ?`,
  bn: `${whose3(f).bn}: job আগে থেকেই খোলা আছে। ওটাতেই যোগ করব?`,
  ta: `${whose3(f).ta}: ஏற்கனவே ஒரு job திறந்துள்ளது. அதிலேயே சேர்க்கவா?`,
});
/** A name said that nearly fits one or two customers the shop has: asked, never saved under either. */
export const didYouMean = (a: string, b: string | null): Line => {
  const pair = (or: string) => (b ? `${a} ${or} ${b}` : a);
  return {
    hi: `क्या आपका मतलब ${pair("या")} से है?`,
    en: `Did you mean ${pair("or")}?`,
    kn: `ನೀವು ${pair("ಅಥವಾ")} ಅಂತ ಹೇಳಿದ್ದೀರಾ?`,
    bn: `আপনি কি ${pair("বা")} বলতে চেয়েছেন?`,
    ta: `${pair("அல்லது")} என்று சொன்னீர்களா?`,
  };
};
/** A job with no customer named, or a name that was not heard: nothing is saved until the name is said. */
export const whoFor = (): Line => ({
  hi: "यह जॉब किसका है? नाम बोलिए।",
  en: "Who is this job for? Say the name.",
  kn: "ಈ job ಯಾರದು? ಹೆಸರು ಹೇಳಿ.",
  bn: "এই job কার? নাম বলুন।",
  ta: "இந்த job யாருடையது? பெயரைச் சொல்லுங்கள்.",
});
export const r28 = (): Line => ({
  hi: "कौन सा जॉब?",
  en: "Which job?",
  kn: "ಯಾವ job?",
  bn: "কোন job?",
  ta: "எந்த job?",
});
/** Reply 30 (P1 item 7): a question timed out, or was answered no. `transcript` is its Hindi side. */
export const r30 = (transcript: string): Line => ({
  hi: `सेव नहीं हुआ: ${transcript}`,
  en: "Not saved.",
  kn: "ಸೇವ್ ಆಗಿಲ್ಲ.",
  bn: "সেভ হয়নি।",
  ta: "சேவ் ஆகவில்லை.",
});
// ---------------------------------------------------------------- P1 item 2: correction

const FIELD_HI: Record<string, string> = {
  amount: "रकम",
  parts_cost: "सामान का खर्च",
  received: "मिले पैसे",
  status: "हालत",
  work_done: "काम",
  diagnosis: "खराबी",
  customer: "नाम",
  vehicle: "गाड़ी",
  complaint: "शिकायत",
  phone: "फ़ोन नंबर",
  place: "जगह",
  plate: "नंबर प्लेट",
};
const FIELD_EN: Record<string, string> = {
  received: "received",
  parts_cost: "parts cost",
  work_done: "work done",
  diagnosis: "finding",
  plate: "number plate",
  phone: "phone number",
  place: "place",
};
const FIELD_3: Record<string, Tri> = {
  amount: rec("ಮೊತ್ತ", "অঙ্ক", "தொகை"),
  parts_cost: rec("ಸಾಮಾನು ಖರ್ಚು", "সামানের খরচ", "சாமான் செலவு"),
  received: rec("ಬಂದ ಹಣ", "পাওয়া টাকা", "வந்த பணம்"),
  status: rec("ಸ್ಥಿತಿ", "অবস্থা", "நிலை"),
  work_done: FIELDS_3.work,
  diagnosis: FIELDS_3.finding,
  customer: rec("ಗ್ರಾಹಕ", "কাস্টমার", "வாடிக்கையாளர்"),
  vehicle: rec("ವಾಹನ", "গাড়ি", "வாகனம்"),
  complaint: rec("ದೂರು", "অভিযোগ", "புகார்"),
  phone: rec("ಫೋನ್ ನಂಬರ್", "ফোন নম্বর", "போன் நம்பர்"),
  place: rec("ಸ್ಥಳ", "জায়গা", "இடம்"),
  plate: rec("ನಂಬರ್ ಪ್ಲೇಟ್", "নম্বর প্লেট", "நம்பர் பிளேட்"),
};
const shown = (field: string, v: string | null, en: boolean): string => {
  if (v === null || v === "") return "-";
  if (field === "status" && v in STATUS_EN) return (en ? STATUS_EN : STATUS_HI)[v as JobStatus];
  return (field === "amount" || field === "parts_cost" || field === "received") && en
    ? `₹${grouped(Number(v))}`
    : v;
};

/** Reply 31: a field changed, by voice or by typing. Reply 31's template is the amount's; other fields read alike. */
export function r31(
  f: Named & { jobNumber: number },
  field: string,
  old: string | null,
  now: string,
  /** false for a technician: an amount changed is said without either figure (en and hi only; the rest fall back). */
  money = true,
): Line {
  const whoHi = join([
    spokenOr(f.customer, f.customerSpoken),
    spokenOr(f.vehicle, f.vehicleSpoken),
  ]);
  const whoEn = join([f.customer, f.vehicle]);
  if ((field === "amount" || field === "parts_cost" || field === "received") && !money)
    return {
      hi: `${whoHi ? `${whoHi}: ` : ""}रकम बदल दी गई।`,
      en: `Job ${f.jobNumber}${whoEn ? ` (${whoEn})` : ""}: amount changed.`,
    };
  return {
    hi: `${whoHi ? `${whoHi}: ` : ""}${FIELD_HI[field] ?? field} ${shown(field, old, false)} से ${shown(field, now, false)} कर दिया।`,
    en: `Job ${f.jobNumber}${whoEn ? ` (${whoEn})` : ""}: ${FIELD_EN[field] ?? field} changed from ${shown(field, old, true)} to ${shown(field, now, true)}.`,
    ...tri((l) => {
      const v = (x: string | null) =>
        field === "status" && x !== null && x in STATUS_3
          ? STATUS_3[x as JobStatus][l]
          : shown(field, x, true);
      const head = `job ${f.jobNumber}${whoEn ? ` (${whoEn})` : ""}: ${FIELD_3[field]?.[l] ?? field}`;
      return {
        kn: `${head} ${v(old)} ರಿಂದ ${v(now)} ಗೆ ಬದಲಾಯಿತು.`,
        bn: `${head} ${v(old)} থেকে ${v(now)} করা হয়েছে।`,
        ta: `${head} ${v(old)}-இலிருந்து ${v(now)} ஆக மாற்றப்பட்டது.`,
      }[l];
    }),
  };
}
export const r32 = (): Line => ({
  hi: "बदलने को कुछ नहीं है।",
  en: "Nothing to change.",
  kn: "ಬದಲಾಯಿಸಲು ಏನೂ ಇಲ್ಲ.",
  bn: "বদলানোর মতো কিছু নেই।",
  ta: "மாற்ற எதுவும் இல்லை.",
});
/** A figure said as wrong that is none of the job's figures: nothing is changed. */
export const noSuchFigure = (n: number): Line => ({
  hi: `₹${grouped(n)} इस जॉब में कहीं नहीं है, इसलिए कुछ नहीं बदला। जॉब पेज पर सही लाइन बदलिए।`,
  en: `₹${grouped(n)} is not a figure of this job, so nothing was changed. Edit the right line on the job page.`,
  kn: `₹${grouped(n)} ಈ job ನ ಮೊತ್ತಗಳಲ್ಲಿ ಇಲ್ಲ, ಹಾಗಾಗಿ ಏನೂ ಬದಲಾಗಿಲ್ಲ. job ಪುಟದಲ್ಲಿ ಸರಿಯಾದ ಸಾಲನ್ನು ಬದಲಿಸಿ.`,
  bn: `₹${grouped(n)} এই job-এর কোনো অঙ্ক নয়, তাই কিছু বদলায়নি। job পেজে ঠিক লাইনটা বদলান।`,
  ta: `₹${grouped(n)} இந்த job-இன் தொகைகளில் இல்லை, அதனால் எதுவும் மாறவில்லை. job பக்கத்தில் சரியான வரியை மாற்றுங்கள்.`,
});
/** Money received on a job with no bill, or more than its bill and the speaker said yes: the bill is that too. */
export const billToo = (bill: number): Line => ({
  hi: `बिल भी ₹${grouped(bill)} हुआ।`,
  en: `Bill set to ₹${grouped(bill)} too.`,
  kn: `ಬಿಲ್ ಕೂಡ ₹${grouped(bill)} ಆಯಿತು.`,
  bn: `বিলও ₹${grouped(bill)} হল।`,
  ta: `பில்லும் ₹${grouped(bill)} ஆனது.`,
});
/** The money received would be more than the bill: raise the bill too? Nothing is saved until a tap. */
export const receivedOverBill = (paid: number, bill: number): Line => ({
  hi: `मिले पैसे ₹${grouped(paid)} बिल ₹${grouped(bill)} से ज़्यादा हैं। बिल भी ₹${grouped(paid)} कर दें?`,
  en: `Received ₹${grouped(paid)} is more than the bill ₹${grouped(bill)}. Raise the bill to ₹${grouped(paid)} too?`,
  kn: `ಬಂದ ಹಣ ₹${grouped(paid)} ಬಿಲ್ ₹${grouped(bill)} ಗಿಂತ ಹೆಚ್ಚು. ಬಿಲ್ ಕೂಡ ₹${grouped(paid)} ಮಾಡಲೇ?`,
  bn: `পাওয়া টাকা ₹${grouped(paid)} বিল ₹${grouped(bill)}-এর বেশি। বিলও ₹${grouped(paid)} করব?`,
  ta: `வந்த பணம் ₹${grouped(paid)} பில் ₹${grouped(bill)}-ஐ விட அதிகம். பில்லையும் ₹${grouped(paid)} ஆக்கவா?`,
});
/** "No" to raising the bill: nothing is saved. */
export const keptFigures = (): Line => ({
  hi: "ठीक है, कुछ नहीं बदला।",
  en: "OK, nothing was changed.",
  kn: "ಸರಿ, ಏನೂ ಬದಲಾಗಿಲ್ಲ.",
  bn: "ঠিক আছে, কিছু বদলায়নি।",
  ta: "சரி, எதுவும் மாறவில்லை.",
});
/** Speech on an open job that names another job: nothing is saved, the speaker opens that job. */
export const otherJobOnPage = (jobNumber: number): Line => ({
  hi: `आप जॉब ${jobNumber} पर हैं। आपने दूसरे जॉब का नाम लिया, इसलिए कुछ सेव नहीं हुआ। उस जॉब को खोलकर बोलिए।`,
  en: `You are on job ${jobNumber}. You named another job, so nothing was saved. Open that job and say it there.`,
  kn: `ನೀವು job ${jobNumber} ನಲ್ಲಿದ್ದೀರಿ. ನೀವು ಬೇರೆ job ಹೆಸರು ಹೇಳಿದ್ದೀರಿ, ಹಾಗಾಗಿ ಏನೂ ಸೇವ್ ಆಗಿಲ್ಲ. ಆ job ತೆರೆದು ಅಲ್ಲಿ ಹೇಳಿ.`,
  bn: `আপনি job ${jobNumber}-এ আছেন। আপনি অন্য job-এর নাম বলেছেন, তাই কিছু সেভ হয়নি। সেই job খুলে সেখানে বলুন।`,
  ta: `நீங்கள் job ${jobNumber}-இல் இருக்கிறீர்கள். வேறு job பெயரைச் சொன்னீர்கள், அதனால் எதுவும் சேவ் ஆகவில்லை. அந்த job-ஐத் திறந்து அங்கே சொல்லுங்கள்.`,
});
/** The bill, the money received or the parts cost: which one the figure said as wrong belongs to. */
export const whichFigure = (n: number): Line => ({
  hi: `₹${grouped(n)} कौन सा है: बिल, मिले पैसे या सामान का खर्च? चुनिए, कुछ सेव नहीं हुआ।`,
  en: `Is ₹${grouped(n)} the bill, the money received or the parts cost? Pick one, nothing is saved yet.`,
  kn: `₹${grouped(n)} ಯಾವುದು: ಬಿಲ್, ಬಂದ ಹಣ ಅಥವಾ ಸಾಮಾನು ಖರ್ಚು? ಒಂದನ್ನು ಆರಿಸಿ, ಇನ್ನೂ ಏನೂ ಸೇವ್ ಆಗಿಲ್ಲ.`,
  bn: `₹${grouped(n)} কোনটা: বিল, পাওয়া টাকা না সামানের খরচ? একটা বেছে নিন, এখনও কিছু সেভ হয়নি।`,
  ta: `₹${grouped(n)} எது: பில், வந்த பணம் அல்லது சாமான் செலவு? ஒன்றைத் தேர்ந்தெடுங்கள், இன்னும் எதுவும் சேவ் ஆகவில்லை.`,
});
export const r33 = (): Line => ({
  hi: "यह सिर्फ़ मैनेजर कर सकते हैं।",
  en: "Only the manager can do this.",
  kn: "ಇದನ್ನು ಮ್ಯಾನೇಜರ್ ಮಾತ್ರ ಮಾಡಬಹುದು.",
  bn: "এটা শুধু ম্যানেজার করতে পারেন।",
  ta: "இதை மேனேஜர் மட்டுமே செய்ய முடியும்.",
});
/** A technician's accounts question: the manager's, and what they can ask instead. */
export const hisaabNotYours = (): Line => ({
  hi: "हिसाब सिर्फ़ मैनेजर देख सकते हैं। अपना काम देखने के लिए बोलिए: मेरा आज का काम।",
  en: "Only the manager can see the accounts. To see your own work, say: mera aaj ka kaam.",
  kn: "ಹಿಸಾಬ್ ಮ್ಯಾನೇಜರ್ ಮಾತ್ರ ನೋಡಬಹುದು. ನಿಮ್ಮ ಕೆಲಸ ನೋಡಲು ಹೇಳಿ: mera aaj ka kaam.",
  bn: "হিসাব শুধু ম্যানেজার দেখতে পারেন। নিজের কাজ দেখতে বলুন: mera aaj ka kaam।",
  ta: "கணக்கை மேனேஜர் மட்டுமே பார்க்க முடியும். உங்கள் வேலையைப் பார்க்க இப்படிச் சொல்லுங்கள்: mera aaj ka kaam.",
});

// ---------------------------------------------------------------- P1 item 3: manager

export const r18 = (): Line => ({
  hi: "यह जॉब बंद है, मैनेजर से कहिए।",
  en: "This job is closed. Ask the manager.",
  kn: "ಈ job ಮುಚ್ಚಿದೆ, ಮ್ಯಾನೇಜರ್ ಬಳಿ ಹೇಳಿ.",
  bn: "এই job বন্ধ, ম্যানেজারকে বলুন।",
  ta: "இந்த job மூடப்பட்டுள்ளது, மேனேஜரிடம் சொல்லுங்கள்.",
});

export type CountType = "open" | "overdue" | "waiting_parts" | "awaiting_ok";
const COUNT_HI: Record<CountType, [string, string]> = {
  waiting_parts: ["पार्ट्स के इंतज़ार में हैं", "पार्ट्स के इंतज़ार में है"],
  open: ["खुले हैं", "खुला है"],
  overdue: ["लेट हैं", "लेट है"],
  awaiting_ok: ["पक्के करने बाकी हैं", "पक्का करना बाकी है"],
};
const COUNT_EN: Record<CountType, [string, string]> = {
  waiting_parts: ["are waiting for parts", "is waiting for parts"],
  open: ["are open", "is open"],
  overdue: ["are overdue", "is overdue"],
  awaiting_ok: ["await the OK", "awaits the OK"],
};
const COUNT_3: Record<CountType, Tri> = {
  waiting_parts: rec("ಪಾರ್ಟ್ಸ್ ಬರಲು ಕಾಯುತ್ತಿವೆ", "পার্টসের অপেক্ষায় আছে", "பார்ட்ஸுக்காக காத்திருக்கின்றன"),
  open: rec("ತೆರೆದಿವೆ", "খোলা আছে", "திறந்துள்ளன"),
  overdue: rec("ತಡವಾಗಿವೆ", "দেরি হয়ে গেছে", "தாமதமாகியுள்ளன"),
  awaiting_ok: rec("OK ಆಗಲು ಬಾಕಿ ಇವೆ", "OK-র অপেক্ষায় আছে", "OK-க்காக காத்திருக்கின்றன"),
};
/** Reply 34. One job is singular in both languages. */
export const r34 = (type: CountType, n: number): Line => ({
  ...tri((l) => `${n} job ${COUNT_3[type][l]}${STOP[l]}`),
  hi: n === 0 ? "कोई जॉब नहीं है।" : `${n} जॉब ${COUNT_HI[type][n === 1 ? 1 : 0]}।`,
  en: `${count(n, "job")} ${COUNT_EN[type][n === 1 ? 1 : 0]}.`,
});
export const r36 = (open: number, waiting: number, done: number): Line => ({
  hi: `${open} जॉब खुले, ${waiting} पार्ट्स के इंतज़ार में, ${done} आज पूरे।`,
  en: `${open} open, ${waiting} waiting for parts, ${done} completed today.`,
  kn: `${open} job ತೆರೆದಿವೆ, ${waiting} ಪಾರ್ಟ್ಸ್ ಬರಲು ಕಾಯುತ್ತಿವೆ, ಇಂದು ${done} ಮುಗಿದಿವೆ.`,
  bn: `${open}টা খোলা, ${waiting}টা পার্টসের অপেক্ষায়, আজ ${done}টা শেষ।`,
  ta: `${open} திறந்துள்ளன, ${waiting} பார்ட்ஸுக்காக காத்திருக்கின்றன, இன்று ${done} முடிந்தன.`,
});
/** The manager's day line: "2 jobs completed, 6 updates, 1 new job." */
export const dayLine = (done: number, updates: number, fresh: number): Line => ({
  hi: `${done} जॉब पूरे, ${updates} अपडेट, ${fresh} नया जॉब।`,
  en: `${count(done, "job")} completed, ${count(updates, "update")}, ${count(fresh, "new job")}.`,
  kn: `${done} job ಮುಗಿದಿವೆ, ${updates} ಅಪ್ಡೇಟ್, ${fresh} ಹೊಸ job.`,
  bn: `${done}টা job শেষ, ${updates}টা আপডেট, ${fresh}টা নতুন job।`,
  ta: `${done} job முடிந்தன, ${updates} அப்டேட், ${fresh} புதிய job.`,
});
export const r37 = (n: number): Line =>
  n === 0
    ? {
        hi: "कोई जॉब बाकी नहीं है।",
        en: "Nothing is waiting.",
        kn: "ಯಾವುದೂ ಬಾಕಿ ಇಲ್ಲ.",
        bn: "কিছু বাকি নেই।",
        ta: "எதுவும் பாக்கி இல்லை.",
      }
    : {
        hi: n === 1 ? "1 जॉब पक्का हो गया।" : `${n} जॉब पक्के हो गए।`,
        en: `${count(n, "job")} confirmed.`,
        kn: `${n} job ಖಚಿತವಾಯಿತು.`,
        bn: `${n}টা job পাকা হয়েছে।`,
        ta: `${n} job உறுதியானது.`,
      };
export const r38 = (n: number): Line => ({
  hi: n === 1 ? "1 जॉब का पक्का हटा दिया।" : `${n} जॉबों का पक्का हटा दिया।`,
  en: `Withdrew the OK on ${count(n, "job")}.`,
  kn: `${n} job ನ OK ತೆಗೆದಿದೆ.`,
  bn: `${n}টা job-এর OK সরিয়েছি।`,
  ta: `${n} job-இன் OK நீக்கப்பட்டது.`,
});

// ---------------------------------------------------------------- P1 item 5: money

/** Reply 35: money pending, with a line of its own for none. */
export const r35 = (n: number, sum: number): Line =>
  n === 0
    ? {
        hi: "कोई पैसा बाकी नहीं है।",
        en: "No money pending.",
        kn: "ಬಾಕಿ ಹಣ ಇಲ್ಲ.",
        bn: "কোনো টাকা বাকি নেই।",
        ta: "பாக்கி பணம் இல்லை.",
      }
    : {
        hi: `${n} जॉब का पैसा बाकी है, कुल ${grouped(sum)} रुपये।`,
        en: `${count(n, "job")} unpaid, ₹${grouped(sum)} in all.`,
        kn: `${n} job ಬಾಕಿ ಇದೆ, ಒಟ್ಟು ₹${grouped(sum)}.`,
        bn: `${n}টা job-এর টাকা বাকি, মোট ₹${grouped(sum)}।`,
        ta: `${n} job-இல் பணம் பாக்கி, மொத்தம் ₹${grouped(sum)}.`,
      };
/** A lone "baaki 1200" for a customer who already owes: noted, nothing new saved. */
export const dueNoted = (who: string, whoHi: string | null, n: number, due: number): Line => ({
  // a Hindi line carries no Latin letters, so a name only typed in Latin is left out of it
  hi: `${whoHi && !/[A-Za-z]/.test(whoHi) ? `${whoHi}: ` : ""}जॉब ${n} पर ${grouped(due)} रुपये बाकी हैं। कुछ नया नहीं लिखा।`,
  en: `${who} still owes ₹${grouped(due)} on job ${n}. Nothing new was saved.`,
  kn: `${who} job ${n} ರಲ್ಲಿ ₹${grouped(due)} ಕೊಡಬೇಕು. ಹೊಸದೇನೂ ಬರೆಯಲಿಲ್ಲ.`,
  bn: `${who}-এর job ${n}-এ ₹${grouped(due)} বাকি আছে। নতুন কিছু লেখা হয়নি।`,
  ta: `${who}-க்கு job ${n}-இல் ₹${grouped(due)} பாக்கி உள்ளது. புதிதாக எதுவும் எழுதவில்லை.`,
});
/** The मिले button on a job whose payment is not pending (no design number). */
export const nothingPending = (): Line => ({
  hi: "इस जॉब का कोई पैसा बाकी नहीं है।",
  en: "Nothing is pending on this job.",
  kn: "ಈ job ನಲ್ಲಿ ಬಾಕಿ ಹಣ ಇಲ್ಲ.",
  bn: "এই job-এ কোনো টাকা বাকি নেই।",
  ta: "இந்த job-இல் பாக்கி பணம் இல்லை.",
});

/** A payment on a job that has no bill yet (the bill is set first). */
export const noBill = (): Line => ({
  hi: "इस जॉब का अभी बिल नहीं है। पहले बिल लिखिए।",
  en: "This job has no bill yet. Set the bill first.",
  kn: "ಈ job ಗೆ ಇನ್ನೂ ಬಿಲ್ ಇಲ್ಲ. ಮೊದಲು ಬಿಲ್ ಹಾಕಿ.",
  bn: "এই job-এর এখনও বিল নেই। আগে বিল দিন।",
  ta: "இந்த job-க்கு இன்னும் பில் இல்லை. முதலில் பில் போடுங்கள்.",
});

// ---------------------------------------------------------------- P1 item 6: cost requests (no design number)

/** The manager's answer to a cost request (I2, I3). */
export function costDecided(
  f: Named & { jobNumber: number },
  amount: number | null,
  reason: keyof typeof REASONS | null,
): Line {
  const whoHi = join([
    spokenOr(f.customer, f.customerSpoken),
    spokenOr(f.vehicle, f.vehicleSpoken),
  ]);
  const whoEn = join([f.customer, f.vehicle]);
  const head = `Job ${f.jobNumber}${whoEn ? ` (${whoEn})` : ""}: `;
  const head3 = `job ${f.jobNumber}${whoEn ? ` (${whoEn})` : ""}: `;
  const m3 = amount === null ? "" : `₹${grouped(amount)} `;
  const money = amount === null ? "" : `${grouped(amount)} रुपये का `;
  return reason === null
    ? {
        hi: `${whoHi ? `${whoHi}: ` : ""}${money}खर्चा ठीक है।`,
        en: `${head}${amount === null ? "estimate" : `₹${grouped(amount)} estimate`} approved.`,
        kn: `${head3}${m3}ಅಂದಾಜು ಒಪ್ಪಿದೆ.`,
        bn: `${head3}${m3}আন্দাজ মঞ্জুর।`,
        ta: `${head3}${m3}மதிப்பீடு ஒப்புதல்.`,
      }
    : {
        hi: `${whoHi ? `${whoHi}: ` : ""}खर्चा वापस भेजा, ${REASONS[reason].hi}।`,
        en: `${head}estimate sent back, ${REASONS[reason].en.toLowerCase()}.`,
        kn: `${head3}ಅಂದಾಜು ವಾಪಸ್ ಕಳಿಸಿದೆ, ${REASONS[reason].kn}.`,
        bn: `${head3}আন্দাজ ফেরত পাঠানো হয়েছে, ${REASONS[reason].bn}।`,
        ta: `${head3}மதிப்பீடு திருப்பி அனுப்பப்பட்டது, ${REASONS[reason].ta}.`,
      };
}
export const costNone = (): Line => ({
  hi: "इस पर फ़ैसला करने को कुछ नहीं है।",
  en: "Nothing to decide here.",
  kn: "ಇದರಲ್ಲಿ ತೀರ್ಮಾನಿಸಲು ಏನೂ ಇಲ್ಲ.",
  bn: "এখানে সিদ্ধান্ত নেওয়ার কিছু নেই।",
  ta: "இதில் முடிவு செய்ய எதுவும் இல்லை.",
});
/** A spoken approval whose amount is not the one asked: nothing is approved. */
export const costOtherAmount = (amount: number): Line => ({
  hi: `माँग ${grouped(amount)} रुपये की है। कुछ मंज़ूर नहीं हुआ।`,
  en: `The request is for ₹${grouped(amount)}. Nothing approved.`,
  kn: `ಕೇಳಿರುವುದು ₹${grouped(amount)}. ಏನೂ ಒಪ್ಪಲಿಲ್ಲ.`,
  bn: `₹${grouped(amount)} চাওয়া হয়েছে। কিছু মঞ্জুর হয়নি।`,
  ta: `கேட்டது ₹${grouped(amount)}. எதுவும் ஒப்புக்கொள்ளப்படவில்லை.`,
});
/** "manzoor nahi" with no reason: a send-back needs one of the three reasons. */
export const costWhy = (): Line => ({
  hi: "वापस नहीं भेजा। वजह बोलिए: कस्टमर ने मना किया, अमाउंट गलत है, या ज़रूरत नहीं।",
  en: "Not sent back. Say why: the customer refused, the amount is wrong, or it is not needed.",
  kn: "ವಾಪಸ್ ಕಳಿಸಿಲ್ಲ. ಕಾರಣ ಹೇಳಿ: ಗ್ರಾಹಕರು ಬೇಡ ಅಂದರು, ಮೊತ್ತ ತಪ್ಪು, ಅಥವಾ ಅಗತ್ಯವಿಲ್ಲ.",
  bn: "ফেরত পাঠানো হয়নি। কারণ বলুন: কাস্টমার রাজি হননি, অঙ্ক ভুল, বা দরকার নেই।",
  ta: "திருப்பி அனுப்பவில்லை. காரணம் சொல்லுங்கள்: வாடிக்கையாளர் மறுத்தார், தொகை தவறு, அல்லது தேவையில்லை.",
});

// ---------------------------------------------------------------- voice-first plan, Phase 1a

const DUE_HI: Record<string, string> = { today: "आज", tomorrow: "कल", day_after: "परसों" };
const DUE_EN: Record<string, string> = {
  today: "today",
  tomorrow: "tomorrow",
  day_after: "the day after tomorrow",
};
const DUE_3: Record<string, Tri> = {
  today: rec("ಇಂದು", "আজ", "இன்று"),
  tomorrow: rec("ನಾಳೆ", "কাল", "நாளை"),
  day_after: rec("ನಾಡಿದ್ದು", "পরশু", "நாளை மறுநாள்"),
};
/** Who does the job and by when, said by voice. `due` is the day as said (today, tomorrow, day_after). */
export function scheduled(
  f: Named & { jobNumber: number },
  member: { name: string; spoken: string | null } | null,
  due: string | null,
): Line {
  const whoHi = join([
    spokenOr(f.customer, f.customerSpoken),
    spokenOr(f.vehicle, f.vehicleSpoken),
  ]);
  const whoEn = join([f.customer, f.vehicle]);
  const hi = join([
    member && `${member.spoken ?? member.name} को दिया`,
    due !== null && `${DUE_HI[due] ?? due} तक`,
  ]);
  const en = join([
    member && `given to ${member.name}`,
    due !== null && `due ${DUE_EN[due] ?? due}`,
  ]);
  return {
    hi: `${whoHi ? `${whoHi}: ` : ""}${hi}।`,
    en: `Job ${f.jobNumber}${whoEn ? ` (${whoEn})` : ""}: ${en}.`,
    ...tri((l) => {
      const parts = join([
        member &&
          {
            kn: `${member.name} ಅವರಿಗೆ ಕೊಟ್ಟಿದೆ`,
            bn: `${member.name}-কে দেওয়া হয়েছে`,
            ta: `${member.name}-இடம் கொடுக்கப்பட்டது`,
          }[l],
        due !== null &&
          {
            kn: `ಗಡುವು ${DUE_3[due]?.[l] ?? due}`,
            bn: `শেষ দিন ${DUE_3[due]?.[l] ?? due}`,
            ta: `கெடு ${DUE_3[due]?.[l] ?? due}`,
          }[l],
      ]);
      return `job ${f.jobNumber}${whoEn ? ` (${whoEn})` : ""}: ${parts}${STOP[l]}`;
    }),
  };
}
/** Removing a job, or changing a place, phone or plate, said by voice: not done yet, and nothing is saved. */
export const notByVoice = (): Line => ({
  hi: "कुछ सेव नहीं हुआ। यह बदलाव अभी बोलकर नहीं होता।",
  en: "Nothing saved. This change can't be made by voice yet.",
  kn: "ಏನೂ ಸೇವ್ ಆಗಿಲ್ಲ. ಈ ಬದಲಾವಣೆ ಇನ್ನೂ ಮಾತಿನಿಂದ ಆಗುವುದಿಲ್ಲ.",
  bn: "কিছু সেভ হয়নি। এই বদল এখনো বলে করা যায় না।",
  ta: "எதுவும் சேவ் ஆகவில்லை. இந்த மாற்றத்தை இன்னும் பேசிச் செய்ய முடியாது.",
});
export const costAnswered = (): Line => ({
  hi: "इस खर्चे का जवाब पहले ही दिया जा चुका है।",
  en: "This cost request is already answered.",
  kn: "ಈ ಖರ್ಚಿನ ಕೋರಿಕೆಗೆ ಈಗಾಗಲೇ ಉತ್ತರ ಕೊಡಲಾಗಿದೆ.",
  bn: "এই খরচের অনুরোধের উত্তর আগেই দেওয়া হয়েছে।",
  ta: "இந்த செலவு கோரிக்கைக்கு ஏற்கனவே பதில் அளிக்கப்பட்டது.",
});

export const r29 = (): Line => ({
  hi: "ग्राहक या गाड़ी का नाम बोलिए।",
  en: "Say the customer or the vehicle.",
  kn: "ಗ್ರಾಹಕ ಅಥವಾ ವಾಹನದ ಹೆಸರು ಹೇಳಿ.",
  bn: "কাস্টমার বা গাড়ির নাম বলুন।",
  ta: "வாடிக்கையாளர் அல்லது வாகனத்தின் பெயரைச் சொல்லுங்கள்.",
});
export const r39 = (): Line => ({
  hi: "इसका जवाब अभी नहीं है।",
  en: "No answer for that yet.",
  kn: "ಇದಕ್ಕೆ ಇನ್ನೂ ಉತ್ತರ ಇಲ್ಲ.",
  bn: "এর উত্তর এখনো নেই।",
  ta: "இதற்கு இன்னும் பதில் இல்லை.",
});

/** The same payment was saved a moment ago: nothing is added unless the speaker says "phir se". */
export const samePayment = (amount: number): Line => ({
  hi: `₹${grouped(amount)} अभी-अभी लिखा जा चुका है। दोबारा जोड़ना हो तो "फिर से" बोलिए।`,
  en: `₹${grouped(amount)} was just saved. To add it again, say "phir se".`,
  kn: `₹${grouped(amount)} ಈಗಷ್ಟೇ ಬರೆದಿದೆ. ಮತ್ತೆ ಸೇರಿಸಬೇಕಾದರೆ "phir se" ಎಂದು ಹೇಳಿ.`,
  bn: `₹${grouped(amount)} এইমাত্র লেখা হয়েছে। আবার যোগ করতে "phir se" বলুন।`,
  ta: `₹${grouped(amount)} இப்போதுதான் எழுதப்பட்டது. மீண்டும் சேர்க்க "phir se" என்று சொல்லுங்கள்.`,
});

/** A bill far above or below what the shop usually charges for that work: saved, and the speaker is told. */
export const amountUnusual = (total: number, usual: number): Line => ({
  hi: `₹${grouped(total)} इस तरह के काम के आम ₹${grouped(usual)} से बहुत अलग है। गलत हो तो "हटा दो" बोलिए।`,
  en: `₹${grouped(total)} is far from the usual ₹${grouped(usual)} for this kind of work. If it is wrong, say "hata do".`,
  kn: `ಈ ರೀತಿಯ ಕೆಲಸಕ್ಕೆ ಸಾಮಾನ್ಯವಾಗಿ ₹${grouped(usual)} ಆಗುತ್ತದೆ. ₹${grouped(total)} ಬಹಳ ಬೇರೆ ಇದೆ. ತಪ್ಪಾಗಿದ್ದರೆ "hata do" ಎಂದು ಹೇಳಿ.`,
  bn: `₹${grouped(total)} এই ধরনের কাজের সাধারণ ₹${grouped(usual)} থেকে অনেক আলাদা। ভুল হলে "hata do" বলুন।`,
  ta: `₹${grouped(total)} இந்த வகை வேலையின் வழக்கமான ₹${grouped(usual)}-இலிருந்து மிகவும் வேறுபடுகிறது. தவறாக இருந்தால் "hata do" என்று சொல்லுங்கள்.`,
});
