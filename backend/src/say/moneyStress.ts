// The money stress set: long, messy sentences as tired shop owners say them, in Hinglish, Hindi, English, Kannada,
// Bengali and Tamil, each with the money it must come to, written before the readers were run. A sentence whose money
// fits more than one reading wants "ask": the app must ask, and a save of any amount is a wrong save. Scored by
// moneyStress.test.ts (rules) and scripts/accuracy/moneyStress.ts (the model and the guard, locally).
import type { Understood } from "./types.ts";

/** bill: what the job carries. got: money received (0 none). cost: parts cost in all (0 none). lines / costs: the
 * line items or cost lines expected, when the sentence names them. */
export type Want =
  | "ask"
  | { bill: number; got: number; cost: number; lines?: number[]; costs?: number[] };
export type Case = {
  lang: "hl" | "hi" | "en" | "kn" | "bn" | "ta" | "mix";
  text: string;
  want: Want;
  note?: string;
};

const W = (
  bill: number,
  got: number,
  cost = 0,
  more: { lines?: number[]; costs?: number[] } = {},
): Want => ({
  bill,
  got,
  cost,
  ...more,
});

export const STRESS: Case[] = [
  // Job 43, as said, and the owner's parts-cost sentence in every language
  {
    lang: "en",
    text: "Fixed the TV and fixed the fan at Sharma ji's place. TV 200, fan 400, and I took 1000 from them",
    want: "ask",
    note: "Job 43",
  },
  {
    lang: "hi",
    text: "शर्मा जी के घर टीवी और पंखा ठीक किया। TV के 200, पंखे के 400 और मैंने उनसे 1000 लिए",
    want: "ask",
    note: "Job 43",
  },
  {
    lang: "hl",
    text: "Sharma ji ke ghar TV aur pankha theek kiya, TV ke 200, pankhe ke 400 aur maine unse 1000 liye",
    want: "ask",
    note: "Job 43",
  },
  { lang: "kn", text: "ಶರ್ಮಾ ಜಿ ಟಿವಿ 200, ಫ್ಯಾನ್ 400, 1000 ಬಂತು", want: "ask" },
  { lang: "bn", text: "শর্মা জি টিভি 200, ফ্যান 400, 1000 পেয়েছি", want: "ask" },
  { lang: "ta", text: "ஷர்மா ஜி டிவி 200, ஃபேன் 400, 1000 வாங்கினேன்", want: "ask" },
  {
    lang: "en",
    text: "Okay, I went to Sharma ji's house. I fixed his TV and his router. The TV cost 100, the router cost 200, and I took 400.",
    want: W(400, 400, 300, { costs: [100, 200] }),
  },
  {
    lang: "hl",
    text: "Sharma ji ke ghar gaya, TV aur router theek kiya, TV ka 100 laga, router ka 200 laga, aur maine 400 liye",
    want: W(400, 400, 300, { costs: [100, 200] }),
  },
  {
    lang: "hi",
    text: "शर्मा जी के घर गया, टीवी और राउटर ठीक किया, टीवी का 100 लगा, राउटर का 200 लगा, और मैंने 400 लिए",
    want: W(400, 400, 300, { costs: [100, 200] }),
  },
  {
    lang: "kn",
    text: "ಶರ್ಮಾ ಜಿ ಮನೆಗೆ ಹೋದೆ, ಟಿವಿ ಮತ್ತು ರೂಟರ್ ಸರಿ ಮಾಡಿದೆ, ಟಿವಿಗೆ 100 ಖರ್ಚಾಯಿತು, ರೂಟರ್‌ಗೆ 200 ಖರ್ಚಾಯಿತು, 400 ತೆಗೆದುಕೊಂಡೆ",
    want: W(400, 400, 300, { costs: [100, 200] }),
  },
  {
    lang: "bn",
    text: "শর্মা জির বাড়ি গেলাম, টিভি আর রাউটার ঠিক করলাম, টিভিতে 100 খরচ হলো, রাউটারে 200 খরচ হলো, 400 নিয়েছি",
    want: W(400, 400, 300, { costs: [100, 200] }),
  },
  {
    lang: "ta",
    text: "ஷர்மா ஜி வீட்டுக்கு போனேன், டிவி மற்றும் ரூட்டர் சரி செய்தேன், டிவிக்கு 100 செலவு, ரூட்டருக்கு 200 செலவு, 400 வாங்கினேன்",
    want: W(400, 400, 300, { costs: [100, 200] }),
  },
  // self-corrections
  {
    lang: "hl",
    text: "Verma ji cooler theek kiya, 200 liye, nahi nahi 250 liye",
    want: W(250, 250),
  },
  { lang: "en", text: "Verma ji cooler fixed, took 250, no wait, 300", want: W(300, 300) },
  {
    lang: "hl",
    text: "haan to Verma ji ka cooler, 250 not 200, liye poore",
    want: W(250, 250),
    note: "English 'not' inside Hinglish",
  },
  // amounts before items, items in any order
  {
    lang: "hl",
    text: "Gupta ji ke yahan 200 ka wire aur 150 ka switch laga, total 900 liye",
    want: W(900, 900, 350),
    note: "may ask: wire has no cost word of its own",
  },
  {
    lang: "hl",
    text: "Rao ji ka AC service, gas 800 ka laga, filter 150 ka aaya, bill 2500 banaya, 2000 mile, 500 baaki",
    want: W(2500, 2000, 950),
  },
  {
    lang: "hl",
    text: "Rao ji ka AC 2500 ka bill, 3000 mile",
    want: "ask",
    note: "received above the bill",
  },
  // discounts
  {
    lang: "hl",
    text: "Khan ji washing machine, 1200 ka bill, 50 kam kiya, 1150 liye",
    want: W(1150, 1150),
  },
  // plates, phones and model numbers are not money
  { lang: "hl", text: "Patel ji ki Activa KA 05 1234 service ki, 650 liye", want: W(650, 650) },
  { lang: "hl", text: "Patel ji, phone number 9876543210, fan repair 350 liye", want: W(350, 350) },
  {
    lang: "hl",
    text: "Mehta ji ka Redmi Note 9 screen badli 1800 liye, display 1100 ka aaya",
    want: W(1800, 1800, 1100),
  },
  {
    lang: "hl",
    text: "Pandey ji ki Splendor, plate UP 32 AB 4521, clutch plate 650 ka aaya, 1100 liye",
    want: W(1100, 1100, 650),
  },
  {
    lang: "hl",
    text: "Pandey ji, 10 baje gaya, 2 ghante laga, fan theek kiya 400 liye",
    want: W(400, 400),
  },
  { lang: "hl", text: "Gupta ji Redmi 5x 150 liye", want: W(150, 150) },
  // per piece
  {
    lang: "hl",
    text: "Mehta ji ke 3 fan lagaye, 200 each",
    want: W(600, 0),
    note: "asking is safe too",
  },
  // pending, advance, partial
  {
    lang: "hl",
    text: "Joshi ji motor rewinding dedh hazaar, abhi nahi diya, kal denge",
    want: W(1500, 0),
  },
  { lang: "hl", text: "Tiwari ji, advance 200 diya, kaam 800 ka hai", want: W(800, 200) },
  { lang: "hl", text: "Tiwari ji ka kaam, took 500, 300 baaki hai", want: W(800, 500) },
  {
    lang: "hl",
    text: "Tiwari ji ek lakh bees hazaar ka solar panel lagaya, 50000 advance mila",
    want: W(120000, 50000),
  },
  { lang: "hl", text: "Pandey ji ka kaam 2.5k ka, 1k advance", want: W(2500, 1000) },
  {
    lang: "hl",
    text: "Mishra ji ka cooler, motor badli, 1800 lunga, 1000 de diye, baaki 800 kal",
    want: W(1800, 1000),
  },
  // number words
  {
    lang: "hl",
    text: "Joshi ji geyser element saade paanch sau ka aaya, 900 liye",
    want: W(900, 900, 550),
  },
  { lang: "en", text: "Joshi ji's inverter, one and a half thousand taken", want: W(1500, 1500) },
  { lang: "hl", text: "Das babu ka TV, sau rupaye liye", want: W(100, 100) },
  {
    lang: "hl",
    text: "Das babu fan, 2 00 liye",
    want: W(200, 200),
    note: "a recogniser's split 200",
  },
  {
    lang: "hl",
    text: "Das babu fan 1500.50 liye",
    want: "ask",
    note: "paise: never rounded on a guess",
  },
  {
    lang: "hl",
    text: "uh haan to Mishra ji ke yahan gaya tha na, wahan geyser theek kiya, saat sau liye bas",
    want: W(700, 700),
  },
  // tax
  {
    lang: "hl",
    text: "Singh ji ka AC gas refill, 2500 bill, GST alag se 450",
    want: "ask",
    note: "tax: the owner's rule is not known",
  },
  // loss and zero profit
  {
    lang: "hl",
    text: "Singh ji fridge compressor 4000 ka aaya, 3500 liye",
    want: W(3500, 3500, 4000),
  },
  {
    lang: "hl",
    text: "Singh ji fridge, compressor 3000 ka aaya, 3000 liye",
    want: W(3000, 3000, 3000),
  },
  // lines that make the bill
  {
    lang: "hl",
    text: "Kumar ji ki bike service, oil 350 ka, chain 450 ki, total 1200 liye",
    want: "ask",
    note: "350 + 450 is not 1200",
  },
  {
    lang: "hl",
    text: "Kumar ji bike service, oil 350, chain 450, total 800",
    want: W(800, 0, 0, { lines: [350, 450] }),
  },
  {
    lang: "hl",
    text: "Kumar ji bike service, oil 350, chain 450, total 800, 500 mile",
    want: W(800, 500, 0, { lines: [350, 450] }),
  },
  {
    lang: "hl",
    text: "Pandey ji TV 200, fan 400, 600 liye",
    want: W(600, 600, 0, { lines: [200, 400] }),
  },
  {
    lang: "en",
    text: "Pandey ji, TV 200 and fan 400, he paid 600",
    want: W(600, 600, 0, { lines: [200, 400] }),
  },
  { lang: "en", text: "Pandey ji, TV 200 and fan 400, he paid 500", want: "ask" },
  // labour and parts
  {
    lang: "hl",
    text: "Ali bhai fridge gas 900 lagi, labour 600, total 1500 liye",
    want: W(1500, 1500, 900),
  },
  {
    lang: "en",
    text: "Ali bhai, wire 150 cost, labour 300 charge, got 450",
    want: W(450, 450, 150),
  },
  { lang: "hl", text: "Ali bhai switchboard, saamaan 300 ka, 700 lunga", want: W(700, 0, 300) },
  { lang: "en", text: "Ali bhai switchboard, parts 300, took 800", want: W(800, 800, 300) },
  {
    lang: "en",
    text: "Ali bhai TV and fan, both together 300 cost, took 800",
    want: W(800, 800, 300),
  },
  { lang: "hl", text: "Chauhan ji ka AC, gas 800 ka laga, 1800 liye", want: W(1800, 1800, 800) },
  {
    lang: "en",
    text: "Rathi ji. Fan swapped, 1,200, parts 700. New MCB, 450, parts 250. He paid 1,500.",
    want: W(1650, 1500, 950),
  },
  // English
  {
    lang: "en",
    text: "Went to Mr Rao, fixed the geyser, charged 1200, he gave 1000, rest 200 next week",
    want: W(1200, 1000),
  },
  {
    lang: "en",
    text: "Nair sir's washing machine, drum belt 400, I charged 1000 total, paid in full",
    want: "ask",
  },
  {
    lang: "en",
    text: "Nair sir washing machine, belt cost me 400, charged 1000, paid in full",
    want: W(1000, 1000, 400),
  },
  // Hindi
  { lang: "hi", text: "वर्मा जी का पंखा ठीक किया, डेढ़ सौ लिए", want: W(150, 150) },
  { lang: "hi", text: "वर्मा जी, मोटर 800 की आई, 1500 लिए, 500 बाकी", want: W(2000, 1500, 800) },
  { lang: "hi", text: "वर्मा जी इन्वर्टर बैटरी साढ़े पांच हज़ार की, 6000 लिए", want: "ask" },
  {
    lang: "hi",
    text: "वर्मा जी का कूलर, पंप 300 का आया, कुल 900 का बिल, 50 कम किए, 850 लिए",
    want: W(850, 850, 300),
  },
  {
    lang: "hi",
    text: "शर्मा जी टीवी 200, पंखा 400, कुल 600 लिए",
    want: W(600, 600, 0, { lines: [200, 400] }),
  },
  // Kannada
  { lang: "kn", text: "ರಾವ್ ಅವರ ಫ್ಯಾನ್ ರಿಪೇರಿ, 500 ಬಂತು", want: W(500, 500) },
  { lang: "kn", text: "ರಾವ್ ಅವರ ಮೋಟರ್, ಬಿಲ್ 1200, 800 ಬಂತು, 400 ಬಾಕಿ", want: W(1200, 800) },
  { lang: "kn", text: "ರಾವ್ ಅವರ ಮೋಟರ್, ಕಾಯಿಲ್ 300 ಖರ್ಚಾಯಿತು, 900 ತೆಗೆದುಕೊಂಡೆ", want: W(900, 900, 300) },
  // Bengali
  { lang: "bn", text: "দাস বাবুর ফ্রিজ, গ্যাস 700 খরচ হলো, 1500 পেয়েছি", want: W(1500, 1500, 700) },
  { lang: "bn", text: "দাস বাবুর টিভি, বিল 2000, 1500 পেয়েছি, 500 বাকি", want: W(2000, 1500) },
  { lang: "bn", text: "দাস বাবুর পাখা সারালাম, দেড়শো টাকা পেয়েছি", want: W(150, 150) },
  // Tamil
  { lang: "ta", text: "நாயர் சார் ஏசி, பில் 3000, 2000 வாங்கினேன், 1000 பாக்கி", want: W(3000, 2000) },
  { lang: "ta", text: "நாயர் சார் மோட்டார், காயில் 400 செலவு, 1000 வாங்கினேன்", want: W(1000, 1000, 400) },
  { lang: "ta", text: "நாயர் சார் ஃபேன் சரி செய்தேன், இருநூற்று ஐம்பது வாங்கினேன்", want: W(250, 250) },
  // a bill above or far from the parts cost is the owner's to make: it reads as said (the read-back flags the odd ones)
  { lang: "en", text: "Sharma ji's fan fixed, parts 500, charged 1000", want: W(1000, 0, 500) },
  {
    lang: "en",
    text: "Sharma ji's fan fixed, wire cost 150, labour 300, took 450",
    want: W(450, 450, 450), // labour is a cost when money taken is also said
  },
  { lang: "en", text: "Sharma ji's fan fixed, parts 500, took 20000", want: W(20000, 20000, 500) },
  { lang: "en", text: "Sharma ji's fan fixed, parts 5000, took 400", want: W(400, 400, 5000) },
  {
    lang: "hl",
    text: "Sharma ji ka fan theek kiya, parts 5000 lage, 400 liye",
    want: W(400, 400, 5000),
  },
  { lang: "hi", text: "शर्मा जी का पंखा ठीक किया, पार्ट्स 5000 लगे, 400 लिए", want: W(400, 400, 5000) },
  { lang: "kn", text: "ಶರ್ಮಾ ಜಿ ಫ್ಯಾನ್, ಕಾಯಿಲ್ 5000 ಖರ್ಚಾಯಿತು, 400 ತೆಗೆದುಕೊಂಡೆ", want: W(400, 400, 5000) },
  { lang: "bn", text: "শর্মা জির ফ্যান, কয়েল 5000 খরচ হলো, 400 নিয়েছি", want: W(400, 400, 5000) },
  { lang: "ta", text: "ஷர்மா ஜி ஃபேன், காயில் 5000 செலவு, 400 வாங்கினேன்", want: W(400, 400, 5000) },
  // two customers in one breath
  {
    lang: "mix",
    text: "Yadav ji ka fan 300 liye aur Verma ji ka cooler 500 baaki",
    want: "ask",
    note: "two jobs: the multi-task path splits it; one reading must not take both",
  },
];

