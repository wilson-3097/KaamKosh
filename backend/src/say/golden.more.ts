// More golden sentences (29 Nov): money said in many ways, statuses, due days, English, Devanagari, speech-to-text
// noise, questions, commands, and Kannada, Bengali and Tamil. Written from what the speaker means. Refs are those of
// fixtures.ts. A miss goes on golden.baseline.json until it is fixed; the ratchet keeps the set from getting worse.
import type { Expect, Golden } from "./golden.ts";

const t = (id: string, text: string, expect: Expect): Golden => ({ id, ctx: "team", text, expect });
const s = (id: string, text: string, expect: Expect): Golden => ({ id, ctx: "solo", text, expect });
const U = "update_job";

export const MORE: Golden[] = [
  // ---- amounts said in different ways
  t("x001", "Sharma ji ki Swift ka brake pad laga, 1200 rupaye", {
    intent: U,
    ref: "v1",
    amount: 1200,
    amount_kind: "charged",
  }),
  t("x002", "Sharma ji ki Swift ka brake pad laga, Rs 1200", {
    intent: U,
    ref: "v1",
    amount: 1200,
  }),
  t("x003", "Sharma ji ki Swift ka brake pad laga, ₹1200", { intent: U, ref: "v1", amount: 1200 }),
  t("x004", "Sharma ji ki Swift ka brake pad laga, 1,200 rupaye", {
    intent: U,
    ref: "v1",
    amount: 1200,
  }),
  t("x005", "Sharma ji ki Swift ka service hua, dhai hazaar rupaye", {
    intent: U,
    ref: "v1",
    amount: 2500,
  }),
  t("x006", "Sharma ji ki Swift ka service hua, dedh hazaar rupaye", {
    intent: U,
    ref: "v1",
    amount: 1500,
  }),
  t("x007", "Sharma ji ki Swift ka service hua, saadhe teen hazaar rupaye", {
    intent: U,
    ref: "v1",
    amount: 3500,
  }),
  t("x008", "Sharma ji ki Swift ka service hua, sava do hazaar rupaye", {
    intent: U,
    ref: "v1",
    amount: 2250,
  }),
  t("x009", "Sharma ji ki Swift ka service hua, paune do hazaar rupaye", {
    intent: U,
    ref: "v1",
    amount: 1750,
  }),
  t("x010", "Sharma ji ki Swift ka service hua, do hazaar paanch sau rupaye", {
    intent: U,
    ref: "v1",
    amount: 2500,
  }),
  t("x011", "Sharma ji ki Swift ka service hua, teen sau pachaas rupaye", {
    intent: U,
    ref: "v1",
    amount: 350,
  }),
  t("x012", "Sharma ji ki Swift ka service hua, ek lakh rupaye", {
    intent: U,
    ref: "v1",
    amount: 100000,
  }),
  t("x013", "Sharma ji ki Swift ka tyre badla, chaar hazaar", {
    intent: U,
    ref: "v1",
    amount: 4000,
  }),
  t("x014", "Sharma ji ki Swift ka tyre badla, do hazaar", { intent: U, ref: "v1", amount: 2000 }),
  t("x015", "Sharma ji ki Swift ka tyre badla, 2k", { intent: U, ref: "v1", amount: 2000 }),
  t("x016", "Sharma ji ki Swift ka tyre badla, 3500 mein", { intent: U, ref: "v1", amount: 3500 }),
  t("x017", "Sharma ji ki Swift ka battery badli, 4500 ki", { intent: U, ref: "v1", amount: 4500 }),
  t("x018", "Sharma ji ki Swift ka wiper badla, sau rupaye", { intent: U, ref: "v1", amount: 100 }),
  t("x019", "Sharma ji ki Swift ka bulb badla, pachaas rupaye", {
    intent: U,
    ref: "v1",
    amount: 50,
  }),
  t("x020", "शर्मा जी की स्विफ्ट का ब्रेक पैड लगा, पंद्रह सौ रुपये", { intent: U, ref: "v1", amount: 1500 }),
  t("x021", "शर्मा जी की स्विफ्ट का सर्विस हुआ, 2500 रुपये", { intent: U, ref: "v1", amount: 2500 }),
  t("x022", "शर्मा जी की स्विफ्ट, टायर बदला, चार हज़ार रुपये मिले", {
    intent: U,
    ref: "v1",
    amount: 4000,
    payment: "received",
  }),
  t("x023", "Sharma ji ki Swift fitted new battery for four thousand rupees", {
    intent: U,
    ref: "v1",
    amount: 4000,
  }),
  t("x024", "Sharma ji ki Swift brake pads replaced, fifteen hundred rupees", {
    intent: U,
    ref: "v1",
    amount: 1500,
  }),
  t("x025", "Sharma ji ki Swift service done, two thousand rupees received", {
    intent: U,
    ref: "v1",
    amount: 2000,
    payment: "received",
  }),
  // ---- payment words
  t("x026", "Khan sahab ne 500 diye", { intent: U, amount: 500, payment: "received" }),
  t("x027", "Khan sahab ki Splendor ke 800 mile", {
    intent: U,
    ref: "v3",
    amount: 800,
    payment: "received",
  }),
  t("x028", "Khan sahab ki Splendor ka 800 gpay se aaya", {
    intent: U,
    ref: "v3",
    amount: 800,
    payment: "received",
  }),
  t("x029", "Khan sahab ki Splendor ka 800 phonepe kar diya", {
    intent: U,
    ref: "v3",
    amount: 800,
    payment: "received",
  }),
  t("x030", "Khan sahab ki Splendor ke 800 cash mil gaye", {
    intent: U,
    ref: "v3",
    amount: 800,
    payment: "received",
  }),
  t("x031", "Khan sahab ki Splendor ke 800 abhi baaki hain", {
    intent: U,
    ref: "v3",
    amount: 800,
    payment: "pending",
  }),
  t("x032", "Khan sahab ki Splendor ka 800 udhaar hai", {
    intent: U,
    ref: "v3",
    amount: 800,
    payment: "pending",
  }),
  t("x033", "Khan sahab ki Splendor ka 800 pending hai", {
    intent: U,
    ref: "v3",
    amount: 800,
    payment: "pending",
  }),
  t("x034", "Khan sahab ki Splendor ka kaam ho gaya, 800 liye", {
    intent: U,
    ref: "v3",
    amount: 800,
    payment: "received",
    status: "completed",
  }),
  t("x035", "Khan sahab ki Splendor ka kaam ho gaya, 800 baaki", {
    intent: U,
    ref: "v3",
    amount: 800,
    payment: "pending",
    status: "completed",
  }),
  t("x036", "Khan sahab ki Splendor ka kaam ho gaya, paisa nahi mila", {
    intent: U,
    ref: "v3",
    status: "completed",
    payment: "pending",
  }),
  t("x037", "Khan sahab ki Splendor ke paise mil gaye", {
    intent: U,
    ref: "v3",
    payment: "received",
  }),
  t("x038", "Khan sahab ki Splendor ke paise baaki hain", {
    intent: U,
    ref: "v3",
    payment: "pending",
  }),
  t("x039", "खान साहब की स्प्लेंडर के 800 मिले", {
    intent: U,
    ref: "v3",
    amount: 800,
    payment: "received",
  }),
  t("x040", "खान साहब की स्प्लेंडर के 800 बाकी हैं", {
    intent: U,
    ref: "v3",
    amount: 800,
    payment: "pending",
  }),
  t("x041", "Khan sahab ki Splendor ka 1000 advance mila", {
    intent: U,
    ref: "v3",
    payment: "received",
  }),
  t("x042", "Khan sahab ki Splendor ke paise kal denge", {
    intent: U,
    ref: "v3",
    payment: "pending",
  }),
  // ---- statuses
  t("x043", "Iyer ji ki i20 ka kaam ho gaya", { intent: U, ref: "v4", status: "completed" }),
  t("x044", "Iyer ji ki i20 ka kaam khatam", { intent: U, ref: "v4", status: "completed" }),
  t("x045", "Iyer ji ki i20 tayyar hai", { intent: U, ref: "v4", status: "completed" }),
  t("x046", "Iyer ji ki i20 ki delivery kar di", { intent: U, ref: "v4", status: "completed" }),
  t("x047", "Iyer ji ki i20 ka kaam chalu hai", { intent: U, ref: "v4", status: "in_progress" }),
  t("x048", "Iyer ji ki i20 ka kaam shuru kar diya", {
    intent: U,
    ref: "v4",
    status: "in_progress",
  }),
  t("x049", "Iyer ji ki i20 ke parts ka wait hai", {
    intent: U,
    ref: "v4",
    status: "waiting_parts",
  }),
  t("x050", "Iyer ji ki i20 ke liye part mangaya hai", {
    intent: U,
    ref: "v4",
    status: "waiting_parts",
  }),
  t("x051", "Iyer ji ki i20 ka part order kiya", { intent: U, ref: "v4", status: "waiting_parts" }),
  t("x052", "अय्यर जी की आई ट्वेंटी का काम हो गया", { intent: U, ref: "v4", status: "completed" }),
  t("x053", "अय्यर जी की आई ट्वेंटी का काम चालू है", { intent: U, ref: "v4", status: "in_progress" }),
  t("x054", "Iyer ji ki i20 work is done", { intent: U, ref: "v4", status: "completed" }),
  t("x055", "Iyer ji ki i20 is ready", { intent: U, ref: "v4", status: "completed" }),
  t("x056", "Iyer ji ki i20 waiting for parts", { intent: U, ref: "v4", status: "waiting_parts" }),
  // ---- due days
  t("x057", "Patel ji ki Alto kal tak ho jayegi", { intent: U, ref: "v6", due: "tomorrow" }),
  t("x058", "Patel ji ki Alto parso tak denge", { intent: U, ref: "v6", due: "day_after" }),
  t("x059", "Patel ji ki Alto aaj shaam tak ready hogi", { intent: U, ref: "v6", due: "today" }),
  t("x060", "Patel ji ki Alto kal subah tak dena hai", {
    intent: "schedule",
    ref: "v6",
    due: "tomorrow",
  }),
  t("x061", "पटेल जी की ऑल्टो कल तक हो जाएगी", { intent: U, ref: "v6", due: "tomorrow" }),
  t("x062", "Patel ji ki Alto will be ready by tomorrow", {
    intent: U,
    ref: "v6",
    due: "tomorrow",
  }),
  // ---- combined
  t("x063", "Singh ji ki Bolero ka clutch badla, 3500 liye, kaam ho gaya", {
    intent: U,
    ref: "v7",
    amount: 3500,
    payment: "received",
    status: "completed",
  }),
  t("x064", "Singh ji ki Bolero ka clutch badla, 3500 baaki, kaam ho gaya", {
    intent: U,
    ref: "v7",
    amount: 3500,
    payment: "pending",
    status: "completed",
  }),
  t("x065", "Singh ji ki Bolero ka kaam ho gaya, 3500 ka bill, 2000 mile", {
    intent: U,
    ref: "v7",
    amount: 3500,
    paid_now: 2000,
    status: "completed",
  }),
  t("x066", "Singh ji ki Bolero ke 2000 liye, 1500 baaki", {
    intent: U,
    ref: "v7",
    amount: 3500,
    paid_now: 2000,
  }),
  t("x067", "Singh ji ki Bolero ka bill 3500 tha, 500 kam kiye", {
    intent: U,
    ref: "v7",
    discount: 500,
  }),
  t("x068", "Singh ji ki Bolero ka kaam chalu, 3000 lagega", {
    intent: U,
    ref: "v7",
    amount: 3000,
    amount_kind: "estimate",
    status: "in_progress",
  }),
  t("x069", "Singh ji ki Bolero ka estimate 3000 hai", {
    intent: U,
    ref: "v7",
    amount: 3000,
    amount_kind: "estimate",
  }),
  t("x070", "Singh ji ki Bolero ka andaza 3000 ka hai", {
    intent: U,
    ref: "v7",
    amount: 3000,
    amount_kind: "estimate",
  }),
  t("x071", "Singh ji ki Bolero ka kul 3500 hua", {
    intent: U,
    ref: "v7",
    amount: 3500,
    amount_kind: "total",
  }),
  t("x072", "Singh ji ki Bolero ka total 3500 hai", {
    intent: U,
    ref: "v7",
    amount: 3500,
    amount_kind: "total",
  }),
  // ---- speech-to-text noise on names
  t("x073", "Sharman ji ki Swift ka kaam ho gaya", { intent: U, ref: "v1", status: "completed" }),
  t("x074", "Sarma ji ki Swift ka kaam ho gaya", { intent: U, ref: "v1", status: "completed" }),
  t("x075", "Sharma ji ki Swiftt ka kaam ho gaya", { intent: U, ref: "v1", status: "completed" }),
  t("x076", "Sharma ji ki Swift Dezire", { intent: U }),
  t("x077", "Khan saab ki Splendor ka kaam ho gaya", { intent: U, ref: "v3", status: "completed" }),
  t("x078", "Khaan sahab ki Splender ka kaam ho gaya", {
    intent: U,
    ref: "v3",
    status: "completed",
  }),
  t("x079", "Iyer ji ki i 20 ka kaam ho gaya", { intent: U, ref: "v4", status: "completed" }),
  t("x080", "Joshi ji ki Pulser ka kaam ho gaya", { intent: U, ref: "v5", status: "completed" }),
  t("x081", "Patel ji ki Alto 800 ka kaam ho gaya", { intent: U, ref: "v6", status: "completed" }),
  t("x082", "Dubey ji ki Dzire ka kaam ho gaya", { intent: U, ref: "v8", status: "completed" }),
  t("x083", "Thomas ji ki Access ka kaam ho gaya", { intent: U, ref: "v9", status: "completed" }),
  // ---- by plate and by job number
  t("x084", "1234 wali gaadi ka kaam ho gaya", { intent: U, ref: "v1", status: "completed" }),
  t("x085", "job 141 ka kaam ho gaya", { intent: U, status: "completed" }),
  t("x086", "job number 139 ke 500 mile", { intent: U, amount: 500, payment: "received" }),
  // ---- questions
  t("x087", "Khan sahab ki Splendor ka kya hua", { intent: "ask_status" }),
  t("x088", "Iyer ji ki i20 kab tak hogi", { intent: "ask_status" }),
  t("x089", "mera aaj ka kaam", { intent: "ask_mine" }),
  t("x090", "aaj kitne job hain", { intent: "ask_count" }),
  t("x091", "kitne job pending hain", { intent: "ask_count" }),
  t("x092", "aaj kitna kaam hua", { intent: "ask_today" }),
  t("x093", "Sharma ji ki Swift ki history batao", { intent: "ask_history" }),
  t("x094", "pichhli baar Sharma ji ki Swift mein kya kiya tha", { intent: "ask_history" }),
  t("x095", "इस महीने कितना कमाया", { intent: "unknown" }),
  // ---- undo and corrections
  t("x096", "undo", { intent: "undo" }),
  t("x097", "nahi 1200", { intent: "correct", amount: 1200 }),
  t("x098", "nahi, 1500 hai", { intent: "correct", amount: 1500 }),
  t("x099", "galat hai, 900", { intent: "correct", amount: 900 }),
  t("x100", "Sharma ji ki Swift ka kaam 1200 rupaye, matlab 1500", {
    intent: U,
    ref: "v1",
    amount: 1500,
  }),
  // ---- solo electrician
  s("x101", "Mehta ji ke ghar fan lagaya, 700 liye", {
    intent: U,
    ref: "c3",
    amount: 700,
    payment: "received",
  }),
  s("x102", "Mehta ji ke ghar switch board badla, 450", { intent: U, ref: "c3", amount: 450 }),
  s("x103", "Yadav ji ke ghar wiring ka kaam, 5000 lagega", {
    intent: U,
    ref: "c4",
    amount: 5000,
    amount_kind: "estimate",
  }),
  s("x104", "Bose ji ke ghar MCB badla, 180 baaki", {
    intent: U,
    ref: "c5",
    amount: 180,
    payment: "pending",
  }),
  s("x105", "Nair ji ke ghar geyser theek kiya, 600 mile", {
    intent: U,
    ref: "c6",
    amount: 600,
    payment: "received",
  }),
  s("x106", "Rao ji ke ghar inverter ki battery badli, 9000", {
    intent: U,
    ref: "c7",
    amount: 9000,
  }),
  s("x107", "Gupta ji ki dukaan mein light lagayi, 350 liye", {
    intent: U,
    ref: "c2",
    amount: 350,
    payment: "received",
  }),
  s("x108", "Sharma ji ke ghar AC ki gas bhari, 2200", { intent: U, ref: "c1", amount: 2200 }),
  s("x109", "Mehta ji ne 300 diye", { intent: U, ref: "c3", amount: 300, payment: "received" }),
  s("x110", "Yadav ji ne abhi tak paise nahi diye", { intent: U, ref: "c4", payment: "pending" }),
  s("x111", "Bose ji ke ghar tube light 120 aur holder 60", { intent: U, ref: "c5", amount: 180 }),
  s("x112", "Nair ji ke ghar 2 fan lagaye, 900 each", { intent: U, ref: "c6", amount: 1800 }),
  s("x113", "Rao ji ke ghar kaam ho gaya, 1500 ka bill, 1000 mile", {
    intent: U,
    ref: "c7",
    amount: 1500,
    paid_now: 1000,
  }),
  s("x114", "Mehta ji ke ghar kaam 800 ka hua, 300 pending", {
    intent: U,
    ref: "c3",
    amount: 800,
    paid_now: 500,
  }),
  s("x115", "Yadav ji ke ghar kul 2000, 500 baaki", {
    intent: U,
    ref: "c4",
    amount: 2000,
    paid_now: 1500,
  }),
  s("x116", "Bose ji ke ghar 200 rupaye kam liye", { intent: U, ref: "c5", discount: 200 }),
  // ---- no job named
  t("x117", "kaam ho gaya", { intent: U, status: "completed" }),
  t("x118", "1500 liye", { intent: U, amount: 1500, payment: "received" }),
  // ---- Kannada, Bengali, Tamil (amounts and money words only; see api_completion section 31)
  t("x119", "ಬ್ರೇಕ್ ಪ್ಯಾಡ್ ಬದಲಾಯಿಸಿದೆ ಐನೂರು ರೂಪಾಯಿ ಬಂತು", { intent: U, amount: 500, payment: "received" }),
  t("x120", "ಕೆಲಸ ಮುಗಿದಿದೆ ಎರಡು ಸಾವಿರ ರೂಪಾಯಿ", { intent: U, amount: 2000, status: "completed" }),
  t("x121", "ಬ್ರೇಕ್ ಪ್ಯಾಡ್ ೧೨೦೦ ರೂಪಾಯಿ ಬಾಕಿ", { intent: U, amount: 1200, payment: "pending" }),
  t("x122", "ব্রেক প্যাড বদলেছি পাঁচশো টাকা পেয়েছি", { intent: U, amount: 500, payment: "received" }),
  t("x123", "কাজ হয়ে গেছে দুই হাজার টাকা", { intent: U, amount: 2000, status: "completed" }),
  t("x124", "ব্রেক ৮০০ টাকা বাকি", { intent: U, amount: 800, payment: "pending" }),
  t("x125", "பிரேக் பேட் மாற்றினேன் ஐந்நூறு ரூபாய் கிடைத்தது", {
    intent: U,
    amount: 500,
    payment: "received",
  }),
  t("x126", "வேலை முடிந்தது இரண்டு ஆயிரம் ரூபாய்", { intent: U, amount: 2000, status: "completed" }),
  t("x127", "பிரேக் ௮௦௦ ரூபாய் பாக்கி", { intent: U, amount: 800, payment: "pending" }),
  t("x128", "ಕೆಲಸ ಮುಗಿದಿದೆ ಮೂರು ಸಾವಿರ ರೂಪಾಯಿ ಬಂತು", {
    intent: U,
    amount: 3000,
    payment: "received",
    status: "completed",
  }),
  t("x129", "কাজ হয়ে গেছে তিন হাজার টাকা পেয়েছি", {
    intent: U,
    amount: 3000,
    payment: "received",
    status: "completed",
  }),
  t("x130", "வேலை முடிந்தது மூன்று ஆயிரம் ரூபாய் கிடைத்தது", {
    intent: U,
    amount: 3000,
    payment: "received",
    status: "completed",
  }),
];

