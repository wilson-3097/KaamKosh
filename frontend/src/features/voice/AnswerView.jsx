import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/api";
import {
  Button,
  Inset,
  Note,
  OptionList,
  PaidCheck,
  SheetActions,
  SheetBody,
  SheetHead,
  StatusMark,
} from "@/components/kk";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { dueLabel, money } from "@/lib/format.js";
import { reportIfSessionLost } from "@/session/queryClient.js";
import { JobChoiceRow } from "./JobChoiceRow.jsx";
import { moneyMark, TITLE_ID, useHeadVoice, useIsTeam } from "./shared.js";
import { useVoice } from "./VoiceProvider.jsx";

const has = (amount) => amount !== null && amount !== undefined;

/** Earlier work (B6, C5, C6; W12): the day (and who, in a service centre), the work, the amount, a mark. */
function HistoryRows({ rows }) {
  const t = useT();
  const pick = usePick();
  const { lang } = useLang();
  const team = useIsTeam();
  return (
    <Inset rows>
      {rows.map((row, index) => {
        const author = team ? pick.field(row, "author") : "";
        const when = [row.at ? dueLabel(lang, row.at) : "", author].filter(Boolean).join(" · ");
        // What the parts cost the worker: a quiet line, not a second charge.
        if (row.amount_kind === "cost" && has(row.amount)) {
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list that never reorders
            <div key={index} className="tabular py-[12px] text-small text-ink-2">
              {[when, t("job.partsCost", { amount: money(row.amount) })]
                .filter(Boolean)
                .join(" · ")}
            </div>
          );
        }
        const paid = moneyMark(row);
        const mark =
          row.amount_kind === "estimate" ? "estimate" : team ? (row.status ?? paid) : paid;
        const text = pick.line(row.text);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list that never reorders
          <div key={index} className="flex items-start gap-[12px] py-[12px]">
            <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
              <div className="text-small text-ink-2">{when}</div>
              {text ? <div className="text-strong font-semibold">{text}</div> : null}
            </div>
            <div className="flex flex-none flex-col items-end gap-[6px]">
              {has(row.amount) ? (
                <div className="tabular text-strong font-semibold">{money(row.amount)}</div>
              ) : null}
              {mark ? <StatusMark kind={mark} /> : null}
            </div>
          </div>
        );
      })}
    </Inset>
  );
}

/** Whose money is pending (H5): the customer, the day, the amount, and a Paid button for each. */
function PendingRows({ rows, busyId, onPaid }) {
  const pick = usePick();
  const { lang } = useLang();
  const t = useT();
  return (
    <Inset rows>
      {rows.map((row) => (
        <div key={row.job_id} className="flex items-center gap-[12px] py-[12px]">
          <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
            <div className="text-strong font-semibold">
              {pick.field(row.job, "customer") || row.title}
            </div>
            <div className="text-small text-ink-2">{row.at ? dueLabel(lang, row.at) : ""}</div>
          </div>
          <span className="tabular text-strong font-semibold">{money(row.amount)}</span>
          <Button
            variant="outline"
            size="small"
            icon={PaidCheck}
            iconSize={18}
            disabled={busyId !== null}
            aria-busy={busyId === row.job_id ? true : undefined}
            onClick={() => onPaid(row.job_id)}
            className="flex-none"
          >
            {t("status.paid")}
          </Button>
        </div>
      ))}
    </Inset>
  );
}

/**
 * The answer to a question asked aloud.
 * history: "<customer or vehicle> · Past work" with the earlier jobs. pending: "Money pending · ₹650"
 * with a Paid button per row. matches (D1): the jobs that fit, a tap opens that job.
 * Anything else: the reply line, and the jobs it counts when there are any.
 */
export function AnswerView({ response }) {
  const { dismiss, present } = useVoice();
  const t = useT();
  const pick = usePick();
  const team = useIsTeam();
  const head = useHeadVoice();
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState(null);
  const [failed, setFailed] = useState(false);
  const shown = useRef(true);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  const card = response.card;
  const about = card.about ?? null;
  const list = card.list ?? [];
  const reply = pick.line(response.reply);

  function openJob(id) {
    dismiss();
    navigate(`/jobs/${id}`);
  }

  async function markPaid(id) {
    setBusyId(id);
    setFailed(false);
    try {
      const done = await api.markPaid(id);
      // Closed while the call ran: refresh the lists, but do not open a sheet on its own.
      present(done, { show: shown.current });
    } catch (error) {
      // A refused token signs out (the page goes to the login); anything else is the red line.
      if (reportIfSessionLost(error)) return;
      if (shown.current) setFailed(true);
    } finally {
      if (shown.current) setBusyId(null);
    }
  }

  const ok = <Button onClick={dismiss}>{t("action.ok")}</Button>;

  if (about?.kind === "history" && list.length > 0) {
    const subject =
      (team ? pick.field(about, "vehicle") : "") ||
      pick.field(about, "customer") ||
      pick.field(about, "vehicle");
    const title = [subject, t("reply.pastWork")].filter(Boolean).join(" · ");
    return (
      <>
        <SheetHead badge="history" title={title} id={TITLE_ID} {...head} />
        <SheetBody>
          <HistoryRows rows={list} />
        </SheetBody>
        <SheetActions>{ok}</SheetActions>
      </>
    );
  }

  if (about?.kind === "pending" && list.length > 0) {
    const title = `${t("reply.moneyPending")} · ${money(about.total)}`;
    return (
      <>
        <SheetHead badge="pending" title={title} id={TITLE_ID} {...head} />
        <SheetBody>
          <PendingRows rows={list} busyId={busyId} onPaid={markPaid} />
          {failed ? (
            <Note role="alert" className="mt-[12px]">
              {t("reply.network")}
            </Note>
          ) : null}
        </SheetBody>
        <SheetActions>{ok}</SheetActions>
      </>
    );
  }

  const jobs = list.filter((row) => row.job);
  const matches = about?.kind === "matches";
  return (
    <>
      {matches ? (
        <SheetHead
          badge="doubt"
          title={pick.line(card.title) || reply}
          line={pick.line(card.line) || undefined}
          id={TITLE_ID}
          {...head}
        />
      ) : (
        <SheetHead
          badge={about?.kind === "pending" ? "pending" : "info"}
          line={reply}
          id={TITLE_ID}
          {...head}
        />
      )}
      {jobs.length > 0 ? (
        <SheetBody>
          <OptionList>
            {jobs.map((row) => (
              <JobChoiceRow key={row.job_id} job={row.job} onClick={() => openJob(row.job_id)} />
            ))}
          </OptionList>
        </SheetBody>
      ) : null}
      <SheetActions>
        {matches ? (
          <Button variant="outline" onClick={dismiss}>
            {t("action.ok")}
          </Button>
        ) : (
          ok
        )}
      </SheetActions>
    </>
  );
}
