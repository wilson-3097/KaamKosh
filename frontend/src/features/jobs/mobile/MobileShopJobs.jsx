// /jobs for a team (technician or manager) on the phone: the shop's open job cards (raju-jobs).
import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MJobCard } from "@/components/ts/m/MJobCard.jsx";
import { ListTitle22 } from "@/components/ts/m/MTitles.jsx";
import { filterShop } from "@/data/derive.js";
import { useJobs } from "@/data/queries.js";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";

const BODY = { padding: "20px", gap: "12px" };

// Undrawn states (ARCHITECTURE 10.18): still blocks, a failure line with Retry, one muted line.
const BLOCK = { height: "120px", borderRadius: "8px", background: "var(--surface-subtle)" };
const FAILED = { display: "flex", flexDirection: "column", gap: "12px" };
const FAILED_LINE = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--danger-text)",
  fontSize: "16px",
  fontWeight: "500",
};
const EMPTY = { margin: "0", fontSize: "16px", color: "var(--ink-muted)" };

function Loading() {
  return (
    <div
      role="status"
      aria-busy="true"
      style={{ display: "flex", flexDirection: "column", gap: "12px" }}
    >
      <div style={BLOCK} />
      <div style={BLOCK} />
      <div style={BLOCK} />
    </div>
  );
}

function LoadFailed({ error, onRetry }) {
  const t = useT();
  const offline = error?.code === "network";
  return (
    <div style={FAILED}>
      <div role="alert" style={FAILED_LINE}>
        <Icon name={offline ? "wifi-off" : "triangle-alert"} size={18} strokeWidth={1.75} />
        {offline ? t("err.network") : t("err.notLoaded")}
      </div>
      <MButton variant="secondary" size="48" onClick={onRetry}>
        {t("action.retry")}
      </MButton>
    </div>
  );
}

/**
 * Raju's and Salim's list, and Meena's "Job cards" (raju-jobs): the open jobs of the whole shop
 * in the order the API sends, each a card that opens the job.
 */
export default function MobileShopJobs() {
  const t = useT();
  const query = useJobs();
  const jobs = query.data ? filterShop(query.data.jobs, "open") : null;

  let content;
  if (jobs) {
    content =
      jobs.length === 0 ? (
        <p style={EMPTY}>{t("m.shop.jobs.empty")}</p>
      ) : (
        jobs.map((job) => <MJobCard key={job.id} job={job} />)
      );
  } else if (query.isError) {
    content = <LoadFailed error={query.error} onRetry={() => query.refetch()} />;
  } else {
    content = <Loading />;
  }

  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="jobs" />}>
      <ListTitle22 count={jobs ? jobs.length : null}>{t("m.shop.jobs.title")}</ListTitle22>
      {content}
    </MobileShell>
  );
}
