// "Export" on the phone's jobs lists: the same PDF the web downloads, for the filters on screen.
// Not for a technician: the shop's money is not theirs.
import { useState } from "react";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { exportParams } from "@/data/jobFilters.js";
import { useExportJobs } from "@/data/mutations.js";
import { useT } from "@/i18n/index.jsx";
import { saveBlob } from "@/lib/download.js";

/** Props: `filters` (the list's filters), `role`. */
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
      <MButton
        variant="secondary"
        size="48"
        icon="list"
        disabled={exporter.isPending}
        onClick={run}
      >
        {t("gap.jw.export.none")}
      </MButton>
      {failed ? <span role="alert">{t("gap.jw.export.failed")}</span> : null}
    </>
  );
}
