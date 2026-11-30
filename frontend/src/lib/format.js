// Money, dates and initials, the way the screens write them. Dates are always shown in India time.

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const WEEKDAYS = {
  hi: ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};
const MONTHS = {
  hi: [
    "जनवरी",
    "फ़रवरी",
    "मार्च",
    "अप्रैल",
    "मई",
    "जून",
    "जुलाई",
    "अगस्त",
    "सितंबर",
    "अक्टूबर",
    "नवंबर",
    "दिसंबर",
  ],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};
// hi and en keep the tables above; kn, bn, ta, mr and te come from Intl, always with Latin digits.
const LOCALES = { kn: "kn-IN", bn: "bn-IN", ta: "ta-IN", mr: "mr-IN", te: "te-IN" };
const formatters = new Map();
function intl(lang, d, options) {
  const key = lang + JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(LOCALES[lang], {
      ...options,
      numberingSystem: "latn",
      timeZone: "UTC",
    });
    formatters.set(key, formatter);
  }
  return formatter.format(d);
}
// kn, bn, ta, mr and te: short weekday and month names from Intl, so every WEEKDAYS[lang] and MONTHS[lang] below answers.
for (const lang of Object.keys(LOCALES)) {
  // 1 Nov 2026 is a Sunday
  WEEKDAYS[lang] = Array.from({ length: 7 }, (_, i) =>
    intl(lang, new Date(Date.UTC(2026, 10, 1 + i)), { weekday: "short" }),
  );
  MONTHS[lang] = Array.from({ length: 12 }, (_, m) =>
    intl(lang, new Date(Date.UTC(2026, m, 1)), { month: "short" }),
  );
}
const WORDS = {
  hi: { today: "आज", yesterday: "कल", tomorrow: "कल" },
  en: { today: "Today", yesterday: "Yesterday", tomorrow: "Tomorrow" },
  kn: { today: "ಇಂದು", yesterday: "ನಿನ್ನೆ", tomorrow: "ನಾಳೆ" },
  bn: { today: "আজ", yesterday: "গতকাল", tomorrow: "আগামীকাল" },
  ta: { today: "இன்று", yesterday: "நேற்று", tomorrow: "நாளை" },
  mr: { today: "आज", yesterday: "काल", tomorrow: "उद्या" },
  te: { today: "ఈ రోజు", yesterday: "నిన్న", tomorrow: "రేపు" },
};

/** ₹1,500, ₹1,61,300: whole rupees with Indian grouping, digits 0 to 9 in both languages. */
export function money(amount) {
  const n = Math.round(Number(amount) || 0);
  const sign = n < 0 ? "-" : "";
  const digits = Math.abs(n).toString();
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last3}` : last3;
  return `${sign}₹${grouped}`;
}

/** A Date whose UTC fields read as India time. Accepts an ISO timestamp, a YYYY-MM-DD day, or a Date. */
function istParts(value) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00Z`);
  }
  const d = value instanceof Date ? value : new Date(value);
  return new Date(d.getTime() + IST_OFFSET_MS);
}

/** The India calendar day of a moment, as YYYY-MM-DD. */
export function istDay(value = new Date()) {
  return istParts(value).toISOString().slice(0, 10);
}

/** Whole days from `now` to `value`, by India calendar days. Yesterday is -1, tomorrow is 1. */
export function dayDiff(value, now = new Date()) {
  const a = Date.parse(`${istDay(value)}T00:00:00Z`);
  const b = Date.parse(`${istDay(now)}T00:00:00Z`);
  return Math.round((a - b) / DAY_MS);
}

/** "Tue, 24 Nov" or "मंगल, 24 नवंबर". */
export function dateLabel(lang, value) {
  const d = istParts(value);
  if (LOCALES[lang]) return intl(lang, d, { weekday: "short", day: "numeric", month: "short" });
  return `${WEEKDAYS[lang][d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[lang][d.getUTCMonth()]}`;
}

/** "24 Nov" or "24 नवंबर". */
export function shortDate(lang, value) {
  const d = istParts(value);
  if (LOCALES[lang]) return intl(lang, d, { day: "numeric", month: "short" });
  return `${d.getUTCDate()} ${MONTHS[lang][d.getUTCMonth()]}`;
}

/** "November" style month name for the Summary label: "नवंबर" or "November". */
export function monthLabel(lang, value = new Date()) {
  const d = istParts(value);
  if (lang === "hi") return MONTHS.hi[d.getUTCMonth()];
  if (LOCALES[lang]) return intl(lang, d, { month: "long" });
  return [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ][d.getUTCMonth()];
}

