import { Ico } from "@/features/job/details/Ico.tsx";
import { useT } from "@/i18n/index.jsx";
import "./styles.js";

type T = (key: string, vars?: Record<string, unknown>) => string;

export interface SelectBarProps {
  count: number;
  /** How many jobs can be ticked (a confirmed job cannot). */
  of: number;
  onAll: () => void;
  onClear: () => void;
  onCancel: () => void;
  onDelete: () => void;
  inline?: boolean;
}

/** The bottom bar of select mode: "3 selected", Select all or Clear, Cancel, and the red Delete. */
export function SelectBar({
  count,
  of,
  onAll,
  onClear,
  onCancel,
  onDelete,
  inline,
}: SelectBarProps) {
  const t = useT() as T;
  const all = count > 0 && count === of;
  return (
    <section className={`cj-bar${inline ? " m" : ""}`} aria-label={t("cp.selBar")}>
      <div className="cj-sc">
        <b>{t("cp.selected", { n: count })}</b>
        <button type="button" onClick={all ? onClear : onAll}>
          {t(all ? "cp.clear" : "cp.selectAll")}
        </button>
      </div>
      <button type="button" className="jd-btn sm" onClick={onCancel}>
        {t("action.cancel")}
      </button>
      <button
        type="button"
        className="jd-btn sm cj-btn dg"
        disabled={count === 0}
        onClick={onDelete}
      >
        <Ico name="trash" />
        {t("cp.delete")}
      </button>
    </section>
  );
}
