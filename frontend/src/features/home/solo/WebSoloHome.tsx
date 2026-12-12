import { useNavigate } from "react-router-dom";
import { IconButton, Skeleton } from "@/components/ts/r3/index.ts";
import { WColumns, WMain, WSide } from "@/components/ts/w/WPage.jsx";
import { greetKey, istHour } from "@/features/home/gapShared.js";
import { LoadFailed } from "@/features/home/web/homeParts.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { weekdayDate } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { OpenSlips, SectionHead, useSoloHome } from "./soloShared.tsx";
import { SoloTiles } from "./soloTiles.tsx";

/** /home of a solo worker on a wide screen: the phone's content in the web shell, the voice panel beside it. */
export default function WebSoloHome() {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession() as { me: { user?: Record<string, unknown> } | null };
  const go = useNavigate();
  const home = useSoloHome();
  const name = me?.user ? pickField(lang, me.user, "name") : "";
  return (
    <WebShell>
      <WColumns>
        <WMain>
          <div>
            <h1
              style={{
                margin: 0,
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: "var(--t34)",
                letterSpacing: "-0.045em",
                lineHeight: 1,
              }}
            >
              {t(greetKey(istHour()), { name })}
            </h1>
            <p style={{ margin: "8px 0 0", color: "var(--muted)" }}>
              {weekdayDate(lang, new Date())}
            </p>
          </div>
          {home.loaded ? (
            <SoloTiles home={home} columns="repeat(auto-fit, minmax(150px, 1fr))" />
          ) : home.failed ? (
            <LoadFailed error={home.error} onRetry={home.retry} busy={false} />
          ) : (
            <div role="status" aria-busy="true">
              <Skeleton height={260} radius={16} />
            </div>
          )}
          <div>
            <SectionHead
              action={
                <IconButton
                  sm
                  icon="file-text"
                  aria-label={t("r3.home.seeAll", undefined)}
                  onClick={() => go("/jobs")}
                />
              }
            >
              {t("r3.home.openJobs", undefined)}
            </SectionHead>
            {home.loaded ? (
              <OpenSlips home={home} columns={2} />
            ) : home.failed ? null : (
              <Skeleton height={72} radius={10} />
            )}
          </div>
        </WMain>
        <WSide label={t("r3.team.sayOrAsk", undefined)}>
          <VoicePanel screen="home" />
        </WSide>
      </WColumns>
    </WebShell>
  );
}
