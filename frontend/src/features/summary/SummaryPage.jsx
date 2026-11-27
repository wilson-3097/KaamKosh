import { useQuery } from "@tanstack/react-query";
import { api } from "@/api";
import VoiceDock from "@/features/voice/VoiceDock.jsx";
import { AppShell, useIsWide } from "@/layouts/index.jsx";
import { useSession } from "@/session/index.jsx";
import ManagerSummary from "./ManagerSummary.jsx";
import { NotLoaded, SummarySkeleton } from "./parts.jsx";
import SoloSummary from "./SoloSummary.jsx";

/**
 * Summary: counts and the OK for a manager (H1, W14), money for a solo worker (H4, W15).
 * Which one is drawn follows the `kind` of the answer. The page scrolls above the voice bar.
 */
export default function SummaryPage() {
  const wide = useIsWide();
  const { me } = useSession();
  const query = useQuery({ queryKey: ["summary"], queryFn: () => api.summary() });
  const summary = query.data;

  let body;
  if (summary) {
    body =
      summary.kind === "solo" ? (
        <SoloSummary summary={summary} wide={wide} />
      ) : (
        <ManagerSummary summary={summary} wide={wide} />
      );
  } else if (query.isError) {
    body = <NotLoaded wide={wide} busy={query.isFetching} onRetry={() => query.refetch()} />;
  } else {
    body = <SummarySkeleton wide={wide} solo={me?.user?.role === "solo"} />;
  }

  if (wide) {
    return (
      <AppShell section="summary">
        <div className="flex min-h-0 flex-1 justify-center px-8 pt-8">
          <div className="flex min-h-0 min-w-0 flex-[0_1_1064px] flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto pb-6">{body}</div>
            <div className="w-[480px] max-w-full flex-none">
              <VoiceDock screen="jobs" />
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell section="summary" footer={<VoiceDock screen="jobs" />}>
      <div className="px-4 pb-4">{body}</div>
    </AppShell>
  );
}
