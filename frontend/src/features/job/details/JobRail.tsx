// The right rail of the job details: the real voice panel first (not sticky), the note, the quiet actions, the money card.
import type { ReactNode } from "react";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { useT } from "@/i18n/index.jsx";
import { jobMoney } from "./jobMoney.ts";
import { MoneyCard } from "./MoneyCard.tsx";
import { RailActions } from "./RailActions.tsx";
import type { Detail, T, Viewer } from "./types.ts";
import "./styles.js";

export interface JobRailProps {
  detail: Detail;
  viewer: Viewer;
  /** "Patil ji · Job 42 · fitted inverter" (see jobContext). */
  context: string;
  /** The plain work line, for the Bill PDF. */
  work: string;
  onDeleted: () => void;
  /** What only a team has (Confirm job, Assign). */
  extras?: ReactNode;
}

export default function JobRail({
  detail,
  viewer,
  context,
  work,
  onDeleted,
  extras,
}: JobRailProps) {
  const t = useT() as T;
  const { job } = detail;
  return (
    <aside className="jd-rail" aria-label={t("jd.rail.aside")}>
      {/* a plain wrapper: the panel is sticky inside its parent, and this parent is exactly as tall as it */}
      <div>
        <VoicePanel screen="job" jobId={job.id} context={context as unknown as null} />
      </div>
      <RailActions detail={detail} viewer={viewer} work={work} onDeleted={onDeleted} />
      {extras}
      {viewer.money ? <MoneyCard m={jobMoney(job)} /> : null}
    </aside>
  );
}
