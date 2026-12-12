// /jobs for a team shop on the web (en-web-raju-jobs, en-web-salim-history, en-web-meena-board,
// en-web-meena-late). A technician gets the table with tabs (?filter=) and search (?q=), the
// "With you" card, and, while a history answer is open, the tinted row and the Earlier visits
// card. A manager gets a Table / Board control (?view=, the board by default); the board has the
// search, the table the tabs and the Team today card.
import { useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { WButton } from "@/components/ts/w/WButton.jsx";
import {
  WFilterPill,
  WPillRow,
  WSearchField,
  WSegmented,
  WToolbar,
} from "@/components/ts/w/WFilters.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { boardColumns, filterShop, shopTabs, withYou } from "@/data/derive.js";
import {
  activeChips,
  allowedFor,
  clearFilters,
  countActive,
  exportParams,
  filtersFromParams,
  isNarrowed,
  paramsFromFilters,
} from "@/data/jobFilters.js";
import { useExportJobs } from "@/data/mutations.js";
import { useJobs } from "@/data/queries.js";
import { FailedLine, LoadingBlock } from "@/features/job/web/jobParts.jsx";
import { rowsFor } from "@/features/jobs/customerRows.tsx";
import EarlierVisitsCard from "@/features/jobs/web/EarlierVisitsCard.jsx";
import FilterChips from "@/features/jobs/web/FilterChips.jsx";
import FilterPopover from "@/features/jobs/web/FilterPopover.jsx";
import { MoneyTable } from "@/features/jobs/web/GapTables.jsx";
import GroupedTable from "@/features/jobs/web/GroupedTable.tsx";
import JobsBoard from "@/features/jobs/web/JobsBoard.jsx";
import NoJobsMatch from "@/features/jobs/web/NoJobsMatch.jsx";
import WithYouCard from "@/features/jobs/web/WithYouCard.jsx";
import TeamTodayCard from "@/features/team/web/TeamTodayCard.jsx";
import { useReplyLook } from "@/features/voice/shared.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { saveBlob } from "@/lib/download.js";
import { weekdayDate } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";

// The tabs of the table: the API's own tab names, whose counts are the whole shop's.
const MANAGER_TABS = [
  "all",
  "open",
  "late",
  "awaiting_ok",
  "completed_today",
  "pending",
  "this_week",
];
// A technician's tabs: the server sends only the jobs they are involved in.
const TECH_TABS = ["open", "finished", "all"];
const TAB_KEY = {
  all: "gap.jw.tab.all",
  finished: "w.shop.tab.finished",
  open: "w.shop.tab.open",
  late: "status.late",
  awaiting_ok: "w.board.awaitingOk",
  completed_today: "w.shop.tab.completed_today",
  pending: "pay.pending",
  this_week: "gap.jw.tab.week",
};
const ERROR_LINE = { fontSize: "14px", fontWeight: "500", color: "var(--danger-text)" };
const SEARCH_BOX = { display: "flex", gap: "8px", marginLeft: "auto" };
const NO_MATCH = { fontSize: "14px", color: "var(--ink-muted)" };

/**
 * WebShopJobs({ now })
 * `now` (a Date) is for tests; the page reads the clock when it is not given.
 */
export default function WebShopJobs({ now }) {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession();
  const voice = useVoice();
  const look = useReplyLook("web");
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const jobs = useJobs();
  const today = useMemo(() => now ?? new Date(), [now]);

  const manager = me?.user?.role === "manager";
  const board = manager && params.get("view") !== "table";
  const tabs = manager ? MANAGER_TABS : TECH_TABS;
  const defaultTab = "all";
  const q = params.get("q") ?? "";
  const from = `${location.pathname}${location.search}`;

  // The table's filters live in the address (?tab=&q=&status=&payment=...). An old ?filter=late
  // link still opens the Late tab.
  const legacy = params.get("filter");
  const onScreen = useMemo(() => {
    const read = filtersFromParams(params);
    if (!read.tab && tabs.includes(legacy)) read.tab = legacy;
    return allowedFor(read, me?.user);
  }, [params, legacy, tabs, me?.user]);
  const filter = tabs.includes(onScreen.tab) ? onScreen.tab : defaultTab;
  const sending = useMemo(() => ({ ...onScreen, tab: filter }), [onScreen, filter]);
  // The board has no filter row, but a link's filters (?bill=none, ?status=completed) still narrow it.
  const boardNarrowed = board && countActive(onScreen) > 0;
  const listing = useJobs(board && !boardNarrowed ? undefined : sending);
  const exporter = useExportJobs();
  const [exportFailed, setExportFailed] = useState(false);

  function setFilters(next, replace = false) {
    const written = { ...next };
    if (written.tab === defaultTab) delete written.tab;
    const out = paramsFromFilters(written, params);
    out.delete("filter");
    setParams(out, { replace });
  }

  async function runExport() {
    setExportFailed(false);
    try {
      const { filename, blob } = await exporter.mutateAsync(exportParams(sending).filters);
      saveBlob(filename, blob);
    } catch {
      setExportFailed(true);
    }
  }

  function change(changes, replace) {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next, { replace });
  }

  // A history answer on show tints the job it is about and brings its earlier visits.
  const history = look?.id === "history" ? look : null;
  const aboutVehicle = voice.response?.card?.about?.vehicle ?? "";
  const madeId = voice.response?.card?.is_new ? (voice.highlightJobId ?? null) : null;

  const list = jobs.data?.jobs;
  // When the vehicle's open job has no live update the answer leaves it out: find it in the list.
  const historyJobId =
    history?.job?.id ??
    (history
      ? (list?.find(
          (job) =>
            job.status !== "completed" &&
            job.customer === voice.response?.card?.about?.customer &&
            job.vehicle === aboutVehicle,
        )?.id ?? null)
      : null);
  const counts = shopTabs(list, today);

  let subtitle;
  if (!manager) {
    subtitle = t("w.shop.subtitle", {
      shop: me?.shop?.name ?? "",
      date: weekdayDate(lang, today),
    });
  } else if (!board && filter === "late") {
    subtitle = t("w.shop.lateNote");
  } else {
    subtitle = t("w.shop.boardNote", { n: counts.open });
  }

  const views = [
    { value: "table", label: t("w.shop.view.table"), icon: "list" },
    { value: "board", label: t("w.shop.view.board"), icon: "chart-column" },
  ];
  const search = (
    <WSearchField
      value={q}
      onChange={(text) => change({ q: text }, true)}
      label={t("w.shop.search")}
    />
  );
  const shownCount = listing.data?.shown;
  const exportButton =
    manager && !board ? (
      <WButton icon="list" disabled={!shownCount} busy={exporter.isPending} onClick={runExport}>
        {shownCount ? t("gap.jw.export", { n: shownCount }) : t("gap.jw.export.none")}
      </WButton>
    ) : null;
  const actions = manager ? (
    <>
      <WSegmented
        items={views}
        value={board ? "board" : "table"}
        label={t("nav.jobCards")}
        onChange={(view) => change({ view, q: "" }, false)}
      />
      {board ? search : null}
      {exportButton}
    </>
  ) : null;

  let side = null;
  if (history && history.visits.length > 0) {
    side = <EarlierVisitsCard vehicle={aboutVehicle} visits={history.visits} />;
  } else if (!manager && list) {
    side = <WithYouCard jobs={withYou(list)} from={from} />;
  } else if (manager && !board) {
    side = <TeamTodayCard />;
  }

  let main;
  if (!list) {
    main = jobs.isError ? (
      <FailedLine error={jobs.error} onRetry={() => jobs.refetch()} />
    ) : (
      <LoadingBlock height={360} />
    );
  } else if (board) {
    const kept = boardNarrowed ? new Set(listing.data?.jobs.map((job) => job.id)) : null;
    const columns = boardColumns(list, today).map((column) => ({
      id: column.id,
      jobs: filterShop(column.jobs, column.id, q, today).filter((job) => !kept || kept.has(job.id)),
    }));
    main = (
      <>
        {boardNarrowed ? (
          <FilterChips
            chips={activeChips(sending)}
            shown={listing.data?.shown}
            names={{}}
            onRemove={(next) => setFilters({ ...next, tab: filter })}
          />
        ) : null}
        {boardNarrowed && !listing.data ? (
          <LoadingBlock height={360} />
        ) : (
          <JobsBoard columns={columns} now={today} madeId={madeId} from={from} />
        )}
      </>
    );
  } else {
    const data = listing.data;
    const counts = data?.counts ?? {};
    const rows = data ? ordered(data) : [];
    const chips = activeChips(sending);
    const names = Object.fromEntries(
      list.filter((job) => job.customer_id).map((job) => [job.customer_id, job.customer]),
    );
    const assignees = [
      ...new Set([...list.map((job) => job.assignee), onScreen.assignee].filter(isName)),
    ].sort();
    const narrowed = isNarrowed(onScreen);
    let body;
    if (!data) {
      body = listing.isError ? (
        <FailedLine error={listing.error} onRetry={() => listing.refetch()} />
      ) : (
        <LoadingBlock height={360} />
      );
    } else if (rows.length === 0 && narrowed) {
      body = (
        <NoJobsMatch
          onClear={() =>
            setFilters({ ...clearFilters({ ...onScreen, q: undefined }), tab: filter })
          }
        />
      );
    } else if (rows.length === 0) {
      body = (
        <span style={NO_MATCH}>{t(list.length === 0 ? "w.shop.empty" : "w.shop.noMatch")}</span>
      );
    } else if (manager && data.flat) {
      body = <MoneyTable jobs={rows} from={from} highlightId={historyJobId} />;
    } else {
      // The rows keep the server's order; a technician has no money columns and no customer pages.
      body = (
        <GroupedTable
          rows={rowsFor(list, rows, false, true)}
          mode={manager ? "money" : "tech"}
          from={from}
          highlightId={historyJobId}
          customerLinks={manager}
        />
      );
    }
    main = (
      <>
        <WToolbar>
          <WPillRow>
            {tabs.map((id) => (
              <WFilterPill
                key={id}
                active={filter === id}
                count={data ? counts[id] : undefined}
                onClick={() => setFilters({ ...onScreen, tab: id })}
              >
                {t(TAB_KEY[id])}
              </WFilterPill>
            ))}
          </WPillRow>
          <div style={SEARCH_BOX}>
            <WSearchField
              value={q}
              onChange={(text) =>
                setFilters({ ...onScreen, tab: filter, q: text || undefined }, true)
              }
              label={t("gap.jw.search")}
              placeholder={t("gap.jw.search")}
            />
            <FilterPopover
              filters={sending}
              onChange={(next) => setFilters({ ...next, tab: filter })}
              who={me?.user}
              shown={shownCount}
              assignees={assignees}
            />
          </div>
        </WToolbar>
        {countActive(sending) > 0 ? (
          <FilterChips
            chips={chips}
            shown={shownCount}
            names={names}
            onRemove={(next) => setFilters({ ...next, tab: filter })}
          />
        ) : null}
        {exportFailed ? <span style={ERROR_LINE}>{t("gap.jw.export.failed")}</span> : null}
        {body}
      </>
    );
  }

  return (
    <WebShell>
      <WPageHead title={t("nav.jobCards")} subtitle={subtitle} actions={actions} />
      <WColumns>
        <WMain>{main}</WMain>
        <WSide>
          <VoicePanel screen="jobs" />
          {side}
        </WSide>
      </WColumns>
    </WebShell>
  );
}

const isName = (name) =>
  typeof name === "string" && name !== "me" && name !== "none" && name !== "";

/** The rows in the order the server gave them: by its groups (one flat group for amount sorts). */
function ordered(data) {
  const byId = new Map(data.jobs.map((job) => [job.id, job]));
  const rows = data.groups.flatMap((group) => group.ids.map((id) => byId.get(id)).filter(Boolean));
  return rows.length === data.jobs.length ? rows : data.jobs;
}
