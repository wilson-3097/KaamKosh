import { Check, Undo2, X } from "lucide-react";
import {
  Button,
  Inset,
  Mark,
  SheetActions,
  SheetBody,
  SheetHead,
  StatusMark,
} from "@/components/kk";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { dueLabel, money } from "@/lib/format.js";
import { jobNames, moneyMark, TITLE_ID, useHeadVoice, useIsTeam } from "./shared.js";
import { useVoice } from "./VoiceProvider.jsx";

const APPROVED = new Set(["approved", "yes"]);
const SENT_BACK = new Set(["sent_back", "no"]);

/**
 * The manager's answer to a cost request, when that is what the card saved: its `changes` are
 * `decision` ("approved" or "sent_back") and, with a No, `reason`. Null for any other card.
 */
export function decisionOf(card) {
  const changes = Array.isArray(card?.changes) ? card.changes : [];
  const value = (field) => changes.find((change) => change?.field === field)?.value ?? null;
  const decision = value("decision");
  if (APPROVED.has(decision)) return { approved: true, reason: null };
  if (SENT_BACK.has(decision)) return { approved: false, reason: value("reason") };
  return null;
}

/**
 * Something was saved (B4, C2, C4, D4, D5, G1, G5, H6; W9): the green tick, the API's title, and
 * the box with who, what, how much and its mark. A note (amount not understood, two amounts) sits
 * above the box. A correction shows the old amount struck through under the new one.
 * A new job without an amount shows who has it and when it is due instead (G1).
 * A parts cost said in the sentence is a quiet line in the box. A cost request's answer is its
 * mark, as on the job page: Approved, or the reason for the No. A card whose box would say
 * nothing of what happened (no amount, no line, no status, none of the above) puts the API's
 * reply under the title instead.
 */
export function SavedView({ response }) {
  const { undo, dismiss, commitHeld, cancelHeld } = useVoice();
  const t = useT();
  const pick = usePick();
  const { lang } = useLang();
  const team = useIsTeam();
  const head = useHeadVoice();

  const card = response.card;
  const job = card.job ?? {};
  const names = jobNames(pick, job, team);
  const line = pick.line(card.line);
  const note = pick.line(card.note);
  const hasAmount = card.amount !== null && card.amount !== undefined;
  const hasOld = card.old_amount !== null && card.old_amount !== undefined;
  const hasCost = card.parts_cost !== null && card.parts_cost !== undefined;
  const decided = decisionOf(card);
  const status = team ? (card.status ?? job.status ?? null) : null;
  // The mark goes with this save's amount. A card with no amount of its own (a parts cost alone)
  // does not borrow the job's Paid or Pending: nothing was paid by this sentence.
  const mark = moneyMark({
    amount_kind: card.amount_kind,
    payment: card.payment ?? (!team && hasAmount ? job.payment : null),
  });
  const asNewJob = team && card.is_new && !hasAmount;
  const silent =
    !hasAmount && !line && !hasCost && !decided && !asNewJob && !mark && !(team && card.status);
  const headLine = note || (silent ? pick.line(response.reply) : "");
  const who = pick.field(job, "assignee");
  const due = job.due ? dueLabel(lang, job.due) : "";
  const meta = [who, due].filter(Boolean).join(" · ");

  return (
    <>
      <SheetHead
        badge="saved"
        title={pick.line(card.title)}
        line={headLine || undefined}
        id={TITLE_ID}
        {...head}
      />
      <SheetBody>
        <Inset>
          <div className="flex items-start gap-[12px]">
            <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
              {names || (team && job.number) ? (
                <div className="text-strong font-semibold">
                  {team && job.number ? (
                    <span className="tabular font-normal text-ink-2">{job.number} </span>
                  ) : null}
                  {names}
                </div>
              ) : null}
              {line ? <div className="text-small text-ink-2">{line}</div> : null}
              {hasCost ? (
                <div className="tabular text-small text-ink-2" data-parts-cost="">
                  {t("job.partsCost", { amount: money(card.parts_cost) })}
                </div>
              ) : null}
              {decided ? (
                <div className="mt-[10px] flex" data-decision={decided.approved ? "yes" : "no"}>
                  {decided.approved ? (
                    <Mark tone="ok" icon={Check}>
                      {t("job.approved")}
                    </Mark>
                  ) : (
                    <Mark tone="late" icon={X}>
                      {decided.reason ? t(`job.reason.${decided.reason}`) : t("action.no")}
                    </Mark>
                  )}
                </div>
              ) : asNewJob ? (
                <div className="mt-[10px] flex items-center gap-[12px]">
                  <div className="min-w-0 flex-1 text-small text-ink-2">{meta}</div>
                  <StatusMark kind={status} />
                </div>
              ) : status ? (
                <div className="mt-[10px] flex">
                  <StatusMark kind={status} />
                </div>
              ) : null}
            </div>
            {hasAmount || (mark && !asNewJob) ? (
              <div className="flex flex-none flex-col items-end gap-[6px]">
                {hasAmount ? (
                  <div className="tabular text-figure font-semibold">{money(card.amount)}</div>
                ) : null}
                {hasOld ? (
                  <div className="tabular text-small text-ink-2 line-through">
                    {money(card.old_amount)}
                  </div>
                ) : null}
                {mark ? <StatusMark kind={mark} /> : null}
              </div>
            ) : null}
          </div>
        </Inset>
      </SheetBody>
      <SheetActions>
        {card.can_undo ? (
          <Button variant="outline" icon={Undo2} onClick={undo}>
            {t("action.undo")}
          </Button>
        ) : null}
        {response.held ? (
          <Button variant="outline" onClick={cancelHeld}>
            {t("action.cancel")}
          </Button>
        ) : null}
        <Button onClick={response.held ? commitHeld : dismiss}>{t("action.ok")}</Button>
      </SheetActions>
    </>
  );
}
