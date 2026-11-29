// The brand mark and the dark header of the signed-out pages. Lifted from en-login.
import { Icon } from "@/components/ts/Icon.jsx";
import { useT } from "@/i18n/index.jsx";

const MARK = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "40px",
  height: "40px",
  borderRadius: "10px",
  background: "var(--primary)",
};
const HEADER = {
  padding: "40px 24px 32px",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  color: "#ffffff",
};
const HEADER_ROW = { display: "flex", alignItems: "center", gap: "10px" };
const WORDMARK = { fontSize: "22px", fontWeight: "600" };
const TAGLINE = { fontSize: "16px", color: "var(--on-shell-muted)" };

/** BrandMark40(): the teal 40px square with the white mic. */
export function BrandMark40() {
  return (
    <span style={MARK}>
      <Icon name="mic" size={22} stroke="#ffffff" strokeWidth={2} />
    </span>
  );
}

/**
 * BrandHeader(): mark, the name and the tagline, on the dark column. Words: strings keys
 * "brand.name" and "brand.tagline". Its top padding grows by the device's top inset.
 */
export function BrandHeader() {
  const t = useT();
  return (
    <div className="kk-safe-top" style={{ ...HEADER, "--pt": "40px" }}>
      <div style={HEADER_ROW}>
        <BrandMark40 />
        <span style={WORDMARK}>{t("brand.name")}</span>
      </div>
      <div style={TAGLINE}>{t("brand.tagline")}</div>
    </div>
  );
}
