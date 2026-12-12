// "Stop listening" is a control for the microphone, never a job sentence. Pure, no I/O.
// The match needs the WHOLE utterance to be one of these phrases: "stop listening, save 500 for Raju" is not a stop.

const PHRASES = [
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
];
const STOPS: ReadonlySet<string> = new Set(PHRASES.map((p) => p.normalize("NFC")));
const LONGEST = Math.max(...PHRASES.map((p) => p.split(" ").length));
const MAX_WORDS = 4;

/** Lower case, one written form (NFC), everything but letters, marks and digits dropped (punctuation, joiners and
 * other unseen characters, as the browser's matcher does), spaces collapsed; a leading ok/okay/अच्छा dropped. */
function words(text: string): string[] {
  let w = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .split(/\s+/u)
    .filter((x) => x !== "");
  if (w.length > 1 && /^(ok|okay|अच्छा)$/u.test(w[0] as string)) w = w.slice(1);
  return w;
}

const TAILS: ReadonlySet<string> = new Set(
  ["please", "प्लीज़", "प्लीज", "na", "ना"].map((t) => t.normalize("NFC")),
);

/** The whole utterance is a stop phrase (at most 4 words, no digit). */
export function isStopListening(text: string): boolean {
  if (/[\p{Nd}]/u.test(text)) return false;
  let w = words(text);
  if (w.length > 1 && TAILS.has(w[w.length - 1] as string)) w = w.slice(0, -1);
  if (w.length === 0 || w.length > MAX_WORDS) return false;
  return STOPS.has(w.join(" "));
}

/** The first words are a stop phrase and more words follow ("stop listening, save 500 for Raju"). */
export function startsWithStop(text: string): boolean {
  if (isStopListening(text)) return false;
  const w = words(text);
  for (let n = 1; n <= Math.min(LONGEST, w.length - 1); n++) {
    const head = w.slice(0, n).join(" ");
    // "bas 500 diye" is a money sentence: the filler bas is a stop only as the whole utterance or in "bas karo"
    if (n === 1 && (head === "bas" || head === "बस")) continue;
    if (STOPS.has(head)) return true;
  }
  return false;
}
