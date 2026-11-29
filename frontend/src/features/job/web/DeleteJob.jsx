// "Delete job" with a small confirm. The server soft-deletes it; the voice panel's Undo brings it back.
// Never drawn for a technician or a confirmed job.
import { useState } from "react";
import { api } from "@/api";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useJobWrite } from "@/features/job/web/useJobWrite.js";
import { useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";

const LINK = { color: "var(--danger-text)", justifyContent: "flex-start", padding: "0 4px" };
const ALERT = { fontSize: "13px", color: "var(--danger-text)" };

/** DeleteJob({ job, onDeleted }): `onDeleted` runs once the job is gone (go to the list, close the pane). */
export default function DeleteJob({ job, onDeleted }) {
  const t = useT();
  const { me } = useSession();
  const write = useJobWrite();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const role = me?.user?.role;
  if (!(role === "manager" || me?.shop?.kind === "solo") || job.confirmed) return null;

  async function remove() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await write(() => api.removeJob(job.id));
      onDeleted?.();
    } catch (error) {
      setProblem(error.message);
      setBusy(false);
    }
  }

  if (!asking) {
    return (
      <WButton variant="ghost" icon="x" style={LINK} onClick={() => setAsking(true)}>
        {t("bw.delete")}
      </WButton>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      <span style={{ fontSize: "14px", fontWeight: "500" }}>{t("bw.deleteAsk")}</span>
      <div style={{ display: "flex", gap: "8px" }}>
        <WButton variant="primary" size={32} busy={busy} onClick={remove}>
          {t("bw.deleteYes")}
        </WButton>
        <WButton variant="secondary" size={32} onClick={() => setAsking(false)}>
          {t("bw.keep")}
        </WButton>
      </div>
      {problem ? (
        <span role="alert" style={ALERT}>
          {problem}
        </span>
      ) : null}
    </div>
  );
}
