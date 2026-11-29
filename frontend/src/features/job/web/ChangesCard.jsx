// The Changes card of the web job page (en-gap-web-job): who changed what, before and after, and
// the sentence it was said in. Rows are the API's change log, newest first, as sent.
import { Avatar } from "@/components/ts/Avatar.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import { clock24, dayDiff, money, monthDay } from "@/lib/format.js";

const NONE = "—";
const WHO = { display: "inline-flex", alignItems: "center", gap: "8px" };
const STATUSES = new Set(["new", "in_progress", "waiting_parts", "completed"]);
const PAYMENTS = new Set(["received", "pending", "partial"]);
// The field names of the API's log and the words that name them (the same as the reply card's).
const FIELD_KEY = {
  amount: "reply.fact.amount",
  status: "reply.fact.status",
  payment: "reply.fact.payment",
  customer: "reply.fact.customer",
  vehicle: "reply.fact.vehicle",
  complaint: "reply.fact.complaint",
};

/** "16:02" for a change of today, else "Nov 27". */
function whenOf(lang, at) {
  if (!at) return NONE;
  return dayDiff(at) === 0 ? clock24(at) : monthDay(lang, at, { short: true });
}

/** A value of the log as it reads: money, a status or payment word, else the text as stored. */
function shown(t, field, value) {
  if (value === null || value === undefined || value === "") return NONE;
  if (field === "amount" && Number.isFinite(Number(value))) return money(Number(value));
  if (field === "status" && STATUSES.has(value)) return t(`status.${value}`);
  if (field === "payment" && PAYMENTS.has(value)) return t(`pay.${value}`);
  return String(value);
}

/** ChangesCard({ detail }): nothing is drawn while the job has no change in its log. */
export default function ChangesCard({ detail }) {
  const t = useT();
  const { lang } = useLang();
  const log = detail.log ?? [];
  if (log.length === 0) return null;
  // The sentence of a change is the update it belongs to: "as said", in the words that were said.
  const said = new Map((detail.timeline ?? []).map((item) => [item.id, item.transcript]));
  return (
    <WCard>
      <WCardHead title={t("gap.pw.changes")} subtitle={t("gap.pw.changesSub")} />
      <WTableFrame>
        <WTable minWidth={720} label={t("gap.pw.changes")}>
          <WTHead>
            <WTh>{t("gap.pw.when")}</WTh>
            <WTh>{t("gap.pw.who")}</WTh>
            <WTh>{t("gap.pw.what")}</WTh>
            <WTh>{t("gap.pw.before")}</WTh>
            <WTh>{t("gap.pw.after")}</WTh>
            <WTh>{t("gap.pw.asSaid")}</WTh>
          </WTHead>
          <tbody>
            {log.map((row) => {
              const who = pickField(lang, row, "by");
              const sentence = said.get(row.update_id);
              return (
                <tr key={row.id}>
                  <WTd>{whenOf(lang, row.at)}</WTd>
                  <WTd>
                    {who ? (
                      <span style={WHO}>
                        <Avatar name={who} size={28} />
                        {who}
                      </span>
                    ) : (
                      NONE
                    )}
                  </WTd>
                  <WTd>{FIELD_KEY[row.field] ? t(FIELD_KEY[row.field]) : row.field}</WTd>
                  <WTd>{shown(t, row.field, row.before)}</WTd>
                  <WTd>{shown(t, row.field, row.after)}</WTd>
                  <WTd>{sentence ? `“${sentence}”` : NONE}</WTd>
                </tr>
              );
            })}
          </tbody>
        </WTable>
      </WTableFrame>
    </WCard>
  );
}
