// Which services this user can use right now (design section 2). Two switches, each set by whether its key is present.
import type { Mode } from "@kaamkosh/shared/types";
import type { Deps } from "./app.ts";
import { LLM_DEFAULT_BASE_URL, LLM_DEFAULT_MODEL } from "./config.ts";

const set = (v: string | undefined): boolean => typeof v === "string" && v.trim() !== "";

/** The model is on only when a key and a base URL and a model are all known (plan decision 11). */
export function modelOn(env: Deps["env"]): boolean {
  return (
    set(env.LLM_API_KEY) &&
    (set(env.LLM_BASE_URL) || LLM_DEFAULT_BASE_URL !== "") &&
    (set(env.LLM_MODEL) || LLM_DEFAULT_MODEL !== "")
  );
}

export async function modeFor(deps: Deps, _user: { id: number } | null): Promise<Mode> {
  return {
    speech: set(deps.env.SARVAM_API_KEY) ? "sarvam" : "none",
    nlu: modelOn(deps.env) ? "model" : "rules",
    limited: false, // Task D4 adds the caps
  };
}
