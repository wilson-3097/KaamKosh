// The rules parser of the mock: Latin Hinglish, Devanagari and plain English, as the real no-key path.
// It reads one sentence against the shop's known names and returns what was said. It saves nothing.

import {
  findVehicleModel,
  HONORIFICS,
  isDevanagari,
  key,
  namePair,
  PHRASES,
  sentenceLine,
} from "./lexicon.js";

const set = (...words) => new Set(words.map(key));
const phrases = (...list) => list.map((p) => key(p).split(" "));

// ---- Numbers ---------------------------------------------------------------------------------

const UNITS = new Map(
  Object.entries({
    ek: 1,
    do: 2,
    teen: 3,
    tin: 3,
    char: 4,
    chaar: 4,
    paanch: 5,
    panch: 5,
    chhe: 6,
    chhah: 6,
    che: 6,
    cheh: 6,
    saat: 7,
    aath: 8,
    nau: 9,
    das: 10,
    gyarah: 11,
    barah: 12,
    baarah: 12,
    terah: 13,
    chaudah: 14,
    pandrah: 15,
    pandra: 15,
    solah: 16,
    satrah: 17,
    atharah: 18,
    athaarah: 18,
    atharaah: 18,
    unnis: 19,
    bees: 20,
    ikkis: 21,
    bais: 22,
    baais: 22,
    teis: 23,
    chaubis: 24,
    pachees: 25,
    pachis: 25,
    pacchis: 25,
    chhabbis: 26,
    sattais: 27,
    atthais: 28,
    untees: 29,
    tees: 30,
    paintees: 35,
    chalis: 40,
    chaalis: 40,
    bayalis: 42,
    paintalis: 45,
    pachas: 50,
    pachaas: 50,
    pachpan: 55,
    painsath: 65,
    sattar: 70,
    pachattar: 75,
    assi: 80,
    pachasi: 85,
    nabbe: 90,
    pachanve: 95,
    एक: 1,
    दो: 2,
    तीन: 3,
    चार: 4,
    पाँच: 5,
    छह: 6,
    छः: 6,
    छे: 6,
    सात: 7,
    आठ: 8,
    नौ: 9,
    दस: 10,
    ग्यारह: 11,
    बारह: 12,
    तेरह: 13,
    चौदह: 14,
    पंद्रह: 15,
    पन्द्रह: 15,
    सोलह: 16,
    सत्रह: 17,
    अठारह: 18,
    उन्नीस: 19,
    बीस: 20,
    इक्कीस: 21,
    बाईस: 22,
    तेईस: 23,
    चौबीस: 24,
    पच्चीस: 25,
    छब्बीस: 26,
    सत्ताईस: 27,
    अट्ठाईस: 28,
    उनतीस: 29,
    तीस: 30,
    पैंतीस: 35,
    चालीस: 40,
    बयालीस: 42,
    पैंतालीस: 45,
    पचास: 50,
    पचपन: 55,
    साठ: 60,
    पैंसठ: 65,
    सत्तर: 70,
    पचहत्तर: 75,
    अस्सी: 80,
    पचासी: 85,
    नब्बे: 90,
    पचानवे: 95,
  }).map(([word, value]) => [key(word), value]),
);
const MULTIPLIERS = new Map(
  Object.entries({
    sau: 100,
    सौ: 100,
    hundred: 100,
    hazaar: 1000,
    hazar: 1000,
    hajaar: 1000,
    hajar: 1000,
    हज़ार: 1000,
    thousand: 1000,
  }).map(([word, value]) => [key(word), value]),
);
/** "saadhe char" = 4.5, "sava do" = 2.25, "paune do" = 1.75. */
const ADDERS = new Map(
  Object.entries({
    saadhe: 0.5,
    sadhe: 0.5,
    saade: 0.5,
    साढ़े: 0.5,
    sava: 0.25,
    sawa: 0.25,
    सवा: 0.25,
    paune: -0.25,
    pone: -0.25,
    पौने: -0.25,
  }).map(([word, value]) => [key(word), value]),
);
/** "dedh" = 1.5, "dhai" = 2.5. */
const WHOLE = new Map(
  Object.entries({ dedh: 1.5, डेढ़: 1.5, dhai: 2.5, ढाई: 2.5 }).map(([word, value]) => [
    key(word),
    value,
  ]),
);

