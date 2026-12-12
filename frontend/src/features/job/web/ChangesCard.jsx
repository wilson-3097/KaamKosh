// The Changes card of the web job page (en-gap-web-job): who changed what, before and after, and
// the sentence it was said in. Rows are the API's change log, newest first, as sent.
import { useState } from "react";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { SectionHead } from "@/components/ts/m/redesign/index.ts";
import { WCard } from "@/components/ts/w/WCard.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import { clock24, dayDiff, monthDay } from "@/lib/format.js";
import { changeLabel, changeRows, changeValue } from "../changeLog.js";

const LATEST = 3;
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
  const [all, setAll] = useState(false);
  const rows = changeRows(detail.log);
  if (rows.length === 0) return null;
  const log = all ? rows : rows.slice(0, LATEST);
  const title = t("rd.job.changesTitle");
  const read = t("rd.job.readChanges", {
    n: rows.length,
    last: [pickField(lang, rows[0], "by"), changeLabel(t, rows[0])].filter(Boolean).join(" "),
  });
  // The sentence of a change is the update it belongs to: "as said", in the words that were said.
  const said = new Map((detail.timeline ?? []).map((item) => [item.id, item.transcript]));
  return (
    <WCard>
      <SectionHead title={title} speakText={read} speakLabel={t("rd.job.listen", { title })} />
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
      {rows.length > LATEST ? (
        <button
          type="button"
          className="jd-btn sm"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? t("rd.job.showLess") : t("rd.job.showAll", { n: rows.length })}
        </button>
      ) : null}
    </WCard>
  );
}
