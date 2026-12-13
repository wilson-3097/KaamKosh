// The small card of a Community answer in Ask (docs/design/community-proposal-2026-12-13.html): a range bar for a
// rate, rows for open jobs and parts, a Call link when the member shows a phone, and "Open in Community".
import type { AskCommunity, AskCommunityRow } from "@kaamkosh/shared/types";
import { Link } from "react-router-dom";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

const CARD = {
  background: "var(--card, var(--surface))",
  border: "1px solid var(--rule, var(--line))",
  borderRadius: "12px",
  padding: "14px 16px",
  display: "flex",
  flexDirection: "column" as const,
  gap: "10px",
  maxWidth: "92%",
};
const ROW = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" };
const SUB = { fontSize: "13px", color: "var(--muted)" };
const LINK = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: "44px",
  fontWeight: "600",
  color: "var(--neem-text, var(--primary))",
};

type Tr = (key: string, vars?: Record<string, string | number>) => string;
const TARGET = {
  rate: "s=rates",
  over: "s=rates&r=parts",
  under: "s=rates&r=labour",
  jobs: "s=work",
  mine: "s=work",
  parts: "s=parts",
  people: "s=people",
} as const;

function RateBar({ low, high, yours }: { low: number; high: number; yours: number | null }) {
  const lo = Math.min(low, yours ?? low);
  const hi = Math.max(high, yours ?? high);
  const at = (v: number) => `${((v - lo) / Math.max(1, hi - lo)) * 100}%`;
  return (
    <div
      style={{
        position: "relative",
        height: "10px",
        borderRadius: "5px",
        background: "var(--line-a, #0001)",
      }}
    >
      <div
        data-part="band"
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: at(low),
          right: `calc(100% - ${at(high)})`,
          borderRadius: "5px",
          background: "var(--success-text, #2e7d32)",
        }}
      />
      {yours === null ? null : (
        <div
          data-part="mark"
          style={{
            position: "absolute",
            top: "-3px",
            width: "4px",
            height: "16px",
            left: at(yours),
            background: "var(--ink)",
          }}
        />
      )}
    </div>
  );
}

function Person({
  row,
  day,
  price,
  taker = true,
}: {
  row: AskCommunityRow;
  day?: string | null;
  price?: string | null;
  taker?: boolean;
}) {
  const t = useT() as Tr;
  return (
    <div style={ROW} data-part="community-row">
      <span>
        <b>{row.text}</b>
        <br />
        <span style={SUB}>
          {taker ? `${row.by} · ${row.area}` : null}
          {day ? ` · ${day}` : ""}
        </span>
      </span>
      <span style={{ textAlign: "right" }}>
        {price ? <b>{price}</b> : null}
        {row.phone ? (
          <>
            <br />
            <a href={`tel:${row.phone}`} style={LINK}>
              {t("ask.cm.call", { name: row.by })}
            </a>
          </>
        ) : null}
      </span>
    </div>
  );
}

export function CommunityCard({ community, line }: { community: AskCommunity; line?: unknown }) {
  const { lang } = useLang();
  const t = useT() as Tr;
  const text = pickLine(lang, line as never);
  const to =
    community.kind === "rate"
      ? `/community?${TARGET.rate}&r=${community.group}`
      : `/community?${TARGET[community.kind]}`;
  const tag = (extra: string | null) =>
    extra === "taken" || extra === "waiting" ? t(`ask.cm.${extra}`) : null;
  const r = community.kind === "rate" ? community.rate : null;
  const day = (d: string | null) => (d === "today" || d === "tomorrow" ? t(`ask.cm.${d}`) : d);
  return (
    <div data-part="answer" data-result={`community-${community.kind}`} style={CARD}>
      {text ? <span style={{ fontSize: "15px", lineHeight: "1.5" }}>{text}</span> : null}
      {r ? (
        <>
          <div style={ROW}>
            <b>{r.item}</b>
            <b>
              {money(r.low)}–{money(r.high)}
            </b>
          </div>
          <RateBar low={r.low} high={r.high} yours={r.yours} />
          <span style={SUB}>
            {t("ask.cm.reports", { n: r.reports })}
            {r.yours === null || r.verdict === null
              ? ""
              : ` · ${t("ask.cm.yours", { amount: money(r.yours) })}, ${t(`ask.cm.${r.verdict}`, { amount: money(r.diff) })}`}
          </span>
        </>
      ) : null}
      {community.kind === "jobs"
        ? community.rows.map((row) => (
            <Person key={`${row.by}${row.text}`} row={row} day={day(row.extra)} />
          ))
        : null}
      {community.kind === "parts"
        ? community.rows.map((row) => (
            <Person key={`${row.by}${row.text}`} row={row} price={row.extra} />
          ))
        : null}
      {community.kind === "people"
        ? community.rows.map((row) => <Person key={row.by} row={row} />)
        : null}
      {community.kind === "mine"
        ? community.rows.map((row) => (
            <Person
              key={`${row.by}${row.text}`}
              row={row}
              price={tag(row.extra)}
              taker={row.by !== ""}
            />
          ))
        : null}
      {community.kind === "over" || community.kind === "under"
        ? community.rows.map((row) => (
            <div key={row.item} style={ROW} data-part="community-row">
              <span>
                <b>{row.item}</b>
                <br />
                <span style={SUB}>
                  {money(row.low)}–{money(row.high)} ·{" "}
                  {t("ask.cm.yours", { amount: money(row.yours) })}
                </span>
              </span>
              <b>{t(`ask.cm.${community.kind}`, { amount: money(row.diff) })}</b>
            </div>
          ))
        : null}
      <Link to={to} style={LINK}>
        {t("ask.cm.open")}
      </Link>
    </div>
  );
}
