import { useMutation } from "@tanstack/react-query";
import { Check, WifiOff, X } from "lucide-react";
import { useId, useState } from "react";
import { api } from "@/api";
import {
  Button,
  Card,
  Mark,
  OptionRow,
  SheetBody,
  SheetHead,
  StatusMark,
  Surface,
} from "@/components/kk";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { stamp } from "./meta.js";
import Overlay from "./Overlay.jsx";

const REASONS = ["customer_refused", "wrong_amount", "not_needed"];

/** The manager's answer, once given: Approved, or the reason for the No, then who and when. */
function Answer({ item }) {
  const t = useT();
  const pick = usePick();
  const { lang } = useLang();
  const who = stamp(pick, lang, item, "decided_by", item.decided_at);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2" data-decision={item.decision}>
      {item.decision === "yes" ? (
        <Mark tone="ok" icon={Check}>
          {t("job.approved")}
        </Mark>
      ) : (
        <Mark tone="late" icon={X}>
          {item.reason ? t(`job.reason.${item.reason}`) : t("action.no")}
        </Mark>
      )}
      {who ? <div className="tabular text-small text-ink-2">{who}</div> : null}
    </div>
  );
}

/**
 * A cost request on the job page (canvas I1): what is needed, the amount, the Estimate mark.
 * The manager also gets No and OK while it is unanswered (I2); No asks for one of three reasons
 * (I3). Work never waits for the answer, so a technician sees the card and nothing else.
 */
export default function CostRequest({ item, canDecide = false, popupHost }) {
  const t = useT();
  const pick = usePick();
  const { present } = useVoice();
  const titleId = useId();
  const [asking, setAsking] = useState(false);

  const decide = useMutation({
    mutationFn: (answer) => api.decide(item.id, answer),
    onSuccess: (response) => present(response),
  });
  const answer = (body) => {
    setAsking(false);
    decide.mutate(body);
  };

  const undecided = item.decision === null || item.decision === undefined;
  const title = pick.line(item.work) || pick.line(item.text);
  const hasAmount = item.amount !== null && item.amount !== undefined;

  return (
    <Card className="mt-4" data-cost-request={item.id}>
      <div className="flex flex-col gap-[14px] p-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="min-w-0 flex-1 text-strong">{title}</div>
          {hasAmount ? <span className="tabular text-strong">{money(item.amount)}</span> : null}
          <StatusMark kind="estimate" />
        </div>
        {undecided && canDecide ? (
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              className="min-w-0 flex-1"
              disabled={decide.isPending}
              onClick={() => setAsking(true)}
            >
              {t("action.no")}
            </Button>
            <Button
              className="min-w-0 flex-1"
              disabled={decide.isPending}
              onClick={() => answer({ decision: "yes" })}
            >
              {t("action.ok")}
            </Button>
          </div>
        ) : null}
        {undecided ? null : <Answer item={item} />}
        {decide.isError ? (
          <div
            role="alert"
            className="flex items-center gap-1.5 text-small font-semibold text-late"
          >
            <WifiOff aria-hidden="true" size={18} className="flex-none" />
            {t("reply.network")}
          </div>
        ) : null}
      </div>
      <Overlay host={popupHost}>
        <Surface open={asking} onClose={() => setAsking(false)} labelledBy={titleId}>
          <SheetHead badge="doubt" title={t("job.whyNot")} id={titleId} />
          <SheetBody className="flex flex-col gap-2.5">
            {REASONS.map((reason) => (
              <OptionRow key={reason} onClick={() => answer({ decision: "no", reason })}>
                {t(`job.reason.${reason}`)}
              </OptionRow>
            ))}
          </SheetBody>
        </Surface>
      </Overlay>
    </Card>
  );
}