const DIGITS = /^₹?(\d+)$/;

/** Read a number that starts at `start`: digits or number words. Null when there is none. */
function readNumber(keys, start) {
  let total = 0;
  let at = start;
  let used = false;
  for (;;) {
    let value = null;
    let next = at;
    if (WHOLE.has(keys[next])) {
      value = WHOLE.get(keys[next]);
      next += 1;
    } else {
      let add = null;
      if (ADDERS.has(keys[next])) {
        add = ADDERS.get(keys[next]);
        next += 1;
      }
      const digits = DIGITS.exec(keys[next] ?? "");
      const unit = digits ? Number(digits[1]) : UNITS.get(keys[next]);
      if (unit !== undefined) {
        value = unit + (add ?? 0);
        next += 1;
      } else if (add !== null) {
        // "sava sau" = 125, "paune sau" = 75: a quarter word straight before the multiplier.
        if (Math.abs(add) !== 0.25 || !MULTIPLIERS.has(keys[next])) break;
        value = 1 + add;
      }
    }
    const multiplier = MULTIPLIERS.get(keys[next]);
    if (multiplier) {
      total += (value ?? 1) * multiplier;
      at = next + 1;
      used = true;
      continue;
    }
    if (value !== null && Number.isInteger(value) && (!used || value < 1000)) {
      total += value;
      at = next;
      used = true;
    }
    break;
  }
  return used ? { value: Math.round(total), end: at } : null;
}

/** The amount in a short text ("barah sau", "1,200", "₹1200"), or null. */
export function parseAmount(text) {
  const clause = makeClause(clean(text));
  for (let i = 0; i < clause.keys.length; i += 1) {
    const number = readNumber(clause.keys, i);
    if (number) return number.value;
  }
  return null;
}

// ---- Word lists ------------------------------------------------------------------------------

const HONORIFIC = set(...HONORIFICS.flat(), "jee", "saheb", "sahib");
const CONNECTORS = set(
  "ki",
  "ke",
  "ka",
  "ko",
  "की",
  "के",
  "का",
  "को",
  "mein",
  "me",
  "में",
  "par",
  "पर",
);
const PLACES = set(
  "ghar",
  "yahan",
  "yahaan",
  "dukaan",
  "dukan",
  "घर",
  "यहाँ",
  "दुकान",
  "house",
  "home",
  "shop",
);
const NOT_A_VEHICLE = set(
  ...PLACES,
  "gaadi",
  "gadi",
  "गाड़ी",
  "car",
  "bike",
  "job",
  "जॉब",
  "paise",
  "पैसे",
);
const STOP = set(
  "hai",
  "hain",
  "tha",
  "thi",
  "the",
  "ho",
  "hua",
  "hui",
  "ka",
  "ke",
  "ki",
  "ko",
  "mein",
  "me",
  "par",
  "se",
  "aur",
  "bhi",
  "to",
  "है",
  "हैं",
  "था",
  "थी",
  "थे",
  "का",
  "के",
  "की",
  "को",
  "में",
  "पर",
  "से",
  "और",
  "भी",
  "तो",
  "a",
  "an",
  "at",
  "in",
  "on",
  "of",
  "it",
  "is",
  "was",
  "will",
  "for",
  "and",
  "amount",
  "rakam",
  "रकम",
  "paise",
  "paisa",
  "पैसे",
  "पैसा",
  "payment",
  "money",
  "cost",
  "costs",
  "estimate",
  "total",
  "kul",
  "कुल",
  "bill",
  "ab",
  "अब",
);

const UNDO = set(
  "hata do",
  "hatao",
  "hata dijiye",
  "undo",
  "cancel",
  "हटा दो",
  "हटाओ",
  "हटा दीजिए",
  "remove it",
  "remove that",
);
const NAHI = set("nahi", "nahin", "nhi", "galat hai", "नहीं", "नही", "गलत है", "no", "wrong");
const CORRECT_START = set("nahi", "nahin", "nhi", "galat", "नहीं", "नही", "गलत", "no", "wrong");
const CONFIRM = set(
  "sab theek hai",
  "sab thik hai",
  "sab theek",
  "sab ok hai",
  "सब ठीक है",
  "all good",
  "all ok",
  "all okay",
);

