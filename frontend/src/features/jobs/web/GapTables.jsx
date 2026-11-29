// The two job tables of the filter screens, styles lifted from the artboards:
// - MoneyTable (en-gap-web-filter): the flat list a sort by amount gives, one list with no day
//   headers: number, customer, done by, total, still due, payment. Money is drawn as the server's
//   labels.
// - TechTable (en-gap-web-tech): the technician's list, no money: number, customer, latest, due,
//   status.

import { Link } from "react-router-dom";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WPersonChip } from "@/components/ts/w/WPerson.jsx";
import { LateBadge, StatusBadge } from "@/features/job/web/jobParts.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import ProfitLine from "../ProfitLine.jsx";

const FRAME = {
  overflowX: "auto",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  background: "var(--surface)",
};
const TABLE = { width: "100%", borderCollapse: "collapse", fontFamily: "inherit" };
const THEAD = { background: "var(--surface-subtle)" };
const TH = {
  height: "36px",
  padding: "0 16px",
  textAlign: "left",
  fontSize: "13px",
  fontWeight: "500",
  color: "var(--ink-muted)",
  whiteSpace: "nowrap",
  borderBottom: "1px solid var(--line)",
};
const TD = {
  height: "36px",
  padding: "6px 16px",
  textAlign: "left",
  fontSize: "14px",
  color: "var(--ink)",
  verticalAlign: "middle",
  borderBottom: "1px solid var(--line)",
};
const NAME = { fontWeight: "500" };
const NAME_LINK = { color: "var(--ink)", textDecoration: "none" };
const MONEY = { fontWeight: "600" };
const OWED = { fontWeight: "600", color: "#b45309" };
const BADGES = { display: "flex", gap: "4px" };

const PAYMENT_TONE = {
  received: ["success", "wallet"],
  pending: ["warning", "clock"],
  partial: ["warning", "clock"],
};

function right(style) {
  return { ...style, textAlign: "right" };
}

// The row a history answer is about is tinted, as in the team's table.
function cell(style, hit) {
  return hit ? { ...style, background: "var(--primary-soft)" } : style;
}

function Names({ job, from, number }) {
  const names = [job.customer, job.vehicle].filter(Boolean).join(" · ");
  return (
    <Link to={`/jobs/${job.id}`} state={{ from }} style={NAME_LINK}>
      {number ? `${job.number} ` : ""}
      {names}
    </Link>
  );
}

/** MoneyTable({ jobs, from, highlightId }): `highlightId` tints one row. */
export function MoneyTable({ jobs, from, highlightId = null }) {
  const t = useT();
  const { lang } = useLang();
  return (
    <div style={FRAME}>
      <table aria-label={t("nav.jobCards")} style={{ ...TABLE, minWidth: "760px" }}>
        <thead style={THEAD}>
          <tr>
            <th scope="col" style={TH}>
              {t("w.shop.col.no")}
            </th>
            <th scope="col" style={TH}>
              {t("w.shop.col.customer")}
            </th>
            <th scope="col" style={TH}>
              {t("gap.jw.col.doneBy")}
            </th>
            <th scope="col" style={right(TH)}>
              {t("gap.jw.col.total")}
            </th>
            <th scope="col" style={right(TH)}>
              {t("gap.jw.col.due")}
            </th>
            <th scope="col" style={TH}>
              {t("gap.jw.col.payment")}
            </th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((job) => {
            const tone = PAYMENT_TONE[job.payment];
            const words = pickLine(lang, job.labels?.payment);
            const hit = job.id === highlightId;
            return (
              <tr key={job.id} data-job={job.id} data-highlight={hit ? "" : undefined}>
                <td style={cell(TD, hit)}>
                  <b>{job.number}</b>
                </td>
                <td style={cell(TD, hit)}>
                  <span style={NAME}>
                    <Names job={job} from={from} />
                  </span>
                </td>
                <td style={cell(TD, hit)}>
                  {job.assignee ? <WPersonChip name={job.assignee} /> : null}
                </td>
                <td style={cell(right(TD), hit)}>
                  <span style={MONEY}>{job.labels?.total}</span>
                  <ProfitLine job={job} />
                </td>
                <td style={cell(right(TD), hit)}>
                  <span style={job.due_amount > 0 ? OWED : MONEY}>{job.labels?.due_amount}</span>
                </td>
                <td style={cell(TD, hit)}>
                  {tone && words ? (
                    <WBadge tone={tone[0]} icon={tone[1]}>
                      {words}
                    </WBadge>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** TechTable({ jobs, from, highlightId }) */
export function TechTable({ jobs, from, highlightId = null }) {
  const t = useT();
  const { lang } = useLang();
  return (
    <div style={FRAME}>
      <table aria-label={t("nav.jobCards")} style={{ ...TABLE, minWidth: "720px" }}>
        <thead style={THEAD}>
          <tr>
            <th scope="col" style={TH}>
              {t("w.shop.col.no")}
            </th>
            <th scope="col" style={TH}>
              {t("w.shop.col.customer")}
            </th>
            <th scope="col" style={TH}>
              {t("gap.jw.col.latest")}
            </th>
            <th scope="col" style={TH}>
              {t("gap.jw.col.dueDay")}
            </th>
            <th scope="col" style={TH}>
              {t("gap.jw.col.status")}
            </th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((job) => {
            const hit = job.id === highlightId;
            return (
              <tr key={job.id} data-job={job.id} data-highlight={hit ? "" : undefined}>
                <td style={cell(TD, hit)}>
                  <b style={{ color: "var(--ink-muted)" }}>{job.number}</b>
                </td>
                <td style={cell(TD, hit)}>
                  <span style={NAME}>
                    <Names job={job} from={from} />
                  </span>
                </td>
                <td style={cell(TD, hit)}>{pickLine(lang, job.work)}</td>
                <td style={cell(TD, hit)}>{pickLine(lang, job.labels?.due)}</td>
                <td style={cell(TD, hit)}>
                  <div style={BADGES}>
                    <StatusBadge status={job.status} />
                    {job.overdue ? <LateBadge /> : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
