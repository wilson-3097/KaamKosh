// "Changes" on the phone job page: the newest three, "Show all" for the rest, and a read-out of the latest.
import { useState } from "react";
import { SectionHead } from "@/components/ts/m/redesign/index.ts";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import { changeLabel, changeRows } from "../changeLog.js";
import type { Detail, T } from "../details/types.ts";
import { ChangeList } from "./ChangeList.tsx";

const LATEST = 3;

export function ChangesSection({ detail }: { detail: Detail }) {
  const t = useT() as T;
  const { lang } = useLang();
  const [all, setAll] = useState(false);
  const rows = changeRows(detail.log) as { id: number; at: string; field: string }[];
  if (rows.length === 0) return null;
  const latest = [...rows].sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id - a.id)[0];
  const who = pickField(lang, latest as never, "by");
  const title = t("rd.job.changesTitle");
  const read = t("rd.job.readChanges", {
    n: rows.length,
    last: [who, changeLabel(t, latest)].filter(Boolean).join(" "),
  });
  return (
    <section
      aria-label={title}
      data-part="changes-section"
      style={{ display: "flex", flexDirection: "column" }}
    >
      <SectionHead
        title={title}
        speakText={read}
        speakLabel={t("rd.job.listen", { title })}
        quiet
      />
      <ChangeList detail={detail} limit={all ? 1e9 : LATEST} />
      {rows.length > LATEST ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          style={{
            minHeight: 48,
            border: 0,
            background: "transparent",
            color: "var(--primary-text)",
            font: "inherit",
            fontWeight: 600,
            fontSize: 14,
            cursor: "pointer",
          }}
        >
          {all ? t("rd.job.showLess") : t("rd.job.showAll", { n: rows.length })}
        </button>
      ) : null}
    </section>
  );
}
