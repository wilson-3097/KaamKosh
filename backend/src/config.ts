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
  apiAddress: [600 * FACTOR, 60_000], // API calls per address per minute (login, sign-up and health not counted)
} as const satisfies Record<string, readonly [number, number]>;
export const SIGNUP_OTP_MS = 10 * 60_000; // how long a sign-up's test OTP waits for its verify step
export const SIGNUP_OTP_DIGITS = 4; // as a seeded login: the app's OTP boxes take four, and logs in with it later

export const VOICE_CAP_PER_USER = 100; // a proposal (design section 9)
// Daily calls by capped users (judge kits are never counted), so a public login cannot use up the keys the judges
// need. model: one free Groq key is about 100 calls a day and one free Gemini key 500, so 300 leaves the rest of
// even one key each for the judges.
export const PROVIDER_DAILY_CAP = { sarvam: 600, model: 1000 };
// Abuse ceilings, each overridable by env (a bad or missing value keeps the default). The judge kits and team logins
// have published OTPs, so "no cap" for them still stops at a generous per-user day and at a ceiling over EVERYONE:
// past it speech goes to the typed box, the model to the keyless rules, `limited` is set, nothing errors.
const num = (v: string | undefined, d: number) =>
  Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : d;
export const dailyCaps = (env: Record<string, string | undefined>) => ({
  speechAll: num(env.SPEECH_DAILY_CEILING, 2000), // recordings a day, all users
  modelAll: num(env.MODEL_DAILY_CEILING, 4000), // model-read sentences and questions a day, all users
  exemptVoice: num(env.EXEMPT_VOICE_PER_DAY, 400), // recordings a day by one judge-kit or team user
  exemptModel: num(env.EXEMPT_MODEL_PER_DAY, 1500), // model calls a day by one judge-kit or team user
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
  { name: "Imran", phone: "9000000001", otp: "1111", role: "solo" },
  { name: "Meena", phone: "9000000002", otp: "2222", role: "manager" },
  { name: "Raju", phone: "9000000003", otp: "3333", role: "technician" },
  { name: "Salim", phone: "9000000004", otp: "4444", role: "technician" },
  { name: "Deepak", phone: "9000000005", otp: "5555", role: "technician" },
];

export type JudgeKit = { imran: Login; raju: Login; meena: Login };
export const JUDGE_KITS: JudgeKit[] = [1, 2, 3, 4].map((k) => ({
  imran: {
    name: "Imran",
    phone: `9000010${String(k).padStart(3, "0")}`,
    otp: `710${k}`,
    role: "solo",
  },
  raju: {
    name: "Raju",
    phone: `9000020${String(k).padStart(3, "0")}`,
    otp: `720${k}`,
    role: "technician",
  },
  meena: {
    name: "Meena",
    phone: `9000030${String(k).padStart(3, "0")}`,
    otp: `730${k}`,
    role: "manager",
  },
}));

/** The numbers whose OTP is published (the team's and the judge kits'). Wrong tries on them guard nothing, so the
 * per-number limit skips them: a stranger's guesses must not lock a judge out. The address limits still hold. */
export const PUBLISHED_PHONES: ReadonlySet<string> = new Set(
  [...TEAM_LOGINS, ...JUDGE_KITS.flatMap((k) => [k.imran, k.raju, k.meena])].map((l) => l.phone),
);
