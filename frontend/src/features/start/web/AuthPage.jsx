// The frame of every web auth page: the dark page, the hero panel (en-web-login, en-web-signup) and
// the pane that centres the card. Every style is copied from the artboards' generated JSX.
import { Icon } from "@/components/ts/Icon.jsx";
import { FONT, SERIF } from "@/components/ts/tokens.js";
import { WBrandMark } from "@/components/ts/w/WBrand.jsx";
import { useT } from "@/i18n/index.jsx";

const PAGE = {
  minHeight: "100vh",
  boxSizing: "border-box",
  background: "var(--shell)",
  fontFamily: FONT,
  color: "var(--ink)",
  display: "flex",
  flexWrap: "wrap",
};
const HERO = {
  flex: "1 1 520px",
  minWidth: "0",
  margin: "12px",
  padding: "48px",
  borderRadius: "24px",
  background: "var(--primary-tint)",
  display: "flex",
  flexDirection: "column",
  gap: "28px",
  boxSizing: "border-box",
};
const HERO_COPY = { display: "flex", flexDirection: "column", gap: "14px" };
const HERO_HEAD = {
  fontFamily: SERIF,
  fontSize: "64px",
  lineHeight: "62px",
  letterSpacing: "-0.02em",
  color: "var(--ink-display)",
};
const HERO_LEDE = {
  fontSize: "17px",
  lineHeight: "1.5",
  color: "var(--ink-display)",
  maxWidth: "520px",
};
const STEPS = {
  margin: "0",
  padding: "0",
  listStyle: "none",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
};
const STEP_ROW = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  fontSize: "16px",
  color: "var(--ink-display)",
};
const STEP_DOT = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "28px",
  height: "28px",
  borderRadius: "999px",
  background: "var(--primary)",
  color: "#ffffff",
  fontSize: "13px",
  fontWeight: "600",
};
const SAMPLE = {
  marginTop: "auto",
  padding: "18px",
  borderRadius: "16px",
  background: "linear-gradient(180deg, var(--shell-raised), var(--shell-high))",
  color: "#ffffff",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  boxShadow: "var(--shadow-md)",
  maxWidth: "440px",
};
const SAMPLE_HEAD = { display: "flex", alignItems: "center", gap: "10px" };
const SAMPLE_CHIP = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "32px",
  height: "32px",
  flex: "none",
  borderRadius: "999px",
  background: "var(--success-soft-dark)",
  border: "1px solid var(--success-line-dark)",
};
const SAMPLE_TITLE = { fontSize: "15px", fontWeight: "600" };
const SAMPLE_TEXT = { fontSize: "15px", lineHeight: "1.5" };
const PANE = {
  minWidth: "0",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "48px 24px",
  boxSizing: "border-box",
};
const COLUMN = {
  width: "100%",
  maxWidth: "480px",
  display: "flex",
  flexDirection: "column",
  gap: "20px",
};
const CARD = {
  width: "100%",
  background: "var(--surface)",
  borderRadius: "16px",
  padding: "32px",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  gap: "20px",
};

/** The left panel of every auth page: the brand, the headline, the five steps, a sample reply. */
function Hero() {
  const t = useT();
  return (
    <section style={HERO}>
      <WBrandMark size={36} label={t("brand.name")} />
      <div style={HERO_COPY}>
        <span style={HERO_HEAD}>
          {t("w.start.hero.head1")}
          <i>{t("w.start.hero.head2")}</i>
          {t("w.start.hero.head3")}
        </span>
        <span style={HERO_LEDE}>{t("w.start.hero.lede")}</span>
      </div>
      <ol style={STEPS}>
        {[1, 2, 3, 4, 5].map((n) => (
          <li key={n} style={STEP_ROW}>
            <span style={STEP_DOT}>{n}</span>
            {t(`w.start.hero.step${n}`)}
          </li>
        ))}
      </ol>
      <div style={SAMPLE}>
        <div style={SAMPLE_HEAD}>
          <span style={SAMPLE_CHIP}>
            <Icon name="check" size={16} stroke="var(--success-text-dark)" strokeWidth={2} />
          </span>
          <span style={SAMPLE_TITLE}>{t("reply.title.saved")}</span>
        </div>
        <span style={SAMPLE_TEXT}>{t("w.start.hero.sample")}</span>
      </div>
    </section>
  );
}

/**
 * AuthPage({ wide = false, onSubmit, label, footer, children }): the dark page, the hero and the form pane that centres its
 * card. `wide` is the sign-up card (pane basis 560, card 640) against the login card (440, 480).
 * `children` are the card's content; `onSubmit` makes the card a form (Enter submits); `label` is the form's accessible name (aria-label).
 * `footer` sits under the card, on the dark page.
 */
export function AuthPage({ wide = false, onSubmit, label, footer, children }) {
  const pane = { ...PANE, flex: wide ? "1 1 560px" : "1 1 440px" };
  const card = { ...CARD, maxWidth: wide ? "640px" : "480px" };
  return (
    <main style={PAGE}>
      <Hero />
      <section style={pane}>
        <div style={footer ? COLUMN : { display: "contents" }}>
          {onSubmit ? (
            <form
              noValidate
              aria-label={label}
              style={card}
              onSubmit={(event) => {
                event.preventDefault();
                onSubmit();
              }}
            >
              {children}
            </form>
          ) : (
            <div style={card}>{children}</div>
          )}
          {footer}
        </div>
      </section>
    </main>
  );
}
