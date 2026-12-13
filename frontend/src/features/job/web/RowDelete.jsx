// A job row's own delete: a small x; a first click turns it into a small red "Delete" in the same place, a second
// click deletes. It goes back to the x by itself after a few seconds. No dialog before and none after: the row just
// leaves, and Undo (the key, the voice panel, or saying "undo") still brings it back. Only the owner of a solo shop and
// a manager may delete (as DeleteJob).
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { refresh } from "@/data/mutations.js";
import { failedWords } from "@/features/jobs/web/soloTable.jsx";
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
const SURE = {
  ...ICON_BUTTON,
  width: "auto",
  padding: "0 10px",
  gap: "4px",
  background: "var(--danger-soft, #fde8e6)",
  color: "var(--danger-text)",
  font: "inherit",
  fontSize: "13px",
  fontWeight: 600,
  whiteSpace: "nowrap",
};
const SURE_MS = 3000;
const ALERT = { display: "block", fontSize: "12px", color: "var(--danger-text)" };

/** True when this person may delete jobs here. */
export function useCanDelete() {
  const { me } = useSession();
  return me?.user?.role === "manager" || me?.shop?.kind === "solo";
}

/** RowDelete({ job }): nothing for a confirmed job. */
export default function RowDelete({ job }) {
  const t = useT();
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  useEffect(() => {
    if (!asking || busy) return undefined;
    const timer = setTimeout(() => setAsking(false), SURE_MS);
    return () => clearTimeout(timer);
  }, [asking, busy]);
  if (job.confirmed) return null;

  async function remove() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const response = await api.removeJob(job.id);
      if (response?.refused) throw new Error("refused");
      refresh(client);
    } catch (error) {
      setProblem(failedWords(error, t));
      setBusy(false);
      setAsking(false);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label={`${t("bw.delete")}: ${job.customer ?? job.id}`}
        title={t("bw.delete")}
        className="kk-row-del"
        style={asking ? SURE : ICON_BUTTON}
        disabled={busy}
        aria-busy={busy}
        onClick={() => (asking ? remove() : setAsking(true))}
        onBlur={() => setAsking(false)}
      >
        <Icon name="x" size={16} />
        {asking ? t("bw.delete") : null}
      </button>
      {problem ? (
        <span role="alert" style={ALERT}>
          {problem}
        </span>
      ) : null}
    </>
  );
}
