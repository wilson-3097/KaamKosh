// What the customer owes, under the name (approved mock A2): the amount in green with "to collect", Remind and the read-out.
// Money is the owner's: a technician gets nothing here.
import { useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { useSpeak } from "@/features/voice/useSpeak.ts";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { heroSay } from "../mobile/CustomerSections.tsx";
import { heroMoney, type PageJob } from "../mobile/heroData.ts";
import { SpeakDialog } from "../web/JobDialogs.tsx";
import "../web/cardsCss.js";

type T = (key: string, vars?: Record<string, unknown>) => string;

export function OwedBar({
  name,
  jobs,
  onRemind,
}: {
  name: string;
  jobs: PageJob[];
  onRemind: () => void;
}) {
  const t = useT() as T;
  const speak = useSpeak();
  const [open, setOpen] = useState(false);
  const m = heroMoney(jobs);
  const text = heroSay(t, name, jobs);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 14 }}>
      {m.billed > 0 ? (
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <b
            className="wa-num"
            style={{ fontSize: 26, color: m.owed > 0 ? "var(--wa-ok)" : "var(--ink)" }}
          >
            {m.owed > 0 ? money(m.owed) : t("rd.customer.allPaid")}
          </b>
          {m.owed > 0 ? <span className="wa-fine">{t("rd.customer.toCollect")}</span> : null}
        </div>
      ) : (
        <span className="wa-fine">{t("rd.customer.noBill")}</span>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        {m.owed > 0 ? (
          <button type="button" className="wa-btn" style={{ flex: 1 }} onClick={onRemind}>
            <Icon name="bell" size={18} strokeWidth={2} style={undefined} />
            {t("rd.customer.remind", { name })}
          </button>
        ) : null}
        <button
          type="button"
          className="wa-btn ghost sq"
          aria-label={t("rd.customer.read")}
          onClick={() => {
            speak.toggle(text);
            setOpen(true);
          }}
        >
          <Icon name="volume-2" size={20} strokeWidth={2} style={undefined} />
        </button>
      </div>
      {open ? (
        <SpeakDialog
          onClose={() => setOpen(false)}
          text={text}
          speaking={speak.speaking}
          stop={speak.stop}
        />
      ) : null}
    </div>
  );
}
