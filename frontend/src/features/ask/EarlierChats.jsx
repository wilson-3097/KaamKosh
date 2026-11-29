// "Earlier questions (n)": the chat of past visits, closed until asked for, one day at a time.
import { useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import { dayLabel, istDay } from "@/lib/format.js";

const TOGGLE = {
  alignSelf: "flex-start",
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  minHeight: "40px",
  padding: "0 12px",
  borderRadius: "8px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: "500",
  cursor: "pointer",
};
const BOX = { display: "flex", flexDirection: "column", gap: "14px" };
const DAY = { fontSize: "13px", fontWeight: "600", color: "var(--ink-muted)", margin: "6px 0 0" };

/**
 * @param {{ messages: { id: number, at: string }[], render: (message: object) => import("react").ReactNode }} props
 */
export default function EarlierChats({ messages, render }) {
  const t = useT();
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  if (messages.length === 0) return null;
  const days = [];
  for (const message of messages) {
    const day = Number.isNaN(Date.parse(message.at)) ? "" : istDay(message.at);
    const last = days[days.length - 1];
    if (last?.day === day) last.items.push(message);
    else days.push({ day, items: [message] });
  }
  const asked = messages.filter((m) => m.role === "user").length || messages.length;
  return (
    <div style={BOX}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="kk-btn-reset kk-hover-surface"
        style={TOGGLE}
      >
        <span style={{ display: "inline-flex", transform: open ? "rotate(180deg)" : "none" }}>
          <Icon name="chevron-down" size={16} stroke="var(--ink)" />
        </span>
        {open ? t("ask.earlier.hide") : t("ask.earlier", { n: asked })}
      </button>
      {open
        ? days.map(({ day, items }) => (
            <div key={`${day}-${items[0]?.id}`} style={BOX}>
              {day ? <h3 style={DAY}>{dayLabel(lang, day)}</h3> : null}
              {items.map((message) => render(message))}
            </div>
          ))
        : null}
    </div>
  );
}
