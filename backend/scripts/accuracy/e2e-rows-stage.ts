// The stage and demo sentences (docs/voice-test-sentences.md section 6, the pitch plan) as a nervous presenter or the
// speech service might say them: word order changed, fillers, Devanagari, English, number words, "rupaye/rs", missing
// "ji", ASR slips ("bil", "mile" as "mili"). Format: see the top of e2e-rows.ts.
import type { E2EExpect, E2ELang, E2ERow, Turn } from "./e2e-rows.ts";

const t = (say: string, more: Omit<Turn, "say"> = {}): Turn => ({ say, ...more });
const row = (
  id: string,
  lang: E2ELang,
  cat: string,
  customer: string,
  turns: Turn[],
  expect: E2EExpect,
  user: E2ERow["user"] = "imran",
): E2ERow => ({
  id,
  lang,
  cat,
  user,
  turns,
  expect: { customer, ...(turns.length > 1 && { speak: [] }), ...expect },
});

const fan = { jobs: 1, total: 700, paid: 700, due: 0, pay: "full" } as const;
const deck = { jobs: 1, total: 3000, paid: 1500, due: 1500, cost: 1000, pay: "part" } as const;
const hero = { jobs: 1, total: 2500, paid: 0, due: 2500, cost: 1610, pay: "pending" } as const;

// a deleted job is gone, so these rows compare no customer
const gone = (r: E2ERow): E2ERow => ({ ...r, expect: { jobs: 0 } });

