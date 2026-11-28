// The golden set (Phase 8): sentences a shop says, with what they mean, written from what the speaker means and not
// from what the parser answers. `golden.test.ts` runs every one through the rules and keeps a ratchet: a sentence that
// passes may never fail, and a known miss that starts passing must come off the baseline.
import { MORE } from "./golden.more.ts";

export type Expect = {
  intent?: string;
  ref?: string | null;
  amount?: number | null;
  amount_kind?: "charged" | "estimate" | "total" | null;
  payment?: "received" | "pending" | null;
  status?: "in_progress" | "waiting_parts" | "completed" | null;
  due?: string | null;
  paid_now?: number | null;
  discount?: number | null;
};
export type Golden = { id: string; ctx: "team" | "solo"; text: string; expect: Expect };

const t = (id: string, text: string, expect: Expect): Golden => ({ id, ctx: "team", text, expect });
const s = (id: string, text: string, expect: Expect): Golden => ({ id, ctx: "solo", text, expect });

const BASE: Golden[] = [
  // ---- a mechanic's shop, Hinglish
  t("m01", "Sharma ji ki Swift, brake pad badle, pandrah sau rupaye", {
    intent: "update_job",
    ref: "v1",
    amount: 1500,
    amount_kind: "charged",
  }),
  t("m02", "Sharma ji ki Swift ka brake pad badla, 1500 liye", {
    intent: "update_job",
    ref: "v1",
    amount: 1500,
    payment: "received",
  }),
  t("m03", "Khan sahab ki Splendor, chain set badla, 900, gaadi de di", {
    intent: "update_job",
    ref: "v3",
    amount: 900,
    status: "completed",
  }),
  t("m04", "Iyer ji ki i20 ka AC compressor kharab hai, 8000 lagega", {
    intent: "update_job",
    ref: "v4",
    amount: 8000,
    amount_kind: "estimate",
  }),
  t("m05", "Patel ji ki Alto mein clutch plate ghis gayi, nayi dalni padegi", {
    intent: "update_job",
    ref: "v6",
    amount: null,
  }),
  t("m06", "Singh ji ki Bolero ka kaam ho gaya", {
    intent: "update_job",
    ref: "v7",
    status: "completed",
  }),
  t("m07", "Joshi ji ki Pulsar, parts ka wait hai", {
    intent: "update_job",
    ref: "v5",
    status: "waiting_parts",
  }),
  t("m08", "Dubey ji ki Dzire ka service, 2200 baaki", {
    intent: "update_job",
    ref: "v8",
    amount: 2200,
    payment: "pending",
  }),
  t("m09", "Thomas ji ki Access, oil change, 450 mile", {
    intent: "update_job",
    ref: "v9",
    amount: 450,
    payment: "received",
  }),
  t("m10", "Verma ji ki Activa ka brake shoe badla, 350", {
    intent: "update_job",
    ref: "v10",
    amount: 350,
    amount_kind: "charged",
  }),
  t("m11", "naya job Sharma ji ki WagonR, engine se awaaz aa rahi hai", {
    intent: "new_job",
    ref: "v2",
  }),
  t("m12", "Sharma ji ki WagonR 4321 ka clutch badla 3500", {
    intent: "update_job",
    ref: "v2",
    amount: 3500,
  }),
  t("m13", "Singh ji ki Bolero ka bill saadhe teen hazaar", {
    intent: "update_job",
    ref: "v7",
    amount: 3500,
  }),
  t("m14", "Joshi ji ki Pulsar dhai sau rupaye", { intent: "update_job", ref: "v5", amount: 250 }),
  t("m15", "Patel ji ki Alto ka dedh hazaar", { intent: "update_job", ref: "v6", amount: 1500 }),
  t("m16", "Patel ji ki Alto unnaas sau", { intent: "update_job", ref: "v6", amount: 4900 }),
  t("m17", "Singh ji ki Bolero pachhattar sau", { intent: "update_job", ref: "v7", amount: 7500 }),
  t("m18", "Joshi ji ki Pulsar sattar rupaye", { intent: "update_job", ref: "v5", amount: 70 }),
  t("m19", "Thomas ji ki Access, saadhe chaar sau", {
    intent: "update_job",
    ref: "v9",
    amount: 450,
  }),
  t("m20", "Dubey ji ki Dzire dhai hazaar", { intent: "update_job", ref: "v8", amount: 2500 }),
  t("m21", "Khan sahab ki Splendor, bees hazaar", {
    intent: "update_job",
    ref: "v3",
    amount: 20000,
  }),
  t("m22", "Verma ji ki Activa, do hazaar paanch sau", {
    intent: "update_job",
    ref: "v10",
    amount: 2500,
  }),
  // ---- English
  t("e01", "Sharma ji's Swift, replaced brake pads, fifteen hundred rupees", {
    intent: "update_job",
    ref: "v1",
    amount: 1500,
  }),
  t("e02", "Khan sahab Splendor chain set done, 900 received", {
    intent: "update_job",
    ref: "v3",
    amount: 900,
    payment: "received",
  }),
  t("e03", "Iyer ji i20 estimate 6000 for AC repair", {
    intent: "update_job",
    ref: "v4",
    amount: 6000,
    amount_kind: "estimate",
  }),
  t("e04", "Patel ji Alto needs a new clutch, waiting for parts", {
    intent: "update_job",
    ref: "v6",
    status: "waiting_parts",
  }),
  t("e05", "Singh ji Bolero work is complete", {
    intent: "update_job",
    ref: "v7",
    status: "completed",
  }),
  t("e06", "Sharma ji's Swift two thousand five hundred", {
    intent: "update_job",
    ref: "v1",
    amount: 2500,
  }),
  t("e07", "Khan sahab Splendor five hundred fifty rupees", {
    intent: "update_job",
    ref: "v3",
    amount: 550,
  }),
  // ---- Devanagari
  t("d01", "शर्मा जी की स्विफ्ट, ब्रेक पैड बदले, पंद्रह सौ रुपये", {
    intent: "update_job",
    ref: "v1",
    amount: 1500,
  }),
  t("d02", "खान साहब की स्प्लेंडर, चेन सेट बदला, नौ सौ रुपये लिए", {
    intent: "update_job",
    ref: "v3",
    amount: 900,
    payment: "received",
  }),
  t("d03", "अय्यर जी की आई ट्वेंटी में एसी खराब है, आठ हज़ार लगेंगे", {
    intent: "update_job",
    ref: "v4",
    amount: 8000,
    amount_kind: "estimate",
  }),
  t("d04", "पटेल जी की ऑल्टो का काम हो गया", {
    intent: "update_job",
    ref: "v6",
    status: "completed",
  }),
  t("d05", "वर्मा जी की एक्टिवा, पार्ट्स का इंतज़ार है", {
    intent: "update_job",
    ref: "v10",
    status: "waiting_parts",
  }),
  t("d06", "थॉमस जी की एक्सेस में ऑयल बदला, साढ़े चार सौ", {
    intent: "update_job",
    ref: "v9",
    amount: 450,
  }),
  // ---- commands
  t("c01", "undo", { intent: "undo" }),
  t("c02", "hata do", { intent: "undo" }),
  t("c03", "nahi, barah sau", { intent: "correct" }),
  t("c04", "kitne job parts ke wait mein hain", { intent: "ask_count" }),
  t("c05", "sab theek hai", { intent: "confirm_jobs" }),
  t("c06", "Sharma ji ki Swift ka kya hua", { intent: "ask_status", ref: "v1" }),
  t("c07", "mera aaj ka kaam", { intent: "ask_mine" }),
  t("c08", "Sharma ji ki Swift ka history dikhao", { intent: "ask_history", ref: "v1" }),
  t("c09", "kitne job baaki hain", { intent: "ask_count" }),
  t("c10", "job 141 hata do", { intent: "remove_job" }),
  t("c11", "Sharma ji ka number 9876543210 hai", { intent: "edit_field" }),
  t("c12", "Sharma ji ki jagah Rohini hai", { intent: "edit_field" }),
  t("c13", "Sharma ji ki Swift Raju ko do", { intent: "schedule" }),
  t("c14", "Sharma ji ki Swift kal tak deni hai", { intent: "schedule", due: "tomorrow" }),
  // ---- wrong-rupee traps: none of these numbers is money
  t("w01", "Sharma ji ki Swift DL 4521 ka brake pad badla 800", {
    intent: "update_job",
    amount: 800,
  }),
  t("w02", "Sharma ji ka number 98765 4321 hai", { amount: null }),
  t("w03", "Sharma ji ki Swift ke 4 tyre badle", { intent: "update_job", amount: null }),
  t("w04", "Sharma ji ki Swift kal 3 baje aayegi, brake dekhna hai", {
    intent: "update_job",
    amount: null,
  }),
  t("w05", "job 141 ka kaam ho gaya", { intent: "update_job", amount: null, status: "completed" }),
  t("w06", "Sharma ji ki Swift ka kaam kal complete karenge", {
    intent: "update_job",
    status: null,
    due: "tomorrow",
  }),
  t("w07", "Patel ji ki Alto ka kaam complete nahi hua", {
    intent: "update_job",
    ref: "v6",
    status: "in_progress",
  }),
  t("w08", "Sharma ji ki Swift ka brake pad nahi badla", {
    intent: "update_job",
    ref: "v1",
    amount: null,
  }),
  t("w09", "Sharma ji ki Swift 1234 ka kaam ho gaya", {
    intent: "update_job",
    ref: "v1",
    amount: null,
    status: "completed",
  }),
  t("w10", "Khan sahab ki Splendor 2468 ka brake 600", {
    intent: "update_job",
    ref: "v3",
    amount: 600,
  }),
  // ---- an electrician working alone
  s("s01", "Mehta ji ke ghar MCB badli, 350 rupaye liye", {
    intent: "update_job",
    ref: "c3",
    amount: 350,
    payment: "received",
  }),
  s("s02", "Yadav ji ke yahan fan ka capacitor badla, 120", {
    intent: "update_job",
    ref: "c4",
    amount: 120,
  }),
  s("s03", "Bose ji ke ghar wiring ka kaam, 2500 lagega, kal se shuru", {
    intent: "update_job",
    ref: "c5",
    amount: 2500,
    amount_kind: "estimate",
  }),
  s("s04", "Nair ji ke ghar geyser ka element jala hua tha, badla, 900 baaki", {
    intent: "update_job",
    ref: "c6",
    amount: 900,
    payment: "pending",
  }),
  s("s05", "Rao ji ka inverter battery kharab, nayi lagani padegi", {
    intent: "update_job",
    ref: "c7",
    amount: null,
  }),
  s("s06", "Gupta ji ke dukaan mein 3 tube light lagayi, 600", {
    intent: "update_job",
    ref: "c2",
    amount: 600,
  }),
  s("s07", "Sharma ji ke ghar 16 amp MCB badla 350", {
    intent: "update_job",
    ref: "c1",
    amount: 350,
  }),
  s("s08", "Mehta ji ka AC 1.5 ton gas bhari 2800", {
    intent: "update_job",
    ref: "c3",
    amount: 2800,
  }),
  s("s09", "Yadav ji 40 watt bulb 120", { intent: "update_job", ref: "c4", amount: 120 }),
  s("s10", "Mehta ji changed MCB, 350 rupees received", {
    intent: "update_job",
    ref: "c3",
    amount: 350,
    payment: "received",
  }),
  s("s11", "Bose ji fan repair 400 pending", {
    intent: "update_job",
    ref: "c5",
    amount: 400,
    payment: "pending",
  }),
  // ---- plumber, AC, mobile
  s("p01", "Nair ji ke ghar tap leak theek kiya, 250 liye", {
    intent: "update_job",
    ref: "c6",
    amount: 250,
    payment: "received",
  }),
  s("p02", "Yadav ji ka bathroom ka pipe badla, 2 inch pipe, 800", {
    intent: "update_job",
    ref: "c4",
    amount: 800,
  }),
  s("p03", "Gupta ji ke yahan motor pump ki seal badli 1100 baaki", {
    intent: "update_job",
    ref: "c2",
    amount: 1100,
    payment: "pending",
  }),
  s("a01", "Rao ji ka AC gas bhari, 2200 rupaye mile", {
    intent: "update_job",
    ref: "c7",
    amount: 2200,
    payment: "received",
  }),
  s("a02", "Sharma ji ke ghar split AC install, 3500 baaki", {
    intent: "update_job",
    ref: "c1",
    amount: 3500,
    payment: "pending",
  }),
  s("a03", "Mehta ji ke ghar 1 ton AC ki service 1800", {
    intent: "update_job",
    ref: "c3",
    amount: 1800,
  }),
  s("x01", "Mehta ji ka phone screen badla, 2500 liye", {
    intent: "update_job",
    ref: "c3",
    amount: 2500,
    payment: "received",
  }),
  s("x02", "Bose ji ka mobile battery 600", { intent: "update_job", ref: "c5", amount: 600 }),

  // ---- how people really write and say it: symbols, fillers, spellings
  s("r01", "Mehta ji ke ghar MCB badli ₹350", { intent: "update_job", ref: "c3", amount: 350 }),
  s("r02", "Mehta ji ke ghar MCB badli Rs 350", { intent: "update_job", ref: "c3", amount: 350 }),
  s("r03", "Mehta ji ke ghar MCB badli 350/-", { intent: "update_job", ref: "c3", amount: 350 }),
  s("r04", "Mehta ji ke ghar MCB badli 1,350 rupaye", {
    intent: "update_job",
    ref: "c3",
    amount: 1350,
  }),
  s("r05", "Mehta ji ke ghar MCB badli teen sau pachaas rupay", {
    intent: "update_job",
    ref: "c3",
    amount: 350,
  }),
  s("r06", "haan toh Mehta ji ke ghar woh MCB badli thi, 350 liye", {
    intent: "update_job",
    ref: "c3",
    amount: 350,
    payment: "received",
  }),
  s("r07", "Mehta ji ke ghar MCB badli, matlab 350 rupaye liye maine", {
    intent: "update_job",
    ref: "c3",
    amount: 350,
    payment: "received",
  }),
  s("r08", "Mehta ji ne 350 de diye", {
    intent: "update_job",
    ref: "c3",
    amount: 350,
    payment: "received",
  }),
  s("r09", "Mehta ji ne abhi tak paise nahi diye, 800 baaki hain", {
    intent: "update_job",
    ref: "c3",
    amount: 800,
    payment: "pending",
  }),
  s("r10", "Mehta ji ke 1200 aaye", {
    intent: "update_job",
    ref: "c3",
    amount: 1200,
    payment: "received",
  }),
  s("r11", "Yadav ji ke ghar fan chalu nahi ho raha tha, winding jali thi, 650 mein theek kiya", {
    intent: "update_job",
    ref: "c4",
    amount: 650,
  }),
  s("r12", "Bose ji ka kaam ho gaya, paise baad mein denge", {
    intent: "update_job",
    ref: "c5",
    status: "completed",
  }),
  s("r13", "Nair ji ke yahan switch board badla, 900 total", {
    intent: "update_job",
    ref: "c6",
    amount: 900,
  }),
  s("r14", "Rao ji ka kaam kal karenge", {
    intent: "update_job",
    ref: "c7",
    due: "tomorrow",
    status: null,
  }),
  s("r15", "Gupta ji ko 3000 ka estimate diya", {
    intent: "update_job",
    ref: "c2",
    amount: 3000,
    amount_kind: "estimate",
  }),
  s("r16", "Sharma ji ka bijli ka meter lagana hai, 5000 lagenge", {
    intent: "update_job",
    ref: "c1",
    amount: 5000,
    amount_kind: "estimate",
  }),
  t("r17", "Khan sahab ki Splendor ka puncture, 100 rupaye", {
    intent: "update_job",
    ref: "v3",
    amount: 100,
  }),
  t("r18", "Iyer ji ki i20, 20 hazaar ka kaam hai, advance 5000 liya", {
    intent: "update_job",
    ref: "v4",
    paid_now: 5000,
  }),
  t("r19", "Dubey ji ki Dzire ka insurance ka kaam, body repair, 12000", {
    intent: "update_job",
    ref: "v8",
    amount: 12000,
  }),
  t("r20", "Singh ji ki Bolero ka tel badla aur filter bhi, 1800 sab mila ke", {
    intent: "update_job",
    ref: "v7",
    amount: 1800,
  }),
  t("r21", "Patel ji ki Alto aaj nahi aayi", { intent: "update_job", ref: "v6", amount: null }),
  t("r22", "Joshi ji ki Pulsar ka 2 din mein ho jayega", {
    intent: "update_job",
    ref: "v5",
    amount: null,
  }),
  t("r23", "Thomas ji ki Access ka kaam abhi chal raha hai", {
    intent: "update_job",
    ref: "v9",
    status: "in_progress",
    amount: null,
  }),
  t("r24", "Verma ji ki Activa ka kaam shuru kar diya", {
    intent: "update_job",
    ref: "v10",
    status: "in_progress",
  }),
  t("r25", "Sharma ji ki WagonR ready hai, le jaa sakte hain", {
    intent: "update_job",
    ref: "v2",
    status: "completed",
  }),
  t("r26", "Sharma ji ki WagonR ka 3500 hua", { intent: "update_job", ref: "v2", amount: 3500 }),
  t("r27", "Khan sahab ki Splendor ka 2000 se zyada nahi lagega", {
    intent: "update_job",
    ref: "v3",
    amount: 2000,
    amount_kind: "estimate",
  }),
  t("r28", "WagonR ka kya hua", { intent: "ask_status" }),
  t("r29", "pichhle hafte kya kya kiya tha Sharma ji ki Swift mein", {
    intent: "ask_history",
    ref: "v1",
  }),
  t("r30", "aaj kitna kaam hua", { intent: "ask_today" }),
  t("r31", "kitne job late hain", { intent: "ask_count" }),
  t("r32", "naya job Verma ji ki Activa, brake kharab hai", { intent: "new_job", ref: "v10" }),
  t("r33", "new job Patel ji ki Alto, AC not cooling", { intent: "new_job", ref: "v6" }),
  t("r34", "नया जॉब सिंह जी की बोलेरो, इंजन गरम हो रहा है", { intent: "new_job", ref: "v7" }),
  s("r35", "मेहता जी के घर एमसीबी बदली, तीन सौ पचास रुपये लिए", {
    intent: "update_job",
    ref: "c3",
    amount: 350,
    payment: "received",
  }),
  s("r36", "यादव जी के यहाँ पंखा ठीक किया, छह सौ रुपये बाकी", {
    intent: "update_job",
    ref: "c4",
    amount: 600,
    payment: "pending",
  }),
  s("r37", "बोस जी का काम हो गया", { intent: "update_job", ref: "c5", status: "completed" }),
  s("r38", "राव जी से पाँच सौ मिले", {
    intent: "update_job",
    ref: "c7",
    amount: 500,
    payment: "received",
  }),
  s("r39", "Nair ji ka paanch sau aur Rao ji ka teen sau", { intent: "update_job" }),
  s("r40", "Mehta ji ke ghar 2 fan lagaye, 800 each", { intent: "update_job", ref: "c3" }),
  // ---- money shapes
  s("f01", "Mehta ji ke ghar fan 500, advance 300", {
    intent: "update_job",
    ref: "c3",
    amount: 500,
    paid_now: 300,
  }),
  s("f02", "Mehta ji ke ghar TV repair 1000, fan 500, advance 300", {
    intent: "update_job",
    ref: "c3",
    amount: 1500,
    paid_now: 300,
  }),
  s("f03", "Yadav ji ke ghar 500 liye, 200 baaki", {
    intent: "update_job",
    ref: "c4",
    amount: 700,
    paid_now: 500,
  }),
  s("f04", "Bose ji ke ghar bill 1000 tha, 100 kam kiye", {
    intent: "update_job",
    ref: "c5",
    discount: 100,
  }),
  s("f05", "Rao ji ne 500 aur diye", {
    intent: "update_job",
    ref: "c7",
    amount: 500,
    payment: "received",
  }),
  s("f06", "Nair ji ke ghar pipe 200 aur labour 300", {
    intent: "update_job",
    ref: "c6",
    amount: 500,
  }),
];

export const GOLDEN: Golden[] = [...BASE, ...MORE];
