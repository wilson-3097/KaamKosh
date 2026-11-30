// The model providers (design 4.2, 4.6): one JSON-reading call, tried on each provider that has a key, in turn.
// The order is Claude (ANTHROPIC_*, for local runs: the developer's own Claude limit), then Groq (LLM_*), then
// Gemini (GEMINI_*); LLM_ORDER narrows or reorders it, and the deployed link sets `groq,gemini`. A provider that
// refuses us, is rate limited or fails is skipped for a while (switches.ts), so the next sentence does not wait on
// it. Groq and Gemini speak OpenAI's chat-completions shape and enforce the JSON schema themselves; Claude has its
// own: the schema goes in the prompt and the JSON comes back as text, which `check` then holds to the same shape.
// No sampling settings (Sonnet 5.5, Haiku 5.5 and the Opus models after 4.6 refuse a set temperature) and no forced
// tool call (Opus 5.5 and Sonnet 5.5 answer it with a 400; Haiku 5.5, the default, takes one): one request shape that
// every Claude model accepts. Keys are read from `deps.env` at call time and never logged.
import type { Deps } from "./app.ts";
import {
  ANTHROPIC_DEFAULT_BASE_URL,
  ANTHROPIC_DEFAULT_MODEL,
  ANTHROPIC_VERSION,
  CLAUDE_CODE_TIMEOUT_MS,
  GEMINI_DEFAULT_BASE_URL,
  GEMINI_DEFAULT_MODEL,
  LLM_DEFAULT_BASE_URL,
  LLM_DEFAULT_MODEL,
  LLM_REASONING_EFFORT,
  MODEL_COOL_MS,
  MODEL_RATE_MS,
  MODEL_TIMEOUT_MS,
  MODEL_TOTAL_MS,
} from "./config.ts";
import { isOff, type Switch, switchOff } from "./switches.ts";

export type Backend = {
  id: "claude" | "groq" | "gemini";
  /** The switch of this key: the provider's id for its first key, "groq#2" for its second (a key list). */
  slot: Switch;
  /** "claude-code": Claude Code itself, under the developer's own login (local runs only; see viaClaudeCode). */
  kind: "anthropic" | "openai" | "claude-code";
  key: string;
  base: string;
  model: string;
};

const trimmed = (v: string | undefined): string => v?.trim() ?? "";
const noSlash = (v: string): string => v.replace(/\/+$/, "");
const ORDER: Backend["id"][] = ["claude", "groq", "gemini"];
// What people call them: Groq is often written Grok, and Claude's maker is Anthropic.
const ALIASES: Record<string, Backend["id"]> = {
  grok: "groq",
  anthropic: "claude",
  google: "gemini",
};

/** LLM_ORDER (a comma list) as provider ids in its order, and the names in it that are none. Unset: all three. */
function orderOf(env: Deps["env"]): { ids: Backend["id"][]; unknown: string[] } {
  const words = trimmed(env.LLM_ORDER)
    .split(",")
    .map((w) => w.trim().toLowerCase())
    .filter((w) => w !== "");
  if (words.length === 0) return { ids: ORDER, unknown: [] };
  const ids: Backend["id"][] = [];
  const unknown: string[] = [];
  for (const w of words) {
    const id = ALIASES[w] ?? (w as Backend["id"]);
    if (!ORDER.includes(id)) unknown.push(w);
    else if (!ids.includes(id)) ids.push(id);
  }
  return { ids, unknown };
}

/** The names in LLM_ORDER that are no provider, for a warning at start: a typo there would leave the model off. */
export const unknownInOrder = (env: Deps["env"]): string[] => orderOf(env).unknown;

/** The providers that have a key, in the order they are tried (LLM_ORDER: a comma list of claude, groq, gemini). */
export function backends(env: Deps["env"]): Backend[] {
  // A key may be a comma list (team members' keys): each key is tried in turn, and one that is rate limited or
  // refused is switched off on its own, so a free tier's daily quota on one key does not stop the model.
  const keys = (v: string | undefined) =>
    trimmed(v)
      .split(/[,\s]+/)
      .filter((k) => k !== "");
  const each = (
    id: Backend["id"],
    kind: Backend["kind"],
    list: string[],
    base: string,
    model: string,
  ): Backend[] =>
    list.map((key, i) => ({
      id,
      slot: (i === 0 ? id : `${id}#${i + 1}`) as Switch,
      kind,
      key,
      base,
      model,
    }));
  const have: Record<Backend["id"], Backend[]> = {
    claude: keys(env.ANTHROPIC_API_KEY).length
      ? each(
          "claude",
          "anthropic",
          keys(env.ANTHROPIC_API_KEY),
          noSlash(trimmed(env.ANTHROPIC_BASE_URL) || ANTHROPIC_DEFAULT_BASE_URL),
          trimmed(env.ANTHROPIC_MODEL) || ANTHROPIC_DEFAULT_MODEL,
        )
      : each(
          "claude",
          "claude-code",
          keys(env.CLAUDE_CODE_OAUTH_TOKEN).slice(0, 1),
          "",
          trimmed(env.ANTHROPIC_MODEL) || ANTHROPIC_DEFAULT_MODEL,
        ),
    groq: each(
      "groq",
      "openai",
      keys(env.LLM_API_KEY),
      noSlash(trimmed(env.LLM_BASE_URL) || LLM_DEFAULT_BASE_URL),
      trimmed(env.LLM_MODEL) || LLM_DEFAULT_MODEL,
    ),
    gemini: each(
      "gemini",
      "openai",
      keys(env.GEMINI_API_KEY),
      noSlash(trimmed(env.GEMINI_BASE_URL) || GEMINI_DEFAULT_BASE_URL),
      trimmed(env.GEMINI_MODEL) || GEMINI_DEFAULT_MODEL,
    ),
  };
  return orderOf(env).ids.flatMap((id) => have[id]);
}

