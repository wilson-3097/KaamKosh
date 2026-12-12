// Every value the design marks "a proposal" or "unconfirmed" lives here, so one edit changes it.
import type { Feature } from "@kaamkosh/shared/types";

export const FEATURES: Feature[] = [
  "new_job",
  "correct",
  "manager",
  "refresh",
  "money",
  "cost_request",
  "hands_free",
  "my_work",
  "signup",
  "hisaab",
  "chat",
]; // P1 items switched on (design section 8)

export const MAX_ID = 2_147_483_647; // a Postgres integer: a bigger id is no row
export const MAX_TEXT_CHARS = 300; // design section 9, counted in code points
export const MAX_TRANSLATION_CHARS = 2 * MAX_TEXT_CHARS; // one side of a translation pair (gap doc D1)
export const MAX_AUDIO_BYTES = 800_000; // a 30 s clip from Safari (audio/mp4) can pass 300 KB; nginx allows 1m
export const AUDIO_TYPES = {
  "audio/webm": ".webm",
  "audio/mp4": ".m4a",
  "audio/wav": ".wav",
} as const;

// RATE_LIMIT_FACTOR multiplies every tries limit below (sign-up, login, wrong codes, sentences). 1 by default; a
// private test deployment sets it higher. A bad or missing value is 1.
const factor = Number(process.env.RATE_LIMIT_FACTOR);
const FACTOR = Number.isInteger(factor) && factor >= 1 && factor <= 1000 ? factor : 1;

export const LOGIN_TRIES = 5 * FACTOR;
export const LOGIN_WINDOW_MS = 60_000;
export const SESSION_MAX_DAYS = 90; // a session is refused after this many days, however lately it was used
// Tries limits beside the per-(number, address) one above, each as [tries, window]. Proposals.
const HOUR = 3_600_000;
export const LIMITS = {
  numberWrong: [20 * FACTOR, HOUR], // wrong OTPs per number, from any address
  addressWrong: [30 * FACTOR, HOUR], // wrong OTPs per address, over every number (login and sign-up verify)
  signupAddress: [10 * FACTOR, HOUR], // sign-up OTPs asked per address, a taken number included
  signupAll: [200 * FACTOR, HOUR], // sign-up OTPs asked in all
  teamCodeAddress: [10 * FACTOR, HOUR], // wrong team codes per address
  teamCodeAll: [50 * FACTOR, HOUR], // wrong team codes in all
  sayPerUser: [40 * FACTOR, 60_000], // sentences (/api/say) per user per minute: a loop cannot drain the speech or model balance
  askPerUser: [20 * FACTOR, 60_000], // questions and Ask-mic clips per user per minute, for the same reason
  ttsPerUser: [120 * FACTOR, 60_000], // spoken lines (/api/tts) per user per minute: each reply and wake prompt is one
  authAddress: [120 * FACTOR, 60_000], // login, login hint and sign-up calls per address per minute; never lifted by LOGIN_LIMITS=off
  apiAddress: [600 * FACTOR, 60_000], // API calls per address per minute (login, sign-up and health not counted)
} as const satisfies Record<string, readonly [number, number]>;
/** Which OTP provider runs: OTP_PROVIDER=messagecentral sends a real SMS; unset, `demo` or any other value is the
 * demo (a stored code). server.ts refuses to start on an unknown value, so only a test sees the fallback. */
export type OtpMode = "demo" | "messagecentral" | "twilio";
const OTP_NAMES = ["demo", "messagecentral", "twilio"] as const;
const otpName = (env: Record<string, string | undefined>) =>
  (env.OTP_PROVIDER ?? "").trim().toLowerCase();
export const otpMode = (env: Record<string, string | undefined>): OtpMode => {
  const n = otpName(env);
  return n === "messagecentral" || n === "twilio" ? n : "demo";
};
/** Why the OTP settings cannot start the server, or null when they can. Names settings only, never a value. */
export function otpConfigProblem(env: Record<string, string | undefined>): string | null {
  const name = otpName(env);
  if (name !== "" && !(OTP_NAMES as readonly string[]).includes(name))
    return `OTP_PROVIDER is not a provider the app knows (use ${OTP_NAMES.join(" or ")}).`;
  if (otpMode(env) === "messagecentral") {
    const missing = ["MESSAGECENTRAL_CUSTOMER_ID", "MESSAGECENTRAL_KEY"].filter(
      (k) => !env[k]?.trim(),
    );
    if (missing.length > 0)
      return `OTP_PROVIDER=messagecentral needs ${missing.join(" and ")} to be set.`;
  }
  if (otpMode(env) === "twilio") {
    const missing = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"].filter((k) => !env[k]?.trim());
    if (!env.TWILIO_FROM?.trim() && !env.TWILIO_MESSAGING_SERVICE_SID?.trim())
      missing.push("TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID");
    if (missing.length > 0) return `OTP_PROVIDER=twilio needs ${missing.join(" and ")} to be set.`;
  }
  return null;
}
/** Whether the test OTP may be handed to the client: SHOW_OTP=true shows it, SHOW_OTP=false hides it; unset, it shows
 * everywhere but production. Under a real SMS provider it is never shown, whatever SHOW_OTP says. */
