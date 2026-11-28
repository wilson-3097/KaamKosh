import { Navigate, useParams } from "react-router-dom";
import { BackButton } from "@/components/kk";
import VoiceDock from "@/features/voice/VoiceDock.jsx";
import JobPanel from "./JobPanel.jsx";

/**
 * The job page on the phone (canvas B7, C3): a pushed page with a back button to Jobs, the job,
 * and the Type and Speak bar speaking about this job. Tapping the name opens the name field over
 * the bar (G7). On the web the same job sits beside the list instead (JobsPage).
 */
export default function JobPage() {
  const { id } = useParams();
  const jobId = Number(id);
  if (!Number.isInteger(jobId) || jobId <= 0) return <Navigate to="/jobs" replace />;
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-paper pt-safe text-body text-ink">
      <header className="flex flex-none items-center px-5 pt-4">
        <BackButton to="/jobs" />
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-6">
        <JobPanel key={jobId} jobId={jobId} />
      </main>
      <div className="flex-none">
        <VoiceDock screen="job" jobId={jobId} />
      </div>
    </div>
  );
}
