import { useQuery } from "@tanstack/react-query";
import { MessageCircle, RotateCw, WifiOff } from "lucide-react";
import { useState } from "react";
import { Navigate } from "react-router-dom";
import { api } from "@/api";
import { Button, Card, CardRow, Mark, Note, Skeleton, StatusMark } from "@/components/kk";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { useIsWide } from "@/layouts/index.jsx";
import { dayLabel, money } from "@/lib/format.js";
import { cn } from "@/lib/utils.js";
import { useSession } from "@/session/index.jsx";
import CostRequest from "./CostRequest.jsx";
import { isPartsCost, stamp, whoWhen } from "./meta.js";
import NameEditor from "./NameEditor.jsx";
import Timeline from "./Timeline.jsx";

const REFRESH_MS = 5000;
const PAYMENT_MARK = { received: "paid", pending: "pending" };
const join = (parts) => parts.filter(Boolean).join(" · ");

/** The big name of the job. With `onEdit` it is a button: tap it to type the name (canvas G7). */
function Name({ children, onEdit, className }) {
  const wide = useIsWide();
  const Heading = wide ? "h2" : "h1";
  return (
    <Heading className={cn("m-0 text-title", className)}>
      {onEdit ? (
        <button type="button" onClick={onEdit} className="-my-[7px] py-[7px] text-left">
          {children}
        </button>
      ) : (
        children
      )}
    </Heading>
  );
}

/** The big amount with Paid or Pending; after a correction the old amount stays, struck through. */
function MoneyRow({ job, oldAmount }) {
  const mark = PAYMENT_MARK[job.payment];
  return (
    <>
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
        <span className="tabular text-figure">{money(job.total)}</span>
        {oldAmount !== null ? (
          <s className="tabular text-small text-ink-2">{money(oldAmount)}</s>
        ) : null}
      </div>
      {mark ? <StatusMark kind={mark} /> : null}
    </>
  );
}

/** A solo worker's job (canvas B7, web W4): the customer, where and when, the sentence, the money. */
function SoloJob({ detail, onEdit }) {
  const t = useT();
  const pick = usePick();
  const { lang } = useLang();
  const wide = useIsWide();
  const { job, timeline } = detail;
  const name = pick.field(job, "customer");
  const live = timeline.filter((item) => !item.deleted_at);
  // A parts cost is a quiet line of its own, with the sentence under it when it was said by
  // itself (as the shop's timeline has it); a row with no sentence (a Paid tap) adds nothing
  // here, the money row under the sentences already says Paid.
  const sentences = live
    .map((item) => {
      const cost = isPartsCost(item) && item.amount !== null && item.amount !== undefined;
      const text = cost
        ? t("job.partsCost", { amount: money(item.amount) })
        : pick.line(item.text) || pick.line(item.work);
      return { id: item.id, text, quiet: cost, said: cost ? pick.line(item.said) : "" };
    })
    .filter((sentence) => sentence.text);
  const words = (sentence) =>
    sentence.said ? (
      <>
        <span className="tabular">{sentence.text}</span>
        <span data-said="">{sentence.said}</span>
      </>
    ) : (
      sentence.text
    );
  const corrected = live.find(
    (item) => !isPartsCost(item) && item.old_amount !== null && item.old_amount !== undefined,
  );
  const moneyRow = <MoneyRow job={job} oldAmount={corrected ? corrected.old_amount : null} />;
  // "brake pads 1500, labor 500": the tasks that make the total, each with its price
  const parts = Array.isArray(detail.items) && detail.items.length > 1 ? detail.items : [];
  const breakdown = parts.map((item) => (
    <div key={item.id} className="tabular flex items-baseline justify-between gap-4 text-body">
      <span className="min-w-0">{item.description}</span>
      <span className="flex-none">{money(item.amount)}</span>
    </div>
  ));

  const head = (
    <>
      <Name onEdit={name ? onEdit : undefined}>
        {name || pick.line(job.work) || t("job.number", { n: job.number })}
      </Name>
      <div className="tabular mt-1 text-small text-ink-2">
        {join([pick.field(job, "place"), dayLabel(lang, job.at)])}
      </div>
    </>
  );

  if (wide) {
    return (
      <>
        {head}
        {sentences.map((sentence) => (
          <p
            key={sentence.id}
            className={cn(
              "m-0",
              sentence.quiet
                ? "tabular mt-2 flex flex-col gap-1 text-small text-ink-2"
                : "mt-5 text-body",
            )}
          >
            {words(sentence)}
          </p>
        ))}
        <div aria-hidden="true" className="my-5 h-px bg-line" />
        {breakdown.length > 0 ? <div className="mb-4 flex flex-col gap-2">{breakdown}</div> : null}
        <div className="flex items-center gap-3">{moneyRow}</div>
      </>
    );
  }
  return (
    <>
      {head}
      <Card className="mt-5">
        {sentences.map((sentence) => (
          <CardRow
            key={sentence.id}
            className={cn(
              "p-4",
              sentence.quiet ? "tabular flex-col gap-1 text-small text-ink-2" : "text-body",
            )}
          >
            {words(sentence)}
          </CardRow>
        ))}
        {breakdown.length > 0 ? (
          <CardRow className="flex-col items-stretch gap-2 p-4">{breakdown}</CardRow>
        ) : null}
        <CardRow className="items-center gap-3">{moneyRow}</CardRow>
      </Card>
    </>
  );
}

