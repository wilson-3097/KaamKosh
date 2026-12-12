// What the page shows of a job's words: the finding, the work done and what was said, read from the live updates.
import { pickLine } from "@/i18n/index.jsx";
import { findingFromWork } from "@/lib/finding.js";
import type { Detail } from "./types.ts";

export interface Facts {
  finding: string;
  workDone: string;
}

/** The newest live update with that field wins; a finding never said is written from the work (as the customer page did). */
export function factsOf(detail: Detail, lang: string): Facts {
  const live = [...(detail.timeline ?? [])]
    .filter((u) => !u.deleted_at && u.kind !== "cost_request" && u.amount_kind !== "cost")
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id - a.id);
  const first = (key: "diagnosis" | "work_done"): string => {
    for (const u of live) {
      const said = u[`${key}_t`] ? pickLine(lang, u[`${key}_t`]) : (u[key] ?? "");
      if (said) return said as string;
    }
    return "";
  };
  const workDone = first("work_done");
  return { finding: first("diagnosis") || findingFromWork(workDone), workDone };
}
