// kn, bn, ta: draft, needs native review.
// What a voice-first screen needs around the mic: sentences to try, the morning line, the value strip, and the
// bill or reminder to send a customer. All of it is made here; the app only draws it.
import type { Line } from "@kaamkosh/shared/strings";
import type { BillMessage, Brief, Hints, TodayStrip } from "@kaamkosh/shared/types";
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import { inr } from "../display.ts";
import { badRequest, notAllowed, notFound } from "../errors.ts";
import { shopDb } from "../shopdb.ts";
import { addDays, istDay, istDayStartUtc } from "../time.ts";
import type { AuthHook } from "./auth.ts";
import { etag } from "./jobs.ts";

type Role = "solo" | "manager" | "technician";
type Hint = { say: Line; why: Line };
// The sentence to say stays Hindi and English: the mic listens in Hindi or English, and a Kannada, Bengali or Tamil
// sentence would not be saved. The reason beside it is a label, so it follows the screen's language (by its English text).
const WHY_3: Record<string, { kn: string; bn: string; ta: string }> = {
  "A whole job in one sentence": {
    kn: "ಪೂರ್ಣ ಕೆಲಸ ಒಂದೇ ವಾಕ್ಯದಲ್ಲಿ",
    bn: "পুরো কাজ এক বাক্যে",
    ta: "முழு வேலையும் ஒரே வாக்கியத்தில்",
  },
  "When money comes in": { kn: "ಹಣ ಬಂದಾಗ", bn: "টাকা এলে", ta: "பணம் வந்தால்" },
  "See your own work": {
    kn: "ನಿಮ್ಮ ಕೆಲಸ ನೋಡಿ",
    bn: "নিজের কাজ দেখুন",
    ta: "உங்கள் வேலையைப் பாருங்கள்",
  },
  "Ask what is pending": {
    kn: "ಬಾಕಿ ಕೇಳಿ",
    bn: "বাকি জিজ্ঞেস করুন",
    ta: "பாக்கி பற்றி கேளுங்கள்",
  },
  "Start a job": {
    kn: "ಹೊಸ job ಶುರು ಮಾಡಿ",
    bn: "নতুন job শুরু করুন",
    ta: "புதிய job தொடங்குங்கள்",
  },
  "Your own work": { kn: "ನಿಮ್ಮ ಕೆಲಸ", bn: "নিজের কাজ", ta: "உங்கள் வேலை" },
  "The pending list": { kn: "ಬಾಕಿ ಪಟ್ಟಿ", bn: "বাকির তালিকা", ta: "பாக்கி பட்டியல்" },
  "Hear the counts": {
    kn: "ಎಣಿಕೆ ಕೇಳಿ",
    bn: "সংখ্যা শুনুন",
    ta: "எண்ணிக்கையைக் கேளுங்கள்",
  },
  "Money for this job": {
    kn: "ಈ job ನ ಹಣ",
    bn: "এই job-এর টাকা",
    ta: "இந்த job-இன் பணம்",
  },
  "Set the due day": {
    kn: "ದಿನ ನಿಗದಿ ಮಾಡಿ",
    bn: "দিন ঠিক করুন",
    ta: "தேதி வையுங்கள்",
  },
  "Assign it": { kn: "ಕೆಲಸ ವಹಿಸಿ", bn: "কাজ দিন", ta: "வேலையை ஒப்படையுங்கள்" },
  "Fix the amount": {
    kn: "ಮೊತ್ತ ಸರಿಪಡಿಸಿ",
    bn: "পরিমাণ ঠিক করুন",
    ta: "தொகையைத் திருத்துங்கள்",
  },
  Earnings: { kn: "ಗಳಿಕೆ", bn: "আয়", ta: "வருமானம்" },
  Pending: { kn: "ಬಾಕಿ", bn: "বাকি", ta: "பாக்கி" },
  "Top customer": {
    kn: "ದೊಡ್ಡ ಗ್ರಾಹಕ",
    bn: "বড় গ্রাহক",
    ta: "பெரிய வாடிக்கையாளர்",
  },
  Count: { kn: "ಎಣಿಕೆ", bn: "সংখ্যা", ta: "எண்ணிக்கை" },
};
const h = (hi: string, en: string, whyHi: string, whyEn: string): Hint => ({
  say: { hi, en },
  why: { hi: whyHi, en: whyEn, ...WHY_3[whyEn] },
});

// Every sentence here is one the rules alone read as meant (assist.test.ts runs them all). Where the English
// words are not read, the second sentence is the Roman-script Hindi that is. A technician gets no money sentence.
const COUNT = () =>
  h("आज कितने जॉब बाकी हैं?", "Aaj kitne job baaki hain?", "गिनती सुनें", "Hear the counts");