const NEW_JOB = phrases(
  "naya job",
  "नया job",
  "नया जॉब",
  "job card banao",
  "जॉब कार्ड बनाओ",
  "new job",
);
const PAST = phrases(
  "pehle",
  "pahle",
  "pichhli",
  "pichhla",
  "pichli",
  "pichla",
  "पहले",
  "पिछली",
  "पिछला",
  "earlier",
  "before",
  "previously",
  "last time",
  "past",
);
const QUESTION = phrases(
  "kya",
  "kaun",
  "kab",
  "kahan",
  "kyun",
  "kyon",
  "क्या",
  "कौन",
  "कब",
  "कहाँ",
  "क्यों",
  "what",
  "which",
  "when",
  "where",
  "why",
  "how",
  "who",
);
const COUNT = phrases("kitna", "kitne", "kitni", "कितना", "कितने", "कितनी", "how many", "how much");
const TODAY = phrases("aaj kya hua", "आज क्या हुआ", "what happened today");
const PENDING_WORD = phrases(
  "baaki",
  "baki",
  "बाकी",
  "pending",
  "udhaar",
  "udhar",
  "उधार",
  "owes",
  "owed",
);
const MONEY_ASK = phrases("paisa", "paise", "पैसा", "पैसे", "money");
const WHOSE = phrases(
  "kiska",
  "kiske",
  "kiski",
  "किसका",
  "किसके",
  "किसकी",
  "whose",
  "who owes",
  "kitna paisa",
  "kitne paise",
  "कितना पैसा",
  "कितने पैसे",
  "how much",
);
const COUNT_KINDS = [
  ["waiting_parts", phrases("parts", "wait", "पार्ट्स", "इंतज़ार")],
  ["to_confirm", phrases("ok", "confirm", "pakka", "pakke", "पक्का", "पक्के")],
  ["overdue", phrases("late", "overdue", "लेट")],
  ["open", phrases("open", "khule", "khula", "खुले", "खुला", "baaki", "baki", "बाकी")],
];

const MONEY_WORDS = set(
  "rupaye",
  "rupay",
  "rupaiye",
  "rupees",
  "rupee",
  "rs",
  "रुपये",
  "रुपए",
  "रुपया",
  "रुपयों",
);
const MONEY_HINTS = set(...MONEY_WORDS, "kharcha", "kharch", "खर्चा", "खर्च");
const MONEY_AFTER = set("liye", "लिए", "mile", "मिले", "baaki", "baki", "बाकी");
const ESTIMATE = phrases("kharcha", "kharch", "खर्चा", "खर्च", "estimate", "cost", "costs");
const TOTAL = phrases("total", "kul", "कुल", "bill");
const NO_AMOUNT_AFTER = set("sector", "सेक्टर", "job", "जॉब", "number", "नंबर");

const RECEIVED = phrases(
  "mil gaye",
  "mil gaya",
  "le liye",
  "le liya",
  "de diye",
  "liye",
  "mile",
  "received",
  "paid",
  "took",
  "मिल गए",
  "मिल गया",
  "ले लिए",
  "ले लिया",
  "दे दिए",
  "लिए",
  "मिले",
);
const PENDING = phrases("baaki", "baki", "udhaar", "udhar", "pending", "बाकी", "उधार");
const PAY_CONTEXT = phrases("paise", "paisa", "payment", "पैसे", "पैसा", "money");

