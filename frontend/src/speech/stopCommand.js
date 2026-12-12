// "Stop listening" said aloud: the whole utterance is one short stop phrase, never part of a job sentence.
// Pure functions, no browser needed. Each phrase is matched after lower-casing, dropping punctuation, a leading
// ok / okay / अच्छा and a trailing please / प्लीज़ / na / ना.

const PHRASES = new Set(
  [
    "stop",
    "stop listening",
    "stop recording",
    "stop it",
    "cancel listening",
    "band karo",
    "band kar do",
    "bas",
    "bas karo",
    "ruko",
    "ruk jao",
    "mic band",
    "mic band karo",
    "sunna band",
    "sunna band karo",
    "स्टॉप",
    "स्टाप",
    "स्टॉप लिसनिंग",
    "स्टाप लिसनिंग",
    "stop लिसनिंग",
    "बंद करो",
    "बंद कर दो",
    "बस",
    "बस करो",
    "रुको",
    "रुक जाओ",
    "माइक बंद",
    "mic बंद",
    "माइक बंद करो",
    "सुनना बंद",
    "सुनना बंद करो",
  ].map((p) => p.normalize("NFC")),
);
const MAX_WORDS = 4;
const LEADING = new Set(["ok", "okay", "अच्छा"]);
const TRAILING = new Set(["please", "प्लीज़", "प्लीज", "na", "ना"]);

function words(text) {
  return String(text ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .split(/\s+/u)
    .filter(Boolean);
}

/** The stop phrase's words (without a leading ok / trailing please), or null when the text is not a whole stop phrase. */
function stopWords(text) {
  const w = words(text);
  if (w.length && LEADING.has(w[0])) w.shift();
  if (w.length > 1 && TRAILING.has(w.at(-1))) w.pop();
  if (!w.length || w.length > MAX_WORDS || w.some((x) => /\d/u.test(x))) return null;
  return PHRASES.has(w.join(" ")) ? w : null;
}

/** True when the whole utterance is one stop phrase: at most four words, no digit. */
export function isStopCommand(text) {
  return stopWords(text) !== null;
}

/** How many words the stop phrase has (0 when it is not one). One word ("bas", "ruko", "stop") also opens sentences. */
export function stopWordCount(text) {
  return stopWords(text)?.length ?? 0;
}

/** True when the text begins with a stop phrase and goes on ("stop listening, save 500 for Raju"). */
export function startsWithStop(text) {
  if (isStopCommand(text)) return false;
  const w = words(text);
  if (w.length && LEADING.has(w[0])) w.shift();
  for (let n = Math.min(MAX_WORDS, w.length - 1); n >= 1; n -= 1) {
    const head = w.slice(0, n).join(" ");
    // "bas 500 diye" is a money sentence: a lone bas is a stop only as the whole utterance (as in the backend)
    if (n === 1 && (head === "bas" || head === "बस")) continue;
    if (PHRASES.has(head)) return true;
  }
  return false;
}
