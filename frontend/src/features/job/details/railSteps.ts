// The ONE timeline of a job: the steps of its progress and its updates merged, oldest first, then the next step.
// A technician's rail carries no money; a solo worker's has no team statuses.
import { pickLine } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { jobMoney } from "./jobMoney.ts";
import type { Detail, T, Viewer } from "./types.ts";

export interface RailStep {
  id: string;
  title: string;
  sub: string;
  /** ISO time; null for the next step. */
  at: string | null;
  /** "dn" happened; "up" is what comes next. */
  state: "dn" | "up";
}

interface Options {
  t: T;
  lang: string;
  viewer: Viewer;
}

const clip = (text: string): string => (text.length > 60 ? `${text.slice(0, 57)}...` : text);

export function railSteps(detail: Detail, { t, lang, viewer }: Options): RailStep[] {
  const { job } = detail;
  const m = jobMoney(job);
  const steps: RailStep[] = [
    {
      id: "logged",
      title: t("jd.rail.logged"),
      sub: "",
      at: job.created_at ?? job.at,
      state: "dn",
    },
  ];
  const items = [...(detail.timeline ?? [])]
    .filter((u) => !u.deleted_at)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id - b.id);
  for (const u of items) {
    const said = clip(
      pickLine(lang, u.text) || pickLine(lang, u.work_done_t) || u.work_done || u.diagnosis || "",
    );
    const amount = viewer.money && u.amount ? money(u.amount) : "";
    const base = { id: `u${u.id}`, at: u.at as string };
    if (u.kind === "cost_request") {
      const open = u.decision == null;
      steps.push({
        ...base,
        title: t("jd.rail.costReq"),
        sub: [said, amount].filter(Boolean).join(" · "),
        state: open ? "up" : "dn",
      });
    } else if (u.amount_kind === "cost") {
      if (viewer.money) steps.push({ ...base, title: t("jd.rail.cost"), sub: amount, state: "dn" });
    } else if (u.amount_kind === "payment" || u.payment === "received") {
      if (viewer.money) {
        const part = m.total > 0 && Number(u.amount) > 0 && Number(u.amount) < m.total;
        steps.push({
          ...base,
          title: t(part ? "jd.rail.partPaid" : "jd.rail.paid"),
          sub: amount ? t(part ? "jd.rail.received" : "jd.rail.inFull", { amount }) : "",
          state: "dn",
        });
      }
    } else if (!viewer.solo && u.status === "completed") {
      steps.push({ ...base, title: t("jd.rail.finished"), sub: said, state: "dn" });
    } else if (viewer.money && (u.amount_kind === "charged" || u.amount_kind === "total")) {
      steps.push({ ...base, title: t("jd.rail.bill"), sub: amount, state: "dn" });
    } else if (said) {
      steps.push({ ...base, title: said, sub: "", state: "dn" });
    } else if (u.amount_kind === "estimate" && amount) {
      steps.push({ ...base, title: t("jd.rail.estimate"), sub: amount, state: "dn" });
    }
  }
  // The next step: a team's unfinished work first, then the money still to collect.
  if (!viewer.solo && job.status !== "completed") {
    steps.push({
      id: "next",
      title: t("jd.rail.nextFinish"),
      sub: t("jd.rail.nextStep"),
      at: null,
      state: "up",
    });
  } else if (viewer.money && m.billed && m.left > 0) {
    const amount = money(m.left);
    steps.push({
      id: "next",
      title: t(m.paid > 0 ? "jd.rail.collect" : "jd.rail.waiting"),
      sub: t(m.paid > 0 ? "jd.rail.left" : "jd.rail.due", { amount }),
      at: null,
      state: "up",
    });
  }
  return steps;
}

/** The newest step that happened: the line of the collapsed card ("Timeline · <this>"). */
export function latestStep(steps: RailStep[]): RailStep {
  const done = steps.filter((s) => s.state === "dn");
  return done[done.length - 1] ?? steps[0];
}