/**
 * How the calls went. "ok": some provider answered 200 (the sentence counts toward the daily cap, even when its
 * output was refused). "payment" or "auth": a provider refused us. "failed": nothing answered.
 */
export type Why = "ok" | "payment" | "auth" | "failed";

export type ChatJob<T> = {
  /** The name of the JSON schema. */
  name: string;
  schema: object;
  system: string;
  user: string;
  maxTokens: number;
  /** The provider's JSON, checked. null refuses the output. */
  check: (json: unknown) => T | null;
};

type Attempt<T> =
  | { kind: "value"; value: T }
  | { kind: "refused" | "payment" | "auth" | "gone" | "failed" }
  | { kind: "limited"; ms: number };

/** A 429's Retry-After in milliseconds, kept between the two bounds; 30 seconds when it has none. */
function retryAfter(res: Response): number {
  const s = Number(res.headers.get("retry-after"));
  const ms = Number.isFinite(s) && s > 0 ? s * 1000 : 30_000;
  return Math.min(Math.max(ms, MODEL_RATE_MS[0]), MODEL_RATE_MS[1]);
}

type Wire = { url: string; headers: Record<string, string>; body: unknown };

const claudeSystem = (job: ChatJob<unknown>) =>
  `${job.system}\n\nAnswer with one JSON object that fits this JSON Schema, and nothing else (no code fence):\n${JSON.stringify(job.schema)}`;

function wire(b: Backend, job: ChatJob<unknown>): Wire {
  if (b.kind === "anthropic")
    return {
      url: `${b.base}/v1/messages`,
      headers: {
        "x-api-key": b.key,
        "anthropic-version": ANTHROPIC_VERSION,
        "content-type": "application/json",
      },
      body: {
        model: b.model,
        max_tokens: job.maxTokens * 2, // what thinking uses counts against it; only what is written is billed
        output_config: { effort: LLM_REASONING_EFFORT },
        system: claudeSystem(job),
        messages: [{ role: "user", content: job.user }],
      },
    };
  return {
    url: `${b.base}/chat/completions`,
    headers: { authorization: `Bearer ${b.key}`, "content-type": "application/json" },
    body: {
      model: b.model,
      temperature: 0,
      max_completion_tokens: job.maxTokens, // the reasoning tokens count against it, and so do the translations
      reasoning_effort: LLM_REASONING_EFFORT,
      response_format: {
        type: "json_schema",
        json_schema: { name: job.name, strict: true, schema: job.schema },
      },
      messages: [
        { role: "system", content: job.system },
        { role: "user", content: job.user },
      ],
    },
  };
}

/** The first JSON object in a text that parses. Claude may write words, a code fence or stray braces around it, so the
 * span from the first "{" to the last "}" is not it: each "{" is tried, to its own matching "}" (a brace in a string
 * does not count). */
function firstObject(text: string): unknown {
  for (let from = text.indexOf("{"); from >= 0; from = text.indexOf("{", from + 1)) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = from; i < text.length; i++) {
      const c = text[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (c === "\\") escaped = true;
        else if (c === '"') inString = false;
      } else if (c === '"') {
        inString = true;
      } else if (c === "{") {
        depth++;
      } else if (c === "}" && --depth === 0) {
        try {
          return JSON.parse(text.slice(from, i + 1));
        } catch {
          break; // not JSON: try the next "{"
        }
      }
    }
  }
  return undefined;
}

/** The JSON the model produced, out of a 200 body; throws or gives undefined when there is none. */
function produced(b: Backend, data: unknown): unknown {
  if (b.kind === "anthropic") {
    const blocks = (data as { content?: { type?: string; text?: unknown }[] }).content ?? [];
    const text = blocks
      .map((c) => (c.type === "text" && typeof c.text === "string" ? c.text : ""))
      .join("");
    return firstObject(text);
  }
  const content = (data as { choices?: { message?: { content?: unknown } }[] }).choices?.[0]
    ?.message?.content;
  if (typeof content !== "string") return undefined;
  return JSON.parse(content);
}

