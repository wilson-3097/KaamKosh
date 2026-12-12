// Which outside services are switched off right now. A service that refused us (payment, auth), was rate limited
// or failed is skipped for a while, for everyone, then tried again. In memory, per app (keyed by its env object);
// one instance runs (plan decision 21).
import type { Deps } from "./app.ts";
import { PROVIDER_OFF_MS } from "./config.ts";

/** The speech service and each model provider (llm.ts), each switched on its own. */
export type Switch =
  | "sarvam"
  | "whisper"
  | "elevenlabs"
  | "claude"
  | "groq"
  | "gemini"
  | `${"claude" | "groq" | "gemini"}#${number}`;

const offUntil = new WeakMap<object, Map<Switch, number>>();

/** Skips `which` for `ms` (ten minutes, the refusal default, when none is given). */
export function switchOff(deps: Deps, which: Switch, ms: number = PROVIDER_OFF_MS): void {
  const m = offUntil.get(deps.env) ?? new Map<Switch, number>();
  m.set(which, deps.now().getTime() + ms);
  offUntil.set(deps.env, m);
}

export const isOff = (deps: Deps, which: Switch): boolean =>
  (offUntil.get(deps.env)?.get(which) ?? 0) > deps.now().getTime();
