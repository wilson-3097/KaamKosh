// "Export" on the phone's jobs lists: the same PDF the web downloads, for the filters on screen.
// An icon in the title row's corner. Not for a technician: the shop's money is not theirs.
import { useState } from "react";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { exportParams } from "@/data/jobFilters.js";
import { useExportJobs } from "@/data/mutations.js";
import { useT } from "@/i18n/index.jsx";
import { saveBlob } from "@/lib/download.js";

const ICON = { width: "44px", height: "44px", margin: "0", boxSizing: "border-box" };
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
      <MIconButton
        icon="download"
        label={t("gap.jw.export.none")}
        title={t("gap.jw.export.none")}
        disabled={exporter.isPending}
        onClick={run}
        style={ICON}
      />
      {failed ? (
        <span role="alert" style={FAILED}>
          {t("gap.jw.export.failed")}
        </span>
      ) : null}
    </>
  );
}
