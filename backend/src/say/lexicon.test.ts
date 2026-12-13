import assert from "node:assert/strict";
import { test } from "node:test";
import { TEAM_CTX } from "./fixtures.ts";
import * as lex from "./lexicon.ts";
import {
  ASSIGNEE,
  COMPLETED,
  CONFIRM_ALL,
  CONFIRM_NAME,
  CONNECTORS,
  CORRECTION_START,
  COST_AFTER,
  COST_BEFORE,
  COUNT_BAAKI,
  COUNT_LATE,
  COUNT_OK,
  COUNT_OPEN,
  COUNT_WAIT,
  COUNT_WORDS,
  DE_DI,
  DUE_DAYS,
  DUE_EVENING,
  DUE_TAIL,
  ESTIMATE_WORDS,
  FINDING_WORDS,
  findPhrase,
  HISTORY,
  HONORIFICS,
  IN_PROGRESS,
  LEFTOVER_WORDS,
  MONEY_WORDS,
  matchAt,
  NAHI_ALONE,
  NEED_WORDS,
  NEW_JOB,
  NO,
  PAST_WORDS,
  PAYMENT_CONTEXT,
  PAYMENT_PENDING_Q,
  PENDING,
  type Phrase,
  POSITION,
  phrases,
  QUESTION_WORDS,
  RECEIVED,
  TODAY_Q,
  TOTAL_WORDS,
  UNDO,
  WAITING_PARTS,
  YES,
} from "./lexicon.ts";
import { tokenize } from "./numbers.ts";
import { findCosts } from "./parser.ts";

const toks = (text: string) => tokenize(text).tokens;
const found = (text: string, list: Phrase[]) => findPhrase(toks(text), list);

test("findPhrase: both scripts, punctuation ignored", () => {
  for (const text of ["hata do", "हटा दो", "Hata do.", "हटा दो।", "HATA DO"]) {
    assert.deepEqual(found(text, UNDO), { start: 0, end: 2 }, text);
  }
});

test("matching is on whole words only", () => {
  assert.equal(found("naya hataowala", UNDO), null);
  assert.equal(found("hatao", UNDO)?.end, 1);
  assert.equal(found("laga diye", RECEIVED), null);
  assert.deepEqual(found("paise de diye", RECEIVED), { start: 1, end: 3 });
  assert.equal(found("kitnaa", QUESTION_WORDS), null);
});

test("findPhrase gives the token range of the first match", () => {
  assert.deepEqual(found("pandrah sau ka kharcha hai", MONEY_WORDS), { start: 2, end: 4 });
  assert.equal(found("kuch nahi", MONEY_WORDS), null);
});

test("matchAt returns the longest phrase at a position, or 0", () => {
  assert.equal(matchAt(toks("theek kar diya"), 0, COMPLETED), 3);
  assert.equal(matchAt(toks("theek kar di"), 0, COMPLETED), 3);
  assert.equal(matchAt(toks("theek kar"), 0, COMPLETED), 0);
  const shortFirst = [["theek", "kar"], ["theek", "kar", "diya"], ["theek"]];
  assert.equal(matchAt(toks("theek kar diya"), 0, shortFirst), 3);
  assert.equal(matchAt(toks("kaam theek kar diya"), 0, shortFirst), 0);
  assert.equal(matchAt(toks("kaam theek kar diya"), 1, shortFirst), 3);
  assert.equal(matchAt(toks("hata do"), 5, UNDO), 0);
  assert.equal(matchAt([], 0, UNDO), 0);
});

test("nukta and chandrabindu variants match each other", () => {
  const needed = phrases("", "ज़रूरी, हूँ");
  assert.ok(findPhrase(toks("जरूरी"), needed));
  assert.ok(findPhrase(toks("ज़रूरी"), needed));
  assert.ok(findPhrase(toks("हूं"), needed));
  assert.ok(findPhrase(toks("हूँ"), needed));
  // a real list: "dekh raha hoon" / "देख रहा हूँ"
  assert.ok(findPhrase(toks("देख रहा हूं"), IN_PROGRESS));
  assert.ok(findPhrase(toks("देख रहा हूँ"), IN_PROGRESS));
});

