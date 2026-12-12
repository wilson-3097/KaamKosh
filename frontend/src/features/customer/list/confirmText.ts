import { pickLine } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import type { ConfirmItem } from "./DeleteConfirm.tsx";
import { type ListJob, receivedOn } from "./jobList.ts";

type T = (key: string, vars?: Record<string, unknown>) => string;

/** The words of the delete confirm for these jobs of `name`: heading, note, the amber line, the rows, the button. */
export function confirmText(
  t: T,
  lang: string,
  name: string,
  jobs: (ListJob & { total?: number })[],
) {
  const n = jobs.length;
  const one = n === 1;
  const got = receivedOn(jobs);
  const items: ConfirmItem[] = jobs.map((job) => ({
    key: job.id,
    no: job.number,
    title: pickLine(lang, job.work) || "",
    amount: job.total ? money(job.total) : "",
  }));
  return {
    heading: t(one ? "cp.confirmOne" : "cp.confirmMany", { n, name }),
    note: t(one ? "cp.noteOne" : "cp.noteMany"),
    received:
      got.count > 0
        ? t(got.count === 1 ? "cp.recOne" : "cp.recMany", {
            n: got.count,
            amount: money(got.amount),
          })
        : null,
    items,
    go: t(one ? "cp.goOne" : "cp.goMany", { n }),
  };
}
