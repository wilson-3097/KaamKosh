import { type ComponentType, type ReactNode, useState } from "react";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import MobileShellJsx from "@/layouts/MobileShell.jsx";
import { CostRequests, LaneView, TeamFailed, TeamLoading, useTeam } from "../web/TeamLanes.tsx";

/* biome-ignore lint/suspicious/noExplicitAny: i18n helpers are untyped JS */
type Any = any;
const MobileShell = MobileShellJsx as ComponentType<{
  body?: Record<string, string>;
  footer?: ReactNode;
  children?: ReactNode;
}>;

/** /team on a phone: a segmented control picks one technician's lane; the cost requests sit under it. */
export default function MobileTeam() {
  const t = useT() as Any;
  const { lang } = useLang() as Any;
  const team = useTeam();
  const [picked, setPicked] = useState<number | null>(null);
  const lane = team.lanes.find((l) => l.person.id === picked) ?? team.lanes[0];
  return (
    <MobileShell
      body={{ padding: "16px", gap: "14px" }}
      footer={<VoiceDock screen="team" hint={t("r3.team.sayOrAsk")} hints={undefined} />}
    >
      <div>
        <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 30 }}>
          {t("r3.team.today")}
        </h1>
      </div>
      {team.failed ? <TeamFailed error={team.error} onRetry={team.retry} /> : null}
      {!team.loaded && !team.failed ? <TeamLoading /> : null}
      {team.loaded && lane ? (
        <>
          {/* biome-ignore lint/a11y/useSemanticElements: a pill row, not a bordered fieldset */}
          <div role="group" aria-label={t("r3.team.showLane")} style={{ display: "flex", gap: 8 }}>
            {team.lanes.map((l) => (
              <button
                key={l.person.id}
                type="button"
                aria-pressed={l.person.id === lane.person.id}
                onClick={() => setPicked(l.person.id)}
                style={{
                  flex: 1,
                  minHeight: 44,
                  border: "1px solid var(--rule)",
                  borderRadius: 999,
                  fontFamily: "inherit",
                  fontWeight: 600,
                  background: l.person.id === lane.person.id ? "var(--neem)" : "var(--card)",
                  color: l.person.id === lane.person.id ? "var(--neem-ink)" : "var(--ink)",
                }}
              >
                {`${pickField(lang, l.person, "name")} ${l.person.open}`}
              </button>
            ))}
          </div>
          <LaneView lane={lane} asked={team.asked} technicians={team.technicians} />
          <CostRequests requests={team.requests} />
        </>
      ) : null}
    </MobileShell>
  );
}
