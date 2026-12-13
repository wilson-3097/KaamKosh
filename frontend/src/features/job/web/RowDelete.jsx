// A job row's own delete: a small x, then "Yes, delete" / "Keep" in the same cell. The server soft-deletes the job and
// the voice panel shows the reply with its Undo. Only the owner of a solo shop and a manager may delete (as DeleteJob).
import { useState } from "react";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useJobWrite } from "@/features/job/web/useJobWrite.js";
import { useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";

const ICON_BUTTON = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "32px",
  height: "32px",
  borderRadius: "8px",
  border: "none",
  background: "transparent",
  color: "var(--ink-muted)",
  cursor: "pointer",
};
const ASK = {
  display: "flex",
  gap: "6px",
  justifyContent: "flex-end",
  alignItems: "center",
  whiteSpace: "nowrap",
};
const ALERT = { fontSize: "12px", color: "var(--danger-text)" };

/** True when this person may delete jobs here. */
export function useCanDelete() {
  const { me } = useSession();
  return me?.user?.role === "manager" || me?.shop?.kind === "solo";
}

/** RowDelete({ job }): nothing for a confirmed job. */
export default function RowDelete({ job }) {
  const t = useT();
  const write = useJobWrite();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  if (job.confirmed) return null;

  async function remove() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await write(() => api.removeJob(job.id));
    } catch (error) {
      setProblem(error.message);
      setBusy(false);
    }
  }

  if (!asking) {
    return (
      <button
        type="button"
        aria-label={`${t("bw.delete")}: ${job.customer ?? job.id}`}
        title={t("bw.delete")}
        className="kk-row-del"
        style={ICON_BUTTON}
        onClick={() => setAsking(true)}
      >
        <Icon name="x" size={16} />
      </button>
    );
  }
  return (
    <div>
      <div style={ASK}>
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
