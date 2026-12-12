// /jobs for a team (technician or manager) on the phone: "Job cards" with its tabs, the search box,
// the Filter button and sheet, one chip per active filter, the jobs by day (or one flat list for an
// amount sort), and "No jobs match" (en-gap-jobs-filtered, en-gap-filter-sheet, en-gap-sort-flat,
// en-gap-filter-empty, en-gap-tech-jobs, en-gap-tech-filter). A technician never sees money.
import { Fragment, useMemo, useState } from "react";
import { loadFailedKey } from "@/api/errors.js";
import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { EmptyHint } from "@/components/ts/m/redesign/index.ts";
import { clearFilters, isNarrowed } from "@/data/jobFilters.js";
import { useJobs } from "@/data/queries.js";
import { rowsFor } from "@/features/jobs/customerRows.tsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import ExportButton from "./ExportButton.jsx";
import { ChipRow, FilterSheet, NoMatch, SearchBar, useJobFilters } from "./filterParts.jsx";
import GroupedList from "./GroupedList.tsx";
import { JobsTitle, JobsToolbar, useJobsView } from "./jobsView.tsx";
import { DayHeading, TabRow, TeamJobCard } from "./teamParts.jsx";

const BODY = { padding: "10px 18px 16px", gap: "10px" };
// The page title with the Export icon in its corner.
const TITLE_ROW = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px",
  minHeight: "48px",
  margin: "0 -10px 0 0", // the 48px buttons end 8px from the edge, as in the mockup
};

// Undrawn states (ARCHITECTURE 10.18): still blocks, a failure line with Retry, one muted line.
const BLOCK = { height: "120px", borderRadius: "8px", background: "var(--surface-subtle)" };
const FAILED = { display: "flex", flexDirection: "column", gap: "12px" };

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
      <MErrorLine icon={offline ? "wifi-off" : "triangle-alert"}>
        {t(loadFailedKey(error))}
      </MErrorLine>
      <MButton variant="secondary" size="48" onClick={onRetry}>
        {t("action.retry")}
      </MButton>
    </div>
  );
}

/** The rows of the list in the groups the API made; `flat` has one group and no heading. */
function Groups({ data, money, now }) {
  const { lang } = useLang();
  const byId = new Map(data.jobs.map((job) => [job.id, job]));
  return data.groups.map((group) => (
    <Fragment key={group.day || "flat"}>
      {data.flat ? null : <DayHeading>{pickLine(lang, group.label)}</DayHeading>}
      {group.ids
        .map((id) => byId.get(id))
        .filter(Boolean)
        .map((job) => (
          <TeamJobCard key={job.id} job={job} money={money} flat={data.flat} now={now} />
        ))}
    </Fragment>
  ));
}

/** The jobs in the order the API grouped them (by day, newest first), for the customer rows to keep. */
function orderOf(data) {
  const byId = new Map(data.jobs.map((job) => [job.id, job]));
  return data.groups.flatMap((group) => group.ids.map((id) => byId.get(id)).filter(Boolean));
}

/**
 * Raju's and Salim's list, and Meena's "Job cards": every job of the shop, by day, narrowed by
 * the tab, the search words and the filters that live in the page's URL.
 */
export default function MobileShopJobs() {
  const t = useT();
  const [view, setView] = useJobsView();
  const { filters, set, role } = useJobFilters();
  const technician = role === "technician";
  const [sheet, setSheet] = useState(false);
  const query = useJobs(filters);
  // The unfiltered list gives the names to give jobs to and to name a customer chip.
  const everything = useJobs();
  const data = query.data;
  const counts = data?.counts;

  const people = useMemo(() => {
    const names = new Set();
    for (const job of everything.data?.jobs ?? []) if (job.assignee) names.add(job.assignee);
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [everything.data]);
  const customers = useMemo(() => {
    const names = {};
    for (const job of everything.data?.jobs ?? []) {
      if (job.customer_id) names[job.customer_id] = job.customer;
    }
    return names;
  }, [everything.data]);

  const tab = (id, label) => ({
    id,
    label,
    count: counts?.[id],
    on: filters.tab === id,
    onClick: () => set({ ...filters, tab: id }),
  });
  // A technician sees Open, Finished and All; a manager All first, then the money and approval tabs.
  const tabs = technician
    ? [
        tab("open", t("w.shop.tab.open")),
        tab("finished", t("w.shop.tab.finished")),
        { ...tab("all", t("gap.jm.tab.all")), on: !filters.tab },
      ]
    : [
        { ...tab("all", t("gap.jm.tab.all")), on: !filters.tab },
        tab("awaiting_ok", t("w.board.awaitingOk")),
        tab("pending", t("gap.jm.tab.pending")),
        tab("this_week", t("gap.jm.tab.week")),
      ];

  const clearRows = () => set(clearFilters(filters));
  const clearAll = () => set({});
  const narrowed = isNarrowed(filters);
  const shown = data ? data.shown : null;

  let content;
  if (data && data.jobs.length === 0) {
    content = narrowed ? (
      <NoMatch onClear={clearAll} />
    ) : (
      <EmptyHint
        icon={<Icon name="package" size={22} strokeWidth={2} />}
        title={t("rd.jobs.shopEmpty")}
      />
    );
  } else if (data) {
    content = data.flat ? (
      <Groups data={data} money={!technician} now={new Date()} />
    ) : (
      <GroupedList
        rows={rowsFor(everything.data?.jobs ?? data.jobs, orderOf(data), false, true)}
        money={!technician}
        customerLinks={!technician}
        view={view}
      />
    );
  } else if (query.isError) {
    content = <LoadFailed error={query.error} onRetry={() => query.refetch()} />;
  } else {
    content = <Loading />;
  }

  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="jobs" />}>
      <div style={TITLE_ROW}>
        <JobsTitle>{t("nav.jobCards")}</JobsTitle>
        <JobsToolbar view={view} onChange={setView} showView={Boolean(data && !data.flat)}>
          <ExportButton filters={filters} role={role} />
        </JobsToolbar>
      </div>
      <SearchBar
        filters={filters}
        onOpen={() => setSheet(true)}
        onSearch={(q) => set({ ...filters, q }, { replace: true })}
      />
      <TabRow tabs={tabs} />
      <ChipRow
        filters={filters}
        shown={shown}
        names={customers}
        onChange={(next) => set(next)}
        onClear={clearRows}
        showClear={!(data && data.jobs.length === 0)}
      />
      {content}
      <FilterSheet
        open={sheet}
        onClose={() => setSheet(false)}
        filters={filters}
        role={role}
        people={people}
        onApply={(next) => set(next)}
      />
    </MobileShell>
  );
}
