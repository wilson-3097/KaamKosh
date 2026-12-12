// "Changes" under the voice panel of the customer page: the job's change log as a short timeline, newest first.
// Same rows and words as the job page's Changes card (changeLog.js), set for a narrow column.
import { useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { changeLabel, changeRows, changeValue } from "@/features/job/changeLog.js";
import type { Detail, T } from "@/features/job/details/types.ts";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import { clock24, dayDiff, monthDay } from "@/lib/format.js";
import "./cardsCss.js";

const LATEST = 4;
type Row = { id: number; at: string; field: string; after: unknown };

export default function ChangesTimeline({ detail }: { detail: Detail }) {
  const t = useT() as T;
  const { lang } = useLang();
  const [all, setAll] = useState(false);
  const rows = [...(changeRows(detail.log) as Row[])].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id - a.id,
  );
  const shown = all ? rows : rows.slice(0, LATEST);
  return (
    <section className="wa-card" aria-label={t("rd.job.changesTitle")} data-part="changes">
      <h3>
        <span>{t("rd.job.changesTitle")}</span>
        <span className="wa-fine">{rows.length}</span>
      </h3>
      {rows.length === 0 ? <p className="wa-fine">{t("wa.chg.empty")}</p> : null}
      <div>
        {shown.map((row) => {
          const who = pickField(lang, row as never, "by") as string;
          const after = changeValue(t, lang, row.field, row.after);
          return (
            <div className="wa-ev" key={row.id}>
              <span className="wa-dot">
                <Icon name="check" size={12} strokeWidth={2.5} style={undefined} />
              </span>
              <span>
                {[changeLabel(t, row), after].filter(Boolean).join(" · ")}
                {who ? (
                  <small className="wa-fine" style={{ display: "block" }}>
                    {who}
                  </small>
                ) : null}
              </span>
              <span className="wa-fine">
                {dayDiff(row.at) === 0 ? clock24(row.at) : monthDay(lang, row.at, { short: true })}
              </span>
            </div>
          );
        })}
      </div>
      {rows.length > LATEST ? (
        <button type="button" className="wa-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t("rd.job.showLess") : t("rd.job.showAll", { n: rows.length })}
        </button>
      ) : null}
    </section>
  );
}