/**
 * A shop's job (canvas C3, C7, G6, H3, I1, I2): number, customer, vehicle, status and who, the
 * complaint, the manager's confirmation, cost requests, then every update, newest first.
 */
function ShopJob({ detail, onEdit, canDecide, popupHost }) {
  const t = useT();
  const pick = usePick();
  const { lang } = useLang();
  const { job, timeline } = detail;
  const name = pick.field(job, "customer");
  const vehicle = join([pick.field(job, "vehicle"), job.plate_last4]);
  const meta = whoWhen(pick, lang, job);
  const complaint = pick.line(job.complaint_t) || job.complaint;
  const requests = timeline.filter((item) => item.kind === "cost_request" && !item.deleted_at);
  const updates = timeline.filter((item) => item.kind !== "cost_request" || item.deleted_at);

  return (
    <>
      <div className="flex items-center">
        <Mark>{t("job.number", { n: job.number })}</Mark>
      </div>
      {name ? (
        <Name onEdit={onEdit} className="mt-2">
          {name}
        </Name>
      ) : null}
      {vehicle ? <div className="tabular text-body text-ink-2">{vehicle}</div> : null}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <StatusMark kind={job.status} />
        {job.overdue ? <StatusMark kind="late" /> : null}
        {meta ? <div className="text-small text-ink-2">{meta}</div> : null}
      </div>
      {complaint ? (
        <Note icon={MessageCircle} className="mt-4">
          {complaint}
        </Note>
      ) : null}
      {job.confirmed ? (
        <div className="mt-4 flex items-center gap-3">
          <StatusMark kind="confirmed" />
          <div className="tabular text-small text-ink-2">
            {stamp(pick, lang, job, "confirmed_by", job.confirmed_at)}
          </div>
        </div>
      ) : null}
      {requests.map((item) => (
        <CostRequest key={item.id} item={item} canDecide={canDecide} popupHost={popupHost} />
      ))}
      <Timeline items={updates} />
    </>
  );
}

function Loading() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <Skeleton className="h-[30px] w-24" />
      <Skeleton className="h-[34px] w-3/5" />
      <Skeleton className="h-[26px] w-2/5" />
      <Skeleton className="mt-2 h-[120px] w-full rounded-card" />
    </div>
  );
}

function Failed({ onRetry }) {
  const t = useT();
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <p className="m-0 flex items-center gap-2 text-body">
        <WifiOff aria-hidden="true" size={22} className="flex-none text-late" />
        {t("reply.network")}
      </p>
      <Button variant="outline" icon={RotateCw} onClick={onRetry}>
        {t("action.retry")}
      </Button>
    </div>
  );
}

/**
 * One job, without the page around it: the phone's job page puts it under its back button, the
 * web's Jobs page beside the list (there it draws its own white card). `popupHost` is an element
 * of the web's list column where this job's pop-ups (the name field, the three reasons) open.
 */
export default function JobPanel({ jobId, popupHost }) {
  const wide = useIsWide();
  const { me } = useSession();
  const [editing, setEditing] = useState(false);
  const refresh = (me?.features ?? []).includes("refresh");
  const query = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => api.job(jobId),
    refetchInterval: refresh ? REFRESH_MS : false,
  });

  const detail = query.data;
  // Not this shop's job (403) reads the same as no such job (404).
  const gone = query.error?.code === "not_found" || query.error?.code === "not_allowed";
  if (gone && !wide) return <Navigate to="/jobs" replace />;

  let body = null;
  if (detail) {
    const solo = me?.shop?.kind === "solo";
    const onEdit = () => setEditing(true);
    body = solo ? (
      <SoloJob detail={detail} onEdit={onEdit} />
    ) : (
      <ShopJob
        detail={detail}
        onEdit={onEdit}
        canDecide={me?.user?.role === "manager"}
        popupHost={popupHost}
      />
    );
  } else if (query.isPending) {
    body = <Loading />;
  } else if (!gone) {
    body = <Failed onRetry={() => query.refetch()} />;
  }

  return (
    <section
      data-job-panel={jobId}
      className={cn(
        "relative flex flex-col",
        wide && "rounded-card border border-line bg-surface p-6",
      )}
    >
      {body}
      {editing && detail ? (
        <NameEditor job={detail.job} onClose={() => setEditing(false)} popupHost={popupHost} />
      ) : null}
    </section>
  );
}
