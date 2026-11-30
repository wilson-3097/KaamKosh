// A job's finding when none was said (owner, 30 Nov): written from its work, so the Finding row is never empty.
// "iPhone ठीक किया" -> "iPhone खराब था", "fan theek kiya" -> "fan kharab tha", "fixed his fan" -> "Fan was not
// working". Work it cannot turn round is shown as it is.

const HINDI_FIX =
  /\s*(?:ठीक\s+(?:किया|किए|किये|करने|कर\s+दिया|कर\s+दिए|हो\s+गया)|बदला|बदली|बदले|रिपेयर\s+किया)/gu;
const HINGLISH_FIX =
  /\s*\b(?:theek|thik|theek)\s+(?:kiya|kiye|kar\s+diya|karne|ho\s+gaya)\b|\s*\b(?:badla|badli|badle|repair\s+kiya)\b/gi;
const ENGLISH_FIX =
  /^(?:i\s+)?(?:fixed|repaired|replaced|changed|serviced|fix|repair|replace)\s+(?:the\s+|his\s+|her\s+|their\s+|a\s+)?(.+)$/i;

/** The finding to show for `work` (one line of work done), or "" when there is no work. */
export function findingFromWork(work) {
  const text = String(work ?? "").trim();
  if (!text) return "";
  // several tasks: each part turned round on its own
  const parts = text.split(/\s*,\s*/).filter(Boolean);
  return parts.map(turn).join(", ");
}

function turn(part) {
  if (HINDI_FIX.test(part)) {
    HINDI_FIX.lastIndex = 0;
    const things = part
      .split(HINDI_FIX)
      .map((s) => s.trim())
      .filter(Boolean);
    return things.length > 0 ? things.map((x) => `${x} खराब था`).join(", ") : part;
  }
  if (HINGLISH_FIX.test(part)) {
    HINGLISH_FIX.lastIndex = 0;
    const things = part
      .split(HINGLISH_FIX)
      .map((s) => s.trim())
      .filter(Boolean);
    return things.length > 0 ? things.map((x) => `${x} kharab tha`).join(", ") : part;
  }
  const english = part.match(ENGLISH_FIX);
  if (english?.[1]) {
    const thing = english[1].trim();
    return `${thing.charAt(0).toUpperCase()}${thing.slice(1)} was not working`;
  }
  return part;
}
