// /jobs for a solo worker on a phone: imran-jobs (the list by day) and empty-jobs (nothing saved),
// with the search box, the Filter button and sheet and the chips of the active filters (the
// shop list's, in en-gap-jobs-filtered, with the rows a solo worker has).
import { Fragment, useMemo, useState } from "react";
import { MPendingBanner } from "@/components/ts/m/MPending.jsx";
import { PageTitle22 } from "@/components/ts/m/MTitles.jsx";
import { pendingOf, soloDays } from "@/data/derive.js";
import { clearFilters, isNarrowed } from "@/data/jobFilters.js";
import { useJobs } from "@/data/queries.js";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { dayHeader } from "@/lib/format.js";
import ExportButton from "./ExportButton.jsx";
import { ChipRow, FilterSheet, NoMatch, SearchBar, useJobFilters } from "./filterParts.jsx";
import { DayCard, EmptyStatePanel, JobRow, LoadFailed, LoadingBlocks } from "./soloParts.jsx";

const BODY = { padding: "12px 16px 16px", gap: "12px" };
// The page title with the Export icon in its corner.
const TITLE_ROW = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px",
  minHeight: "44px",
};

/** Jobs of a solo worker: pending money, then one card per day, newest first. */
export default function MobileSoloJobs() {
  const t = useT();
  const { lang } = useLang();
  const { highlightJobId } = useVoice();
  const { filters, set, role } = useJobFilters();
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
  const now = new Date();

  let content;
  if (!jobs && query.isError) {
    content = <LoadFailed error={query.error} onRetry={() => query.refetch()} />;
  } else if (!jobs) {
    content = <LoadingBlocks />;
  } else if (nothingAtAll) {
    content = <EmptyStatePanel />;
  } else if (jobs.length === 0) {
    content = <NoMatch onClear={() => set({})} />;
  } else if (!narrowed) {
    content = soloDays(jobs).map((day) => (
      <DayCard key={day.day} label={dayHeader(lang, day.day, now)}>
        {day.jobs.map((job, index) => (
          <JobRow key={job.id} job={job} first={index === 0} saved={job.id === highlightJobId} />
        ))}
      </DayCard>
    ));
  } else {
    const byId = new Map(jobs.map((job) => [job.id, job]));
    content = data.groups.map((group) => (
      <Fragment key={group.day || "flat"}>
        <DayCard label={data.flat ? null : pickLine(lang, group.label)}>
          {group.ids
            .map((id) => byId.get(id))
            .filter(Boolean)
            .map((job, index) => (
              <JobRow
                key={job.id}
                job={job}
                first={index === 0}
                saved={job.id === highlightJobId}
              />
            ))}
        </DayCard>
      </Fragment>
    ));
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
      <div style={TITLE_ROW}>
        <PageTitle22>{t("nav.jobs")}</PageTitle22>
        <ExportButton filters={filters} role={role} />
      </div>
      {nothingAtAll ? null : (
        <>
          <SearchBar
            filters={filters}
            onOpen={() => setSheet(true)}
            onSearch={(q) => set({ ...filters, q }, { replace: true })}
          />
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
      {!narrowed && pending.count > 0 && jobs && jobs.length > 0 ? (
        <MPendingBanner
          to="/pending"
          label={t("m.solo.pendingMoney")}
          amount={pending.total}
          jobs={pending.count}
        />
      ) : null}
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
