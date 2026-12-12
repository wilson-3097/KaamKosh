import { type ComponentType, type ReactNode, useState } from "react";
import { Skeleton } from "@/components/ts/r3/index.ts";
import BillSheetJsx from "@/features/bill/mobile/BillSheet.jsx";
import { greetKey, istHour } from "@/features/home/gapShared.js";
import { LoadFailed } from "@/features/home/mobile/homeParts.jsx";
import HomeHandsFree from "@/features/voice/mobile/HomeHandsFree.tsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import MobileShellJsx from "@/layouts/MobileShell.jsx";
import { useSession } from "@/session/index.jsx";
import { FirstRun, NeedsRow, StatTiles, TodayGrid } from "./soloMobileParts.tsx";
import { useSoloHome } from "./soloShared.tsx";

const BillSheet = BillSheetJsx as ComponentType<{
  open: boolean;
  onClose: () => void;
  jobId: number | null;
  kind: "bill" | "remind";
}>;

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
  const home = useSoloHome();
  const [remindFor, setRemindFor] = useState<number | null>(null);
  const name = me?.user ? pickField(lang, me.user, "name") : "";
  return (
    <MobileShell
      body={{ padding: "18px 18px 16px", gap: "0px" }}
      footer={<VoiceDock screen="home" hint={t("voice.hint.home", undefined)} hints={undefined} />}
    >
      <h1
        style={{
          margin: "0 0 14px",
          fontFamily: "var(--font-display)",
          fontWeight: 800,
          fontSize: 24,
          letterSpacing: "-0.02em",
        }}
      >
        {t(greetKey(istHour()), { name })}
      </h1>
      <div style={{ margin: "-4px 0 14px" }}>
        <HomeHandsFree />
      </div>
      {home.loaded ? (
        home.jobs.length === 0 ? (
          <FirstRun />
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr)",
              alignContent: "start",
              gap: 22,
            }}
          >
            <StatTiles home={home} />
            <NeedsRow home={home} onRemind={setRemindFor} />
            <TodayGrid home={home} />
          </div>
        )
      ) : home.failed ? (
        <LoadFailed error={home.error} onRetry={home.retry} />
      ) : (
        <div role="status" aria-busy="true">
          <Skeleton height={260} radius={16} />
        </div>
      )}
      <BillSheet
        open={remindFor !== null}
        onClose={() => setRemindFor(null)}
        jobId={remindFor}
        kind="remind"
      />
    </MobileShell>
  );
}
