// Every line the demo video says into the app (docs/video/DEMO-VIDEO-PLAYBOOK.md), run in recording order on a
// freshly seeded in-memory database, through the real /api/say and /api/ask. Each line is checked against what the
// playbook promises. Nothing touches the local or live database.
//
//   node scripts/demo/run.ts            the rules alone (no model key)
//   node scripts/demo/run.ts --model    with the model as the live app reads (keys from ../.env; real calls)
//   node scripts/demo/run.ts --deva     the lines as the phone's Hindi recogniser writes them (Devanagari)
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { SayResponse } from "@kaamkosh/shared/types";
import { buildApp } from "../../src/app.ts";
import { clearAll, connectTest } from "../../src/db.ts";
import { seedIfEmpty } from "../../src/seed.ts";

const MODEL = process.argv.includes("--model");
const DEVA = process.argv.includes("--deva");

const env: Record<string, string> = { SIGNUP_OTP_IN_REPLY: "true" };
if (MODEL)
  for (const line of readFileSync(new URL("../../../.env", import.meta.url), "utf8").split("\n")) {
    const m = line.match(/^(LLM_API_KEY|LLM_BASE_URL|LLM_MODEL|GEMINI_API_KEY)=(.*)$/);
    if (m) env[m[1] as string] = (m[2] as string).replace(/^["']|["']$/g, "");
  }

const db = await connectTest();
await clearAll(db);
let current = new Date();
await seedIfEmpty(db, current, 5);
const calls: string[] = [];
const app = buildApp({
  db,
  now: () => new Date(current),
  env,
  fetch: (async (input: string | URL | Request, init?: RequestInit) => {
    const res = await globalThis.fetch(input, init);
    calls.push(`${String(input).replace(/\?.*/, "").slice(0, 60)} ${res.status}`);
    if (res.status === 429 && process.env.DEMO_DEBUG)
      console.log(
        `429: ${(await res.clone().text()).replace(/gsk_\w+|AIza[\w-]+/g, "<key>").slice(0, 400)}`,
      );
    return res;
  }) as typeof fetch,
});
await app.ready();

async function login(mobile: string, otp: string): Promise<string> {
  const res = await app.inject({ method: "POST", url: "/api/login", payload: { mobile, otp } });
  return (JSON.parse(res.body) as { token: string }).token;
}
function form(fields: Record<string, string>) {
  const b = `----demo${randomUUID()}`;
  const body = Object.entries(fields)
    .map(([k, v]) => `--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)
    .join("");
  return { body: `${body}--${b}--\r\n`, type: `multipart/form-data; boundary=${b}` };
}
// with the model, a pause between lines as when filming: the free tier allows about 8,000 tokens a minute
const pause = () => (MODEL ? new Promise((done) => setTimeout(done, 9000)) : Promise.resolve());
async function say(
  token: string,
  text: string,
  screen = "jobs",
  extra: Record<string, string> = {},
): Promise<SayResponse> {
  await pause();
  const { body, type } = form({
    client_id: randomUUID(),
    screen,
    source: "device_speech",
    text,
    ...extra,
  });
  const res = await app.inject({
    method: "POST",
    url: "/api/say",
    headers: { "content-type": type, authorization: `Bearer ${token}` },
    payload: body,
  });
  current = new Date(current.getTime() + 2000);
  const parsed = JSON.parse(res.body) as SayResponse;
  modes[parsed.mode?.nlu ?? "none"] = (modes[parsed.mode?.nlu ?? "none"] ?? 0) + 1;
  return parsed;
}
async function ask(token: string, text: string): Promise<{ reply: { en: string } }> {
  await pause();
  const res = await app.inject({
    method: "POST",
    url: "/api/ask",
    headers: { authorization: `Bearer ${token}` },
    payload: { client_id: randomUUID(), text },
  });
  current = new Date(current.getTime() + 2000);
  return JSON.parse(res.body);
}
/** The newest live job of a customer whose name starts with `name`, as the job page shows it. */
const modes: Record<string, number> = {};
let shopOf = 0;
async function as(mobile: string, otp: string): Promise<string> {
  const t = await login(mobile, otp);
  shopOf = Number(
    (
      await db.query<{ shop_id: number }>('SELECT shop_id FROM "user" WHERE phone = $1', [mobile])
    )[0]?.shop_id,
  );
  return t;
}
async function jobOf(name: string) {
  const rows = await db.query<Record<string, unknown>>(
    `SELECT j.id, j.number, j.total, j.paid, j.status, j.payment, j.due_date, j.deleted_at, c.name, c.phone,
            u.name AS tech,
            (SELECT coalesce(sum(i.amount), 0) FROM job_item i WHERE i.job_id = j.id AND i.kind = 'cost') AS cost_items,
            (SELECT count(*) FROM job_item i WHERE i.job_id = j.id AND i.kind = 'cost') AS n_cost
       FROM job j JOIN customer c ON c.id = j.customer_id LEFT JOIN "user" u ON u.id = j.assigned_to
      WHERE c.name ILIKE $1 AND j.shop_id = $2 ORDER BY j.created_at DESC, j.id DESC LIMIT 1`,
    [`${name}%`, shopOf],
  );
  return rows[0] ?? null;
}

type Check = { beat: string; said: string; ok: boolean; got: string };
const out: Check[] = [];
function check(beat: string, said: string, ok: boolean, got: string) {
  out.push({ beat, said, ok, got });
  console.log(`${ok ? "PASS" : "FAIL"}  ${beat}  "${said}"\n      ${got}`);
}
const en = (r: { reply?: { en?: string }; intent?: string } | null) =>
  `${r?.intent ? `[${r.intent}] ` : ""}${r?.reply?.en ?? JSON.stringify(r)}`;
const L = (latin: string, deva: string) => (DEVA ? deva : latin);

// ---------------------------------------------------------------- A. Imran on the phone
const imran = await as("9000000001", "1111");

let said = L(
  "Rathi ji. Fan swapped, parts 700. New MCB, parts 250. Switchboard rewired, parts 300. I charged 3,000, he paid 1,500.",
  "राठी जी फैन बदला पार्ट्स 700 नया एमसीबी पार्ट्स 250 स्विचबोर्ड रिवायर पार्ट्स 300 टोटल 3000 चार्ज किया 1500 मिले",
);
let r = await say(imran, said);
let j = await jobOf(DEVA ? "R" : "Rathi");
check(
  "I-0 deck sentence",
  said,
  Number(j?.total) === 3000 && Number(j?.cost_items) === 1250 && Number(j?.paid) === 1500,
  `${en(r)} | job ${j?.name} total ${j?.total} cost ${j?.cost_items} (${j?.n_cost} items) paid ${j?.paid}`,
);

said = L(
  "Verma ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, geyser ke 900 lage, 2500 lunga",
  "वर्मा जी के यहां फैन के 400 लगे मिक्सर के 250 लगे स्विच के 60 लगे गीजर के 900 लगे 2500 लूंगा",
);
r = await say(imran, said);
j = await jobOf(DEVA ? "V" : "Verma");
check(
  "I-1 hero",
  said,
  Number(j?.total) === 2500 && Number(j?.cost_items) === 1610 && Number(j?.n_cost) === 4,
  `${en(r)} | job ${j?.name} total ${j?.total} cost ${j?.cost_items} (${j?.n_cost} items) paid ${j?.paid}`,
);

said = L("Iqbal ji ke ghar ceiling fan lagaya, 700 liye", "इकबाल जी के घर सीलिंग फैन लगाया 700 लिए");
r = await say(imran, said);
j = await jobOf(DEVA ? "I" : "Iqbal");
check(
  "I-2 new customer",
  said,
  Number(j?.total) === 700 && Number(j?.paid) === 700,
  `${en(r)} | ${j?.name} total ${j?.total} paid ${j?.paid}`,
);
const iqbal = j?.name as string;

said = L("nahi, barah sau", "नहीं बारह सौ");
r = await say(imran, said);
j = await jobOf(iqbal);
check("I-3 correct", said, Number(j?.total) === 1200, `${en(r)} | total ${j?.total}`);

said = L("parts cost 300", "पार्ट्स कॉस्ट 300");
r = await say(imran, said, "job", { job_id: String(j?.id) });
j = await jobOf(iqbal);
check(
  "I-3b edit on the job page",
  said,
  Number(j?.total) === 1200 && r.intent === "correct" && /parts cost/.test(en(r)),
  `${en(r)} | total ${j?.total}`,
);

said = L("yeh job galti se bana, hata do", "यह जॉब गलती से बना हटा दो");
r = await say(imran, said, "job", { job_id: String(j?.id) });
j = await jobOf(iqbal);
check("I-4 delete", said, r.intent === "remove_job" && j?.deleted_at != null, `${en(r)}`);

said = L("undo", "अनडू");
r = await say(imran, said);
j = await jobOf(iqbal);
check("I-5 undo", said, j?.deleted_at == null, `${en(r)} | deleted ${j?.deleted_at}`);

said = L("Rane ji ne 1500 aur de diye", "राणे जी ने 1500 और दे दिए");
const before = await jobOf("Rane");
r = await say(imran, said);
j = await jobOf("Rane");
check(
  "I-6 part payment",
  said,
  j?.id === before?.id && Number(j?.paid) === Number(before?.paid) + 1500,
  `${en(r)} | Rane job ${j?.number} paid ${before?.paid} -> ${j?.paid} of ${j?.total}`,
);

said = L("kiska paisa baaki hai?", "किसका पैसा बाकी है");
r = await say(imran, said);
check("I-7 who owes", said, /6 jobs unpaid, ₹13,300/.test(en(r)), en(r));
{
  const a = await ask(imran, said);
  check("I-7 who owes (Ask)", said, /₹13,300 pending, on 6 jobs/.test(en(a)), en(a));
}

for (const [beat, q, want] of [
  ["I-8 last month", L("Pichhle mahine kitna kamaya?", "पिछले महीने कितना कमाया"), /October/],
  [
    "I-8 this month",
    L("is mahine ka profit kitna hai?", "इस महीने का प्रॉफिट कितना है"),
    /Nov.*(profit|loss)/i,
  ],
] as const) {
  const a = await ask(imran, q);
  check(beat, q, want.test(en(a)), en(a));
}

said = L("Sharma ji ke yahan pehle kya kiya tha?", "शर्मा जी के यहां पहले क्या किया था");
r = await say(imran, said);
check("I-10 history", said, /earlier job/i.test(en(r)), en(r));

said = L("Hira ji ke yahan parts ka wait hai", "हीरा जी के यहां पार्ट्स का वेट है");
r = await say(imran, said);
j = await jobOf(DEVA ? "H" : "Hira");
check(
  "I-11 waiting parts",
  said,
  j?.status === "waiting_parts",
  `${en(r)} | ${j?.name} ${j?.status}`,
);

// ---------------------------------------------------------------- B. Raju on the phone
const raju = await as("9000000003", "3333");
said = L("mera aaj ka kaam", "मेरा आज का काम");
r = await say(raju, said);
check("R-1 my work", said, /3 open jobs/.test(en(r)), en(r));

said = L(
  "Kohli ji ki XUV700, steering rack kharab hai, naya lagana padega, saadhe teen hazaar ka kharcha hai",
  "कोहली जी की XUV700 स्टीयरिंग रैक खराब है नया लगाना पड़ेगा साढ़े तीन हजार का खर्चा है",
);
r = await say(raju, said);
const req = await db.query<{ amount: number; decision: string | null }>(
  `SELECT u.amount, u.decision FROM job_update u JOIN job j ON j.id = u.job_id WHERE j.number = 143
    AND u.amount_kind = 'estimate' ORDER BY u.id DESC LIMIT 1`,
);
check(
  "R-2 cost request",
  said,
  Number(req[0]?.amount) === 3500,
  `${en(r)} | request ${req[0]?.amount} ${req[0]?.decision ?? "pending"}`,
);

// ---------------------------------------------------------------- C. Meena on the web
const meena = await as("9000000002", "2222");
said = L("Kohli ji ka 3500 manzoor hai, kar do", "कोहली जी का 3500 मंजूर है कर दो");
r = await say(meena, said);
check("M-2 approve", said, /approved/i.test(en(r)), en(r));

said = L("Rathod ji ki Ecosport Salim ko do", "राठौड़ जी की इकोस्पोर्ट सलीम को दे दो");
r = await say(meena, said);
j = await jobOf("Rathod");
check("M-3 assign new", said, j?.tech === "Salim", `${en(r)} | ${j?.number} -> ${j?.tech}`);

said = L("Singh ji ki Bolero Deepak ko do", "सिंह जी की बोलेरो दीपक को दे दो");
r = await say(meena, said);
j = await jobOf("Singh");
check("M-4 assign running", said, j?.tech === "Deepak", `${en(r)} | ${j?.number} -> ${j?.tech}`);

said = L(
  "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai",
  "नया जॉब वर्मा जी की एक्टिवा सेल्फ स्टार्ट नहीं हो रहा राजू को दो कल तक देनी है",
);
r = await say(meena, said);
j = await jobOf("Verma");
check(
  "M-5 new job",
  said,
  r.intent === "new_job" && j?.tech === "Raju" && j?.due_date != null,
  `${en(r)} | ${j?.number} ${j?.name} -> ${j?.tech} due ${j?.due_date}`,
);
const activa = j?.number;

said = L("Singh ji ka number 9876543210 hai", "सिंह जी का नंबर 9876543210 है");
r = await say(meena, said);
j = await jobOf("Singh");
check(
  "M-6 phone edit",
  said,
  String(j?.phone ?? "").endsWith("9876543210"),
  `${en(r)} | ${j?.phone}`,
);

said = L(
  "Verma ji ki Activa ka job galti se bana, hata do",
  "वर्मा जी की एक्टिवा का जॉब गलती से बना हटा दो",
);
r = await say(meena, said);
j = await jobOf("Verma");
check(
  "M-7 delete",
  said,
  r.intent === "remove_job" && j?.number === activa && j?.deleted_at != null,
  en(r),
);
said = L("undo", "अनडू");
r = await say(meena, said);
j = await jobOf("Verma");
check("M-7 undo", said, j?.deleted_at == null, en(r));

said = L("Sab theek hai", "सब ठीक है");
r = await say(meena, said);
check("M-8 confirm all", said, /confirmed/i.test(en(r)), en(r));

for (const [beat, q, want] of [
  ["M-9 earned", L("Is mahine kitna kamaya?", "इस महीने कितना कमाया"), /Nov.*billed/i],
  [
    "M-9 by technician",
    L("Is mahine kisne kitne job kiye?", "इस महीने किसने कितने जॉब किए"),
    /Deepak|Raju|Salim/,
  ],
  ["M-9 who owes", L("Kiska paisa baaki hai?", "किसका पैसा बाकी है"), /₹2,800 pending, on 3 jobs/],
] as const) {
  const a = await ask(meena, q);
  check(beat, q, want.test(en(a)), en(a));
}

said = L("Kiska paisa baaki hai?", "किसका पैसा बाकी है");
r = await say(meena, said);
check("M-9 who owes (Jobs mic)", said, /3 jobs unpaid, ₹2,800/.test(en(r)), en(r));

const failed = out.filter((c) => !c.ok);
console.log(`nlu modes: ${JSON.stringify(modes)}; model calls: ${calls.length}`);
for (const c of [...new Set(calls)]) console.log(`  ${c} x${calls.filter((x) => x === c).length}`);
console.log(
  `\n${out.length - failed.length}/${out.length} passed${MODEL ? " (model)" : " (rules)"}${DEVA ? " (Devanagari)" : ""}`,
);
await app.close();
process.exit(failed.length ? 1 : 0);
