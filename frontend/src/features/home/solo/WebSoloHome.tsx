import { type ComponentType, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { HomeDay } from "@/api/types.js";
import { Skeleton } from "@/components/ts/r3/index.ts";
import { useHomeDay } from "@/data/queries.js";
import BillDialogJsx from "@/features/bill/web/BillDialog.jsx";
import { greetKey, istHour } from "@/features/home/gapShared.js";
import { LoadFailed } from "@/features/home/web/homeParts.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { weekdayDate } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { useSoloHome } from "./soloShared.tsx";
import { CommandBar } from "./web/CommandBar.tsx";
import { dailyEarned } from "./web/dailyEarned.ts";
import { Ic } from "./web/Ic.tsx";
import { SoloCollectCard, SoloDayCard, SoloNeedsCard } from "./web/soloDay.tsx";
import "./web/styles.js";

const BillDialog = BillDialogJsx as ComponentType<{
  open: boolean;
  onClose: () => void;
  jobId: number | null;
  kind: "bill" | "remind";
}>;

type T = (key: string, vars?: Record<string, unknown>) => string;

/** /home of a solo worker on a wide screen: layout A, the command bar over the day timeline (docs/design/web-home-A-roles). */
export default function WebSoloHome() {
  const t = useT() as T;
  const { lang } = useLang();
  const { me } = useSession() as { me: { user?: Record<string, unknown> } | null };
  const go = useNavigate();
  const voice = useVoice() as { startListening: () => void };
  const home = useSoloHome();
  const [remindFor, setRemindFor] = useState<number | null>(null);
  const now = useMemo(() => new Date(), []);
  const name = me?.user ? pickField(lang, me.user, "name") : "";
  const dayQ = useHomeDay();
  const day = dayQ.data as HomeDay | undefined;
  const daily = useMemo(() => dailyEarned(home.jobs, now), [home.jobs, now]);
  const bills = day?.no_bill.length ?? 0;
  const owe = day?.owed.length ?? 0;
  const parts = [
    weekdayDate(lang, now),
    owe ? (owe === 1 ? t("w.home.sub.owe.one") : t("w.home.sub.owe.many", { n: owe })) : "",
    bills
      ? bills === 1
        ? t("w.home.sub.bills.one")
        : t("w.home.sub.bills.many", { n: bills })
      : "",
  ].filter(Boolean);
  const sub = home.loaded && home.jobs.length === 0 ? [parts[0], t("w.home.sub.clear")] : parts;

  return (
    <WebShell>
      <div className="sh">
        <div className="sh-head sh-in">
          <div>
            <h1 className="sh-h1">{t(greetKey(istHour()), { name })}</h1>
            <p className="sh-sub">{sub.join(" · ")}</p>
          </div>
          <div className="sh-btns">
            <button type="button" className="sh-btn w" onClick={voice.startListening}>
              <Ic n="plus" s={15} w={2.25} />
              {t("w.home.newJob")}
            </button>
            <button type="button" className="sh-btn w" onClick={() => go("/jobs")}>
              <Ic n="file" s={15} w={2.25} />
              {t("w.home.bills")}
            </button>
          </div>
        </div>
        <CommandBar />
        {home.loaded && day ? (
          home.jobs.length === 0 ? (
            <section className="sh-card sh-first sh-in" style={{ "--i": 2 } as never}>
              <div>
                <h2>{t("w.home.empty.title")}</h2>
                <p>{t("w.home.empty.lede")}</p>
              </div>
              <ol className="sh-steps">
                {(["step1", "step2", "step3"] as const).map((k, i) => (
                  <li key={k}>
                    <i>{i + 1}</i>
                    {t(`w.home.empty.${k}`)}
                  </li>
                ))}
              </ol>
            </section>
          ) : (
            <div className="sh-grid">
              <SoloDayCard
                day={day}
                now={now}
                onRemind={setRemindFor}
                date={weekdayDate(lang, now)}
              />
              <div className="sh-col">
                <SoloCollectCard home={home} owed={day.owed} daily={daily} />
                <SoloNeedsCard owed={day.owed} onRemind={setRemindFor} />
              </div>
            </div>
          )
        ) : home.failed || dayQ.isError ? (
          <LoadFailed
            error={home.error ?? dayQ.error}
            onRetry={() => {
              home.retry();
              dayQ.refetch();
            }}
            busy={false}
          />
        ) : (
          <div role="status" aria-busy="true">
            <Skeleton height={360} radius={20} />
          </div>
        )}
        <BillDialog
          open={remindFor !== null}
          onClose={() => setRemindFor(null)}
          jobId={remindFor}
          kind="remind"
        />
      </div>
    </WebShell>
  );
}