// ---- generated: every customer and vehicle of the sample shops against the same sentence shapes. The meaning of each
// shape is fixed by hand; only the names change, so a name the rules cannot find shows up at once.
const TEAM_ENTRIES: [string, string, string][] = [
  ["v1", "Sharma ji", "Swift"],
  ["v2", "Sharma ji", "WagonR"],
  ["v3", "Khan sahab", "Splendor"],
  ["v4", "Iyer ji", "i20"],
  ["v5", "Joshi ji", "Pulsar"],
  ["v6", "Patel ji", "Alto"],
  ["v7", "Singh ji", "Bolero"],
  ["v8", "Dubey ji", "Dzire"],
  ["v9", "Thomas ji", "Access"],
  ["v10", "Verma ji", "Activa"],
];
// a shape: the words with {c} (customer) and {v} (vehicle), and what it means
const SHAPES: [string, Expect][] = [
  ["{c} ki {v} ka kaam ho gaya", { intent: U, status: "completed" }],
  ["{c} ki {v} ka kaam chalu hai", { intent: U, status: "in_progress" }],
  ["{c} ki {v} ke parts ka wait hai", { intent: U, status: "waiting_parts" }],
  ["{c} ki {v}, brake pad badle, 1500 rupaye", { intent: U, amount: 1500, amount_kind: "charged" }],
  ["{c} ki {v}, oil change, 900 liye", { intent: U, amount: 900, payment: "received" }],
  ["{c} ki {v} ka service hua, 2500 baaki", { intent: U, amount: 2500, payment: "pending" }],
  ["{c} ki {v} ka 3000 lagega", { intent: U, amount: 3000, amount_kind: "estimate" }],
  ["{c} ki {v}, tyre badla, 4000, kaam ho gaya", { intent: U, amount: 4000, status: "completed" }],
  [
    "{c} ki {v} ka kaam ho gaya, 1800 mile",
    { intent: U, amount: 1800, payment: "received", status: "completed" },
  ],
  [
    "{c} ki {v} ka kaam ho gaya, 1800 ka bill, 1000 mile",
    { intent: U, amount: 1800, paid_now: 1000, status: "completed" },
  ],
  ["{c} ki {v} ka bill 2000 tha, 200 kam kiye", { intent: U, discount: 200 }],
  ["{c} ki {v} kal tak ho jayegi", { intent: U, due: "tomorrow" }],
  ["{c} ki {v} ka kya hua", { intent: "ask_status" }],
  ["{c} ki {v}, battery badli, do hazaar paanch sau", { intent: U, amount: 2500 }],
  ["{c} ki {v}, chain set badla, dedh hazaar rupaye", { intent: U, amount: 1500 }],
];
// "Sharma ji" has two vehicles: with the vehicle said, the entry is the vehicle's
for (const [ref, c, v] of TEAM_ENTRIES)
  for (const [i, [text, expect]] of SHAPES.entries())
    MORE.push(
      t(`g-${ref}-${String(i + 1).padStart(2, "0")}`, text.replace("{c}", c).replace("{v}", v), {
        ...expect,
        ref,
      }),
    );

