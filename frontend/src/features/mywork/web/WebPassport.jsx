// web-passport: the public work page of one person, on a wide screen. No session, no shell, no
// voice. The API sends the name, the trade, the count and the rows (date, work, stamp); the employer
// count and the "since" month are derived from the rows. "Work by type" and the vehicle of a row
// are drawn only when the API sends them (`work_types`, `vehicle`; it does not today).
import { useParams } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { FONT, SERIF } from "@/components/ts/tokens.js";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WBarCell } from "@/components/ts/w/WBars.jsx";
import { WBrandMark } from "@/components/ts/w/WBrand.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WStatDivider, WStatGroup, WStatTile } from "@/components/ts/w/WStats.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { barPct, passportFacts } from "@/data/derive.js";
import { usePassport } from "@/data/queries.js";
import { ErrorLine } from "@/features/start/web/parts.jsx";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { chartMonth, istDay, jobsCount } from "@/lib/format.js";

const RECENT_ROWS = 10;
const PAGE = {
  minHeight: "100vh",
  boxSizing: "border-box",
  background: "var(--surface-page)",
  fontFamily: FONT,
  color: "var(--ink)",
  padding: "32px 24px",
};
const COLUMN = {
  maxWidth: "1080px",
  margin: "0 auto",
  display: "flex",
  flexDirection: "column",
  gap: "20px",
};
const HERO = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-end",
  gap: "24px",
  padding: "48px",
  borderRadius: "24px",
  background: "var(--primary-tint)",
};
const HERO_NAME = { flex: "1 1 360px", display: "flex", flexDirection: "column", gap: "10px" };
const NAME = {
  fontFamily: SERIF,
  fontSize: "72px",
  lineHeight: "68px",
  letterSpacing: "-0.02em",
  color: "var(--ink-display)",
};
const TRADE = { fontSize: "18px", color: "var(--ink-display)" };
const ATTESTED = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  color: "var(--ink-display)",
};
const CARDS = { display: "flex", flexWrap: "wrap", gap: "16px" };
const FOOTNOTE = {
  margin: "0",
  textAlign: "center",
  fontSize: "14px",
  color: "var(--ink-muted)",
};
const BLOCK = {
  height: "240px",
  borderRadius: "24px",
  background: "var(--primary-tint)",
};

// FOUNDATION: format.js has no short month + year in the screen's script (monthYear is Latin in hi; the hi web artboards draw जून 2026)
/** "Nov 2026" / "नवं 2026": the short month and the year of a moment (never the day). */
export function monthShortYear(lang, value) {
  const month = istDay(value).slice(0, 7);
  return `${chartMonth(lang, month, "short")} ${month.slice(0, 4)}`;
}

/** The small brand row every state of the page starts with. */
function Brand() {
  const t = useT();
  return (
    <WBrandMark size={28} label={t("brand.name")}>
      <span style={{ fontSize: "14px", color: "var(--ink-muted)" }}>{t("w.passport.tagline")}</span>
    </WBrandMark>
  );
}

/** The stamp of a row: employer attested (success) or self recorded (info). */
function Stamp({ stamp }) {
  const t = useT();
  return stamp === "employer" ? (
    <WBadge tone="success" icon="shield-check">
      {t("stamp.employer")}
    </WBadge>
  ) : (
    <WBadge tone="info" icon="user-check">
      {t("stamp.self")}
    </WBadge>
  );
}

/** The work-type card: label, jobs and a bar each; only when the API sends `work_types`. */
function ByType({ types }) {
  const t = useT();
  const { lang } = useLang();
  const max = Math.max(...types.map((type) => type.jobs));
  return (
    <div style={{ flex: "1 1 320px", minWidth: "0" }}>
      <WCard>
        <WCardHead title={t("w.passport.byType.title")} />
        <WTableFrame>
          <WTable minWidth={420} label={t("w.passport.byType.title")}>
            <WTHead>
              <WTh>{t("w.passport.col.type")}</WTh>
              <WTh>{t("w.passport.col.jobs")}</WTh>
              <WTh>{t("w.passport.col.money")}</WTh>
            </WTHead>
            <tbody>
              {types.map((type) => (
                <tr key={type.type}>
                  <WTd>
                    <span style={{ fontWeight: "500" }}>{t(`worktype.${type.type}`)}</span>
                  </WTd>
                  <WTd>
                    <span style={{ color: "var(--ink-muted)" }}>{jobsCount(lang, type.jobs)}</span>
                  </WTd>
                  <WTd>
                    <WBarCell pct={barPct(type.jobs, max)} value={type.jobs} />
                  </WTd>
                </tr>
              ))}
            </tbody>
          </WTable>
        </WTableFrame>
      </WCard>
    </div>
  );
}

