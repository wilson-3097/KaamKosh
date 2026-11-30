// The one line under the main button of the sign-in and sign-up pages: the mic and Hands-free work
// best in Chrome, so the person hears it before they start. Not drawn on the artboards.
import { Icon } from "@/components/ts/Icon.jsx";
import { useT } from "@/i18n/index.jsx";

const NOTE = {
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "center",
  gap: "8px",
  lineHeight: "1.45",
  color: "var(--ink-muted)",
};
const ICON = { marginTop: "2px" };

/** BrowserNote({ variant: "mobile"|"web" }): the phone pages use 15px, the web card 14px. */
export default function BrowserNote({ variant = "mobile" }) {
  const t = useT();
  return (
    <p
      data-part="browser-note"
      style={{ ...NOTE, margin: "0", fontSize: variant === "web" ? "14px" : "15px" }}
    >
      <Icon name="lightbulb" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} style={ICON} />
      <span>{t("start.bestBrowser")}</span>
    </p>
  );
}
