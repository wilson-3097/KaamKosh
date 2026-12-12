// /jobs for a solo worker on a phone: imran-jobs (the list by day) and empty-jobs (nothing saved),
// with the search box, the Filter button and sheet and the chips of the active filters (the
// shop list's, in en-gap-jobs-filtered, with the rows a solo worker has).
import { useMemo, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { EmptyHint } from "@/components/ts/m/redesign/index.ts";
import { OfflineStrip } from "@/components/ts/r3/index.ts";
import { pendingOf } from "@/data/derive.js";
import { clearFilters, isNarrowed } from "@/data/jobFilters.js";
import { useJobs } from "@/data/queries.js";
import { RowsSkeleton, rowsFor, useOnline } from "@/features/jobs/customerRows.tsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { money } from "@/lib/format.js";
import ExportButton from "./ExportButton.jsx";
import { ChipRow, FilterSheet, NoMatch, SearchBar, useJobFilters } from "./filterParts.jsx";
import GroupedList from "./GroupedList.tsx";
import { JobsTitle, JobsToolbar, useJobsView } from "./jobsView.tsx";
import { LoadFailed } from "./soloParts.jsx";
import { TabRow } from "./teamParts.jsx";

const BODY = { padding: "10px 18px 16px", gap: "10px" };
// The page title with the icon toolbar in its corner.
const TITLE_ROW = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px",
  minHeight: "48px",
  margin: "0 -10px 0 0", // the 48px buttons end 8px from the edge, as in the mockup
};

/** Jobs of a solo worker: the owed line, then one card per day, newest first. */
export default function MobileSoloJobs() {
  const t = useT();
  const [view, setView] = useJobsView();
  const online = useOnline();
  const { highlightJobId } = useVoice();
  const { filters, set, role } = useJobFilters();
  const pendingOnly = filters.tab === "pending";
  const [sheet, setSheet] = useState(false);
  const narrowed = isNarrowed(filters);
  const query = useJobs(filters);
  const everything = useJobs();
  const data = query.data;
  const jobs = data?.jobs;
  // Nothing saved at all (not "nothing matches"): the empty panel of en-empty-jobs.
  const nothingAtAll = !narrowed && jobs?.length === 0;
  const pending = pendingOf(everything.data?.jobs ?? []);
  const customers = useMemo(() => {
    const names = {};
    for (const job of everything.data?.jobs ?? []) {
      if (job.customer_id) names[job.customer_id] = job.customer;
    }
    return names;
  }, [everything.data]);

  const counts = everything.data?.counts;
  const tab = (id, label) => ({
    id,
    label,
    count: counts?.[id],
    on: id === "all" ? !filters.tab : filters.tab === id,
    onClick: () => set({ ...filters, tab: id === "all" ? undefined : id }),
  });
  const tabs = [
    tab("all", t("gap.jm.tab.all")),
    tab("pending", t("gap.jm.tab.pending")),
    tab("this_week", t("gap.jm.tab.week")),
  ];

  let content;
  if (!jobs && query.isError) {
    content = <LoadFailed error={query.error} onRetry={() => query.refetch()} />;
  } else if (!jobs || !everything.data) {
    content = <RowsSkeleton count={5} />;
  } else if (nothingAtAll) {
    content = (
      <EmptyHint
        icon={<Icon name="mic" size={22} strokeWidth={2} />}
        title={t("rd.jobs.emptyTitle")}
        hint={t("rd.jobs.emptyHint")}
        sayPhrase={t("rd.jobs.emptySay")}
      />
    );
  } else {
    // Rows come from every job, so "N jobs", Bill and Left to pay do not change with a filter or a search.
    const rows = rowsFor(everything.data.jobs, jobs, pendingOnly);
    content =
      rows.length === 0 ? (
        <NoMatch onClear={() => set({})} />
      ) : (
        <GroupedList rows={rows} money highlightId={highlightJobId ?? null} view={view} />
      );
  }

  return (
    <MobileShell
      body={BODY}
      footer={
        <VoiceDock
          screen="jobs"
          hint={t("voice.hint.jobs")}
          hints={nothingAtAll ? "first_run" : undefined}
        />
      }
    >
      {online ? null : <OfflineStrip text={t("r3.jobs.offlineSaved")} />}
      <div style={TITLE_ROW}>
        <JobsTitle>{t("nav.jobs")}</JobsTitle>
        <JobsToolbar
          view={view}
          onChange={setView}
          showView={!nothingAtAll}
          speakText={
            pending.count > 0 && !nothingAtAll
              ? t("rd.jobs.summary", { n: pending.count, amount: money(pending.total) })
              : undefined
          }
        >
          <ExportButton filters={filters} role={role} />
        </JobsToolbar>
      </div>
      {nothingAtAll ? null : (
        <>
          <SearchBar
            filters={filters}
            onOpen={() => setSheet(true)}
            onSearch={(q) => set({ ...filters, q }, { replace: true })}
          />
          <TabRow tabs={tabs} />
          <ChipRow
            filters={filters}
            role={role}
            shown={data ? data.shown : null}
            names={customers}
            onChange={(next) => set(next)}
            onClear={() => set(clearFilters(filters))}
            showClear={!(jobs && jobs.length === 0)}
          />
        </>
      )}
      {content}
      <FilterSheet
        open={sheet}
        onClose={() => setSheet(false)}
        filters={filters}
        role={role}
        people={[]}
        onApply={(next) => set(next)}
      />
    </MobileShell>
  );
}
