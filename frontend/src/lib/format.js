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
// hi and en keep the tables above; kn, bn and ta come from Intl, always with Latin digits.
const LOCALES = { kn: "kn-IN", bn: "bn-IN", ta: "ta-IN" };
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
const WORDS = {
  hi: { today: "आज", yesterday: "कल", tomorrow: "कल" },
  en: { today: "Today", yesterday: "Yesterday", tomorrow: "Tomorrow" },
  kn: { today: "ಇಂದು", yesterday: "ನಿನ್ನೆ", tomorrow: "ನಾಳೆ" },
  bn: { today: "আজ", yesterday: "গতকাল", tomorrow: "আগামীকাল" },
  ta: { today: "இன்று", yesterday: "நேற்று", tomorrow: "நாளை" },
};

/** ₹1,500. Whole rupees, a thousands comma, digits 0 to 9 in both languages. */
export function money(amount) {
  const n = Math.round(Number(amount) || 0);
  const sign = n < 0 ? "-" : "";
  return `${sign}₹${Math.abs(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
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
