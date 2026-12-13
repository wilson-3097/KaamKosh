// The one line under the main button of the sign-in and sign-up pages: the mic and Hands-free work
// best in Chrome, so the person hears it before they start. Not drawn on the artboards.
import { useT } from "@/i18n/index.jsx";

const NOTE = {
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "center",
  gap: "8px",
  lineHeight: "1.45",
  color: "var(--ink-muted)",
};

/** BrowserNote({ variant: "mobile"|"web" }): the phone pages use 15px, the web card 14px. */
export default function BrowserNote({ variant = "mobile" }) {
  const t = useT();
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  if (/Chrome\//.test(ua) && !/Edg|OPR|SamsungBrowser/.test(ua)) return null;
  return (
    <p
      data-part="browser-note"
      style={{ ...NOTE, margin: "0", fontSize: variant === "web" ? "14px" : "15px" }}
    >
      <span>{t("start.bestBrowser")}</span>
    </p>
  );
}
