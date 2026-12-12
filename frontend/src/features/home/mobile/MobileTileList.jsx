// The list behind a Home count tile on the phone (meena-overdue is the Late one). U5.
import { useParams } from "react-router-dom";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MJobCard } from "@/components/ts/m/MJobCard.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { useSummary } from "@/data/queries.js";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { LoadFailed, Loading } from "./homeParts.jsx";

const BODY = { padding: "16px", gap: "12px" };
const LINE = { margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--ink-muted)" };

// For each tile: where its jobs are in the summary, its title word and line, and the dock hint.
const TILES = {
  open: { list: "open", title: "m.home.tile.open", line: "m.home.explain.open", hint: "home" },
  late: { list: "overdue", title: "status.late", line: "m.home.explain.late", hint: "late" },
  parts: {
    list: "waiting_parts",
    title: "m.home.tile.parts",
    line: "m.home.explain.parts",
    hint: "home",
  },
  awaiting: {
    list: "awaiting_ok",
    title: "m.home.tile.awaiting",
    line: "m.home.explain.awaiting",
    hint: "home",
  },
};

/** /home/:tile on a phone: the title with its count, one line, and the jobs as cards. */
export default function MobileTileList() {
  const t = useT();
  const { tile } = useParams();
  const look = TILES[tile] ?? TILES.open;
  const summary = useSummary();
  const jobs = summary.data?.tiles?.[look.list] ?? [];

  return (
    <MobileShell
      body={BODY}
      footer={<VoiceDock screen="home" hint={t(`voice.hint.${look.hint}`)} />}
    >
      <MBackLink to="/home">{t("nav.home")}</MBackLink>
      <PageTitle24>
        {summary.data ? `${t(look.title)} · ${jobs.length}` : t(look.title)}
      </PageTitle24>
      {summary.isError && !summary.data ? (
        <LoadFailed
          error={summary.error}
          onRetry={() => summary.refetch()}
          busy={summary.isFetching}
        />
      ) : null}
      {!summary.data && !summary.isError ? <Loading /> : null}
      {summary.data ? (
        <>
          <p style={LINE}>{t(jobs.length > 0 ? look.line : "m.home.emptyList")}</p>
          {jobs.map((job) => (
            <MJobCard key={job.id} job={job} />
          ))}
        </>
      ) : null}
    </MobileShell>
  );
}
