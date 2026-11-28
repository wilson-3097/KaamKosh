// The KaamKosh mark and word. Three near-duplicates, kept apart: 32 in the dark top nav
// (en-web-imran-jobs), 36 on the auth hero (en-web-login), 28 on the public work page
// (en-web-passport, followed there by the page's own "· Work record").
import { Icon } from "@/components/ts/Icon.jsx";

const ROW = { display: "flex", alignItems: "center", gap: "10px" };
const MARK_32 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "32px",
  height: "32px",
  borderRadius: "8px",
  background: "var(--primary)",
};
const MARK_36 = { ...MARK_32, width: "36px", height: "36px", borderRadius: "10px" };
const MARK_28 = { ...MARK_32, width: "28px", height: "28px" };
const WORD_32 = { fontSize: "15px", fontWeight: "600", color: "#ffffff" };
const WORD_36 = { fontSize: "16px", fontWeight: "600", color: "var(--ink-display)" };
const WORD_28 = { fontSize: "14px", fontWeight: "600" };

const BY = {
  32: { mark: MARK_32, icon: 18, word: WORD_32 },
  36: { mark: MARK_36, icon: 20, word: WORD_36 },
  28: { mark: MARK_28, icon: 16, word: WORD_28 },
};

/**
 * WBrandMark({ size = 32, label, children })
 * size 32 (nav, white word), 36 (auth hero, ink-display word), 28 (passport, ink word).
 * label: the word (pass t("brand.name")). children: drawn after the word in the same row.
 */
export function WBrandMark({ size = 32, label, children }) {
  const look = BY[size] ?? BY[32];
  return (
    <div style={ROW}>
      <span style={look.mark}>
        <Icon name="mic" size={look.icon} stroke="#ffffff" strokeWidth={2} />
      </span>
      <span style={look.word}>{label}</span>
      {children}
    </div>
  );
}