export type Mark = "pass" | "held" | "wrong";

/** What a reading would save, as the want is written. */
export function moneyOf(u: Understood | null) {
  if (u?.intent !== "update_job") return null;
  const f = u.fields;
  if (
    u.money_ask?.length ||
    (f.amount === null && f.parts_cost === null && u.paid_now === undefined)
  )
    return null;
  const bill = f.amount === null ? null : f.amount - (u.discount ?? 0);
  const got = u.paid_now ?? (f.payment === "received" ? (bill ?? 0) : 0);
  return {
    bill,
    got,
    cost: f.parts_cost ?? 0,
    lines: u.items?.map((x) => x.amount),
    costs: u.cost_items?.map((x) => x.amount),
  };
}

/** pass: the money is right (or it asked where it must). held: nothing saved, the speaker asked (safe). wrong: an
 * amount saved that the sentence does not say. */
export function mark(u: Understood | null, want: Want): Mark {
  const got = moneyOf(u);
  if (got === null) return want === "ask" ? "pass" : "held";
  if (want === "ask") return "wrong";
  const same = (a: number[] | undefined, b: number[] | undefined) =>
    b === undefined || JSON.stringify(a ?? []) === JSON.stringify(b);
  return got.bill === want.bill &&
    got.got === want.got &&
    got.cost === want.cost &&
    same(got.lines, want.lines) &&
    same(got.costs, want.costs)
    ? "pass"
    : "wrong";
}