const COMPLETED = phrases(
  "kaam ho gaya",
  "kaam khatam",
  "theek kar diya",
  "theek kar di",
  "theek ho gayi",
  "theek ho gaya",
  "thik kar diya",
  "ban gayi",
  "ban gaya",
  "tayyar hai",
  "taiyar hai",
  "ready hai",
  "gaadi de di",
  "gadi de di",
  "gaadi de diya",
  "complete",
  "completed",
  "done",
  "काम हो गया",
  "काम खत्म",
  "ठीक कर दिया",
  "ठीक कर दी",
  "ठीक हो गई",
  "ठीक हो गया",
  "बन गई",
  "तैयार है",
  "गाड़ी दे दी",
  "पूरा हो गया",
  "car handed over",
  "vehicle handed over",
  "bike handed over",
  "handed over",
  "finished",
);
const HANDED = phrases("de di", "de diya", "दे दी", "दे दिया");
const WAITING = phrases(
  "parts ka wait",
  "parts ke wait",
  "order kiya",
  "order kiye",
  "order kar diya",
  "order kar diye",
  "mangaya",
  "mangaye",
  "mangayi",
  "mangwaya",
  "mangwaye",
  "mangwayi",
  "पार्ट्स का इंतज़ार",
  "parts का wait",
  "पार्ट्स मँगाए",
  "मँगाया",
  "मँगाए",
  "ऑर्डर किया",
  "waiting for parts",
  "parts ordered",
  "ordered the parts",
);
const IN_PROGRESS = phrases(
  "kaam chalu",
  "kaam chal raha hai",
  "dekh raha hoon",
  "khol diya",
  "काम चालू",
  "काम चल रहा है",
  "देख रहा हूँ",
  "खोल दिया",
  "in progress",
  "work started",
  "work has started",
);
const NEGATION = phrases("nahi", "nahin", "नहीं", "not");

const FINDING = phrases(
  "kharab",
  "toota",
  "tooti",
  "ghis",
  "leak",
  "awaaz",
  "aawaz",
  "trip",
  "band",
  "nahi chal",
  "nahi ho raha",
  "nahi ho rahi",
  "खराब",
  "टूटा",
  "टूटी",
  "घिस",
  "आवाज़",
  "बंद",
  "बन्द",
  "नहीं चल",
  "नहीं हो रहा",
  "नहीं हो रही",
  "लीक",
  "ट्रिप",
  "worn",
  "broken",
  "noise",
  "not working",
  "tripping",
);
const NEED = phrases(
  "chahiye",
  "padega",
  "padegi",
  "padenge",
  "lagega",
  "lagegi",
  "lagenge",
  "चाहिए",
  "चाहिये",
  "पड़ेगा",
  "पड़ेगी",
  "पड़ेंगे",
  "लगेगा",
  "लगेगी",
  "लगेंगे",
  "needed",
  "needs",
  "need",
);
const ASKED_FOR = phrases("chahiye", "चाहिए", "चाहिये", "needs a", "need a", "is needed");

const GIVE = phrases(
  "ko do",
  "ko de do",
  "ko dena",
  "ko dijiye",
  "को दो",
  "को दे दो",
  "को देना",
  "को दीजिए",
);
const DAY_WORDS = new Map(
  Object.entries({
    aaj: 0,
    आज: 0,
    today: 0,
    kal: 1,
    कल: 1,
    tomorrow: 1,
    parson: 2,
    parso: 2,
    परसों: 2,
  }).map(([word, value]) => [key(word), value]),
);
const DUE_MARK = phrases(
  "tak",
  "deni hai",
  "dena hai",
  "deni",
  "तक",
  "देनी है",
  "देना है",
  "देनी",
  "by",
  "due",
);
const EVENING = phrases("shaam tak", "शाम तक", "by evening");

// ---- Clauses ---------------------------------------------------------------------------------

