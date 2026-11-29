import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { SheetTitle22 } from "@/components/ts/m/MTitles.jsx";
import { TITLE_ID } from "@/features/voice/shared.js";
import { useT } from "@/i18n/index.jsx";

// en-mic-permission: the mic explainer inside the bottom sheet.
const CIRCLE_ROW = { display: "flex", justifyContent: "center", paddingTop: "8px" };
const CIRCLE = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "96px",
  height: "96px",
  borderRadius: "999px",
  background: "var(--primary-soft)",
  border: "1px solid var(--primary-line)",
};
const BODY = {
  margin: "0",
  fontSize: "17px",
  lineHeight: "1.5",
  color: "var(--ink-muted)",
  textAlign: "center",
};
const NOTE = {
  margin: "0",
  fontSize: "16px",
  lineHeight: "1.5",
  color: "var(--ink-subtle)",
  textAlign: "center",
};
const BUTTONS = { display: "flex", flexDirection: "column", gap: "10px" };

/**
 * The inside of the sheet while the voice loop asks for the mic: Allow mic opens the browser's
 * prompt, Type instead closes the explainer and opens the text box.
 * Props: onAllow(), onType().
 */
export default function PermissionSheet({ onAllow, onType }) {
  const t = useT();
  return (
    <>
      <div style={CIRCLE_ROW}>
        <span style={CIRCLE}>
          <Icon name="mic" size={44} stroke="var(--primary-text)" strokeWidth={1.75} />
        </span>
      </div>
      <SheetTitle22 center id={TITLE_ID}>
        {t("m.voice.permission.title")}
      </SheetTitle22>
      <p style={BODY}>{t("m.voice.permission.body")}</p>
      <p style={NOTE}>{t("m.voice.permission.note")}</p>
      <div style={BUTTONS}>
        <MButton variant="primary" size="56" icon="mic" onClick={onAllow}>
          {t("m.voice.permission.allow")}
        </MButton>
        <MButton variant="secondary" size="56" icon="keyboard" onClick={onType}>
          {t("m.voice.permission.typeInstead")}
        </MButton>
      </div>
    </>
  );
}
