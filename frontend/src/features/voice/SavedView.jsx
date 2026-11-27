import { Undo2 } from "lucide-react";
import { Button, Inset, SheetActions, SheetBody, SheetHead, StatusMark } from "@/components/kk";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { dueLabel, money } from "@/lib/format.js";
import { jobNames, moneyMark, TITLE_ID, useHeadVoice, useIsTeam } from "./shared.js";
import { useVoice } from "./VoiceProvider.jsx";

/**
 * Something was saved (B4, C2, C4, D4, D5, G1, G5, H6; W9): the green tick, the API's title, and
 * the box with who, what, how much and its mark. A note (amount not understood, two amounts) sits
 * above the box. A correction shows the old amount struck through under the new one.
 * A new job without an amount shows who has it and when it is due instead (G1).
 */
export function SavedView({ response }) {
  const { undo, dismiss } = useVoice();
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
  const status = team ? (card.status ?? job.status ?? null) : null;
  const mark = moneyMark({
    amount_kind: card.amount_kind,
    payment: card.payment ?? (team ? null : job.payment),
  });
  const asNewJob = team && card.is_new && !hasAmount;
  const who = pick.field(job, "assignee");
  const due = job.due ? dueLabel(lang, job.due) : "";
  const meta = [who, due].filter(Boolean).join(" · ");

  return (
    <>
      <SheetHead
        badge="saved"
        title={pick.line(card.title)}
        line={note || undefined}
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
              {asNewJob ? (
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
        <Button onClick={dismiss}>{t("action.ok")}</Button>
      </SheetActions>
    </>
  );
}
