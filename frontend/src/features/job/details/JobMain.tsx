// The middle of the job details (approved mock J3): money tiles, the title with its stamp, the common timeline
// rail on the left and the work area on the right (heard line, Bill, My cost, Finding, Work done, Amount, Payment).
// Used by the single-job page and the customer page; on a phone (or a narrow pane) the rail is one collapsed card.
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/api";
import { HeardLine, newestSpoken } from "@/features/job/parts/index.ts";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { billTable } from "@/lib/breakdown.js";
import { dateTime, money } from "@/lib/format.js";
import { EditField } from "./EditField.tsx";
import { factsOf } from "./jobFacts.ts";
import { jobMoney } from "./jobMoney.ts";
import { MoneyTiles } from "./MoneyTiles.tsx";
import { MyCost } from "./MyCost.tsx";
import { parseRupees } from "./PartModal.tsx";
import { PaymentField } from "./PaymentField.tsx";
import { applyAmount, applyText } from "./patches.ts";
import { railSteps } from "./railSteps.ts";
import { Stamp } from "./Stamp.tsx";
import { Timeline, TimelineCard } from "./Timeline.tsx";
import { ToastView } from "./ToastView.tsx";
import type { Detail, T, Viewer } from "./types.ts";
import { useJobEdit } from "./useJobEdit.ts";
import "./styles.js";

/** The words that name the job to the voice: "Patil ji · Job 42 · fitted inverter". */
export function jobContext(detail: Detail, t: T, lang: string): string {
  const { job } = detail;
  const work = pickLine(lang, job.work);
  return [
    pickField(lang, job, "customer"),
    t("voice.context.job", { n: job.number }),
    work ? work.toLocaleLowerCase() : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** True while the element is narrower than `limit` px (a pane too tight for the side rail). Unknown (no observer): wide. */
function useNarrow(limit: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const watch = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < limit));
    watch.observe(el);
    return () => watch.disconnect();
  }, [limit]);
  return [ref, narrow] as const;
}

const NO_DATA = "";

export interface JobMainProps {
  detail: Detail;
  viewer: Viewer;
  variant?: "web" | "phone";
  /** Above the title: the back link, previous and next. */
  head?: ReactNode;
  /** After the work area: what only a team has (changes, earlier visits, cost requests). */
  extras?: ReactNode;
  /** The page's clock, for tests. */
  now?: Date;
}

export default function JobMain({
  detail,
  viewer,
  variant = "web",
  head,
  extras,
  now,
}: JobMainProps) {
  const t = useT() as T;
  const { lang } = useLang();
  const { job } = detail;
  const { run, toast } = useJobEdit(job.id);
  const [box, tight] = useNarrow(640);
  const phone = variant === "phone" || tight;
  const clock = useMemo(() => now ?? new Date(), [now]);
  const m = jobMoney(job);
  const facts = factsOf(detail, lang);
  const steps = useMemo(() => railSteps(detail, { t, lang, viewer }), [detail, t, lang, viewer]);
  const customer = pickField(lang, job, "customer") || t("reply.noCustomer");
  const work = pickLine(lang, job.work);
  const title = [customer, work ? work.toLocaleLowerCase() : pickField(lang, job, "vehicle")]
    .filter(Boolean)
    .join(" · ");
  const said = [
    { label: t("r3.job.heard.customer"), value: customer },
    { label: t("r3.job.heard.work"), value: work },
    { label: t("r3.job.heard.amount"), value: viewer.money && m.billed ? money(m.total) : NO_DATA },
  ].filter((f) => f.value);
  // lines that carry a price; a job with only its total shows the total alone
  const bill = (billTable(detail, work).rows as { task: string; charged: number | null }[]).filter(
    (r) => r.charged !== null,
  );

  const saveText =
    (field: "finding" | "work_done", key: "diagnosis" | "work_done", saved: string) =>
    (text: string) =>
      void run({
        patch: (d) => applyText(d, key, text),
        call: () => api.editJob(job.id, { field, value: text }),
        saved,
      });
  const saveAmount = (text: string) => {
    const n = parseRupees(text);
    if (n === null) return;
    void run({
      patch: (d) => applyAmount(d, n),
      call: () => api.editJob(job.id, { field: "amount", value: n }),
      saved: t("jd.saved.amount"),
    });
  };

  const work_ = (
    <div className="jd-work">
      {newestSpoken(detail.timeline ?? [], detail.heard_id) ? (
        <div className="jd-heard" data-part="heard">
          <div style={{ flex: 1, minWidth: 0 }}>
            <HeardLine timeline={detail.timeline ?? []} heardId={detail.heard_id} fields={said} />
          </div>
        </div>
      ) : null}
      {viewer.money && m.billed ? (
        <section className="jd-in" data-part="bill" aria-label={t("jd.bill")}>
          <h2 style={{ marginBottom: 4 }}>{t("jd.bill")}</h2>
          {bill.map((r, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static lines, task names may repeat
            <div className="jd-li" key={i}>
              <span>{r.task}</span>
              <span className="jd-num">{r.charged === null ? "–" : money(r.charged)}</span>
            </div>
          ))}
          <div className="jd-tot">
            <span>{t("jd.bill.total")}</span>
            <span className="jd-num">{money(m.total)}</span>
          </div>
        </section>
      ) : null}
      {viewer.money ? <MyCost detail={detail} run={run} /> : null}
      <div className={`jd-fields${phone || !viewer.money ? " one" : ""}`}>
        <EditField
          label={t("jd.field.finding")}
          display={facts.finding}
          initial={facts.finding}
          onSave={saveText("finding", "diagnosis", t("jd.saved.finding"))}
        />
        <EditField
          label={t("jd.field.work")}
          display={facts.workDone}
          initial={facts.workDone}
          onSave={saveText("work_done", "work_done", t("jd.saved.work"))}
        />
        {viewer.money ? (
          <>
            <EditField
              label={t("jd.field.amount")}
              display={m.billed ? money(m.total) : ""}
              initial={m.billed ? String(m.total) : ""}
              inputMode="numeric"
              validate={(x) => (parseRupees(x) === null ? t("jd.err.amount") : null)}
              onSave={saveAmount}
            />
            <PaymentField jobId={job.id} m={m} run={run} />
          </>
        ) : null}
      </div>
      {extras}
    </div>
  );

  return (
    <div
      className={`jd-main${variant === "phone" ? " m" : ""}`}
      ref={box}
      data-variant={phone ? "phone" : "web"}
      data-selected-job={job.id}
    >
      {head}
      {viewer.money ? <MoneyTiles m={m} jobId={job.id} compact={phone} /> : null}
      <div style={{ display: "flex", flexDirection: "column", gap: 3, marginBottom: 22 }}>
        <div className="jd-row" style={{ gap: 12, flexWrap: "wrap" }}>
          <h1 className="jd-title">{title}</h1>
          <div className="jd-sp" />
          {viewer.money ? <Stamp m={m} /> : null}
        </div>
        <div className="jd-mut">
          {t("voice.context.job", { n: job.number })} {"·"}{" "}
          {dateTime(lang, job.created_at || job.at)}
        </div>
      </div>
      {phone ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <TimelineCard steps={steps} now={clock} />
          {work_}
        </div>
      ) : (
        <div className="jd-body">
          <div className="jd-tlcol">
            <p className="jd-eyebrow" style={{ marginBottom: 12 }}>
              {t("jd.rail.title")}
            </p>
            <Timeline steps={steps} now={clock} />
          </div>
          {work_}
        </div>
      )}
      <ToastView toast={toast} />
    </div>
  );
}
