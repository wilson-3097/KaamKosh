import { useState } from "react";
import { useLang, useT } from "@/i18n/index.jsx";
import { whenShort } from "@/lib/format.js";
import { Ico } from "./Ico.tsx";
import { latestStep, type RailStep } from "./railSteps.ts";
import type { T } from "./types.ts";

/** The vertical rail: progress steps and updates in one list; what comes next is hollow and pulses. */
export function Timeline({ steps, now }: { steps: RailStep[]; now: Date }) {
  const { lang } = useLang();
  return (
    <ol className="jd-tl" data-part="timeline">
      {steps.map((s, k) => (
        <li
          key={s.id}
          className={s.state}
          style={{ ["--k" as string]: k }}
          aria-current={s.state === "up" ? "step" : undefined}
        >
          <span className="d">{s.state === "dn" ? <Ico name="check" /> : null}</span>
          <b>{s.title}</b>
          {s.sub ? <span className="s">{s.sub}</span> : null}
          {s.at ? <time dateTime={s.at}>{whenShort(lang, s.at, now)}</time> : null}
        </li>
      ))}
    </ol>
  );
}

/** Phone: one card, "Timeline · <latest step>", that opens in place to the same rail. */
export function TimelineCard({ steps, now }: { steps: RailStep[]; now: Date }) {
  const t = useT() as T;
  const [open, setOpen] = useState(false);
  const latest = latestStep(steps);
  return (
    <div className="jd-tlc" data-part="timeline-card">
      <button
        type="button"
        className="jd-tlsum"
        aria-expanded={open}
        aria-controls="jd-tl-body"
        onClick={() => setOpen(!open)}
      >
        <span className="cur">
          <small>{t("jd.rail.card")}</small>
          <span>{[latest.title, latest.sub].filter(Boolean).join(" · ")}</span>
        </span>
        <Ico name="chev" />
      </button>
      {open ? (
        <div id="jd-tl-body">
          <Timeline steps={steps} now={now} />
        </div>
      ) : null}
    </div>
  );
}