const NEW_JOB = () =>
  h(
    "नया जॉब, गुप्ता जी की स्कूटी, चेन बदली",
    "Naya job, Gupta ji ki scooty, chain badli",
    "नया जॉब बनाएँ",
    "Start a job",
  );
const MINE = (why: string, whyEn: string) => h("मेरा आज का काम", "My work today", why, whyEn);
const DUE = () => h("कल शाम तक देना है", "Kal shaam tak dena hai", "दिन तय करें", "Set the due day");

const HINTS: Record<string, (role: Role) => Hint[]> = {
  first_run: (role) =>
    role === "technician"
      ? [NEW_JOB(), MINE("अपना काम देखें", "See your own work"), COUNT()]
      : [
          h(
            "शर्मा जी की गाड़ी आई, ब्रेक पैड बदले, पंद्रह सौ",
            "Sharma ji's car came, changed brake pads, 1500",
            "पूरा काम एक वाक्य में",
            "A whole job in one sentence",
          ),
          h("पाँच सौ मिले", "Got 500", "पैसा मिलने पर", "When money comes in"),
          h(
            "शर्मा जी का कितना बाकी है?",
            "Sharma ji ka kitna baaki hai?",
            "बाकी पैसा पूछें",
            "Ask what is pending",
          ),
        ],
  jobs: (role) => [
    NEW_JOB(),
    role === "technician"
      ? MINE("अपना काम", "Your own work")
      : h("किसका पैसा बाकी है?", "Whose money is pending?", "बाकी की सूची", "The pending list"),
    COUNT(),
  ],
  job: (role) =>
    role === "technician"
      ? [DUE(), MINE("अपना काम", "Your own work")]
      : [
          h("पंद्रह सौ मिले", "Got 1500", "इसी जॉब का पैसा", "Money for this job"),
          DUE(),
          ...(role === "manager"
            ? [h("ये जॉब राजू को दो", "Give this job to Raju", "काम सौंपें", "Assign it")]
            : []),
          h("नहीं, बारह सौ", "Nahi, 1200", "रकम सुधारें", "Fix the amount"),
        ],
  hisaab: () => [
    h("पिछले हफ़्ते कितना कमाया?", "How much did I earn last week?", "कमाई", "Earnings"),
    h("कितना पैसा बाकी है?", "How much money is pending?", "बाकी", "Pending"),
    h("सबसे ज़्यादा किसने दिया?", "My best customers", "बड़ा ग्राहक", "Top customer"),
  ],
  ask: () => [
    h("कितने जॉब हुए?", "How many jobs did I do?", "गिनती", "Count"),
    h("किसका पैसा बाकी है?", "Whose money is pending?", "बाकी", "Pending"),
  ],
};

const SCREENS = Object.keys(HINTS);

const plural = (n: number, en: [string, string]): string => `${n} ${n === 1 ? en[0] : en[1]}`;