/** /p/:token on a wide screen (web-passport). */
export default function WebPassport() {
  const { token } = useParams();
  const t = useT();
  const { lang } = useLang();
  const pick = usePick();
  const query = usePassport(token);
  const page = query.data;

  let body;
  if (query.isPending) {
    body = <div role="status" aria-busy="true" style={BLOCK} />;
  } else if (!page && query.error?.code === "not_found") {
    body = (
      <p style={{ margin: "0", fontSize: "14px", color: "var(--ink-muted)" }}>
        {t("w.passport.notFound")}
      </p>
    );
  } else if (!page) {
    body = (
      <div
        style={{ display: "flex", flexDirection: "column", gap: "12px", alignItems: "flex-start" }}
      >
        <ErrorLine>{t("err.notLoaded")}</ErrorLine>
        <WButton onClick={() => query.refetch()}>{t("action.retry")}</WButton>
      </div>
    );
  } else {
    const { employer, since } = passportFacts(page);
    const trade = pick.line(page.trade);
    const recent = [...page.rows]
      .sort((a, b) => String(b.at).localeCompare(String(a.at)))
      .slice(0, RECENT_ROWS);
    const types = Array.isArray(page.work_types) ? page.work_types : [];
    const withVehicle = recent.some((row) => row.vehicle);
    body = (
      <>
        <section style={HERO}>
          <div style={HERO_NAME}>
            <h1 style={{ ...NAME, margin: "0", fontWeight: "400" }}>{page.name}</h1>
            {trade ? <span style={TRADE}>{trade}</span> : null}
          </div>
          {employer.length > 0 ? (
            <span style={ATTESTED}>
              <Icon name="shield-check" size={18} stroke="var(--ink-display)" strokeWidth={1.75} />
              {t("w.passport.attested", { jobs: jobsCount(lang, employer.length) })}
            </span>
          ) : null}
        </section>
        <WStatGroup>
          <WStatTile label={t("w.mywork.stat.completed")} value={page.count} />
          <WStatDivider />
          <WStatTile label={t("stamp.employer")} value={employer.length} />
          {since ? (
            <>
              <WStatDivider />
              <WStatTile label={t("w.passport.stat.since")} value={monthShortYear(lang, since)} />
            </>
          ) : null}
        </WStatGroup>
        <div style={CARDS}>
          {types.length > 0 ? <ByType types={types} /> : null}
          <div style={{ flex: "2 1 480px", minWidth: "0" }}>
            <WCard>
              <WCardHead title={t("w.passport.recent.title")} />
              <WTableFrame>
                <WTable minWidth={480} label={t("w.passport.recent.title")}>
                  <WTHead>
                    <WTh>{t("w.passport.col.work")}</WTh>
                    {withVehicle ? <WTh>{t("w.mywork.col.vehicle")}</WTh> : null}
                    <WTh>{t("w.passport.col.month")}</WTh>
                    <WTh>{t("w.mywork.col.stamp")}</WTh>
                  </WTHead>
                  <tbody>
                    {recent.map((row) => (
                      <tr key={`${row.at}-${pick.line(row.work)}`}>
                        <WTd>{pick.line(row.work)}</WTd>
                        {withVehicle ? <WTd>{row.vehicle ?? ""}</WTd> : null}
                        <WTd>{monthShortYear(lang, row.at)}</WTd>
                        <WTd>
                          <Stamp stamp={row.stamp} />
                        </WTd>
                      </tr>
                    ))}
                  </tbody>
                </WTable>
              </WTableFrame>
            </WCard>
          </div>
        </div>
        <p style={FOOTNOTE}>{t("w.passport.footnote")}</p>
      </>
    );
  }

  return (
    <main style={PAGE}>
      <div style={COLUMN}>
        <Brand />
        {body}
      </div>
    </main>
  );
}