/** The label of a past or present day in a list: Today, Yesterday, else the date. */
export function dayLabel(lang, value, now = new Date()) {
  const diff = dayDiff(value, now);
  if (diff === 0) return WORDS[lang].today;
  if (diff === -1) return WORDS[lang].yesterday;
  return dateLabel(lang, value);
}

/** The label of a due day: Today, Tomorrow, else the short date. In Hindi "कल" serves both ways. */
export function dueLabel(lang, value, now = new Date()) {
  const diff = dayDiff(value, now);
  if (diff === 0) return WORDS[lang].today;
  if (diff === 1) return WORDS[lang].tomorrow;
  if (diff === -1) return WORDS[lang].yesterday;
  return shortDate(lang, value);
}

/** "11:40" or "4:10": the clock in India, twelve hours, no suffix, as the screens draw it. */
export function timeLabel(value) {
  const d = istParts(value);
  const h = d.getUTCHours() % 12 || 12;
  return `${h}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** "0:18" for the listening countdown. */
export function countdown(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** The avatar's letter: the first Devanagari syllable ("रा", "मी", "इ") or the first Latin capital. */
export function initial(name) {
  const text = (name ?? "").trim();
  if (!text) return "";
  if (/^[ऀ-ॿ]/.test(text)) {
    const match = text.match(/^[ऀ-ॿ][ा-ौँ-ः़]*/);
    return match ? match[0] : text[0];
  }
  return text[0].toUpperCase();
}

// ---- The redesign's formats. All India time. Words come from the same tables as above. ----

const MONTHS_SHORT_HI = [
  "जन",
  "फ़र",
  "मार्च",
  "अप्रैल",
  "मई",
  "जून",
  "जुलाई",
  "अगस्त",
  "सितं",
  "अक्टू",
  "नवं",
  "दिसं",
];
// Words kn, bn, ta, mr and te add around a day, a count or a time. Digits stay Latin.
const DUE = {
  kn: (word) => `${word} ವರೆಗೆ`,
  bn: (word) => `${word} পর্যন্ত`,
  ta: (word) => `${word} வரை`,
  mr: (word) => `${word} पर्यंत`,
  te: (word) => `${word} వరకు`,
};
const AGO = {
  kn: {
    now: "ಇದೀಗ",
    min: (n) => `${n} ನಿಮಿಷ ಹಿಂದೆ`,
    hour: (n) => `${n} ಗಂಟೆ ಹಿಂದೆ`,
    day: (n) => `${n} ದಿನ ಹಿಂದೆ`,
  },
  bn: {
    now: "এইমাত্র",
    min: (n) => `${n} মিনিট আগে`,
    hour: (n) => `${n} ঘণ্টা আগে`,
    day: (n) => `${n} দিন আগে`,
  },
  ta: {
    now: "இப்போது",
    min: (n) => `${n} நிமிடம் முன்`,
    hour: (n) => `${n} மணி முன்`,
    day: (n) => `${n} நாள் முன்`,
  },
  mr: {
    now: "आत्ताच",
    min: (n) => `${n} मिनिटांपूर्वी`,
    hour: (n) => `${n} तासांपूर्वी`,
    day: (n) => `${n} दिवसांपूर्वी`,
  },
  te: {
    now: "ఇప్పుడే",
    min: (n) => `${n} నిమిషాల క్రితం`,
    hour: (n) => `${n} గంటల క్రితం`,
    day: (n) => `${n} రోజుల క్రితం`,
  },
};
const VISIT = {
  kn: (n) => `${n}ನೇ visit`,
  bn: (n) => `visit ${n}`,
  ta: (n) => `${n}-வது visit`,
  mr: (n) => `${n}ली भेट`,
  te: (n) => `${n}వ సందర్శన`,
};
const ORDINALS_HI = ["", "पहली", "दूसरी", "तीसरी", "चौथी"];

function pad2(n) {
  return String(n).padStart(2, "0");
}

/** "11:40": the clock in India, 24 hours. */
export function clock24(value) {
  const d = istParts(value);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

/** "Sat, Nov 28" or "शनि, 28 नवंबर". */
export function weekdayDate(lang, value) {
  const d = istParts(value);
  const wd = WEEKDAYS[lang][d.getUTCDay()];
  const day = d.getUTCDate();
  const month = MONTHS[lang][d.getUTCMonth()];
  return lang === "en" ? `${wd}, ${month} ${day}` : `${wd}, ${day} ${month}`;
}

/** "Sun, Nov 29" or "रवि, 29 नवं": the weekday and the date with the short Hindi month (web board due column). */
export function weekdayDateShort(lang, value) {
  const d = istParts(value);
  const wd = WEEKDAYS[lang][d.getUTCDay()];
  const day = d.getUTCDate();
  if (lang === "hi") return `${wd}, ${day} ${MONTHS_SHORT_HI[d.getUTCMonth()]}`;
  if (lang !== "en") return `${wd}, ${day} ${MONTHS[lang][d.getUTCMonth()]}`;
  return `${wd}, ${MONTHS.en[d.getUTCMonth()]} ${day}`;
}

/** "Today · Sat, Nov 28", "Yesterday · Fri, Nov 27", else "Wed, Nov 25". */
export function dayHeader(lang, value, now = new Date()) {
  const diff = dayDiff(value, now);
  const date = weekdayDate(lang, value);
  if (diff === 0) return `${WORDS[lang].today} · ${date}`;
  if (diff === -1) return `${WORDS[lang].yesterday} · ${date}`;
  return date;
}

/** "Nov 27" or "27 नवंबर"; `short` gives "27 नवं" in Hindi (web tables). */
export function monthDay(lang, value, { short = false } = {}) {
  const d = istParts(value);
  const day = d.getUTCDate();
  if (lang === "hi") {
    const names = short ? MONTHS_SHORT_HI : MONTHS.hi;
    return `${day} ${names[d.getUTCMonth()]}`;
  }
  if (lang !== "en") return `${day} ${MONTHS[lang][d.getUTCMonth()]}`;
  return `${MONTHS.en[d.getUTCMonth()]} ${day}`;
}

/** "Sat, Nov 28 · 11:40" (web customer page); pass { joiner: ", " } for the phone solo job page. */
export function dateTime(lang, value, { joiner = " · " } = {}) {
  return `${weekdayDate(lang, value)}${joiner}${clock24(value)}`;
}

/** "11:40" for today, else "Fri 16:05" ("शुक्र 16:05"). */
export function whenShort(lang, value, now = new Date()) {
  if (dayDiff(value, now) === 0) return clock24(value);
  const d = istParts(value);
  return `${WEEKDAYS[lang][d.getUTCDay()]} ${clock24(value)}`;
}

/** "Aug 2026", in Latin letters in both languages, as the Hindi artboards draw it. */
export function monthYear(_lang, value) {
  const d = istParts(value);
  return `${MONTHS.en[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "Nov 2026" / "नवंबर 2026" (short: "नवं 2026"): the month in the screen's script. */
export function monthYearLocal(lang, value, { short = false } = {}) {
  const d = istParts(value);
  const m = d.getUTCMonth();
  const name =
    lang === "hi" ? (short ? MONTHS_SHORT_HI : MONTHS.hi)[m] : (MONTHS[lang] ?? MONTHS.en)[m];
  return `${name} ${d.getUTCFullYear()}`;
}

/** "November 2026" or "नवंबर 2026": the month picker's label (the whole month name, then the year). */
export function monthYearLong(lang, value = new Date()) {
  return `${monthLabel(lang, value)} ${istParts(value).getUTCFullYear()}`;
}

/**
 * "Nov 1 – 28, 2026" or "1 – 28 नवंबर 2026"; a range over two months names both.
 * `{ year: false }` leaves the year out of a range inside one year ("Oct 1 – 31"); a range across
 * a year end keeps both years.
 */
export function rangeLabel(lang, from, to, { year: withYear = true } = {}) {
  const a = istParts(from);
  const b = istParts(to);
  const sameYear = a.getUTCFullYear() === b.getUTCFullYear();
  const sameMonth = sameYear && a.getUTCMonth() === b.getUTCMonth();
  const year = b.getUTCFullYear();
  const ad = a.getUTCDate();
  const bd = b.getUTCDate();
  const am = MONTHS[lang][a.getUTCMonth()];
  const bm = MONTHS[lang][b.getUTCMonth()];
  if (!withYear && sameYear) {
    if (lang !== "en") return sameMonth ? `${ad} – ${bd} ${bm}` : `${ad} ${am} – ${bd} ${bm}`;
    return sameMonth ? `${am} ${ad} – ${bd}` : `${am} ${ad} – ${bm} ${bd}`;
  }
  if (lang !== "en") {
    if (sameMonth) return `${ad} – ${bd} ${bm} ${year}`;
    if (sameYear) return `${ad} ${am} – ${bd} ${bm} ${year}`;
    return `${ad} ${am} ${a.getUTCFullYear()} – ${bd} ${bm} ${year}`;
  }
  if (sameMonth) return `${am} ${ad} – ${bd}, ${year}`;
  if (sameYear) return `${am} ${ad} – ${bm} ${bd}, ${year}`;
  return `${am} ${ad}, ${a.getUTCFullYear()} – ${bm} ${bd}, ${year}`;
}

/** The month of a "YYYY-MM" key for a chart: "Jun"; Hindi "जून" (width "long") or "सितं" ("short"). */
export function chartMonth(lang, key, width = "long") {
  const index = Number(String(key).slice(5, 7)) - 1;
  if (lang === "hi") return (width === "short" ? MONTHS_SHORT_HI : MONTHS.hi)[index] ?? "";
  return MONTHS[lang][index] ?? "";
}

/**
 * When a job is due: "Today", "Tomorrow", a weekday within six days ("Mon"), else the date.
 * `phrase` gives "Due today", "Due Mon" ("आज तक", "सोम तक"); `short` uses the short Hindi month.
 * The caller colours an overdue date.
 */
export function dueText(lang, due, now = new Date(), { phrase = false, short = false } = {}) {
  const diff = dayDiff(due, now);
  const weekday = WEEKDAYS[lang][istParts(due).getUTCDay()];
  let word;
  if (diff === 0) word = phrase && lang === "en" ? "today" : WORDS[lang].today;
  else if (diff === 1) word = phrase && lang === "en" ? "tomorrow" : WORDS[lang].tomorrow;
  else if (diff >= 2 && diff <= 6) word = weekday;
  else word = monthDay(lang, due, { short });
  if (!phrase) return word;
  if (DUE[lang]) return DUE[lang](word);
  return lang === "hi" ? `${word} तक` : `Due ${word}`;
}

/** A due phrase inside a line: "due Nov 26" or "26 नवं तक" (short Hindi month), as after "Deepak · " on the web late list. */
export function dueInline(lang, due, now = new Date(), { short = true } = {}) {
  const text = dueText(lang, due, now, { phrase: true, short });
  return lang === "hi" || DUE[lang] ? text : `due${text.slice(3)}`;
}

/** "2 min ago", "1 hr ago" ("2 मिनट पहले", "1 घंटा पहले"). */
export function ago(lang, value, now = new Date()) {
  const minutes = Math.max(
    0,
    Math.floor((new Date(now).getTime() - new Date(value).getTime()) / 60000),
  );
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const words = AGO[lang];
  if (words) {
    if (minutes < 1) return words.now;
    if (minutes < 60) return words.min(minutes);
    if (hours < 24) return words.hour(hours);
    return words.day(days);
  }
  if (lang === "hi") {
    if (minutes < 1) return "अभी";
    if (minutes < 60) return `${minutes} मिनट पहले`;
    if (hours < 24) return `${hours} ${hours === 1 ? "घंटा" : "घंटे"} पहले`;
    return `${days} दिन पहले`;
  }
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (hours < 24) return `${hours} hr ago`;
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

/** "1 job", "2 jobs"; Hindi is "2 job" as drawn. */
export function jobsCount(lang, n) {
  if (lang !== "en") return `${n} job`;
  return n === 1 ? "1 job" : `${n} jobs`;
}

/** "₹1,450 · 2 jobs". */
export function moneyJobs(lang, amount, n) {
  return `${money(amount)} · ${jobsCount(lang, n)}`;
}

/** "3rd visit" or "तीसरी visit". */
export function visitOrdinal(lang, n) {
  if (VISIT[lang]) return VISIT[lang](n);
  if (lang === "hi") return `${ORDINALS_HI[n] ?? `${n}वीं`} visit`;
  const tail = n % 100;
  const suffix = tail >= 11 && tail <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix} visit`;
}

/** The ten digits of an Indian mobile number from what was typed or stored ("+91 ...", "0..."). */
function tenDigits(mobile) {
  const digits = String(mobile ?? "").replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) return digits.slice(-10);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

/** "90000 00001". */
export function groupMobile(digits) {
  const d = tenDigits(digits);
  return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
}

/** "+91 90000 00001". */
export function phoneLabel(mobile) {
  const d = tenDigits(mobile);
  return d ? `+91 ${groupMobile(d)}` : "";
}

/** "···· 1234": the plate as the API sends it (last four only). Empty when unknown. */
export function plateLabel(last4) {
  return last4 ? `···· ${last4}` : "";
}