test("phrases: splits on commas, normalises, drops empties and repeats", () => {
  assert.deepEqual(phrases("Hata Do, undo, ", "हटा दो।, हाँ, हां"), [
    ["hata", "do"],
    ["undo"],
    ["हटा", "दो"],
    ["हां"],
  ]);
  assert.deepEqual(phrases(""), []);
});

test("every list is non-empty, holds no empty phrase, and holds only normalised phrases", () => {
  let seen = 0;
  for (const [name, list] of Object.entries(lex)) {
    if (!Array.isArray(list)) continue;
    seen++;
    assert.ok(list.length > 0, `${name} is empty`);
    for (const p of list as Phrase[]) {
      assert.ok(p.length > 0 && p.every((w) => w !== ""), `${name} has an empty phrase`);
      // a stem ends in *: the word before it is what is normalised
      assert.deepEqual(
        toks(p.join(" ").replaceAll("*", "")).map((t) => t.norm),
        p.map((w) => w.replaceAll("*", "")),
        `${name}: ${p.join(" ")} is not normalised`,
      );
    }
  }
  assert.ok(seen >= 30, "the lists are exported");
});

// Appendix B of the design, row by row, typed here as fixtures. A cell is a comma-separated list.
const APPENDIX: [string, Phrase[][], string, string][] = [
  ["Undo", [UNDO], "hata do, hatao, hata dijiye, undo, cancel", "हटा दो, हटाओ, हटा दीजिए"],
  ["Nahi alone", [NAHI_ALONE], "nahi, nahin, nhi, galat hai", "नहीं, नही, गलत है"],
  ["Correction start", [CORRECTION_START], "nahi, nahin, nhi, galat", "नहीं, नही, गलत"],
  [
    "New job",
    [NEW_JOB],
    "naya job, new job, job banao, job bana do, job card banao",
    "नया job, नया जॉब, न्यू जॉब, जॉब बनाओ, जॉब बना दो, job card बनाओ",
  ],
  ["History", [HISTORY, PAST_WORDS], "history, pehle, pahle, pichhli", "पहले, पिछली"],
  [
    "Question words",
    [QUESTION_WORDS],
    "kya, kaun, kab, kahan, kyun, kitna, kitne, kitni",
    "क्या, कौन, कब, कहाँ, क्यों, कितना, कितने, कितनी",
  ],
  [
    "Count pairs",
    [COUNT_WAIT, COUNT_OK, COUNT_LATE, COUNT_OPEN, COUNT_BAAKI],
    "parts, wait, OK, confirm, late, overdue, open, khule, khula, khuli, baaki, baki",
    "खुले, खुला, खुली, बाकी",
  ],
  [
    "Payment pending",
    [PAYMENT_PENDING_Q],
    "paisa baaki, paise baaki, kiska baaki",
    "पैसा बाकी, पैसे बाकी, किसका बाकी",
  ],
  ["Today", [TODAY_Q], "aaj kya hua", "आज क्या हुआ"],
  [
    "Confirm",
    [CONFIRM_ALL, CONFIRM_NAME],
    "sab theek hai, sab thik hai, wala theek hai",
    "सब ठीक है, वाला ठीक है",
  ],
  [
    "Money words",
    [MONEY_WORDS],
    "rupaye, rupay, rupees, rs, liye, mile, mil gaye, mil gaya, baaki, total, kul, bill, advance, ka kharcha, ka kharch, ka estimate, ka andaza, ka bill, ka total",
    "रुपये, रुपए, रूपये, लिए, लिये, मिले, मिल गए, मिल गया, बाकी, टोटल, कुल, बिल, एडवांस, का खर्चा, का खर्च, का एस्टीमेट, का अंदाज़ा, का अंदाजा, का बिल, का टोटल",
  ],
  [
    "Need words",
    [NEED_WORDS],
    "chahiye, padega, padegi, padenge, lagega, lagegi, lagenge",
    "चाहिए, चाहिये, पड़ेगा, पड़ेगी, पड़ेंगे, लगेगा, लगेगी, लगेंगे",
  ],
  [
    "Estimate words",
    [ESTIMATE_WORDS],
    "kharcha, kharch, estimate, estimated, andaza, andaja",
    "खर्चा, खर्च, एस्टीमेट, अंदाज़ा, अंदाजा",
  ],
  ["Total", [TOTAL_WORDS], "total, kul, bill", "कुल, टोटल, बिल"],
  [
    "Received",
    [RECEIVED],
    "liye, mile, mil gaye, mil gaya, le liye, le liya, de diye, received, paid",
    "लिए, लिये, मिले, मिल गए, मिल गया, ले लिए, ले लिया, दे दिए, दे दिये",
  ],
  ["Pending", [PENDING], "baaki, baki, udhaar, pending", "बाकी, उधार"],
  ["Payment context", [PAYMENT_CONTEXT], "paise, paisa, payment, advance", "पैसे, पैसा, एडवांस"],
  [
    "Completed",
    [COMPLETED],
    "complete, completed, done, kaam ho gaya, kaam khatam, theek kar diya, theek kar di, theek ho gayi, thik kar diya, ban gayi, tayyar hai, taiyar hai, ready hai",
    "काम हो गया, काम खत्म, ठीक कर दिया, ठीक कर दी, ठीक हो गई, बन गई, तैयार है, ready है, कंप्लीट",
  ],
  ["De di (completed after gaadi or a label)", [DE_DI], "de di, de diya", "दे दी, दे दिया"],
  [
    "Waiting for parts",
    [WAITING_PARTS],
    "order kiya, order kiye, order kar diya, order kar diye, parts ka wait, parts ke wait, mangaya, mangaye, mangayi, mangwaya, mangwaye, mangwayi",
    "order किया, order किए, order किये, order कर दिया, order कर दिए, parts का wait, parts के wait, मंगाया, मंगाए, मंगाई, मंगवाया, मंगवाए, मंगवाई, ऑर्डर",
  ],
  [
    "In progress",
    [IN_PROGRESS],
    "kaam chalu, kaam chal raha hai, dekh raha hoon, khol diya",
    "काम चालू, काम चल रहा है, देख रहा हूँ, खोल दिया",
  ],
  [
    "Due days",
    [DUE_DAYS, DUE_EVENING, DUE_TAIL],
    "aaj, kal, parson, parso, shaam tak, tak, deni hai, dena hai",
    "आज, कल, परसों, शाम तक, तक, देनी है, देना है",
  ],
  [
    "Parts cost (P1 item 10)",
    [COST_AFTER, COST_BEFORE],
    "ka aaya, ki aayi, ke aaye, ka laga, ki lagi, ke lage, mein laga, mein lage, ka liya, kharida, kharidi, kharide, saamaan, maal, parts",
    "का आया, की आई, के आए, का लगा, की लगी, के लगे, में लगा, में लगे, का लिया, खरीदा, खरीदी, खरीदे, सामान, माल",
  ],
  ["Assignee", [ASSIGNEE], "ko do, ko de do", "को दो, को दे दो"],
  ["Yes", [YES], "haan, ha, haan ji, ji haan, ji, yes", "हाँ, हां, हाँ जी, जी हाँ, जी"],
  ["No", [NO], "nahi, no", "नहीं"],
  [
    "Position",
    [POSITION],
    "pehla, pehli, doosra, doosri, teesra, teesri",
    "पहला, पहली, दूसरा, दूसरी, तीसरा, तीसरी",
  ],
  [
    "Connectors",
    [CONNECTORS],
    "ki, ka, ke, ke ghar, ke yahan, ke liye, wali, wale, mein, ne, ko, se",
    "की, का, के, के घर, के यहाँ, के लिए, के लिये, वाली, वाले, में, मे, ने, को, से",
  ],
  ["Honorifics", [HONORIFICS], "ji, jee, sahab, bhai", "जी, साहब, भाई"],
  [
    "Finding words",
    [FINDING_WORDS],
    "kharab, toota, tooti, ghis, leak, awaaz, trip, band, nahi chal",
    "खराब, टूटा, टूटी, घिस, आवाज़, बंद, बन्द, नहीं चल, लीक, ट्रिप",
  ],
  [
    "Left-over words",
    [LEFTOVER_WORDS],
    "hai, hain, tha, thi, the, thin, ho, hoon, gaadi, gadi, kaam",
    "है, हैं, था, थी, थे, थीं, हो, हूँ, गाड़ी, काम",
  ],
];

