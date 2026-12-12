// One job as the redesign draws it, shared by the customer page and /jobs/:id: the cards (and Details) in the middle cell,
// the voice panel with Changes under it in the right cell. Fragment: the page supplies the grid (`cj-grid`).
import type { ReactNode } from "react";
import { jobContext } from "@/features/job/details/index.ts";
import type { Detail, T, Viewer } from "@/features/job/details/types.ts";
import { FailedLine, LoadingBlock } from "@/features/jobs/web/soloTable.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import ChangesTimeline from "./ChangesTimeline.tsx";
import JobCards from "./JobCards.tsx";
import JobDetailsCard from "./JobDetailsCard.tsx";
import "./cardsCss.js";
import "../list/styles.js";

export interface JobPaneProps {
  jobId: number;
  /** The loaded job; while it is missing the pane shows the loading block, or `error` with Retry. */
  detail?: Detail;
  error?: unknown;
  onRetry?: () => void;
  viewer: Viewer;
  phone?: string | null;
  /** Above the header: back link, pill or customer header. */
  head?: ReactNode;
  /** After Details in the middle: what only a team has (cost requests, earlier visits). */
  extras?: ReactNode;
  /** Right column, between the voice panel and Changes (Confirm job, Assign). */
  side?: ReactNode;
  onDeleted: () => void;
}

export default function JobPane({
  jobId,
  detail,
  error,
  onRetry,
  viewer,
  phone = null,
  head,
  extras,
  side,
  onDeleted,
}: JobPaneProps) {
  const t = useT() as T;
  const { lang } = useLang();
  // a plain wrapper: the panel is sticky inside its parent, and this parent is exactly as tall as it
  const panel = (context: string | null) => (
    <div>
      <VoicePanel
        screen="job"
        jobId={jobId as unknown as null}
        context={context as unknown as null}
      />
    </div>
  );
  if (!detail) {
    return (
      <>
        <div className="cj-mid">
          {head}
          {error ? <FailedLine error={error} onRetry={onRetry} /> : <LoadingBlock height={360} />}
        </div>
        <aside className="wa-side">{panel(null)}</aside>
      </>
    );
  }
  return (
    <>
      <div className="cj-mid">
        <JobCards
          detail={detail}
          viewer={viewer}
          phone={phone}
          head={head}
          onDeleted={onDeleted}
          extras={
            <>
              <JobDetailsCard detail={detail} viewer={viewer} />
              {extras}
            </>
          }
        />
      </div>
      <aside className="wa-side" aria-label={t("jd.rail.aside")}>
        {panel(jobContext(detail, t, lang))}
        {side}
        <ChangesTimeline detail={detail} />
      </aside>
    </>
  );
}
