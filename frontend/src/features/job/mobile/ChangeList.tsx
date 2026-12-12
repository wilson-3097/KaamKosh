// The mockup's change list: a small round icon on a thin line, what changed, and when on the right.
import { Icon } from "@/components/ts/Icon.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { clock24, dayDiff, shortDate } from "@/lib/format.js";
import { changeLabel, changeRows, changeValue } from "../changeLog.js";
import type { Detail, T } from "../details/types.ts";

const ICON: Record<string, string> = { payment: "coin", status: "check", deleted_at: "x" };

/** The newest `limit` changes of the job (all by default), newest first. Nothing is drawn without changes. */
export function ChangeList({ detail, limit }: { detail: Detail; limit?: number }) {
  const t = useT() as T;
  const { lang } = useLang();
  const all = changeRows(detail.log) as {
    id: number;
    at: string;
    field: string;
    before: unknown;
    after: unknown;
    update_id?: number | null;
  }[];
  const rows = [...all]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id - a.id)
    .slice(0, limit ?? all.length);
  if (rows.length === 0) return null;
  const said = new Map<number, unknown>();
  for (const item of detail.timeline ?? []) if (item.text) said.set(item.id, item.text);
  return (
    <div
      data-part="changes"
      style={{
        background: "var(--card)",
        border: "1px solid var(--line-a)",
        borderRadius: "var(--r-card)",
        padding: "6px var(--pad-card)",
        display: "grid",
      }}
    >
      {rows.map((row, i) => {
        const before = changeValue(t, lang, row.field, row.before);
        const after = changeValue(t, lang, row.field, row.after);
        const label = changeLabel(t, row);
        const text = (
          before === null ? `${label} ${after ?? ""}` : `${label} ${before} → ${after ?? ""}`
        ).trim();
        const sentence = row.update_id != null ? said.get(row.update_id) : null;
        const when = dayDiff(row.at) === 0 ? clock24(row.at) : shortDate(lang, row.at);
        return (
          <div
            key={row.id}
            data-change={row.field}
            style={{
              display: "grid",
              gridTemplateColumns: "20px 1fr auto",
              gap: 10,
              alignItems: "start",
              padding: "8px 0",
              fontSize: 13,
              position: "relative",
            }}
          >
            {i < rows.length - 1 ? (
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: 9,
                  top: 28,
                  bottom: -8,
                  width: 2,
                  background: "var(--line-a)",
                }}
              />
            ) : null}
            <span
              aria-hidden="true"
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                background: "var(--neem-soft)",
                color: "var(--neem)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Icon
                name={ICON[row.field] ?? "pencil"}
                size={12}
                strokeWidth={2.25}
                style={undefined}
              />
            </span>
            <span style={{ minWidth: 0 }}>
              <span style={{ fontSize: 14 }}>
                <b style={{ fontWeight: 600 }}>{pickField(lang, row, "by")}</b>
                {` · ${text}`}
              </span>
              {sentence ? (
                <small style={{ display: "block", color: "var(--muted)" }}>
                  {`“${pickLine(lang, sentence as never)}”`}
                </small>
              ) : null}
            </span>
            <small style={{ color: "var(--muted)" }}>{when}</small>
          </div>
        );
      })}
    </div>
  );
}
