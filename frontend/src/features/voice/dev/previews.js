// DEV only: the voice states that live data or a headless browser cannot reach, by name.
// ?voice=<name> on the dev server (PreviewVoice.jsx), <StaticVoice name> in galleries and tests.
import {
  FIXTURE_NOW,
  FIXTURES,
  GAP_FIXTURES,
  HELD_RESPONSE,
  HINTS_SAMPLE,
} from "@/features/voice/fixtures.js";
import { isDeskNow } from "@/layouts/useIsWide.js";
import { savedJobId } from "@/speech/voiceReducer.js";

const nothing = () => {};

// The 28 bars of web-listening as drawn: 22 lit heights, then 6 unlit. A bar is 6 + round(level * 30) px.
const BARS = [8, 14, 22, 30, 18, 26, 34, 20, 12, 24, 36, 28, 16, 22, 30, 14, 10, 20, 26, 18, 12, 8];
const LEVELS = [...Array(10).fill(0), ...BARS.map((px) => (px - 6) / 30), ...Array(6).fill(0)];

const HEARD = {
  hi: "Sharma ji की Swift, आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।",
  en: "Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.",
};

// Every state field at rest, so a preview does not depend on what the real loop is doing.
const REST = {
  phase: "idle",
  inputMode: "voice",
  micAvailable: true,
  micBlocked: false,
  secondsLeft: 30,
  levels: Array(38).fill(0),
  heard: null,
  response: null,
  localError: null,
  waitMinutes: null,
  waitSeconds: null,
  held: null,
  ending: null,
  speaking: false,
  highlightJobId: null,
  keptRecording: false,
  speechLang: "hi",
  speechLangVisible: true,
  _hints: undefined,
};

/** A complete voice value at rest whose actions do nothing. */
export const IDLE_VOICE = {
  ...REST,
  detailOpen: false,
  openDetail: nothing,
  context: { screen: "jobs", jobId: null },
  attachDock: () => nothing,
  setContext: nothing,
  startListening: nothing,
  stopListening: nothing,
  cancel: nothing,
  allowMic: nothing,
  explainMic: nothing,
  typeInstead: nothing,
  openTyping: nothing,
  closeTyping: nothing,
  submitText: nothing,
  choose: nothing,
  undo: nothing,
  saveHeld: nothing,
  cancelHeld: nothing,
  setSpeechLang: nothing,
  speechLangRows: ["hi", "en", "kn", "bn", "ta", "mr", "te"].map((code) => ({
    code,
    name: {
      hi: "हिंदी",
      en: "English",
      kn: "ಕನ್ನಡ",
      bn: "বাংলা",
      ta: "தமிழ்",
      mr: "मराठी",
      te: "తెలుగు",
    }[code],
  })),
  retry: nothing,
  present: nothing,
  dismiss: nothing,
  stopSpeaking: nothing,
};

const reply = (item) => ({
  phase: "reply",
  response: item.response,
  localError: item.localError,
  waitMinutes: item.waitMinutes,
  waitSeconds: item.waitSeconds ?? null,
  ending: item.ending ?? null,
  speechLang: item.speechLang ?? "hi",
  heard: item.heard,
  keptRecording: item.keptRecording,
  // The laptop is drawn silent: the real loop skips speech there.
  speaking: item.speaking && !isDeskNow(),
  highlightJobId: savedJobId(item.response),
  // Read by useReplyLook only: the fixture's own shop kind, person and clock.
  _team: item.team,
  _meName: item.meName,
  _now: FIXTURE_NOW,
});

// The read-back of en-gap-held: 4 s of 5 s left. `held-saving` and `held-cancelling` are its busy states.
const heldState = (status = "waiting") => ({
  phase: "held",
  response: HELD_RESPONSE,
  held: {
    id: "held-1",
    line: HELD_RESPONSE.held.line,
    response: HELD_RESPONSE,
    commitAfterMs: 5000,
    msLeft: 4000,
    secondsLeft: 4,
    fraction: 0.8,
    status,
  },
  _team: true,
  _meName: "Raju",
  _now: FIXTURE_NOW,
});

/** name -> the state fields that preview sets. */
export const PREVIEWS = {
  idle: {},
  type: { inputMode: "text" },
  nomic: { inputMode: "text", micAvailable: false },
  permission: { phase: "permission" },
  listening18: { phase: "listening", secondsLeft: 18, levels: LEVELS },
  thinking: { phase: "thinking", heard: HEARD },
  held: heldState(),
  "held-saving": heldState("saving"),
  "held-cancelling": heldState("cancelling"),
  // The speech language chosen on the device (the picker's chip shows its name).
  lang_kn: { speechLang: "kn" },
  // The server's example sentences for the screen (en-gap-hints, en-gap-web-hints).
  hints: { _hints: HINTS_SAMPLE },
  ...Object.fromEntries(
    Object.entries({ ...FIXTURES, ...GAP_FIXTURES }).map(([name, item]) => [name, reply(item)]),
  ),
};

/** `base` with the state of one preview on top, or null for a name that is not a preview. */
export function previewValue(name, base) {
  const patch = name ? PREVIEWS[name] : null;
  if (!patch) return null;
  return { ...base, ...REST, ...patch };
}
