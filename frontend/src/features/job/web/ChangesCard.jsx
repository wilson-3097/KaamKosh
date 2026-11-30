// The Changes card of the web job page (en-gap-web-job): who changed what, before and after, and
// the sentence it was said in. Rows are the API's change log, newest first, as sent.
import { Avatar } from "@/components/ts/Avatar.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import { clock24, dayDiff, monthDay } from "@/lib/format.js";
import { changeLabel, changeRows, changeValue } from "../changeLog.js";

const NONE = "—";
const WHO = { display: "inline-flex", alignItems: "center", gap: "8px" };
/** "16:02" for a change of today, else "Nov 27". */
function whenOf(lang, at) {
  if (!at) return NONE;
  return dayDiff(at) === 0 ? clock24(at) : monthDay(lang, at, { short: true });
}

/** ChangesCard({ detail }): nothing is drawn while the job has no change in its log. */
export default function ChangesCard({ detail }) {
  const t = useT();
  const { lang } = useLang();
  const log = changeRows(detail.log);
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
                  <WTd>{changeLabel(t, row)}</WTd>
                  <WTd>{changeValue(t, lang, row.field, row.before) ?? NONE}</WTd>
                  <WTd>{changeValue(t, lang, row.field, row.after) ?? NONE}</WTd>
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
