// "Export" on the phone's jobs lists: the same PDF the web downloads, for the filters on screen.
// An icon in the title row's corner. Not for a technician: the shop's money is not theirs.
import { useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { exportParams } from "@/data/jobFilters.js";
import { useExportJobs } from "@/data/mutations.js";
import { useT } from "@/i18n/index.jsx";
import { saveBlob } from "@/lib/download.js";

// 48px tap area around a 40px drawn circle (the toolbar's icon buttons share this look).
export const HIT = {
  position: "relative",
  display: "grid",
  placeItems: "center",
  width: "48px",
  height: "48px",
  padding: "0",
  border: "0",
  background: "transparent",
  color: "var(--ink)",
  cursor: "pointer",
};
export const DISC = {
  position: "absolute",
  width: "40px",
  height: "40px",
  borderRadius: "20px",
  border: "1px solid var(--line-a)",
  background: "var(--card)",
  pointerEvents: "none",
};
const FAILED = { flexBasis: "100%", fontSize: "14px", color: "var(--danger-text)" };

/** Props: `filters` (the list's filters), `role`. Sits in a wrapping row (the failure line wraps). */
export default function ExportButton({ filters, role }) {
  const t = useT();
  const exporter = useExportJobs();
  const [failed, setFailed] = useState(false);
  if (role === "technician") return null;

  async function run() {
    setFailed(false);
    try {
      const { filename, blob } = await exporter.mutateAsync(exportParams(filters).filters);
      saveBlob(filename, blob);
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label={t("gap.jw.export.none")}
        title={t("gap.jw.export.none")}
        disabled={exporter.isPending}
        onClick={run}
        style={{ ...HIT, opacity: exporter.isPending ? 0.5 : 1 }}
      >
        <span aria-hidden="true" style={DISC} />
        <span style={{ position: "relative", display: "grid" }}>
          <Icon name="download" size={20} strokeWidth={2} />
        </span>
      </button>
      {failed ? (
        <span role="alert" style={FAILED}>
          {t("gap.jw.export.failed")}
        </span>
      ) : null}
    </>
  );
}
