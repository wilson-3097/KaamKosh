// The manager's Assign control on a job that is not finished: who has it now, a picker of the shop's technicians
// (with "No one" to unassign) and Save. The server refuses a completed job; its words show under the picker.
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/api";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useJobWrite } from "@/features/job/web/useJobWrite.js";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";

const SELECT = {
  minHeight: "40px",
  padding: "8px 12px",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  background: "var(--surface)",
  fontFamily: "inherit",
  fontSize: "14px",
  color: "var(--ink)",
};

/** AssignControl({ job }): nothing for anyone but a manager, or for a completed job. */
export default function AssignControl({ job }) {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession();
  const write = useJobWrite();
  const manager = me?.user?.role === "manager" && me?.shop?.kind !== "solo";
  const open = manager && job.status !== "completed";
  const techs = useQuery({
    queryKey: ["technicians"],
    queryFn: () => api.teamTechnicians(),
    enabled: open,
  });
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  if (!open) return null;
  const list = techs.data ?? [];
  const current = list.find((tech) => job.assignee && tech.name === job.assignee);
  const value = pick ?? String(current?.id ?? "");

  async function save() {
    setBusy(true);
    setProblem(null);
    try {
      await write(() => api.assignJob(job.id, value === "" ? null : Number(value)));
      setPick(null);
    } catch (error) {
      setProblem(error.message);
    }
    setBusy(false);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }} data-part="assign">
      <span style={{ fontSize: "14px", fontWeight: "500" }}>
        {job.assignee
          ? t("bw.assignedTo", { name: pickField(lang, job, "assignee") })
          : t("bw.unassigned")}
      </span>
      <label
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "4px",
          fontSize: "13px",
          color: "var(--ink-muted)",
        }}
      >
        {t("bw.assign")}
        <select value={value} onChange={(event) => setPick(event.target.value)} style={SELECT}>
          <option value="">{t("bw.assignNone")}</option>
          {list.map((tech) => (
            <option key={tech.id} value={tech.id}>
              {`${pickField(lang, tech, "name")} (${t("bw.assignOpen", { n: tech.open })})`}
            </option>
          ))}
        </select>
      </label>
      <WButton
        variant="secondary"
        size={32}
        busy={busy}
        disabled={pick === null || pick === String(current?.id ?? "")}
        onClick={save}
      >
        {t("gap.pw.save")}
      </WButton>
      {problem ? (
        <span role="alert" style={{ fontSize: "13px", color: "var(--danger-text)" }}>
          {problem}
        </span>
      ) : null}
    </div>
  );
}