test("every Latin and Devanagari entry of Appendix B is present", () => {
  let entries = 0;
  for (const [row, lists, latin, deva] of APPENDIX) {
    for (const entry of `${latin}, ${deva}`.split(", ")) {
      const t = toks(entry);
      assert.ok(
        lists.some((list) => matchAt(t, 0, list) === t.length),
        `${row}: "${entry}" is missing`,
      );
      entries++;
    }
  }
  assert.ok(entries > 300, `only ${entries} entries checked`);
});

test("the estimate words are the need words and kharcha, kharch", () => {
  for (const p of NEED_WORDS)
    assert.ok(
      ESTIMATE_WORDS.some((q) => q.join(" ") === p.join(" ")),
      p.join(" "),
    );
});

test("the left-over list has no word the parser needs as content", () => {
  // decision 14's filler words are not Appendix B left-overs: they live in their own list
  assert.equal(found("hua", LEFTOVER_WORDS), null);
  assert.ok(found("hua", lex.FILLER_WORDS));
  assert.ok(found("हुए", lex.FILLER_WORDS));
  assert.ok(found("किया", lex.FILLER_WORDS));
});

test("COUNT_WORDS are the kitna family", () => {
  for (const w of ["kitna", "kitne", "kitni", "कितना", "कितने", "कितनी"])
    assert.ok(found(w, COUNT_WORDS), w);
  assert.equal(found("kya", COUNT_WORDS), null);
});

