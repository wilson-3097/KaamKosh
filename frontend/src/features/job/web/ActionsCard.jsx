// The Actions card of the web job page (en-gap-web-job): Confirm job, Send bill, Remind and Remove
// job. What a person may do is the server's rule; the card only leaves out what it would refuse
// (the owner's buttons for a technician, Remove for a confirmed job, Remind with nothing due).
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { isOwed } from "@/data/derive.js";
import { useConfirmJob } from "@/data/mutations.js";
import BillDialog from "@/features/bill/web/BillDialog.jsx";
import { failedWords } from "@/features/jobs/web/soloTable.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";

// The sentence Remove sends: the server reads "is job ko hata do" on the job's page as remove_job,
// and the voice panel answers it with its Undo.
const REMOVE_SENTENCE = "is job ko hata do";
const REMOVE = { color: "var(--danger-text)", justifyContent: "flex-start", padding: "0 4px" };
const ROW = { display: "flex", flexWrap: "wrap", gap: "8px" };

/** ActionsCard({ detail }): nothing is drawn when the person has no action on this job. */
export default function ActionsCard({ detail }) {
  const t = useT();
  const { me } = useSession();
  const voice = useVoice();
  const confirm = useConfirmJob();
  const [dialog, setDialog] = useState(null);
  const paid = useMutation({
    mutationFn: (id) => api.markPaid(id),
    onSuccess: (response) => voice.present?.(response),
  });
  const { job } = detail;
  const role = me?.user?.role;
  const solo = me?.shop?.kind === "solo";
  const owner = role === "manager" || solo;
  if (!owner) return null;
  const canConfirm = !solo && role === "manager" && job.confirm?.state === "awaiting";
  const canSend = Number(job.total) > 0;
  const canRemind = Number(job.due_amount) > 0;
  const canMarkPaid = isOwed(job);
  const canRemove = !job.confirmed;
  const customerPage = !solo && job.customer_id;
  if (!canConfirm && !canSend && !canRemind && !canMarkPaid && !canRemove && !customerPage)
    return null;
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
      {canSend || canRemind || canMarkPaid ? (
        <div style={ROW}>
          {canSend ? (
            <WButton icon="send" onClick={() => setDialog("bill")}>
              {t("gap.pw.sendBill")}
            </WButton>
          ) : null}
          {canMarkPaid ? (
            <WButton
              icon="check"
              busy={paid.isPending}
              disabled={paid.isPending}
              onClick={() => paid.mutate(job.id)}
            >
              {t("gap.pw.received")}
            </WButton>
          ) : null}
          {canRemind ? (
            <WButton icon="clock" onClick={() => setDialog("remind")}>
              {t("gap.pw.remind")}
            </WButton>
          ) : null}
        </div>
      ) : null}
      {customerPage ? (
        <Link to={`/customers/${job.customer_id}`} style={{ fontSize: "14px" }}>
          {`${t("gap.customer.title")} ›`}
        </Link>
      ) : null}
      {paid.isError ? (
        <span role="alert" style={{ fontSize: "14px", color: "var(--danger-text)" }}>
          {failedWords(paid.error, t)}
        </span>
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
