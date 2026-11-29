// /p/:token on the phone: the public work page of one person (raju-passport). No login, no shell,
// no voice; never a customer, a plate or a price.
import { useParams } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MRankBarRow } from "@/components/ts/m/MBars.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MCard } from "@/components/ts/m/MCard.jsx";
import { CardHead } from "@/components/ts/m/MTitles.jsx";
import { FONT, SERIF } from "@/components/ts/tokens.js";
import { barPct, passportFacts } from "@/data/derive.js";
import { usePassport } from "@/data/queries.js";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import MobileFrame from "@/layouts/MobileFrame.jsx";
import { istDay, jobsCount } from "@/lib/format.js";

// raju-passport: the page, the hero, the two counts, the rows and the footnote.
const PAGE = {
  minHeight: "100dvh",
  boxSizing: "border-box",
  background: "var(--surface-page)",
  padding: "20px",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
  fontFamily: FONT,
  color: "var(--ink)",
};
const HERO = {
  padding: "28px 24px",
  borderRadius: "16px",
  background: "var(--primary-tint)",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
};
const EYEBROW = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "16px",
  color: "var(--ink-display)",
};
const NAME = {
  fontFamily: SERIF,
  fontSize: "48px",
  lineHeight: "48px",
  letterSpacing: "-0.02em",
  color: "var(--ink-display)",
};
const TRADE = { fontSize: "17px", color: "var(--ink-display)" };
const STATS = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px" };
const STAT_LABEL = { fontSize: "16px", color: "var(--ink-muted)" };
const STAT_VALUE = { fontSize: "24px", fontWeight: "600" };
const ROW = { display: "flex", flexDirection: "column", gap: "6px", padding: "12px 0" };
const ROW_NEXT = { ...ROW, borderTop: "1px solid var(--line)" };
const ROW_WORK = { fontSize: "17px", fontWeight: "500" };
const ROW_META = { fontSize: "16px", color: "var(--ink-muted)" };
const FOOTNOTE = {
  margin: "0",
  fontSize: "16px",
  lineHeight: "1.5",
  color: "var(--ink-subtle)",
  textAlign: "center",
};

// Undrawn states (ARCHITECTURE 10.18).
const BLOCK = { borderRadius: "8px", background: "var(--surface-subtle)" };
const MESSAGE = { margin: "0", fontSize: "16px", color: "var(--ink-muted)" };
const FAILED = { display: "flex", flexDirection: "column", gap: "12px" };
const FAILED_LINE = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--danger-text)",
  fontSize: "16px",
  fontWeight: "500",
};

// The stamp badge as drawn: Self recorded (info, user-check), Employer attested (success).
const STAMP = {
  self: { tone: "info", icon: "user-check", key: "stamp.self" },
  employer: { tone: "success", icon: "shield-check", key: "stamp.employer" },
};

/**
 * "Jun 2026" / "जून 2026": the artboards write the month in the screen's script on this page.
 * FOUNDATION: monthYear() is Latin in both languages (right for "Customer since"), so the
 * passport takes its month names from the date.* strings.
 */
function useMonthYear() {
  const t = useT();
  const { lang } = useLang();
  return (value) => {
    const [year, month] = istDay(value).split("-");
    const name = t(`date.${lang === "hi" ? "month" : "monthShort"}.${Number(month)}`);
    return `${name} ${year}`;
  };
}

function Stat({ label, value }) {
  return (
    <MCard pad="14" gap="2">
      <span style={STAT_LABEL}>{label}</span>
      <span style={STAT_VALUE}>{value}</span>
    </MCard>
  );
}

function Content({ page }) {
  const t = useT();
  const { lang } = useLang();
  const monthYear = useMonthYear();
  const facts = passportFacts(page);
  const trade = pickLine(lang, page.trade);
  const since = facts.since ? t("m.shop.passport.since", { month: monthYear(facts.since) }) : "";
  const rows = [...page.rows].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  // The API sends no work by type today: the card is drawn only when it does.
  const types = Array.isArray(page.work_types) ? page.work_types : [];
  const mostJobs = Math.max(0, ...types.map((type) => type.jobs));

  return (
    <>
      <div style={HERO}>
        <span style={EYEBROW}>
          <Icon name="shield-check" size={18} stroke="var(--ink-display)" strokeWidth={1.75} />
          {t("m.shop.passport.eyebrow")}
        </span>
        <h1 style={{ ...NAME, margin: "0", fontWeight: "400" }}>{page.name}</h1>
        {trade || since ? (
          <span style={TRADE}>{[trade, since].filter(Boolean).join(" · ")}</span>
        ) : null}
      </div>
      <div style={STATS}>
        <Stat label={t("m.shop.passport.completed")} value={page.count} />
        <Stat label={t("stamp.employer")} value={facts.employer.length} />
      </div>
      {types.length > 0 ? (
        <MCard pad="20" gap="14">
          <CardHead title={t("m.shop.passport.byType")} />
          {types.map((type) => (
            <MRankBarRow
              key={type.type}
              label={t(`worktype.${type.type}`)}
              count={jobsCount(lang, type.jobs)}
              amount=""
              pct={barPct(type.jobs, mostJobs)}
            />
          ))}
        </MCard>
      ) : null}
      {rows.length > 0 ? (
        <MCard pad="20" gap="6">
          <CardHead title={t("m.shop.passport.recent")} />
          <div>
            {rows.map((row, index) => {
              const stamp = STAMP[row.stamp] ?? STAMP.self;
              const work = pickLine(lang, row.work);
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: passport rows carry no id and the list never reorders
                <div key={`${row.at}-${index}`} style={index === 0 ? ROW : ROW_NEXT}>
                  {work ? <span style={ROW_WORK}>{work}</span> : null}
                  <span style={ROW_META}>
                    {[row.vehicle, monthYear(row.at)].filter(Boolean).join(" · ")}
                  </span>
                  <div>
                    <MBadge tone={stamp.tone} icon={stamp.icon}>
                      {t(stamp.key)}
                    </MBadge>
                  </div>
                </div>
              );
            })}
          </div>
        </MCard>
      ) : null}
      <p style={FOOTNOTE}>{t("m.shop.passport.privacy")}</p>
    </>
  );
}

/**
 * The public page. Its own query, kept when the session drops. A token nobody has gives "Not
 * found"; a failed load with nothing to show gives a line and Retry.
 */
export default function MobilePassport() {
  const { token } = useParams();
  const t = useT();
  const query = usePassport(token);

  let content;
  if (query.data) {
    content = <Content page={query.data} />;
  } else if (query.error?.code === "not_found") {
    content = <p style={MESSAGE}>{t("m.shop.passport.notFound")}</p>;
  } else if (query.isError) {
    const offline = query.error?.code === "network";
    content = (
      <div style={FAILED}>
        <div role="alert" style={FAILED_LINE}>
          <Icon name={offline ? "wifi-off" : "triangle-alert"} size={18} strokeWidth={1.75} />
          {offline ? t("err.network") : t("err.notLoaded")}
        </div>
        <MButton variant="secondary" size="48" onClick={() => query.refetch()}>
          {t("action.retry")}
        </MButton>
      </div>
    );
  } else {
    content = (
      <div
        role="status"
        aria-busy="true"
        style={{ display: "flex", flexDirection: "column", gap: "14px" }}
      >
        <div style={{ ...BLOCK, height: "150px" }} />
        <div style={{ ...BLOCK, height: "80px" }} />
        <div style={{ ...BLOCK, height: "200px" }} />
      </div>
    );
  }

  return (
    <MobileFrame bare>
      <main style={PAGE}>{content}</main>
    </MobileFrame>
  );
}
