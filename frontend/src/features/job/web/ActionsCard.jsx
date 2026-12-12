// The side card of the web job page: the money state (chip, received of total, progress), the one big Mark received with
// its 10 s undo ring, Send / Remind / Open bill as icon buttons, then Confirm job, Assign and Delete job. What a person
// may do is the server's rule; the card only leaves out what it would refuse (the owner's buttons for a technician,
// Delete for a confirmed job, Remind with nothing due).
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { IconButton } from "@/components/ts/r3/index.ts";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard } from "@/components/ts/w/WCard.jsx";
import { isOwed } from "@/data/derive.js";
import { useConfirmJob } from "@/data/mutations.js";
import BillDialog from "@/features/bill/web/BillDialog.jsx";
import { PayFigure } from "@/features/job/PayFigure.tsx";
import { ReceivedBlock } from "@/features/job/ReceivedBlock.tsx";
import AssignControl from "@/features/job/web/AssignControl.jsx";
import DeleteJob from "@/features/job/web/DeleteJob.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";

const ROW = { display: "flex", alignItems: "center", gap: "8px" };

/** ActionsCard({ detail }): nothing is drawn when the person has no action on this job. */
export default function ActionsCard({ detail }) {
  const t = useT();
  const { me } = useSession();
  const voice = useVoice();
  const navigate = useNavigate();
  const confirm = useConfirmJob();
  const [dialog, setDialog] = useState(null);
  const { job } = detail;
  const role = me?.user?.role;
  const solo = me?.shop?.kind === "solo";
  const owner = role === "manager" || solo;
  if (!owner) return null;
  const total = Number(job.total) || 0;
  const due = Number(job.due_amount) || 0;
  const canConfirm = !solo && role === "manager" && job.confirm?.state === "awaiting";
  const canSend = total > 0;
  const canRemind = due > 0;
  const canMarkPaid = isOwed(job);
  const canRemove = !job.confirmed;
  const canAssign = !solo && role === "manager" && job.status !== "completed";
  return (
    <WCard gap="14px" data-part="actions">
      <PayFigure job={job} />
      <ReceivedBlock jobId={job.id} due={due} total={total} canMark={canMarkPaid} />
      {canSend || job.customer_id ? (
        <div style={ROW}>
          {canSend ? (
            <IconButton
              icon="send"
              aria-label={t("r3.job.send")}
              onClick={() => setDialog("bill")}
            />
          ) : null}
          {canRemind ? (
            <IconButton
              icon="bell"
              aria-label={t("r3.job.remind")}
              onClick={() => setDialog("remind")}
            />
          ) : null}
          {job.customer_id ? (
            <IconButton
              icon="file-text"
              aria-label={t("r3.job.openBill")}
              onClick={() => navigate(`/customers/${job.customer_id}?job=${job.id}`)}
            />
          ) : null}
        </div>
      ) : null}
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
      {canAssign ? <AssignControl job={job} /> : null}
      {canRemove ? <DeleteJob job={job} onDeleted={() => navigate("/jobs")} /> : null}
      <BillDialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        jobId={job.id}
        kind={dialog ?? "bill"}
      />
    </WCard>
  );
}