test("GAADI and DE_DI", () => {
  assert.ok(found("gaadi", lex.GAADI));
  assert.ok(found("गाड़ी", lex.GAADI));
  assert.ok(found("गाडी", lex.GAADI));
  assert.equal(found("de di", COMPLETED), null, "de di is a status only after gaadi or a label");
  assert.equal(found("दे दी", COMPLETED), null);
});

test("part cost list: new parts, Latin and Devanagari, match longest-first and leave names and work words alone", () => {
  const len = (text: string) => lex.matchAt(tokenize(text).tokens, 0, COST_AFTER);
  assert.equal(len("ka naya brake shoe lagaya"), 5);
  assert.equal(len("ka naya inverter battery laga"), 5);
  assert.equal(len("ka naya spark plug lagaya"), 5);
  assert.equal(len("ki nayi condenser lagi"), 4);
  assert.equal(len("ke naye rccb lage"), 4);
  assert.equal(len("का नया ब्रेक शू लगाया"), 5);
  assert.equal(len("की नई कैपेसिटर लगी"), 4);
  // a customer name or work word after "ka naya" is not a part
  assert.equal(len("ka naya Sharma ji laga"), 0);
  assert.equal(len("ka naya kaam kiya"), 0);
});

test("part cost list: a new part's cost is read as the parts cost", () => {
  assert.deepEqual(
    findCosts("Malik ji ka kaam kiya, 1500 liye, 400 ka naya starter laga", TEAM_CTX),
    [400],
  );
  assert.deepEqual(
    findCosts("Malik ji ka kaam kiya, 1500 liye, 350 ka naya brake shoe lagaya", TEAM_CTX),
    [350],
  );
  assert.deepEqual(
    findCosts("मलिक जी का काम किया, 1500 लिए, 350 का नया स्पार्क प्लग लगाया", TEAM_CTX),
    [350],
  );
});
