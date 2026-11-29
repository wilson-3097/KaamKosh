// "Why not?": the manager's three reasons for sending a cost request back (meena-job137).
import { useId } from "react";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MBottomSheet } from "@/components/ts/m/MSheet.jsx";
import { SheetTitle22 } from "@/components/ts/m/MTitles.jsx";
import { useT } from "@/i18n/index.jsx";

const REASONS = ["customer_refused", "wrong_amount", "not_needed"];

const SUB = { margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--ink-muted)" };
const OPTIONS = { display: "flex", flexDirection: "column", gap: "10px" };

/**
 * The sheet over the job page. `who` is "137 Fernandes · Pulsar" and `amount` the estimate, both
 * ready-made text. A reason calls `onPick(reason)`; Cancel, the scrim and Escape call `onClose`.
 * While the answer is on its way the buttons are busy; a failure shows a line under them.
 */
export default function ReasonSheet({
  open,
  who,
  amount,
  busy = false,
  failed = false,
  onPick,
  onClose,
}) {
  const t = useT();
  const titleId = useId();
  return (
    <MBottomSheet open={open} onClose={onClose} gap="14px" labelledBy={titleId}>
      <SheetTitle22 id={titleId}>{t("m.shop.reason.title")}</SheetTitle22>
      <p style={SUB}>{t("m.shop.reason.sub", { who, amount })}</p>
      <div style={OPTIONS}>
        {REASONS.map((reason) => (
          <MButton
            key={reason}
            variant="secondary"
            size="56"
            align="start"
            busy={busy}
            data-reason={reason}
            onClick={() => onPick(reason)}
          >
            {t(`reason.${reason}`)}
          </MButton>
        ))}
      </div>
      {failed ? <MErrorLine icon="wifi-off">{t("reply.network")}</MErrorLine> : null}
      <MButton variant="ghost" onClick={onClose}>
        {t("action.cancel")}
      </MButton>
    </MBottomSheet>
  );
}