const SOLO_ENTRIES: [string, string][] = [
  ["c1", "Sharma ji"],
  ["c2", "Gupta ji"],
  ["c3", "Mehta ji"],
  ["c4", "Yadav ji"],
  ["c5", "Bose ji"],
  ["c6", "Nair ji"],
  ["c7", "Rao ji"],
];
const SOLO_SHAPES: [string, Expect][] = [
  ["{c} ke ghar fan lagaya, 700 liye", { intent: U, amount: 700, payment: "received" }],
  ["{c} ke ghar switch badla, 150 baaki", { intent: U, amount: 150, payment: "pending" }],
  ["{c} ke ghar wiring ka kaam, 6000 lagega", { intent: U, amount: 6000, amount_kind: "estimate" }],
  ["{c} ke ghar MCB badla, 250", { intent: U, amount: 250, amount_kind: "charged" }],
  ["{c} ne 500 diye", { intent: U, amount: 500, payment: "received" }],
  ["{c} ke ghar kaam ho gaya, 1200 ka bill, 700 mile", { intent: U, amount: 1200, paid_now: 700 }],
  ["{c} ke ghar 100 kam kiye, bill 900 tha", { intent: U, discount: 100 }],
  ["{c} ke ghar inverter ki battery badli, nau hazaar", { intent: U, amount: 9000 }],
  ["{c} ke ghar light lagayi, dhai sau rupaye", { intent: U, amount: 250 }],
  ["{c} ke ghar geyser theek kiya, dedh hazaar", { intent: U, amount: 1500 }],
];
for (const [ref, c] of SOLO_ENTRIES)
  for (const [i, [text, expect]] of SOLO_SHAPES.entries())
    MORE.push(
      s(`h-${ref}-${String(i + 1).padStart(2, "0")}`, text.replace("{c}", c), { ...expect, ref }),
    );