export function registerAssist(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const { db } = deps;
  const scoped = (shopId: number) => shopDb(db, shopId, deps.now);

  app.get("/api/hints", { onRequest: authHook, onSend: etag }, async (req): Promise<Hints> => {
    const screen = (req.query as { screen?: string }).screen ?? "jobs";
    const make = HINTS[screen];
    if (!make || !SCREENS.includes(screen)) throw badRequest();
    return { screen, hints: make(req.auth.role) };
  });

  app.get("/api/brief", { onRequest: authHook }, async (req): Promise<Brief> => {
    const { role, shopId } = req.auth;
    const today = istDay(deps.now());
    // a technician's brief covers only the jobs they are involved in
    const mine =
      role === "technician" ? await scoped(shopId).involvedJobIds(req.auth.userId) : null;
    const jobs = (await scoped(shopId).listJobs()).filter(
      (j) => j.status !== "completed" && (!mine || mine.has(j.id)),
    );
    const dueToday = jobs.filter((j) => j.due === today).length;
    const late = jobs.filter((j) => j.overdue).length;
    const money = role !== "technician";
    const owing = money
      ? (await scoped(shopId).listJobs())
          .filter((j) => j.owed)
          .sort((a, b) => b.due_amount - a.due_amount)
      : [];
    const pendingTotal = money ? owing.reduce((n, j) => n + j.due_amount, 0) : null;
    const parts: Line[] = [];
    if (dueToday)
      parts.push({
        hi: `आज ${dueToday} जॉब देने हैं`,
        en: `${plural(dueToday, ["job", "jobs"])} due today`,
        kn: `ಇಂದು ${dueToday} job ಕೊಡಬೇಕು`,
        bn: `আজ ${dueToday}টা job দিতে হবে`,
        ta: `இன்று ${dueToday} job கொடுக்க வேண்டும்`,
      });
    if (late)
      parts.push({
        hi: `${late} देर से हैं`,
        en: `${late} late`,
        kn: `${late} ತಡವಾಗಿವೆ`,
        bn: `${late}টা দেরিতে`,
        ta: `${late} தாமதம்`,
      });
    if (pendingTotal)
      parts.push({
        hi: `${inr(pendingTotal)} बाकी है`,
        en: `${inr(pendingTotal)} pending`,
        kn: `${inr(pendingTotal)} ಬಾಕಿ ಇದೆ`,
        bn: `${inr(pendingTotal)} বাকি`,
        ta: `${inr(pendingTotal)} பாக்கி`,
      });
    const line = parts.length
      ? {
          hi: parts.map((p) => p.hi).join(", "),
          en: parts.map((p) => p.en).join(", "),
          kn: parts.map((p) => p.kn).join(", "),
          bn: parts.map((p) => p.bn).join(", "),
          ta: parts.map((p) => p.ta).join(", "),
        }
      : null;
    return {
      line,
      due_today: dueToday,
      late,
      pending_total: pendingTotal,
      pending_jobs: owing.slice(0, 3).map((j) => ({
        job_id: j.id,
        title: j.labels.title,
        due_amount: j.labels.due_amount,
      })),
      say: pendingTotal
        ? [
            h("सबका बाकी बताओ", "Tell me who owes", "सूची सुनें", "Hear the list"),
            h("आज कितने जॉब बाकी हैं?", "Aaj kitne job baaki hain?", "आज का काम", "Today's work"),
          ]
        : [h("आज कितने जॉब बाकी हैं?", "Aaj kitne job baaki hain?", "आज का काम", "Today's work")],
    };
  });

  app.get("/api/today", { onRequest: authHook }, async (req): Promise<TodayStrip> => {
    const { userId, shopId, role } = req.auth;
    const today = istDay(deps.now());
    const start = istDayStartUtc(today);
    // In the first week the month is too short to show anything: the last 30 days stand in for it.
    const monthStart = istDayStartUtc(
      Number(today.slice(8)) <= 7 ? addDays(today, -29) : `${today.slice(0, 7)}-01`,
    );
    // a technician counts only the jobs they are involved in, never the whole shop
    const mine = role === "technician" ? [...(await scoped(shopId).involvedJobIds(userId))] : null;
    const count = async (from: Date) => {
      const r = (
        await db.query<{ sentences: string; jobs: string; money: string | null }>(
          `SELECT (SELECT count(*) FROM job_update u JOIN job j ON j.id = u.job_id
                    WHERE j.shop_id = $1 AND u.created_at >= $2 AND u.deleted_at IS NULL
                      AND u.amount_kind IS DISTINCT FROM 'cost'
                      AND ($3::boolean OR u.user_id = $4) AND ($5::int[] IS NULL OR j.id = ANY($5))) AS sentences,
                  (SELECT count(*) FROM job WHERE shop_id = $1 AND created_at >= $2 AND deleted_at IS NULL
                      AND ($5::int[] IS NULL OR id = ANY($5))) AS jobs,
                  (SELECT sum(u.amount) FROM job_update u JOIN job j ON j.id = u.job_id
                    WHERE j.shop_id = $1 AND u.created_at >= $2 AND u.deleted_at IS NULL
                      AND u.amount_kind = 'payment' AND u.payment = 'received' AND j.deleted_at IS NULL) AS money`,
          [shopId, from, role !== "technician", userId, mine],
        )
      )[0];
      return {
        sentences: Number(r?.sentences ?? 0),
        jobs: Number(r?.jobs ?? 0),
        money: role === "technician" ? null : Number(r?.money ?? 0),
      };
    };
    const d = await count(start);
    const m = await count(monthStart);
    const say = (x: { sentences: number; jobs: number; money: number | null }): Line => ({
      hi: `${x.sentences} वाक्य, ${x.jobs} जॉब${x.money ? `, ${inr(x.money)} मिले` : ""}`,
      en: `${plural(x.sentences, ["sentence", "sentences"])}, ${plural(x.jobs, ["job", "jobs"])}${x.money ? `, ${inr(x.money)} received` : ""}`,
      kn: `${x.sentences} ವಾಕ್ಯ, ${x.jobs} job${x.money ? `, ${inr(x.money)} ಬಂದಿದೆ` : ""}`,
      bn: `${x.sentences}টা বাক্য, ${x.jobs}টা job${x.money ? `, ${inr(x.money)} পাওয়া গেছে` : ""}`,
      ta: `${x.sentences} வாக்கியம், ${x.jobs} job${x.money ? `, ${inr(x.money)} வந்தது` : ""}`,
    });
    return {
      sentences: d.sentences,
      jobs_saved: d.jobs,
      money: d.money,
      taps_saved: d.sentences * 4,
      line: say(d),
      month: { ...m, line: say(m) },
    };
  });

  app.get("/api/jobs/:id/bill", { onRequest: authHook }, async (req): Promise<BillMessage> => {
    if (req.auth.role === "technician") throw notAllowed();
    const id = Number((req.params as { id: string }).id);
    if (!Number.isInteger(id) || id < 1 || id > 2_000_000_000) throw notFound();
    const q = req.query as { kind?: string; lang?: string };
    const kind = q.kind === "remind" ? "remind" : "bill";
    const lang =
      q.lang === "hi" || q.lang === "kn" || q.lang === "bn" || q.lang === "ta" ? q.lang : "en";
    const shop = scoped(req.auth.shopId);
    const d = await shop.getJob(id);
    if (!d) throw notFound();
    const j = d.job;
    const info = await shop.shop();
    const cust = j.customer_id ? await shop.customer(j.customer_id) : null;
    const lines = d.items.map((i) => `• ${i.description}: ${inr(i.amount)}`);
    const name = j.customer ?? "";
    const en = [
      kind === "remind"
        ? `Hello${name ? ` ${name}` : ""}, a gentle reminder from ${info.name}.`
        : `Hello${name ? ` ${name}` : ""}, your bill from ${info.name}.`,
      ...lines,
      `Total: ${inr(j.total)}`,
      ...(j.paid > 0 ? [`Received: ${inr(j.paid)}`] : []),
      `Due: ${inr(j.due_amount)}`,
    ].join("\n");
    const hi = [
      kind === "remind"
        ? `नमस्ते${j.customer_hi ? ` ${j.customer_hi}` : ""}, ${info.name} की ओर से एक याद दिलाना।`
        : `नमस्ते${j.customer_hi ? ` ${j.customer_hi}` : ""}, ${info.name} का बिल।`,
      ...lines,
      `कुल: ${inr(j.total)}`,
      ...(j.paid > 0 ? [`मिले: ${inr(j.paid)}`] : []),
      `बाकी: ${inr(j.due_amount)}`,
    ].join("\n");
    const L3 = {
      kn: {
        hello: "ನಮಸ್ಕಾರ",
        remind: "ಕಡೆಯಿಂದ ಒಂದು ನೆನಪೋಲೆ.",
        bill: "ನಿಂದ ನಿಮ್ಮ ಬಿಲ್.",
        total: "ಒಟ್ಟು",
        paid: "ಬಂದಿದೆ",
        due: "ಬಾಕಿ",
      },
      bn: {
        hello: "নমস্কার",
        remind: "-এর পক্ষ থেকে একটি মনে করিয়ে দেওয়া।",
        bill: "-এর বিল।",
        total: "মোট",
        paid: "পাওয়া গেছে",
        due: "বাকি",
      },
      ta: {
        hello: "வணக்கம்",
        remind: " சார்பாக ஒரு நினைவூட்டல்.",
        bill: " இலிருந்து உங்கள் பில்.",
        total: "மொத்தம்",
        paid: "வந்தது",
        due: "பாக்கி",
      },
    } as const;
    const three = Object.fromEntries(
      (["kn", "bn", "ta"] as const).map((l) => {
        const w = L3[l];
        return [
          l,
          [
            `${w.hello}${name ? ` ${name}` : ""}, ${info.name}${kind === "remind" ? w.remind : w.bill}`,
            ...lines,
            `${w.total}: ${inr(j.total)}`,
            ...(j.paid > 0 ? [`${w.paid}: ${inr(j.paid)}`] : []),
            `${w.due}: ${inr(j.due_amount)}`,
          ].join("\n"),
        ];
      }),
    ) as { kn: string; bn: string; ta: string };
    const all = (cust?.phone ?? "").replace(/\D/g, "");
    // an Indian mobile: ten digits starting 6 to 9, with an optional 91 or 0 in front; anything else is no phone
    const m = /^(?:91|0)?([6-9]\d{9})$/.exec(all);
    const phone = m?.[1] ?? null;
    const upi = (deps.env.UPI_ID ?? "").trim();
    const upiOk = /^[\w.-]{2,}@[A-Za-z][\w.-]{1,}$/.test(upi) && j.due_amount > 0;
    return {
      kind,
      text: { hi, en, ...three },
      phone,
      wa_url:
        phone && !(kind === "remind" && j.due_amount === 0)
          ? `https://wa.me/91${phone}?text=${encodeURIComponent(lang === "en" ? en : lang === "hi" ? hi : three[lang])}`
          : null,
      upi_url: upiOk
        ? `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(info.name)}&am=${j.due_amount}&cu=INR&tn=${encodeURIComponent(`Job ${j.number}`)}`
        : null,
      due: j.due_amount,
    };
  });
}
