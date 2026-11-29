// /jobs for a solo worker on the web (en-web-imran-jobs, en-web-empty): the jobs by day, the filters
// with counts (?filter=), the search (?q=), Export, the voice panel, Pending money and This month.
import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/api/index.js";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WFilterPill, WPillRow, WSearchField, WToolbar } from "@/components/ts/w/WFilters.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { filterSolo, soloDays, soloFilters } from "@/data/derive.js";
import {
  activeChips,
  allowedFor,
  countActive,
  filtersFromParams,
  paramsFromFilters,
} from "@/data/jobFilters.js";
import { useJobs } from "@/data/queries.js";
import EmptyHero from "@/features/jobs/web/EmptyHero.jsx";
import FilterChips from "@/features/jobs/web/FilterChips.jsx";
import FilterPopover from "@/features/jobs/web/FilterPopover.jsx";
import {
  FailedLine,
  failedWords,
  LoadingBlock,
  SoloTable,
} from "@/features/jobs/web/soloTable.jsx";
import ThisMonthCard from "@/features/jobs/web/ThisMonthCard.jsx";
import PendingMoneyCard from "@/features/money/web/PendingMoneyCard.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { saveBlob } from "@/lib/download.js";
import { weekdayDate } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";

const FILTERS = ["all", "pending", "week"];
const SEARCH_BOX = { display: "flex", alignItems: "center", gap: "8px", marginLeft: "auto" };
const NO_MATCH = { fontSize: "14px", color: "var(--ink-muted)" };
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
      {list && list.length > 0 ? (
        <>
          <PendingMoneyCard />
          <ThisMonthCard />
        </>
      ) : null}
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
        <WColumns>
          <WMain>
            {jobs.isError ? (
              <FailedLine onRetry={() => jobs.refetch()} />
            ) : (
              <LoadingBlock height={360} />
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
  const filtered = filterSolo(list, filter, q, today);
  const shown = soloDays(filtered);
  const shownCount = filtered.length;
  const subtitle = t(list.length === 1 ? "w.solo.subtitle.one" : "w.solo.subtitle", {
    n: list.length,
    date: weekdayDate(lang, today),
  });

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
              chips={activeChips(panel, me?.user)}
              shown={shownCount}
              names={Object.fromEntries(customers.map((c) => [c.id, c.name]))}
              onRemove={(next) =>
                setParams(paramsFromFilters({ ...next, q: q || undefined }, params))
              }
            />
          ) : null}
          {shown.length === 0 ? (
            <span style={NO_MATCH}>{t("w.solo.noMatch")}</span>
          ) : (
            <SoloTable days={shown} now={today} highlightId={voice.highlightJobId ?? null} />
          )}
        </WMain>
        {side}
      </WColumns>
    </WebShell>
  );
}
