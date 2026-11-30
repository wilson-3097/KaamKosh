// /jobs for a team (technician or manager) on the phone: "Job cards" with its tabs, the search box,
// the Filter button and sheet, one chip per active filter, the jobs by day (or one flat list for an
// amount sort), and "No jobs match" (en-gap-jobs-filtered, en-gap-filter-sheet, en-gap-sort-flat,
// en-gap-filter-empty, en-gap-tech-jobs, en-gap-tech-filter). A technician never sees money.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { PageTitle22 } from "@/components/ts/m/MTitles.jsx";
import { clearFilters, isNarrowed, withFilter } from "@/data/jobFilters.js";
import { useJobs } from "@/data/queries.js";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import ExportButton from "./ExportButton.jsx";
import { ChipRow, FilterSheet, NoMatch, SearchBar, useJobFilters } from "./filterParts.jsx";
import { DayHeading, TabRow, TeamJobCard, TechNote } from "./teamParts.jsx";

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

// Undrawn states (ARCHITECTURE 10.18): still blocks, a failure line with Retry, one muted line.
const BLOCK = { height: "120px", borderRadius: "8px", background: "var(--surface-subtle)" };
const FAILED = { display: "flex", flexDirection: "column", gap: "12px" };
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
      <MErrorLine icon={offline ? "wifi-off" : "triangle-alert"}>
        {offline ? t("err.network") : t("err.notLoaded")}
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

/**
 * Raju's and Salim's list, and Meena's "Job cards": every job of the shop, by day, narrowed by
 * the tab, the search words and the filters that live in the page's URL.
 */
export default function MobileShopJobs() {
  const t = useT();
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

  // A technician opens on their own work, as on the web. Replacing, so Back does not return to an empty list.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !technician) return;
    opened.current = true;
    if (!isNarrowed(filters)) {
      set(withFilter(filters, { assignee: "me" }), { replace: true });
    }
  }, [technician, filters, set]);

  const mineTab = technician && filters.assignee === "me" && !filters.tab;
  const tabs = [
    technician && {
      id: "mine",
      label: t("gap.jm.tab.mine"),
      count: counts?.mine,
      on: mineTab,
      onClick: () => set(withFilter({ ...filters, tab: undefined }, { assignee: "me" })),
    },
    {
      id: "all",
      label: t("gap.jm.tab.all"),
      count: counts?.all,
      on: !filters.tab && !mineTab,
      onClick: () =>
        set(
          withFilter(
            { ...filters, tab: undefined },
            technician && filters.assignee === "me" ? { assignee: null } : {},
          ),
        ),
    },
    !technician && {
      id: "awaiting_ok",
      label: t("w.board.awaitingOk"),
      count: counts?.awaiting_ok,
      on: filters.tab === "awaiting_ok",
      onClick: () => set({ ...filters, tab: "awaiting_ok" }),
    },
    !technician && {
      id: "pending",
      label: t("gap.jm.tab.pending"),
      count: counts?.pending,
      on: filters.tab === "pending",
      onClick: () => set({ ...filters, tab: "pending" }),
    },
    {
      id: "this_week",
      label: t("gap.jm.tab.week"),
      count: counts?.this_week,
      on: filters.tab === "this_week",
      onClick: () => set({ ...filters, tab: "this_week" }),
    },
  ].filter(Boolean);

  const clearRows = () => set(clearFilters(filters));
  const clearAll = () => set({});
  const narrowed = isNarrowed(filters);
  const shown = data ? data.shown : null;

  let content;
  if (data && data.jobs.length === 0) {
    content = narrowed ? (
      <NoMatch onClear={clearAll} />
    ) : (
      <p style={EMPTY}>{t("m.shop.jobs.empty")}</p>
    );
  } else if (data) {
    content = (
      <>
        <Groups data={data} money={!technician} now={new Date()} />
        {technician ? <TechNote>{t("gap.jm.techNote")}</TechNote> : null}
      </>
    );
  } else if (query.isError) {
    content = <LoadFailed error={query.error} onRetry={() => query.refetch()} />;
  } else {
    content = <Loading />;
  }

  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="jobs" />}>
      <div style={TITLE_ROW}>
        <PageTitle22>{t("nav.jobCards")}</PageTitle22>
        <ExportButton filters={filters} role={role} />
      </div>
      <TabRow tabs={tabs} />
      <SearchBar
        filters={filters}
        onOpen={() => setSheet(true)}
        onSearch={(q) => set({ ...filters, q }, { replace: true })}
      />
      <ChipRow
        filters={filters}
        role={role}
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
