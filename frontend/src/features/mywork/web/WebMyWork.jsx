// web-raju-mywork: the finished work with its stamps, a stat strip, tabs, a table, and the card that
// shares the public work page. No voice panel (the artboard has none).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WFilterPill, WPillRow } from "@/components/ts/w/WFilters.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { WStatDivider, WStatGroup, WStatTile } from "@/components/ts/w/WStats.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useJobs, useMyWork } from "@/data/queries.js";
import { passportAddress } from "@/features/mywork/useShareLink.js";
import { ErrorLine } from "@/features/start/web/parts.jsx";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { chartMonth, istDay, monthDay } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";

const SHOWN_MS = 2000;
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

/** Put text on the clipboard; true when it worked. */
async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the old way
  }
  try {
    const box = document.createElement("textarea");
    box.value = text;
    box.setAttribute("readonly", "");
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.appendChild(box);
    box.select();
    const done = document.execCommand?.("copy") ?? false;
    box.remove();
    return done;
  } catch {
    return false;
  }
}

/**
 * The Copy link button's state: `copy()` puts the page's address on the clipboard and `copied` is
 * true for 2 seconds. (useShareLink would open the share sheet where there is one; a button called
 * "Copy link" copies.)
 */
function useCopyLink(token) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback(async () => {
    if (!token || !(await copyText(passportAddress(token)))) return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), SHOWN_MS);
  }, [token]);
  return { copy, copied };
}

/** "Jun 2026" / "जून 2026": the short month and the year of a moment. */
function monthShortYear(lang, value) {
  const month = istDay(value).slice(0, 7);
  return `${chartMonth(lang, month, "short")} ${month.slice(0, 4)}`;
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
  const { copy, copied } = useCopyLink(token);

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
        <ErrorLine>{t("err.notLoaded")}</ErrorLine>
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
                ? t("w.mywork.stat.since", { month: monthShortYear(lang, data.counts.since) })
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
                <WTh>{t("w.mywork.col.vehicle")}</WTh>
                <WTh>{t("w.mywork.col.work")}</WTh>
                <WTh>{t("w.mywork.col.date")}</WTh>
                <WTh>{t("w.mywork.col.stamp")}</WTh>
              </WTHead>
              <tbody>
                {shown.map((row) => (
                  <tr key={`${row.job_id}-${row.at}`}>
                    <WTd>{numbers.get(row.job_id) ?? ""}</WTd>
                    <WTd>{row.vehicle ?? ""}</WTd>
                    <WTd>{pick.line(row.work)}</WTd>
                    <WTd>{monthDay(lang, row.at, { short: true })}</WTd>
                    <WTd>
                      <Stamp stamp={row.stamp} />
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
      <WPageHead title={t("nav.mywork")} subtitle={t("w.mywork.subtitle")} />
      <WColumns>
        <WMain>{main}</WMain>
        <WSide>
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
          <WCard>
            <WCardHead title={t("w.mywork.yours.title")} />
            <span style={HINT}>{t("w.mywork.yours.help")}</span>
          </WCard>
        </WSide>
      </WColumns>
    </WebShell>
  );
}
