// web-raju-mywork: the finished work with its stamps, a stat strip, tabs, a table, and the card that
// shares the public work page. No voice panel (the artboard has none).
import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { loadFailedKey } from "@/api/errors.js";
import { Icon } from "@/components/ts/Icon.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WFilterPill, WPillRow } from "@/components/ts/w/WFilters.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { WStatDivider, WStatGroup, WStatTile } from "@/components/ts/w/WStats.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useJobs, useMyWork } from "@/data/queries.js";
import { StampBadge } from "@/features/mywork/StampBadge.jsx";
import { passportAddress, useShareLink } from "@/features/mywork/useShareLink.js";
import { ErrorLine } from "@/features/start/web/parts.jsx";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { monthDay, monthYearLocal } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";

const TABS = ["all", "employer", "self"];
const HINT = { fontSize: "14px", lineHeight: "1.5", color: "var(--ink-muted)" };
const LINK_FIELD = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  height: "40px",
  padding: "0 12px",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
  fontSize: "13px",
  color: "var(--ink-muted)",
};
const LINK_TEXT = { flex: "1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const BUTTONS = { display: "flex", gap: "8px" };
const BLOCK = {
  height: "120px",
  borderRadius: "12px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
};

/** /my-work on a wide screen (web-raju-mywork). */
export default function WebMyWork() {
  const t = useT();
  const { lang } = useLang();
  const pick = usePick();
  const { me } = useSession();
  const work = useMyWork();
  const jobs = useJobs();
  const [params, setParams] = useSearchParams();
  const asked = params.get("tab");
  const tab = TABS.includes(asked) ? asked : "all";
  const data = work.data;
  const token = data?.passport_token;
  const { copy, copied } = useShareLink(token, t("brand.name"));

  const rows = useMemo(
    () => [...(data?.rows ?? [])].sort((a, b) => String(b.at).localeCompare(String(a.at))),
    [data],
  );
  const numbers = useMemo(
    () => new Map((jobs.data?.jobs ?? []).map((job) => [job.id, job.number])),
    [jobs.data],
  );
  // Who gave the OK is not in the work list: it is read from the shop's jobs that are in it.
  const manager = useMemo(() => {
    const mine = new Set(rows.filter((row) => row.stamp === "employer").map((row) => row.job_id));
    return (jobs.data?.jobs ?? []).find((job) => mine.has(job.id) && job.confirmed_by)
      ?.confirmed_by;
  }, [rows, jobs.data]);
  // The vehicle column is drawn only when some row has one (a solo worker's rows do not).
  const withVehicle = rows.some((row) => row.vehicle);
  const shown = tab === "all" ? rows : rows.filter((row) => row.stamp === tab);
  const team = me?.shop?.kind === "team";

  let main;
  if (work.isPending) {
    main = <div role="status" aria-busy="true" style={BLOCK} />;
  } else if (!data) {
    main = (
      <div
        style={{ display: "flex", flexDirection: "column", gap: "12px", alignItems: "flex-start" }}
      >
        <ErrorLine>{t(loadFailedKey(work.error))}</ErrorLine>
        <WButton onClick={() => work.refetch()}>{t("action.retry")}</WButton>
      </div>
    );
  } else {
    main = (
      <>
        <WStatGroup>
          <WStatTile
            icon="check"
            tone="success"
            label={t("w.mywork.stat.completed")}
            value={data.count}
            sub={
              data.counts.since
                ? t("w.mywork.stat.since", {
                    month: monthYearLocal(lang, data.counts.since, { short: true }),
                  })
                : null
            }
          />
          <WStatDivider />
          <WStatTile
            icon="shield-check"
            tone="success"
            label={t("stamp.employer")}
            value={data.counts.employer}
            sub={manager ? t("w.mywork.stat.employerHelp", { manager }) : null}
          />
          <WStatDivider />
          <WStatTile
            icon="user-check"
            tone="info"
            label={t("stamp.self")}
            value={data.counts.self}
            sub={team ? t("w.mywork.stat.selfHelp") : null}
          />
        </WStatGroup>
        <WPillRow>
          <WFilterPill
            active={tab === "all"}
            count={data.count}
            onClick={() => setParams({}, { replace: true })}
          >
            {t("w.mywork.tab.all")}
          </WFilterPill>
          <WFilterPill
            active={tab === "employer"}
            count={data.counts.employer}
            onClick={() => setParams({ tab: "employer" }, { replace: true })}
          >
            {t("stamp.employer")}
          </WFilterPill>
          <WFilterPill
            active={tab === "self"}
            count={data.counts.self}
            onClick={() => setParams({ tab: "self" }, { replace: true })}
          >
            {t("stamp.self")}
          </WFilterPill>
        </WPillRow>
        {shown.length === 0 ? (
          <p style={{ ...HINT, margin: "0" }}>{t("w.mywork.empty")}</p>
        ) : (
          <WTableFrame>
            <WTable minWidth={640} label={t("nav.mywork")}>
              <WTHead>
                <WTh>{t("w.mywork.col.no")}</WTh>
                {withVehicle ? <WTh>{t("w.mywork.col.vehicle")}</WTh> : null}
                <WTh>{t("w.mywork.col.work")}</WTh>
                <WTh>{t("w.mywork.col.date")}</WTh>
                <WTh>{t("w.mywork.col.stamp")}</WTh>
              </WTHead>
              <tbody>
                {shown.map((row) => (
                  <tr key={`${row.job_id}-${row.at}`}>
                    <WTd>{numbers.get(row.job_id) ?? ""}</WTd>
                    {withVehicle ? <WTd>{row.vehicle ?? ""}</WTd> : null}
                    <WTd>{pick.line(row.work)}</WTd>
                    <WTd>{monthDay(lang, row.at, { short: true })}</WTd>
                    <WTd>
                      <StampBadge stamp={row.stamp} web />
                    </WTd>
                  </tr>
                ))}
              </tbody>
            </WTable>
          </WTableFrame>
        )}
      </>
    );
  }

  return (
    <WebShell>
      <WPageHead title={t("nav.mywork")} />
      <WColumns>
        <WMain>{main}</WMain>
        <WSide label={t("w.mywork.link.title")}>
          {token ? (
            <WCard>
              <WCardHead title={t("w.mywork.link.title")} />
              <span style={HINT}>{t("w.mywork.link.help")}</span>
              <div style={LINK_FIELD}>
                <Icon name="link" size={16} stroke="var(--ink-muted)" strokeWidth={1.75} />
                <span style={LINK_TEXT}>…/p/{token}</span>
              </div>
              <div style={BUTTONS}>
                <WButton icon="link" onClick={copy}>
                  <span aria-live="polite">
                    {copied ? t("w.mywork.copied") : t("w.mywork.copy")}
                  </span>
                </WButton>
                <WButton
                  variant="primary"
                  icon="chevron-right"
                  href={passportAddress(token)}
                  target="_blank"
                  rel="noopener"
                >
                  {t("w.mywork.open")}
                </WButton>
              </div>
            </WCard>
          ) : null}
        </WSide>
      </WColumns>
    </WebShell>
  );
}
