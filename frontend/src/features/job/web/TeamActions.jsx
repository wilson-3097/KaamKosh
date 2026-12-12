// What only a team's manager has on the job rail: the OK (Confirm job) and Assign. A solo worker and a technician get nothing.
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard } from "@/components/ts/w/WCard.jsx";
import { useConfirmJob } from "@/data/mutations.js";
import AssignControl from "@/features/job/web/AssignControl.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";

/** TeamActions({ job }): nothing is drawn when the person has neither action. */
export default function TeamActions({ job }) {
  const t = useT();
  const { me } = useSession();
  const voice = useVoice();
  const confirm = useConfirmJob();
  const manager = me?.user?.role === "manager" && me?.shop?.kind !== "solo";
  const canConfirm = manager && job.confirm?.state === "awaiting";
  const canAssign = manager && job.status !== "completed";
  if (!canConfirm && !canAssign) return null;
  return (
    <WCard gap="14px" data-part="team-actions">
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
    </WCard>
  );
}
