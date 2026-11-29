// The sheet a manager picks a technician in for a job that is not finished: the team's technicians with how many open
// jobs each has, the one who has it now marked, and "Nobody" to take it back. Tapping one saves (api.assignJob) and the
// reply sheet that follows has Undo. Mount it only while it is open.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MBottomSheet } from "@/components/ts/m/MSheet.jsx";
import { SheetTitle22 } from "@/components/ts/m/MTitles.jsx";
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";
import { didChange, refresh } from "@/data/mutations.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";

const LIST = {
  display: "flex",
  flexDirection: "column",
  margin: "0",
  padding: "0",
  listStyle: "none",
};
const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  width: "100%",
  minHeight: "56px",
  padding: "0 4px",
  border: "0",
  borderTop: "1px solid var(--line)",
  background: "transparent",
  fontFamily: "inherit",
  fontSize: "17px",
  color: "var(--ink)",
  textAlign: "left",
  cursor: "pointer",
};
const NAME = { flex: "1", fontWeight: "500" };
const SUB = { fontSize: "14px", color: "var(--ink-muted)" };

/** AssignSheet({ job, onClose }): `job.assignee_id` is who has it now, when the API says. */
export default function AssignSheet({ job, onClose }) {
  const t = useT();
  const { lang } = useLang();
  const client = useQueryClient();
  const { present } = useVoice();
  const titleId = useId();
  const [refusal, setRefusal] = useState(null);
  const team = useQuery({
    queryKey: ["team", "technicians"],
    queryFn: () => api.teamTechnicians(),
  });
  const save = useMutation({
    mutationFn: (userId) => api.assignJob(job.id, userId),
    onSuccess: (response) => {
      if (response?.refused) {
        setRefusal(pickLine(lang, response.refused.text) || t("err.tryAgain"));
        return;
      }
      if (didChange(response)) refresh(client);
      onClose();
      present(response);
    },
  });
  const pick = (userId) => {
    setRefusal(null);
    if (!save.isPending) save.mutate(userId);
  };
  const technicians = team.data ?? [];
  const has = (tech) =>
    (job.assignee_id ?? null) === tech.id || (job.assignee && job.assignee === tech.name);
  return (
    <MBottomSheet open onClose={onClose} gap="14px" labelledBy={titleId}>
      <SheetTitle22 id={titleId}>{t("bm.assign.title")}</SheetTitle22>
      {team.isError ? (
        <>
          <MErrorLine icon="triangle-alert">{t("err.notLoaded")}</MErrorLine>
          <MButton variant="secondary" size="48" onClick={() => team.refetch()}>
            {t("action.retry")}
          </MButton>
        </>
      ) : team.isPending ? (
        <span role="status" style={SUB}>
          …
        </span>
      ) : technicians.length === 0 ? (
        <span style={SUB}>{t("bm.assign.none")}</span>
      ) : (
        <ul style={LIST}>
          {technicians.map((tech) => (
            <li key={tech.id}>
              <button
                type="button"
                className="kk-btn-reset"
                style={ROW}
                data-tech={tech.id}
                aria-pressed={has(tech)}
                disabled={save.isPending}
                onClick={() => pick(tech.id)}
              >
                <span style={NAME}>{pickField(lang, tech, "name")}</span>
                <span style={SUB}>{t("bm.assign.open", { n: tech.open })}</span>
                {has(tech) ? (
                  <>
                    <Icon name="check" size={20} stroke="var(--primary)" strokeWidth={2.5} />
                    <VisuallyHidden>{t("bm.assign.current")}</VisuallyHidden>
                  </>
                ) : null}
              </button>
            </li>
          ))}
          {job.assignee ? (
            <li>
              <button
                type="button"
                className="kk-btn-reset"
                style={ROW}
                data-tech="none"
                disabled={save.isPending}
                onClick={() => pick(null)}
              >
                <span style={NAME}>{t("bm.assign.unassign")}</span>
              </button>
            </li>
          ) : null}
        </ul>
      )}
      {refusal ? <MErrorLine icon="lock">{refusal}</MErrorLine> : null}
      {save.isError ? (
        <MErrorLine icon={save.error?.code === "network" ? "wifi-off" : "triangle-alert"}>
          {save.error?.code === "network" ? t("reply.network") : t("err.tryAgain")}
        </MErrorLine>
      ) : null}
      <MButton variant="secondary" size="48" icon="x" onClick={onClose}>
        {t("action.cancel")}
      </MButton>
    </MBottomSheet>
  );
}