export const STAGE_ROWS: E2ERow[] = [
  // I-2 new customer
  row(
    "stg-iqbal-1",
    "hi-latin",
    "stage",
    "Iqbal ji",
    [t("Iqbal ji ke ghar ceiling fan lagaya, 700 liye")],
    fan,
  ),
  row(
    "stg-iqbal-2",
    "hi-latin",
    "stage",
    "Imtiaz ji",
    [t("matlab Imtiaz ji ke yahan ceiling fan lagaya, saat sau rupaye mile")],
    fan,
  ),
  row(
    "stg-iqbal-3",
    "hi-deva",
    "stage",
    "Irfan ji",
    [t("इरफ़ान जी के घर सीलिंग फैन लगाया सात सौ लिए")],
    fan,
  ),
  row(
    "stg-iqbal-4",
    "en",
    "stage",
    "Ishaan ji",
    [t("Installed a ceiling fan at Ishaan ji's house, got 700 rupees")],
    fan,
  ),
  row(
    "stg-iqbal-5",
    "hinglish",
    "stage",
    "Idris ji",
    [t("ceiling fan lagaya Idris ke ghar, 700 rs liye")],
    fan,
  ),
  // I-3 correction while the read-back is held
  row(
    "stg-corr-1",
    "hi-latin",
    "stage",
    "Jamal ji",
    [
      t("Jamal ji ke ghar ceiling fan lagaya, 700 liye"),
      t("nahi, barah sau", { correction: true }),
    ],
    { jobs: 1, total: 1200, paid: 1200 },
  ),
  row(
    "stg-corr-2",
    "hi-latin",
    "stage",
    "Jasbir ji",
    [
      t("Jasbir ji ke ghar ceiling fan lagaya, 700 liye"),
      t("nahi nahi bara sau", { correction: true }),
    ],
    { jobs: 1, total: 1200, paid: 1200 },
  ),
  row(
    "stg-corr-3",
    "hi-latin",
    "stage",
    "Javed ji",
    [
      t("Javed ji ke ghar ceiling fan lagaya, 700 liye"),
      t("galat tha, 1200 hai", { correction: true }),
    ],
    { jobs: 1, total: 1200, paid: 1200 },
  ),
  row(
    "stg-corr-4",
    "en",
    "stage",
    "Jolly ji",
    [
      t("Fixed a ceiling fan at Jolly ji's, got 700"),
      t("no, twelve hundred", { correction: true }),
    ],
    { jobs: 1, total: 1200, paid: 1200 },
  ),
  row(
    "stg-corr-5",
    "hi-deva",
    "stage",
    "Jagdish ji",
    [t("जगदीश जी के घर सीलिंग फैन लगाया 700 लिए"), t("नहीं बारह सौ", { correction: true })],
    { jobs: 1, total: 1200, paid: 1200 },
  ),
  // I-3b parts cost on the job page
  row(
    "stg-parts-1",
    "hi-latin",
    "stage",
    "Dilip ji",
    [t("Dilip ji ke ghar ceiling fan lagaya, 1200 liye"), t("parts cost 300", { page: true })],
    { jobs: 1, total: 1200, paid: 1200, cost: 300 },
  ),
  row(
    "stg-parts-2",
    "hi-latin",
    "stage",
    "Karan ji",
    [t("Karan ji ke ghar ceiling fan lagaya, 1200 liye"), t("parts ke 300 lage", { page: true })],
    { jobs: 1, total: 1200, paid: 1200, cost: 300 },
  ),
  row(
    "stg-parts-3",
    "hi-deva",
    "stage",
    "Kunal ji",
    [t("कुणाल जी के घर सीलिंग फैन लगाया 1200 लिए"), t("पार्ट्स कॉस्ट 300", { page: true })],
    { jobs: 1, total: 1200, paid: 1200, cost: 300 },
  ),
  row(
    "stg-parts-4",
    "en",
    "stage",
    "Eknath ji",
    [t("Fixed a ceiling fan at Eknath ji's, got 1200"), t("parts were 300", { page: true })],
    { jobs: 1, total: 1200, paid: 1200, cost: 300 },
  ),
  // I-4 delete
  gone(
    row(
      "stg-del-1",
      "hi-latin",
      "stage",
      "Manoj ji",
      [t("Manoj ji ke ghar ceiling fan lagaya, 700 liye"), t("yeh job galti se bana, hata do")],
      { jobs: 0 },
    ),
  ),
  gone(
    row(
      "stg-del-2",
      "hi-latin",
      "stage",
      "Naveen ji",
      [t("Naveen ji ke ghar ceiling fan lagaya, 700 liye"), t("galti se ban gaya, delete kar do")],
      { jobs: 0 },
    ),
  ),
  gone(
    row(
      "stg-del-3",
      "en",
      "stage",
      "Omkar ji",
      [t("Fixed a fan at Omkar ji's, got 700"), t("this job was a mistake, remove this job")],
      { jobs: 0 },
    ),
  ),
  gone(
    row(
      "stg-del-4",
      "hi-deva",
      "stage",
      "Prakash ji",
      [t("प्रकाश जी के घर सीलिंग फैन लगाया 700 लिए"), t("यह जॉब गलती से बना हटा दो")],
      { jobs: 0 },
    ),
  ),
  // I-0 the deck sentence (two parts, bill, part payment)
  row(
    "stg-deck-1",
    "hi-latin",
    "stage",
    "Ranade ji",
    [t("Ranade ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile.")],
    deck,
  ),
  row(
    "stg-deck-2",
    "hi-latin",
    "stage",
    "Pendse ji",
    [
      t(
        "Pendse ji ke yahan fan badla parts 700 MCB lagaya parts 300 teen hazaar ka bil, dedh hazaar mile",
      ),
    ],
    deck,
  ),
  row(
    "stg-deck-3",
    "hi-deva",
    "stage",
    "Rajan ji",
    [t("राजन जी के यहां फैन बदला पार्ट्स 700 एमसीबी लगाया पार्ट्स 300 3000 का बिल 1500 मिले")],
    deck,
  ),
  row(
    "stg-deck-4",
    "en",
    "stage",
    "Ramesh ji",
    [
      t(
        "At Ramesh ji's I replaced the fan, parts 700, fitted an MCB, parts 300, bill 3000, received 1500",
      ),
    ],
    deck,
  ),
  row(
    "stg-deck-5",
    "hinglish",
    "stage",
    "Sumit ji",
    [
      t(
        "haan toh Sumit ji ke yahan fan badla, parts ka 700, MCB lagaya, parts 300, total bill 3000 rupaye, 1500 rupaye mile",
      ),
    ],
    deck,
  ),
  row(
    "stg-deck-6",
    "hi-latin",
    "stage",
    "Rustam ji",
    [
      t("Rustam ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile."),
      t("Rustam ji ne bache 1500 bhi de diye MCB ke"),
    ],
    { jobs: 1, total: 3000, paid: 3000, due: 0, cost: 1000, pay: "full" },
  ),
  row(
    "stg-deck-7",
    "hi-deva",
    "stage",
    "Sandeep ji",
    [
      t("संदीप जी के यहां फैन बदला पार्ट्स 700 एमसीबी लगाया पार्ट्स 300 3000 का बिल 1500 मिले"),
      t("संदीप जी ने बचे 1500 भी दे दिए एमसीबी के"),
    ],
    { jobs: 1, total: 3000, paid: 3000, due: 0, cost: 1000, pay: "full" },
  ),
  row(
    "stg-deck-8",
    "hi-latin",
    "stage",
    "Tarun ji",
    [
      t("Tarun ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile."),
      t("unhone baaki ke paise bhi de diye"),
    ],
    { jobs: 1, total: 3000, paid: 3000, due: 0, cost: 1000, pay: "full" },
  ),
  // I-1 the hero sentence: four parts lines, bill, baaki
  row(
    "stg-hero-1",
    "hi-latin",
    "stage",
    "Umesh ji",
    [
      t(
        "Umesh ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, geyser ke 900 lage, 2500 lunga, baaki",
      ),
    ],
    hero,
  ),
  row(
    "stg-hero-2",
    "hi-deva",
    "stage",
    "Vimal ji",
    [t("विमल जी के यहां फैन के 400 लगे मिक्सर के 250 लगे स्विच के 60 लगे गीजर के 900 लगे 2500 लूंगा बाकी")],
    hero,
  ),
  row(
    "stg-hero-3",
    "en",
    "stage",
    "Vinod ji",
    [
      t(
        "At Vinod ji's: fan parts 400, mixer 250, switch 60, geyser 900, I will charge 2500, payment pending",
      ),
    ],
    hero,
  ),
  row(
    "stg-hero-4",
    "hinglish",
    "stage",
    "Yogesh ji",
    [
      t(
        "woh Yogesh ji ke yahan fan ka 400, mixer ka 250, switch ka 60 aur geyser ka 900 laga, 2500 rupaye bill hai, baaki hai abhi",
      ),
    ],
    hero,
  ),
  // I-11 waiting parts
  row("stg-wait-1", "hi-latin", "stage", "Zubin ji", [t("Zubin ji ke yahan parts ka wait hai")], {
    jobs: 1,
    status: "waiting_parts",
  }),
  row("stg-wait-2", "hi-latin", "stage", "Aman ji", [t("parts ka intezaar hai Aman ji ke yahan")], {
    jobs: 1,
    status: "waiting_parts",
  }),
  row("stg-wait-3", "hi-deva", "stage", "Hitesh ji", [t("हितेश जी के यहां पार्ट्स का वेट है")], {
    jobs: 1,
    status: "waiting_parts",
  }),
  row("stg-wait-4", "en", "stage", "Akash ji", [t("Waiting for parts at Akash ji's place")], {
    jobs: 1,
    status: "waiting_parts",
  }),
  // I-6 part payment on an existing job
  row(
    "stg-pay-1",
    "hi-latin",
    "stage",
    "Bhanu ji",
    [
      t("Bhanu ji ka pankha theek kiya, 3000 ka bill, 1500 mile"),
      t("Bhanu ji ne 1500 aur de diye"),
    ],
    { jobs: 1, total: 3000, paid: 3000, due: 0 },
  ),
  row(
    "stg-pay-2",
    "hi-deva",
    "stage",
    "Brij ji",
    [t("ब्रिज जी का पंखा ठीक किया 3000 का बिल 1500 मिले"), t("ब्रिज जी ने 1500 और दे दिए")],
    { jobs: 1, total: 3000, paid: 3000, due: 0 },
  ),
  row(
    "stg-pay-3",
    "en",
    "stage",
    "Cyrus ji",
    [t("Fixed Cyrus ji's fan, bill 3000, got 1500"), t("Cyrus ji gave another 1500")],
    { jobs: 1, total: 3000, paid: 3000, due: 0 },
  ),
  // manager: new job and assign, word order and fillers
  row(
    "stg-mgr-1",
    "hi-latin",
    "stage",
    "Hardik ji",
    [t("Naya job, Hardik ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai")],
    { jobs: 1, assignee: "Raju" },
    "meena",
  ),
  row(
    "stg-mgr-2",
    "hi-latin",
    "stage",
    "Dhingra ji",
    [t("Raju ko do, Dhingra ji ki Hector, self start nahi ho raha, naya job")],
    { jobs: 1, assignee: "Raju" },
    "meena",
  ),
  row(
    "stg-mgr-3",
    "hi-deva",
    "stage",
    "Ehsan ji",
    [t("नया जॉब एहसान जी की एक्टिवा सेल्फ स्टार्ट नहीं हो रहा राजू को दो कल तक देनी है")],
    { jobs: 1, assignee: "Raju" },
    "meena",
  ),
  row(
    "stg-mgr-4",
    "en",
    "stage",
    "Faisal ji",
    [t("New job, Faisal ji's Venue, self start not working, give it to Raju, due tomorrow")],
    { jobs: 1, assignee: "Raju" },
    "meena",
  ),
  row(
    "stg-mgr-5",
    "hinglish",
    "stage",
    "Ganesh ji",
    [t("haan toh ek naya job hai Ganesh ji ki Nexon, self start nahi ho raha, woh Salim ko de do")],
    { jobs: 1, assignee: "Salim" },
    "meena",
  ),
  row(
    "stg-mgr-6",
    "hi-latin",
    "stage",
    "Verma ji",
    [t("Verma ji ka number 9876543210 hai")],
    { target: "Verma ji", kind: "saved" },
    "meena",
  ),
];