export const showOtp = (env: Record<string, string | undefined>) =>
  otpMode(env) === "demo" &&
  (env.SHOW_OTP === "true" || (env.SHOW_OTP === undefined && env.NODE_ENV !== "production"));
export const OTP_CODE_DIGITS = 6; // asked of the provider (its own default is 4)
export const OTP_MAX_TRIES = 5; // wrong tries on one request
export const OTP_RESEND_S = 60; // the provider refuses a resend before this
export const OTP_TTL_S = 300; // the longest a code lives; the provider's own value wins when smaller
export const SIGNUP_OTP_MS = 10 * 60_000; // how long a sign-up's test OTP waits for its verify step
export const SIGNUP_OTP_DIGITS = 6; // as a seeded login: the app's OTP boxes take six, and logs in with it later

export const VOICE_CAP_PER_USER = 100; // a proposal (design section 9)
// Daily calls by capped users (judge-kit logins, now unseeded, were never counted), so a public login cannot use up the keys the judges
// need. model: one free Groq key is about 100 calls a day and one free Gemini key 500, so 300 leaves the rest of
// even one key each for the judges.
export const PROVIDER_DAILY_CAP = { sarvam: 600, model: 1000 };
// Abuse ceilings, each overridable by env (a bad or missing value keeps the default). Only the judge kits
// (no_voice_cap) are exempt from the 100 recordings a day and the provider caps; they stop at the generous per-user
// day below. The team logins (Imran, Meena, Raju, Salim, Deepak) are ordinary capped users: 100 recordings a day each
// and the shared provider caps. Everyone also stops at a ceiling over EVERYONE:
// past it speech goes to the typed box, the model to the keyless rules, `limited` is set, nothing errors.
const num = (v: string | undefined, d: number) =>
  Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : d;
export const dailyCaps = (env: Record<string, string | undefined>) => ({
  speechAll: num(env.SPEECH_DAILY_CEILING, 2000), // recordings a day, all users
  modelAll: num(env.MODEL_DAILY_CEILING, 4000), // model-read sentences and questions a day, all users
  exemptVoice: num(env.EXEMPT_VOICE_PER_DAY, 400), // recordings a day by one judge-kit user (team logins are capped, not exempt)
  exemptModel: num(env.EXEMPT_MODEL_PER_DAY, 1500), // model calls a day by one judge-kit user (team logins are capped, not exempt)
  signupAddressDay: num(env.SIGNUP_PER_IP_DAY, 40), // sign-up OTPs asked per address per day, even with LOGIN_LIMITS=off
  signupAllDay: num(env.SIGNUP_PER_DAY, 600), // sign-up OTPs asked per day in all, even with LOGIN_LIMITS=off
});

export const STT_TIMEOUT_MS = 6000;
export const MODEL_TIMEOUT_MS = 4000;
export const CLAUDE_CODE_TIMEOUT_MS = 60_000; // local runs through Claude Code (llm.ts): it starts a process each call
export const ACTIVE_HOURS = 48;
export const NAHI_UNDO_MS = 30_000;
export const QUESTION_MS = 60_000; // an open question waits this long for a spoken answer (design 6.4, P1 item 7)
export const RECENT_MS = 2 * 60_000; // the 2-minute rule (design 5.3, P1 item 1)
export const STALE_CLAIM_MS = 15_000;
export const PROVIDER_OFF_MS = 10 * 60_000; // after a payment or auth refusal, try the provider again
export const MODEL_MAX_ENTRIES = 40;

// Speech to text: Sarvam. Checked against its documentation on 27 Nov, unconfirmed until phone tests T1 and T4.
export const STT_URL = "https://api.sarvam.ai/speech-to-text";
export const STT_MODEL = "saaras:v4";
export const STT_MODE = "codemix"; // T1 may switch it to "translit"
export const STT_LANGUAGE = "hi-IN";
/** The spoken languages a sentence may ask for (form field `lang`): Sarvam's language code for each. Hindi is the default. */
export const SPEECH_LANGS = {
  hi: "hi-IN",
  en: "en-IN",
  kn: "kn-IN",
  bn: "bn-IN",
  ta: "ta-IN",
} as const;
export type SpeechLang = keyof typeof SPEECH_LANGS;

/**
 * Speech providers in the order to try them: the env list first (TTS_PROVIDER_ORDER, STT_PROVIDER_ORDER, such as
 * "elevenlabs,sarvam"), then any it left out, so each service always has its backup. Unknown names are ignored.
 */