/** Tidy a sentence: Latin digits, no thousands comma, no possessive 's. */
function clean(raw) {
  return String(raw ?? "")
    .normalize("NFC")
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
    .replace(/[’'`]s(?=[^\p{L}]|$)/gu, "");
}

function makeClause(text) {
  const raws = text.split(/[^\p{L}\p{M}\p{N}₹]+/u).filter(Boolean);
  const keys = raws.map(key);
  return { raws, keys, used: raws.map(() => false), joined: keys.join(" "), hasVehicle: false };
}

function splitClauses(text) {
  return text
    .split(/[,.?!;:।…\n]+/)
    .map(makeClause)
    .filter((c) => c.keys.length > 0);
}

/** Index of a word sequence in the keys, or -1. */
function indexOfSeq(keys, seq, from = 0) {
  for (let i = from; i + seq.length <= keys.length; i += 1) {
    let same = true;
    for (let j = 0; j < seq.length; j += 1) {
      if (keys[i + j] !== seq[j]) {
        same = false;
        break;
      }
    }
    if (same) return i;
  }
  return -1;
}

const hasAny = (keys, list) => list.some((seq) => indexOfSeq(keys, seq) >= 0);

/** Mark every occurrence of any of the phrases as read. True when one was found. */
function consume(clause, list) {
  let found = false;
  for (const seq of list) {
    let at = indexOfSeq(clause.keys, seq);
    while (at >= 0) {
      for (let i = 0; i < seq.length; i += 1) clause.used[at + i] = true;
      found = true;
      at = indexOfSeq(clause.keys, seq, at + seq.length);
    }
  }
  return found;
}

/** Mark the little words that follow a name: "ji", "ki", "ke ghar", "ke yahan". */
function consumeAfterName(clause, from) {
  let i = from;
  if (HONORIFIC.has(clause.keys[i])) {
    clause.used[i] = true;
    i += 1;
  }
  const connectorAt = CONNECTORS.has(clause.keys[i]) ? i : -1;
  if (connectorAt >= 0) {
    clause.used[i] = true;
    i += 1;
    if (PLACES.has(clause.keys[i])) {
      clause.used[i] = true;
      i += 1;
      if (CONNECTORS.has(clause.keys[i])) {
        clause.used[i] = true;
        i += 1;
      }
    }
  } else if (PLACES.has(clause.keys[i])) {
    clause.used[i] = true;
    i += 1;
  }
  return { next: i, connectorAt };
}

const nameKey = (k) => k.replace(/w/g, "v").replace(/ph/g, "f");

/** The words of a name without its honorific, ready to compare. */
function nameForms(...names) {
  return names
    .filter(Boolean)
    .map((name) =>
      key(name)
        .split(" ")
        .filter((word) => !HONORIFIC.has(word))
        .map(nameKey),
    )
    .filter((words) => words.length > 0);
}

const compact = (text) => key(text).replace(/ /g, "");
const cap = (word) => word.charAt(0).toUpperCase() + word.slice(1);

// ---- The parser ------------------------------------------------------------------------------

/**
 * @param {string} raw the sentence
 * @param {{ kind?: "solo"|"team", customers?: object[], vehicles?: object[], members?: object[] }} [world]
 * @param {{ onJob?: boolean }} [opts] the sentence was said on a job page
 */
export function parse(raw, world = {}, opts = {}) {
  const kind = world.kind ?? "solo";
  const customers = world.customers ?? [];
  const vehicles = world.vehicles ?? [];
  const members = world.members ?? [];

  const cleaned = clean(raw);
  const clauses = splitClauses(cleaned);
  const allKeys = clauses.flatMap((c) => c.keys);
  const whole = allKeys.join(" ");

  const out = {
    intent: "unknown",
    question: false,
    customer: null,
    customerSaid: null,
    vehicle: null,
    vehicleSaid: null,
    jobNumber: null,
    plate: null,
    amount: null,
    amountKind: null,
    amountUnclear: false,
    twoAmounts: false,
    payment: null,
    status: null,
    diagnosis: null,
    work_done: null,
    needs: null,
    said: null,
    costRequest: false,
    assignee: null,
    due: null,
    count: null,
    text: { hi: String(raw ?? "").trim(), en: String(raw ?? "").trim() },
  };

  if (UNDO.has(whole)) return { ...out, intent: "undo" };
  if (NAHI.has(whole)) return { ...out, intent: "nahi" };
  if (CONFIRM.has(whole)) return { ...out, intent: "confirm_jobs" };

  const isNewJob = hasAny(allKeys, NEW_JOB);
  const startsWithNo = CORRECT_START.has(allKeys[0]);
  const amounts = [];
  const texts = [];
  let askedFor = false;

  clauses.forEach((clause, clauseIndex) => {
    const { keys, raws, used } = clause;

    consume(clause, NEW_JOB);
    if (clauseIndex === 0 && startsWithNo) used[0] = true;

    // Known customers.
    for (const customer of customers) {
      for (const form of nameForms(customer.name, customer.name_hi)) {
        const at = indexOfSeq(keys.map(nameKey), form);
        if (at < 0 || used[at]) continue;
        for (let i = 0; i < form.length; i += 1) used[at + i] = true;
        const after = consumeAfterName(clause, at + form.length);
        clause.afterName = after;
        if (!out.customer) out.customer = customer;
      }
    }

    // A name the shop has not seen: "<word> ji".
    for (let i = 1; i < keys.length; i += 1) {
      if (!HONORIFIC.has(keys[i]) || used[i] || used[i - 1]) continue;
      if (STOP.has(keys[i - 1]) || DIGITS.test(keys[i - 1])) continue;
      used[i - 1] = true;
      const after = consumeAfterName(clause, i);
      clause.afterName = after;
      if (!out.customer && !out.customerSaid) out.customerSaid = namePair(raws[i - 1], raws[i]);
    }

    // Vehicles: the shop's own first, then the model list.
    for (let size = 3; size >= 1; size -= 1) {
      for (let i = 0; i + size <= keys.length; i += 1) {
        if (used.slice(i, i + size).some(Boolean)) continue;
        const joined = keys.slice(i, i + size).join("");
        const model = findVehicleModel(joined);
        const known = vehicles.filter((v) => {
          const forms = [compact(v.label), compact(v.label_hi ?? v.label)];
          return forms.includes(joined) || (model && compact(model.en) === compact(v.label));
        });
        if (known.length === 0 && !model) continue;
        for (let j = 0; j < size; j += 1) used[i + j] = true;
        clause.hasVehicle = true;
        clause.vehicleEnd = i + size;
        if (CONNECTORS.has(keys[i + size])) used[i + size] = true;
        if (known.length > 0) {
          // The same model may belong to two customers: prefer the named customer's.
          const mine = known.find((v) => out.customer && v.customer_id === out.customer.id);
          const named = out.customer || out.customerSaid;
          if (mine || !named) {
            if (!out.vehicle) out.vehicle = mine ?? known[0];
          } else if (!out.vehicle && !out.vehicleSaid) {
            // Somebody else's vehicle of the same model is not this customer's.
            const like = known[0];
            out.vehicleSaid = { label: like.label, label_hi: like.label_hi ?? like.label };
          }
        } else if (!out.vehicle && !out.vehicleSaid) {
          out.vehicleSaid = { label: model.en, label_hi: model.hi };
        }
      }
    }

    // A vehicle nobody knows: the word after "<name> ji ki".
    if (kind === "team" && !out.vehicle && !out.vehicleSaid && clause.afterName) {
      const { next, connectorAt } = clause.afterName;
      const word = keys[next];
      const possessive =
        connectorAt >= 0 && ["ki", "ka", key("की"), key("का")].includes(keys[connectorAt]);
      if (
        possessive &&
        word &&
        !used[next] &&
        !STOP.has(word) &&
        !NOT_A_VEHICLE.has(word) &&
        !DIGITS.test(word) &&
        !UNITS.has(word) &&
        (isNewJob || next === keys.length - 1)
      ) {
        used[next] = true;
        clause.hasVehicle = true;
        clause.vehicleEnd = next + 1;
        out.vehicleSaid = isDevanagari(raws[next])
          ? { label: null, label_hi: raws[next] }
          : { label: cap(raws[next]), label_hi: null };
      }
    }

    // A number plate's last four digits, and "job 141".
    for (let i = 0; i < keys.length; i += 1) {
      if (used[i]) continue;
      if (/^\d{4}$/.test(keys[i])) {
        const byPlate = vehicles.find((v) => v.plate_last4 === keys[i]);
        const afterVehicle = clause.vehicleEnd === i;
        const isMoney = MONEY_WORDS.has(keys[i + 1]) || MONEY_AFTER.has(keys[i + 1]);
        if (isMoney) continue;
        if (byPlate || afterVehicle || isNewJob) {
          used[i] = true;
          out.plate = keys[i];
          if (byPlate && !out.vehicle) out.vehicle = byPlate;
        }
      }
      if ((keys[i] === "job" || keys[i] === key("जॉब")) && /^\d+$/.test(keys[i + 1] ?? "")) {
        used[i] = true;
        used[i + 1] = true;
        out.jobNumber = Number(keys[i + 1]);
      }
    }

    // Who gets the job, and by when.
    for (const member of members) {
      for (const form of nameForms(member.name, member.name_hi)) {
        const at = indexOfSeq(keys.map(nameKey), form);
        if (at < 0) continue;
        const rest = keys.slice(at + form.length);
        const give = GIVE.find((seq) => indexOfSeq(rest, seq) === 0);
        const before = keys.slice(0, at).join(" ");
        const english = /(give|assign)( it)? to$/.test(before);
        if (!give && !english) continue;
        out.assignee = member;
        used.fill(true);
      }
    }
    if (hasAny(keys, EVENING)) {
      out.due = 0;
      used.fill(true);
    } else if (hasAny(keys, DUE_MARK)) {
      const dayAt = keys.findIndex((k) => DAY_WORDS.has(k));
      if (dayAt >= 0) {
        out.due = DAY_WORDS.get(keys[dayAt]);
        used.fill(true);
      }
    }

    // Amounts.
    let clauseHasAmount = false;
    for (let i = 0; i < keys.length; i += 1) {
      if (used[i]) continue;
      const number = readNumber(keys, i);
      if (!number) continue;
      const { value, end } = number;
      const marked = raws[i].startsWith("₹") || keys[i - 1] === "rs";
      const nextIsMoney = MONEY_WORDS.has(keys[end]) || MONEY_AFTER.has(keys[end]);
      const costNext =
        indexOfSeq(keys, ["ka", "kharcha"], end) === end ||
        indexOfSeq(keys, ["ka", "kharch"], end) === end ||
        indexOfSeq(keys, [key("का"), key("खर्चा")], end) === end ||
        indexOfSeq(keys, [key("का"), key("खर्च")], end) === end;
      const barred = NO_AMOUNT_AFTER.has(keys[i - 1]) || clause.vehicleEnd === i;
      const bare = value >= 50 && !barred;
      if (marked || nextIsMoney || costNext || bare) {
        for (let j = i; j < end; j += 1) used[j] = true;
        if (keys[i - 1] === "rs") used[i - 1] = true;
        if (MONEY_WORDS.has(keys[end])) used[end] = true;
        amounts.push({ value, clause });
        clauseHasAmount = true;
      }
      i = end - 1;
    }
    clause.hasAmount = clauseHasAmount;

    // Money words with no number: the amount was not understood.
    if (!clauseHasAmount && keys.some((k, i) => MONEY_HINTS.has(k) && !used[i])) {
      clause.moneyNoAmount = true;
      used.fill(true);
    }
    for (let i = 0; i < keys.length; i += 1) {
      if (MONEY_HINTS.has(keys[i])) used[i] = true;
    }

    // Payment: counts beside an amount, or in a clause about money.
    if (clauseHasAmount || hasAny(keys, PAY_CONTEXT)) {
      const liyeAfterKe = keys.some(
        (k, i) =>
          (k === "liye" || k === key("लिए")) && (keys[i - 1] === "ke" || keys[i - 1] === key("के")),
      );
      if (hasAny(keys, PENDING)) {
        out.payment = "pending";
        consume(clause, PENDING);
      } else if (hasAny(keys, RECEIVED) && !liyeAfterKe) {
        out.payment = "received";
        consume(clause, RECEIVED);
      }
    }

    // Status.
    const handedOver =
      hasAny(keys, HANDED) &&
      (clause.hasVehicle || keys.includes("gaadi") || keys.includes(key("गाड़ी")));
    if (hasAny(keys, COMPLETED) || handedOver) {
      out.status = hasAny(keys, NEGATION) ? "in_progress" : "completed";
      consume(clause, COMPLETED);
      consume(clause, HANDED);
      consume(clause, phrases("gaadi", "gadi", "गाड़ी", "car", "vehicle", "bike"));
    } else if (hasAny(keys, WAITING)) {
      out.status = "waiting_parts";
      consume(clause, WAITING);
      consume(clause, phrases("parts", "पार्ट्स"));
    } else if (hasAny(keys, IN_PROGRESS)) {
      out.status = "in_progress";
      consume(clause, IN_PROGRESS);
    }

    // What is left is the work, the finding or the need.
    const left = raws.filter((_, i) => !used[i]);
    const leftKeys = keys.filter((_, i) => !used[i]);
    if (leftKeys.some((k) => !STOP.has(k) && !HONORIFIC.has(k))) {
      const known = PHRASES.find(
        (phrase) =>
          phrase.all.every((group) => group.some((w) => clause.joined.includes(w))) &&
          (!phrase.ctx || phrase.ctx.some((w) => whole.includes(w))),
      );
      if (known) {
        texts.push({ slot: known.slot, line: { hi: known.hi, en: known.en }, clause });
        if (known.cost) askedFor = true;
      } else {
        const words = left.join(" ");
        const slot = hasAny(keys, FINDING)
          ? "diagnosis"
          : hasAny(keys, NEED)
            ? "needs"
            : "work_done";
        if (slot === "needs" && hasAny(keys, ASKED_FOR)) askedFor = true;
        texts.push({ slot, line: { hi: words, en: words }, clause });
      }
    }
  });

  // Put the text slots together.
  const joinLines = (lines) =>
    lines.length === 0
      ? null
      : { hi: lines.map((l) => l.hi).join(", "), en: lines.map((l) => l.en).join(", ") };
  for (const slot of ["diagnosis", "work_done", "needs"]) {
    out[slot] = joinLines(texts.filter((t) => t.slot === slot).map((t) => t.line));
  }
  out.said = joinLines(texts.map((t) => t.line));

  // The amount: the first one heard is kept.
  if (amounts.length > 0) {
    const first = amounts[0];
    out.amount = first.value;
    out.twoAmounts = amounts.some((a) => a.value !== first.value);
    const clauseKeys = first.clause.keys;
    const needInClause = texts.some((t) => t.clause === first.clause && t.slot === "needs");
    if (hasAny(clauseKeys, ESTIMATE) || needInClause || (out.needs && !out.work_done)) {
      out.amountKind = "estimate";
    } else if (hasAny(clauseKeys, TOTAL)) {
      out.amountKind = "total";
    } else {
      out.amountKind = "charged";
    }
  } else if (clauses.some((c) => c.moneyNoAmount)) {
    out.amountUnclear = true;
  }
  out.costRequest = kind === "team" && askedFor && out.amountKind === "estimate";
  out.text = sentenceLine(String(raw ?? "").trim(), whole, out.amount);

  // The intent, in the real parser's order.
  const named = Boolean(out.customer || out.vehicle || out.customerSaid || out.jobNumber !== null);
  if (startsWithNo && (out.amount !== null || out.status)) {
    out.intent = "correct";
  } else if (isNewJob) {
    out.intent = "new_job";
  } else if (allKeys.includes("history") || (hasAny(allKeys, PAST) && hasAny(allKeys, QUESTION))) {
    out.intent = "ask_history";
  } else if (hasAny(allKeys, TODAY)) {
    out.intent = "ask_today";
  } else if (
    hasAny(allKeys, PENDING_WORD) &&
    out.amount === null &&
    !out.customer &&
    (hasAny(allKeys, WHOSE) || (hasAny(allKeys, MONEY_ASK) && !opts.onJob))
  ) {
    out.intent = "ask_pending";
  } else if (hasAny(allKeys, COUNT)) {
    const found = COUNT_KINDS.find(([, words]) => hasAny(allKeys, words));
    if (found) {
      out.intent = "ask_count";
      out.count = found[0];
    } else {
      out.question = true;
    }
  } else if (hasAny(allKeys, QUESTION)) {
    out.question = true;
  } else if (
    out.status ||
    out.amount !== null ||
    out.amountUnclear ||
    out.payment ||
    out.diagnosis ||
    out.needs ||
    named ||
    out.vehicleSaid ||
    opts.onJob
  ) {
    out.intent = "update_job";
  }
  return out;
}
