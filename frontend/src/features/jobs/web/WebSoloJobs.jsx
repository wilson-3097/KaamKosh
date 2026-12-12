// /jobs for a solo worker on the web (en-web-imran-jobs, en-web-empty): the jobs by day, the filters
// with counts (?filter=), the search (?q=), Export, the voice panel and This month (the owed total is plain text in the head line).
import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { api } from "@/api/index.js";
import { OfflineStrip } from "@/components/ts/r3/index.ts";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WFilterPill, WPillRow, WSearchField, WToolbar } from "@/components/ts/w/WFilters.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { filterSolo, pendingOf, soloFilters } from "@/data/derive.js";
import {
  activeChips,
  allowedFor,
  countActive,
  filtersFromParams,
  paramsFromFilters,
} from "@/data/jobFilters.js";
import { useJobs } from "@/data/queries.js";
import { owedLine, RowsSkeleton, rowsFor, useOnline } from "@/features/jobs/customerRows.tsx";
import EmptyHero from "@/features/jobs/web/EmptyHero.jsx";
import FilterChips from "@/features/jobs/web/FilterChips.jsx";
import FilterPopover from "@/features/jobs/web/FilterPopover.jsx";
import GroupedTable from "@/features/jobs/web/GroupedTable.tsx";
import NoJobsMatch from "@/features/jobs/web/NoJobsMatch.jsx";
import { FailedLine, failedWords } from "@/features/jobs/web/soloTable.jsx";
import ThisMonthCard from "@/features/jobs/web/ThisMonthCard.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { saveBlob } from "@/lib/download.js";
import { weekdayDate } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";

const FILTERS = ["all", "pending", "week"];
const SEARCH_BOX = { display: "flex", alignItems: "center", gap: "8px", marginLeft: "auto" };
const ALERT = { fontSize: "14px", fontWeight: "500", color: "var(--danger-text)" };
const FILTER_KEY = { all: "w.solo.filter.all", pending: "pay.pending", week: "w.solo.filter.week" };

/**
 * WebSoloJobs({ now })
 * `now` (a Date) is for tests; the page reads the clock when it is not given.
 */
export default function WebSoloJobs({ now }) {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession();
  const voice = useVoice();
  const online = useOnline();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const jobs = useJobs();
  const today = useMemo(() => now ?? new Date(), [now]);
  // The panel's filters (customer, dates, payment, status, amount, repeat, sort) live in the address and
  // narrow the list on the server; the pills and the search then work on what is left.
  const panel = useMemo(() => {
    const { tab: _tab, q: _q, ...rest } = allowedFor(filtersFromParams(params), me?.user);
    return rest;
  }, [params, me?.user]);
  const narrowed = countActive(panel) > 0;
  const listing = useJobs(narrowed ? panel : undefined);

  const asked = params.get("filter");
  const filter = FILTERS.includes(asked) ? asked : "all";
  const q = params.get("q") ?? "";

  function change(name, value, replace) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace });
  }

  const exporter = useMutation({
    mutationFn: () => api.exportJobs(),
    onSuccess: ({ filename, blob }) => saveBlob(filename, blob),
  });

  const everyone = jobs.data?.jobs;
  const list = narrowed ? listing.data?.jobs : everyone;
  const side = (
    <WSide>
      <VoicePanel screen="jobs" />
      {list && list.length > 0 ? <ThisMonthCard /> : null}
    </WSide>
  );

  if (everyone && everyone.length === 0) {
    return (
      <WebShell>
        <WPageHead
          title={t("nav.jobs")}
          subtitle={t("w.solo.welcome", { name: me?.user?.name ?? "" })}
        />
        <WColumns>
          <WMain>
            <EmptyHero />
          </WMain>
          {side}
        </WColumns>
      </WebShell>
    );
  }

  if (!everyone || !list) {
    return (
      <WebShell>
        <WPageHead title={t("nav.jobs")} />
        {online ? null : <OfflineStrip text={t("r3.jobs.offlineSaved")} />}
        <WColumns>
          <WMain>
            {jobs.isError ? (
              <FailedLine error={jobs.error} onRetry={() => jobs.refetch()} />
            ) : (
              <RowsSkeleton />
            )}
          </WMain>
          {side}
        </WColumns>
      </WebShell>
    );
  }

  const counts = soloFilters(list, today);
  const customers = [
    ...new Map(
      everyone.filter((job) => job.customer_id).map((job) => [job.customer_id, job.customer]),
    ),
  ]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  // Rows come from every job, so a row's job count, Bill and Left to pay do not change with a filter.
  // Pending means money owed (part paid too), the same rule as the numeral.
  const pending = pendingOf(everyone);
  counts.pending = pendingOf(list).count;
  const filtered = filterSolo(list, filter === "pending" ? "all" : filter, q, today);
  const rows = rowsFor(everyone, filtered, filter === "pending");
  const shownCount = rows.reduce((n, row) => n + row.shown.length, 0);
  const subtitle = [weekdayDate(lang, today), pending.count > 0 ? owedLine(t, pending) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <WebShell>
      <WPageHead
        title={t("nav.jobs")}
        subtitle={subtitle}
        actions={
          <>
            <WButton
              variant="secondary"
              icon="list"
              busy={exporter.isPending}
              onClick={() => exporter.mutate()}
            >
              {t("w.solo.export")}
            </WButton>
            {exporter.isError ? (
              <span role="alert" style={ALERT}>
                {failedWords(exporter.error, t)}
              </span>
            ) : null}
          </>
        }
      />
      {online ? null : <OfflineStrip text={t("r3.jobs.offlineSaved")} />}
      <WColumns>
        <WMain>
          <WToolbar>
            <WPillRow>
              {FILTERS.map((id) => (
                <WFilterPill
                  key={id}
                  active={filter === id}
                  count={counts[id]}
                  onClick={() => change("filter", id === "all" ? "" : id, false)}
                >
                  {t(FILTER_KEY[id])}
                </WFilterPill>
              ))}
            </WPillRow>
            <div style={SEARCH_BOX}>
              <WSearchField
                value={q}
                onChange={(text) => change("q", text, true)}
                label={t("w.solo.search")}
              />
              <FilterPopover
                filters={panel}
                onChange={(next) =>
                  setParams(paramsFromFilters({ ...next, q: q || undefined }, params))
                }
                who={me?.user}
                shown={shownCount}
                customers={customers}
              />
            </div>
          </WToolbar>
          {narrowed ? (
            <FilterChips
              chips={activeChips(panel)}
              shown={shownCount}
              names={Object.fromEntries(customers.map((c) => [c.id, c.name]))}
              onRemove={(next) =>
                setParams(paramsFromFilters({ ...next, q: q || undefined }, params))
              }
            />
          ) : null}
          {rows.length === 0 ? (
            <NoJobsMatch
              q={q}
              filter={filter === "all" ? "" : t(FILTER_KEY[filter])}
              onClear={() => change("q", "", true)}
            />
          ) : (
            <GroupedTable
              rows={rows}
              mode="money"
              from={`${location.pathname}${location.search}`}
              highlightId={voice.highlightJobId ?? null}
              savedBadge
            />
          )}
        </WMain>
        {side}
      </WColumns>
    </WebShell>
  );
}
