// /my-work on the phone: a person's finished work with its stamps, and the share link
// (raju-mera-kaam).
import { Icon } from "@/components/ts/Icon.jsx";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MCard } from "@/components/ts/m/MCard.jsx";
import { MRowList } from "@/components/ts/m/MRowList.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { useJobs, useMyWork } from "@/data/queries.js";
import { useShareLink } from "@/features/mywork/useShareLink.js";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { dayDiff, monthDay } from "@/lib/format.js";

const BODY = { padding: "20px", gap: "12px" };

// raju-mera-kaam: the three numbers.
const TRIPLE = { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "12px" };
const CELL = { display: "flex", flexDirection: "column", gap: "2px" };
const CELL_NEXT = {
  display: "flex",
  flexDirection: "column",
  gap: "2px",
  borderLeft: "1px dashed var(--line)",
  paddingLeft: "12px",
};
const STAT_LABEL = { fontSize: "16px", color: "var(--ink-muted)" };
const STAT_VALUE = { fontSize: "24px", fontWeight: "600", fontVariantNumeric: "tabular-nums" };
const NOTE = { margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--ink-muted)" };

// One finished job. Later rows have the rule on top.
const ROW = { display: "flex", flexDirection: "column", gap: "6px", padding: "12px 0" };
const ROW_NEXT = { ...ROW, borderTop: "1px solid var(--line)" };
const ROW_HEAD = { display: "flex", gap: "8px", alignItems: "baseline" };
const ROW_NUMBER = { fontSize: "16px", fontWeight: "600", color: "var(--ink-muted)" };
const ROW_TITLE = { fontSize: "17px", fontWeight: "600" };
const ROW_DATE = { fontSize: "16px", color: "var(--ink-muted)" };
const ROW_WORK = { fontSize: "16px" };

// Undrawn states (ARCHITECTURE 10.18).
const BLOCK = { height: "84px", borderRadius: "8px", background: "var(--surface-subtle)" };
const FAILED = { display: "flex", flexDirection: "column", gap: "12px" };
const FAILED_LINE = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--danger-text)",
  fontSize: "16px",
  fontWeight: "500",
};
const EMPTY = { margin: "0", fontSize: "16px", color: "var(--ink-muted)" };

// The stamp badge as drawn: Self recorded (info, user-check), Employer attested (success).
const STAMP = {
  self: { tone: "info", icon: "user-check", key: "stamp.self" },
  employer: { tone: "success", icon: "shield-check", key: "stamp.employer" },
};

function Stat({ label, value, first = false }) {
  return (
    <div style={first ? CELL : CELL_NEXT}>
      <span style={STAT_LABEL}>{label}</span>
      <span style={STAT_VALUE}>{value}</span>
    </div>
  );
}

function ShareButton({ token }) {
  const t = useT();
  const { share, copied } = useShareLink(token, t("brand.name"));
  return (
    <MButton
      variant="secondary"
      size="48"
      icon={copied ? "check" : "link"}
      disabled={!token}
      onClick={share}
    >
      <span aria-live="polite">
        {copied ? t("m.shop.mywork.copied") : t("m.shop.mywork.share")}
      </span>
    </MButton>
  );
}

function Row({ row, number, first }) {
  const t = useT();
  const { lang } = useLang();
  const stamp = STAMP[row.stamp] ?? STAMP.self;
  const work = pickLine(lang, row.work);
  const today = dayDiff(row.at) === 0;
  return (
    <div style={first ? ROW : ROW_NEXT} data-job={row.job_id}>
      <div style={ROW_HEAD}>
        {number ? <span style={ROW_NUMBER}>{number}</span> : null}
        <span style={ROW_TITLE}>{row.vehicle || row.customer}</span>
        <span style={{ flex: "1" }} />
        <span style={ROW_DATE}>{today ? t("date.today") : monthDay(lang, row.at)}</span>
      </div>
      {work ? <span style={ROW_WORK}>{work}</span> : null}
      <div>
        <MBadge tone={stamp.tone} icon={stamp.icon}>
          {t(stamp.key)}
        </MBadge>
      </div>
    </div>
  );
}

/**
 * My work (raju-mera-kaam): Completed = Attested + Self, the ownership line, Share, then every
 * finished job newest first. The job number comes from the shop's list when the job is in it.
 */
export default function MobileMyWork() {
  const t = useT();
  const query = useMyWork();
  const jobs = useJobs();
  const work = query.data;
  const numbers = new Map((jobs.data?.jobs ?? []).map((job) => [job.id, job.number]));
  const rows = work?.rows ?? [];

  let list;
  if (work) {
    list =
      rows.length === 0 ? (
        <p style={EMPTY}>{t("m.shop.mywork.empty")}</p>
      ) : (
        <MRowList pad="2">
          {rows.map((row, index) => (
            <Row key={row.job_id} row={row} number={numbers.get(row.job_id)} first={index === 0} />
          ))}
        </MRowList>
      );
  } else if (query.isError) {
    const offline = query.error?.code === "network";
    list = (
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
    list = (
      <div
        role="status"
        aria-busy="true"
        style={{ display: "flex", flexDirection: "column", gap: "12px" }}
      >
        <div style={BLOCK} />
        <div style={BLOCK} />
        <div style={BLOCK} />
      </div>
    );
  }

  return (
    <MobileShell body={BODY}>
      <MBackLink to="/jobs">{t("m.shop.back.jobs")}</MBackLink>
      <PageTitle24>{t("nav.mywork")}</PageTitle24>
      <MCard pad="16" gap="12">
        <div style={TRIPLE}>
          <Stat first label={t("status.completed")} value={work?.count ?? 0} />
          <Stat label={t("m.shop.mywork.attested")} value={work?.counts?.employer ?? 0} />
          <Stat label={t("m.shop.mywork.self")} value={work?.counts?.self ?? 0} />
        </div>
        <p style={NOTE}>{t("m.shop.mywork.yours")}</p>
        <ShareButton token={work?.passport_token} />
      </MCard>
      {list}
    </MobileShell>
  );
}
