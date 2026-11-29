// The Actions card of the web job page (en-gap-web-job): Confirm job, Send bill, Remind and Remove
// job. What a person may do is the server's rule; the card only leaves out what it would refuse
// (the owner's buttons for a technician, Remove for a confirmed job, Remind with nothing due).
import { useState } from "react";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { useConfirmJob } from "@/data/mutations.js";
import BillDialog from "@/features/bill/web/BillDialog.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";

// The sentence Remove sends: the server reads "is job ko hata do" on the job's page as remove_job,
// and the voice panel answers it with its Undo.
const REMOVE_SENTENCE = "is job ko hata do";
const REMOVE = { color: "var(--danger-text)", justifyContent: "flex-start", padding: "0 4px" };
const ROW = { display: "flex", gap: "8px" };

/** ActionsCard({ detail }): nothing is drawn when the person has no action on this job. */
export default function ActionsCard({ detail }) {
  const t = useT();
  const { me } = useSession();
  const voice = useVoice();
  const confirm = useConfirmJob();
  const [dialog, setDialog] = useState(null);
  const { job } = detail;
  const role = me?.user?.role;
  const solo = me?.shop?.kind === "solo";
  const owner = role === "manager" || solo;
  if (!owner) return null;
  const canConfirm = !solo && role === "manager" && job.confirm?.state === "awaiting";
  const canSend = Number(job.total) > 0;
  const canRemind = Number(job.due_amount) > 0;
  const canRemove = !job.confirmed;
  if (!canConfirm && !canSend && !canRemind && !canRemove) return null;
  return (
    <WCard gap="10px">
      <WCardHead title={t("gap.pw.actions")} />
      {canConfirm ? (
        <WButton
          variant="primary"
          icon="shield-check"
          busy={confirm.isPending}
          onClick={() =>
            confirm.mutate(job.id, { onSuccess: (response) => voice.present?.(response) })
          }
        >
          {t("gap.pw.confirm")}
        </WButton>
      ) : null}
      {canSend || canRemind ? (
        <div style={ROW}>
          {canSend ? (
            <WButton icon="send" onClick={() => setDialog("bill")}>
              {t("gap.pw.sendBill")}
            </WButton>
          ) : null}
          {canRemind ? (
            <WButton icon="clock" onClick={() => setDialog("remind")}>
              {t("gap.pw.remind")}
            </WButton>
          ) : null}
        </div>
      ) : null}
      {canRemove ? (
        <WButton
          variant="ghost"
          icon="x"
          style={REMOVE}
          onClick={() => voice.submitText?.(REMOVE_SENTENCE)}
        >
          {t("gap.pw.remove")}
        </WButton>
      ) : null}
      <BillDialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        jobId={job.id}
        kind={dialog ?? "bill"}
      />
    </WCard>
  );
}