export function providerOrder<T extends string>(raw: string | undefined, all: readonly T[]): T[] {
  const asked = (raw ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is T => (all as readonly string[]).includes(s));
  return [...new Set([...asked, ...all])];
}
// The default orders: the first of each is the primary (Wilson's choice, 8 Dec 2026). Speech to text: Sarvam, then ElevenLabs
// (the benchmark: Sarvam got every amount right). Text to speech: ElevenLabs, then Sarvam, which alone speaks Kannada and Bengali.
export const STT_ORDER = ["sarvam", "elevenlabs"] as const;
export const TTS_ORDER = ["elevenlabs", "sarvam"] as const;
// ElevenLabs speech to text (Scribe), the backup or the primary by STT_PROVIDER_ORDER. Checked against
// elevenlabs.io/docs (speech-to-text convert) on 8 Dec 2026. ELEVENLABS_STT_MODEL changes the model.
export const ELEVEN_STT_URL = "https://api.elevenlabs.io/v1/speech-to-text";
export const ELEVEN_STT_MODEL = "scribe_v2";
export const STT_MAX_KEYTERMS = 50;
// Phase 6: Groq's Whisper hears the audio when Sarvam fails, times out or is rate limited. The model name is
// unconfirmed until it is run with a real key; set WHISPER_MODEL to change it without a code change.
export const WHISPER_DEFAULT_MODEL = "whisper-large-v3-turbo";
export const WHISPER_TIMEOUT_MS = 6000;
/** A recording shorter than this has no speech in it; it is refused before any call (a few hundred ms of audio). */
export const MIN_AUDIO_BYTES = 1500;

// The model. One key turns it on; the base URL and model can come from the environment.
export const LLM_DEFAULT_BASE_URL = "https://api.groq.com/openai/v1";
export const LLM_DEFAULT_MODEL = "openai/gpt-oss-20b"; // T5 may pick another: set LLM_MODEL, no code change
export const LLM_REASONING_EFFORT = "low";

// Claude, for local runs: tried first when ANTHROPIC_API_KEY is set, so a developer's runs use their own Claude
// limit. The deployed link has no such key and sets LLM_ORDER=groq,gemini. Haiku: fast and cheap for a reading.
export const ANTHROPIC_DEFAULT_BASE_URL = "https://api.anthropic.com";
export const ANTHROPIC_DEFAULT_MODEL = "claude-haiku-5-5";
export const ANTHROPIC_VERSION = "2023-06-01";

// The provider after Groq, tried when it fails, is rate limited or is not set: Gemini through its
// OpenAI-compatible endpoint, so one request shape serves both. Google closes old models to new keys within
// months (2.5 flash already is): set GEMINI_MODEL, no code change.
export const GEMINI_DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
export const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";
export const MODEL_TOTAL_MS = 6000; // the most one sentence waits for models, however many providers it tries
export const MODEL_COOL_MS = 15_000; // a provider that failed or timed out is skipped this long
export const MODEL_RATE_MS = [5_000, 60_000] as const; // a 429 skips the provider for its Retry-After, between these

export type Login = {
  name: string;
  phone: string;
  otp: string;
  role: "manager" | "technician" | "solo";
};

// Design section 9. The numbers are a proposal; Wilson may change them.
export const TEAM_LOGINS: Login[] = [
  { name: "Imran", phone: "9000000001", otp: "111111", role: "solo" },
  { name: "Meena", phone: "9000000002", otp: "222222", role: "manager" },
  { name: "Raju", phone: "9000000003", otp: "333333", role: "technician" },
  { name: "Salim", phone: "9000000004", otp: "444444", role: "technician" },
  { name: "Deepak", phone: "9000000005", otp: "555555", role: "technician" },
];

export type JudgeKit = { imran: Login; raju: Login; meena: Login };
export const JUDGE_KITS: JudgeKit[] = [1, 2, 3, 4].map((k) => ({
  imran: {
    name: "Imran",
    phone: `9000010${String(k).padStart(3, "0")}`,
    otp: `71000${k}`,
    role: "solo",
  },
  raju: {
    name: "Raju",
    phone: `9000020${String(k).padStart(3, "0")}`,
    otp: `72000${k}`,
    role: "technician",
  },
  meena: {
    name: "Meena",
    phone: `9000030${String(k).padStart(3, "0")}`,
    otp: `73000${k}`,
    role: "manager",
  },
}));

/** The numbers whose OTP is published (the team's and the judge kits'). Wrong tries on them guard nothing, so the
 * per-number limit skips them: a stranger's guesses must not lock a judge out. The address limits still hold. */
export const PUBLISHED_PHONES: ReadonlySet<string> = new Set(
  [...TEAM_LOGINS, ...JUDGE_KITS.flatMap((k) => [k.imran, k.raju, k.meena])].map((l) => l.phone),
);

/** Real-SMS ceilings (OTP_DAILY_CAP, OTP_PER_PHONE_10MIN, OTP_PER_PHONE_DAY, OTP_PER_IP_HOUR); a bad or missing value keeps the default.
 * LOGIN_LIMITS=off does not lift them: every send costs money. */
export const otpLimits = (env: Record<string, string | undefined>) => ({
  dailyCap: num(env.OTP_DAILY_CAP, 100), // sends a day, whole app
  perPhone10Min: num(env.OTP_PER_PHONE_10MIN, 3),
  perPhoneDay: num(env.OTP_PER_PHONE_DAY, 10), // per India day
  perIpHour: num(env.OTP_PER_IP_HOUR, 40),
});
