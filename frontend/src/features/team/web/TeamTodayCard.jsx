// "Team today" (en-web-meena-home, en-web-meena-late): each technician with the jobs open now and
// the jobs finished today. A manager's card; it reads the summary itself. Props: none.
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WPersonChip } from "@/components/ts/w/WPerson.jsx";
import { useSummary } from "@/data/queries.js";
import { EmptyLine, LoadFailed, LoadingBlock } from "@/features/home/web/homeParts.jsx";
import { useT } from "@/i18n/index.jsx";

const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
  fontSize: "14px",
};
const SPACER = { flex: "1" };
const OPEN = { color: "var(--ink-muted)" };
const DONE = { fontWeight: "500" };

/** The team's day, one row per technician (as the API sends them). */
export default function TeamTodayCard() {
  const t = useT();
  const summary = useSummary();
  const people = summary.data?.by_technician;
  return (
    <WCard pad="20px" gap="6px">
      <WCardHead title={t("w.team.title")} />
      {people ? (
        <div>
          {people.length === 0 ? <EmptyLine>{t("w.team.empty")}</EmptyLine> : null}
          {people.map((person) => (
            <div key={person.id} style={ROW} data-technician={person.id}>
              <WPersonChip name={person.name} />
              <span style={SPACER} />
              <span style={OPEN}>{t("w.team.open", { n: person.open })}</span>
              <span style={DONE}>{t("w.team.done", { n: person.done_today })}</span>
            </div>
          ))}
        </div>
      ) : summary.isError ? (
        <LoadFailed
          error={summary.error}
          onRetry={() => summary.refetch()}
          busy={summary.isFetching}
        />
      ) : (
        <LoadingBlock rows={3} />
      )}
    </WCard>
  );
}
