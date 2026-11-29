// /jobs for a team shop on the web (en-web-raju-jobs, en-web-salim-history, en-web-meena-board,
// en-web-meena-late). A technician gets the table with tabs (?filter=) and search (?q=), the
// "With you" card, and, while a history answer is open, the tinted row and the Earlier visits
// card. A manager gets a Table / Board control (?view=, the board by default); the board has the
// search, the table the tabs and the Team today card.
import { useMemo } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  WFilterPill,
  WPillRow,
  WSearchField,
  WSegmented,
  WToolbar,
} from "@/components/ts/w/WFilters.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { boardColumns, filterShop, shopTabs, withYou } from "@/data/derive.js";
import { useJobs } from "@/data/queries.js";
import { FailedLine, LoadingBlock } from "@/features/job/web/jobParts.jsx";
import EarlierVisitsCard from "@/features/jobs/web/EarlierVisitsCard.jsx";
import JobsBoard from "@/features/jobs/web/JobsBoard.jsx";
import JobsTable from "@/features/jobs/web/JobsTable.jsx";
import WithYouCard from "@/features/jobs/web/WithYouCard.jsx";
import TeamTodayCard from "@/features/team/web/TeamTodayCard.jsx";
import { useReplyLook } from "@/features/voice/shared.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { weekdayDate } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";

const TABS = ["open", "new", "in_progress", "waiting_parts", "late", "completed_today"];
const TAB_KEY = {
  open: "w.shop.tab.open",
  new: "status.new",
  in_progress: "status.in_progress",
  waiting_parts: "status.waiting_parts",
  late: "status.late",
  completed_today: "w.shop.tab.completed_today",
};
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
  const asked = params.get("filter");
  const filter = TABS.includes(asked) ? asked : "open";
  const q = params.get("q") ?? "";
  const from = `${location.pathname}${location.search}`;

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
  const actions = manager ? (
    <>
      <WSegmented
        items={views}
        value={board ? "board" : "table"}
        label={t("nav.jobCards")}
        onChange={(view) => change({ view, q: "" }, false)}
      />
      {board ? search : null}
    </>
  ) : null;

  let side = null;
  if (history && history.visits.length > 0) {
    side = <EarlierVisitsCard vehicle={aboutVehicle} visits={history.visits} />;
  } else if (!manager && list) {
    side = <WithYouCard jobs={withYou(list, me)} from={from} />;
  } else if (manager && !board) {
    side = <TeamTodayCard />;
  }

  let main;
  if (!list) {
    main = jobs.isError ? (
      <FailedLine onRetry={() => jobs.refetch()} />
    ) : (
      <LoadingBlock height={360} />
    );
  } else if (board) {
    const columns = boardColumns(list, today).map((column) => ({
      id: column.id,
      jobs: filterShop(column.jobs, column.id, q, today),
    }));
    main = <JobsBoard columns={columns} now={today} madeId={madeId} from={from} />;
  } else {
    const shown = filterShop(list, filter, manager ? "" : q, today);
    main = (
      <>
        <WToolbar>
          <WPillRow>
            {TABS.map((id) => (
              <WFilterPill
                key={id}
                active={filter === id}
                count={counts[id]}
                onClick={() => change({ filter: id === "open" ? "" : id }, false)}
              >
                {t(TAB_KEY[id])}
              </WFilterPill>
            ))}
          </WPillRow>
          {manager ? null : search}
        </WToolbar>
        {shown.length === 0 ? (
          <span style={NO_MATCH}>{t(list.length === 0 ? "w.shop.empty" : "w.shop.noMatch")}</span>
        ) : (
          <JobsTable jobs={shown} now={today} highlightId={historyJobId} from={from} />
        )}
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
