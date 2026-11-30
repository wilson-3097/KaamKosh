import { HelpBulb } from "@/components/ts/HelpTip.jsx";
import { useReadbackTip } from "@/features/voice/useReadbackTip.js";
import { useT } from "@/i18n/index.jsx";

/** The read-back's help bulb: drawn for the first three read-backs only. Mount it once per read-back. */
export default function ReadbackBulb({ style }) {
  const t = useT();
  const show = useReadbackTip();
  return show ? <HelpBulb text={t("help.readback")} style={style} /> : null;
}
