import { useQuery } from "@tanstack/react-query";
import { RotateCw, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "@/api";
import { Button, ListSkeleton } from "@/components/kk";
import JobPanel from "@/features/job/JobPanel.jsx";
import VoiceDock from "@/features/voice/VoiceDock.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { AppShell, useIsWide } from "@/layouts/index.jsx";
import { useSession } from "@/session/index.jsx";
import JobList from "./JobList.jsx";

const REFRESH_MS = 5000;

/** Nothing saved yet (canvas F3): two centred lines, no picture. */
function Empty() {
  const t = useT();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-8 text-center">
      <h2 className="m-0 text-heading font-semibold">{t("jobs.emptyTitle")}</h2>
      <p className="m-0 text-body text-ink-2">{t("jobs.emptyLine")}</p>
    </div>
  );
}

/** The list could not be read: the network line and Retry. */
function Failed({ onRetry }) {
  const t = useT();
  return (
    <div
      role="alert"
      className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center"
    >
      <p className="m-0 flex items-center gap-2 text-body">
        <WifiOff aria-hidden="true" size={22} className="flex-none text-late" />
        {t("reply.network")}
      </p>
      <Button variant="outline" icon={RotateCw} onClick={onRetry}>
        {t("action.retry")}
      </Button>
    </div>
  );
}

/**
 * Jobs. On the phone: the list, with the Type and Speak bar pinned under it; a row opens the job
 * page. On the web: the list column (480) with the text box at its foot and the open job (560)
 * beside it; a row selects in place, and with no job in the address the first one is open. The
 * open job stays open until another is chosen: a refreshed or re-sorted list never swaps it.
 */
export default function JobsPage() {
  const wide = useIsWide();
  const params = useParams();
  const navigate = useNavigate();
  const { me } = useSession();
  const { highlightJobId } = useVoice();
  const [popupHost, setPopupHost] = useState(null);
  const [pinned, setPinned] = useState(null);
  // The save this page was opened with is old news: only a later one moves the selection.
  const followed = useRef(highlightJobId);

  const solo = me?.shop?.kind === "solo";
  const refresh = (me?.features ?? []).includes("refresh");
  const query = useQuery({
    queryKey: ["jobs"],
    queryFn: () => api.jobs(),
    refetchInterval: refresh ? REFRESH_MS : false,
  });
  const jobs = query.data?.jobs ?? [];

  // On the web the job just saved opens beside the list (canvas W9).
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new save moves the selection
  useEffect(() => {
    if (followed.current === highlightJobId) return;
    followed.current = highlightJobId;
    if (!wide || !highlightJobId) return;
    if (String(highlightJobId) !== params.id)
      navigate(`/jobs/${highlightJobId}`, { replace: true });
  }, [wide, highlightJobId]);

  const wanted = params.id === undefined ? null : Number(params.id);
  const selected = wide
    ? (jobs.find((job) => job.id === wanted) ??
      jobs.find((job) => job.id === pinned) ??
      jobs[0] ??
      null)
    : null;
  // Remember the job that is open, so the 5 s refresh cannot put another in its place.
  if (selected && selected.id !== pinned) setPinned(selected.id);

  let content;
  if (query.isPending) {
    content = <ListSkeleton className={wide ? undefined : "mt-4"} />;
  } else if (query.isError && jobs.length === 0) {
    content = <Failed onRetry={() => query.refetch()} />;
  } else if (jobs.length === 0) {
    content = <Empty />;
  } else {
    content = (
      <JobList
        jobs={jobs}
        solo={solo}
        wide={wide}
        selectedId={selected?.id ?? null}
        savedId={highlightJobId ?? null}
      />
    );
  }

  if (!wide) {
    return (
      <AppShell section="jobs" footer={<VoiceDock screen="jobs" />}>
        <div className="flex min-h-full flex-col px-4 pb-4">{content}</div>
      </AppShell>
    );
  }

  return (
    <AppShell section="jobs">
      <div className="flex min-h-0 flex-1 justify-center gap-6 px-8 pt-6">
        <div className="relative flex min-h-0 min-w-0 flex-[0_1_480px] flex-col">
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{content}</div>
          <VoiceDock screen="jobs" />
          <div ref={setPopupHost} data-part="popup-host" />
        </div>
        <div className="min-h-0 min-w-0 flex-[0_1_560px] overflow-y-auto pb-6">
          {selected ? (
            <JobPanel key={selected.id} jobId={selected.id} popupHost={popupHost} />
          ) : null}
        </div>
      </div>
    </AppShell>
  );
}