/** Claude answers an empty balance with a 400, not a 402. */
async function creditLow(res: Response): Promise<boolean> {
  try {
    const data = (await res.json()) as { error?: { message?: unknown } };
    return /credit balance/i.test(String(data.error?.message ?? ""));
  } catch {
    return false;
  }
}

/**
 * Local runs only: Claude Code itself (the Agent SDK, a dev dependency the deployed image does not have), signed in
 * with the developer's own CLAUDE_CODE_OAUTH_TOKEN, so testing spends their Claude limit and never the live keys.
 * One turn, no tools, no settings from ~/.claude. Starting Claude Code takes seconds, so it gets its own deadline.
 */
async function viaClaudeCode<T>(b: Backend, job: ChatJob<T>): Promise<Attempt<T>> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), CLAUDE_CODE_TIMEOUT_MS);
  try {
    const { query } = await import("@anthropic-ai/claude-agent-sdk");
    for await (const m of query({
      prompt: job.user,
      options: {
        model: b.model,
        systemPrompt: claudeSystem(job),
        tools: [],
        maxTurns: 3,
        effort: "low",
        settingSources: [],
        persistSession: false,
        abortController: stop,
        // the child process's environment: ours, signed in with the token, never with an API key
        env: { ...process.env, ANTHROPIC_API_KEY: undefined, CLAUDE_CODE_OAUTH_TOKEN: b.key },
      },
    })) {
      if (m.type !== "result") continue;
      if (m.subtype !== "success") return { kind: "failed" };
      if (/not logged in|invalid api key|oauth|authenticat/i.test(m.result))
        return { kind: "auth" };
      const raw = firstObject(m.result);
      const value = raw === undefined ? null : job.check(raw);
      return value === null ? { kind: "refused" } : { kind: "value", value };
    }
    return { kind: "failed" };
  } catch {
    return { kind: "failed" };
  } finally {
    clearTimeout(timer);
  }
}

async function attempt<T>(
  deps: Deps,
  b: Backend,
  job: ChatJob<T>,
  timeoutMs: number,
): Promise<Attempt<T>> {
  if (b.kind === "claude-code") return viaClaudeCode(b, job);
  try {
    const w = wire(b, job);
    const res = await deps.fetch(w.url, {
      method: "POST",
      headers: w.headers,
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify(w.body),
    });
    if (res.status === 402) return { kind: "payment" };
    if (res.status === 401 || res.status === 403) return { kind: "auth" };
    if (res.status === 429) return { kind: "limited", ms: retryAfter(res) };
    // A retired or unknown model answers 404 on every call: ask again in ten minutes, not in fifteen seconds.
    if (res.status === 404 || res.status === 410) return { kind: "gone" };
    if (b.kind === "anthropic" && res.status === 400 && (await creditLow(res)))
      return { kind: "payment" };
    if (res.status !== 200) return { kind: "failed" };
    try {
      const raw = produced(b, await res.json());
      const value = raw === undefined ? null : job.check(raw);
      return value === null ? { kind: "refused" } : { kind: "value", value };
    } catch {
      return { kind: "refused" };
    }
  } catch {
    return { kind: "failed" };
  }
}

/**
 * Asks each provider in turn until one gives output that passes `check`. A refusal (payment, auth) or a missing
 * model (404) skips that provider for ten minutes, a 429 for its Retry-After, any other failure or a timeout for 15
 * seconds. The whole
 * call waits at most MODEL_TOTAL_MS. `value` null means no provider gave usable output: the rules answer instead.
 */
export async function chat<T>(
  deps: Deps,
  job: ChatJob<T>,
  timeoutMs: number = MODEL_TIMEOUT_MS,
): Promise<{ value: T | null; why: Why; via: Backend["id"] | null }> {
  const started = performance.now();
  let answered = false;
  let why: Why = "failed";
  for (const b of backends(deps.env)) {
    if (isOff(deps, b.slot)) continue;
    const left = MODEL_TOTAL_MS - (performance.now() - started);
    if (left < 500) break;
    // whole milliseconds: AbortSignal.timeout throws on a fraction, and `left` is one
    const a = await attempt(deps, b, job, Math.floor(Math.min(timeoutMs, left)));
    if (a.kind === "value") return { value: a.value, why: "ok", via: b.id };
    if (a.kind === "refused") answered = true;
    else if (a.kind === "limited") switchOff(deps, b.slot, a.ms);
    else if (a.kind === "failed") switchOff(deps, b.slot, MODEL_COOL_MS);
    else if (a.kind === "gone") switchOff(deps, b.slot);
    else {
      switchOff(deps, b.slot);
      why = a.kind;
    }
  }
  return { value: null, why: answered ? "ok" : why, via: null };
}
