// The brand mark and the dark header of the signed-out pages. Lifted from en-login.
import { Icon } from "@/components/ts/Icon.jsx";
import { SERIF } from "@/components/ts/tokens.js";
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
  background:
    "radial-gradient(120% 90% at 100% 0%, rgba(30,138,122,0.45) 0%, rgba(30,138,122,0) 60%)",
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

const HERO = {
  padding: "36px 24px 34px",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  color: "#ffffff",
  // a soft teal glow at the top right of the dark column
  background:
    "radial-gradient(120% 90% at 100% 0%, rgba(30,138,122,0.45) 0%, rgba(30,138,122,0) 60%)",
};
const HEADLINE = {
  margin: "0",
  fontFamily: SERIF,
  fontSize: "34px",
  lineHeight: "1.12",
  fontWeight: "400",
};
const STEPS = { display: "flex", flexWrap: "wrap", gap: "8px" };
const STEP = {
  fontSize: "13px",
  padding: "6px 12px",
  borderRadius: "999px",
  background: "rgba(255,255,255,0.1)",
  color: "rgba(255,255,255,0.85)",
};

/**
 * BrandHero(): the log-in page's header: the mark and name, the promise in large type ("Say the work. It is
 * saved.") and the three steps as small pills. Same dark column as BrandHeader; only the log-in page uses it.
 */
export function BrandHero() {
  const t = useT();
  return (
    <div className="kk-safe-top" style={{ ...HERO, "--pt": "36px" }}>
      <div style={HEADER_ROW}>
        <BrandMark40 />
        <span style={WORDMARK}>{t("brand.name")}</span>
      </div>
      <h1 style={HEADLINE}>
        {t("w.start.hero.head1")}
        <em style={{ color: "#7fd6c6" }}>{t("w.start.hero.head2")}</em>
        {t("w.start.hero.head3")}
      </h1>
      <div style={STEPS}>
        {["step1", "step2", "step4"].map((key) => (
          <span key={key} style={STEP}>
            {t(`w.start.hero.${key}`)}
          </span>
        ))}
      </div>
    </div>
  );
}
