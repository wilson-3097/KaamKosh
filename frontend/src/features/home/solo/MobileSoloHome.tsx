import type { ComponentType, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { IconButton, Skeleton } from "@/components/ts/r3/index.ts";
import { greetKey, istHour } from "@/features/home/gapShared.js";
import { LoadFailed } from "@/features/home/mobile/homeParts.jsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import MobileShellJsx from "@/layouts/MobileShell.jsx";
import { weekdayDate } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { OpenSlips, SectionHead, useSoloHome } from "./soloShared.tsx";
import { SoloTiles } from "./soloTiles.tsx";

// The shell is JSX with a `footer = null` default, so its inferred prop types are too narrow.
const MobileShell = MobileShellJsx as ComponentType<{
  body?: Record<string, string>;
  footer?: ReactNode;
  children?: ReactNode;
}>;

/** /home of a solo worker on a phone: the money to collect, the open jobs as slips, the hold pill below (VoiceDock). */
export default function MobileSoloHome() {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession() as { me: { user?: Record<string, unknown> } | null };
  const go = useNavigate();
  const home = useSoloHome();
  const name = me?.user ? pickField(lang, me.user, "name") : "";
  return (
    <MobileShell
      body={{ padding: "14px 16px 16px", gap: "0px" }}
      footer={<VoiceDock screen="home" hint={t("voice.hint.home", undefined)} hints={undefined} />}
    >
      <div style={{ fontSize: "var(--t13)", color: "var(--muted)" }}>
        {weekdayDate(lang, new Date())}
      </div>
      <h1
        style={{
          margin: "4px 0 14px",
          fontFamily: "var(--font-display)",
          fontWeight: 800,
          fontSize: "var(--t26)",
          letterSpacing: "-0.03em",
        }}
      >
        {t(greetKey(istHour()), { name })}
      </h1>
      {home.loaded ? (
        <SoloTiles home={home} columns="repeat(2, minmax(0, 1fr))" />
      ) : home.failed ? (
        <LoadFailed error={home.error} onRetry={home.retry} />
      ) : (
        <div role="status" aria-busy="true">
          <Skeleton height={260} radius={16} />
        </div>
      )}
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
        <OpenSlips home={home} />
      ) : home.failed ? null : (
        <Skeleton height={72} radius={10} />
      )}
    </MobileShell>
  );
}
