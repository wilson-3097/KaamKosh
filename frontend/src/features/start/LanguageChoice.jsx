// The language of this device, asked on the first page (sign-up) and offered on the log-in page: each language in
// its own script. Choosing one switches the screen at once. Nothing is asked before the home page any more.
import { Icon } from "@/components/ts/Icon.jsx";
import { LANG_NAMES, LANGS, useLang, useT } from "@/i18n/index.jsx";

const ROW = { display: "flex", flexWrap: "wrap", gap: "8px" };

/** LanguageChoice({ label }): a radio row of the five languages. */
export default function LanguageChoice({ label, grid = false }) {
  const { lang, setLang } = useLang();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      style={grid ? { ...ROW, display: "grid", gridTemplateColumns: "repeat(3, 1fr)" } : ROW}
    >
      {LANGS.map((code) => {
        const on = code === lang;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a button group that reads as radios, drawn as chips
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={on}
            lang={code}
            onClick={() => setLang(code)}
            style={{
              minHeight: "40px",
              padding: "0 14px",
              borderRadius: "999px",
              border: on ? "2px solid var(--primary)" : "1px solid var(--line-strong)",
              background: on ? "var(--primary-soft)" : "transparent",
              color: "var(--ink)",
              fontSize: "15px",
              fontWeight: on ? "600" : "400",
              cursor: "pointer",
            }}
          >
            {LANG_NAMES[code]}
          </button>
        );
      })}
    </div>
  );
}

// "en" first, as drawn
const ORDER = ["en", ...LANGS.filter((c) => c !== "en")];
const FIT = { kn: 0.86, ta: 0.7 }; // long scripts: the headline shrinks so it stays on two lines

const CSS = `
.lc-opt{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;width:100%;text-align:left;box-sizing:border-box;border:1px solid var(--rule);background:var(--card);color:var(--ink);border-radius:var(--r-m);cursor:pointer;box-shadow:var(--sh-2);font:inherit;transition:transform var(--dur-1),background var(--dur-1)}
.lc-opt:hover{background:var(--paper-2)}
.lc-opt:focus-visible{outline:3px solid var(--primary);outline-offset:2px}
.lc-opt[aria-checked=true]{background:var(--neem);color:var(--neem-ink);border-color:var(--neem-2)}
.lc-nat{display:block;font-family:var(--font-display);font-weight:700;letter-spacing:-.02em;line-height:1.15}
.lc-sub{display:block;font-size:13px;color:var(--muted)}
.lc-opt[aria-checked=true] .lc-sub{color:var(--neem-ink);font-weight:600}
.lc-dot{width:26px;height:26px;border-radius:50%;border:2px solid var(--rule);display:grid;place-items:center;box-sizing:border-box}
.lc-opt[aria-checked=true] .lc-dot{border-color:var(--neem-ink);background:var(--neem-ink)}
.lc-opt[aria-checked=true] .lc-dot::after{content:"";width:12px;height:12px;border-radius:50%;background:var(--neem)}
.lc-pv{background:var(--field);color:var(--field-ink);border-radius:24px;box-sizing:border-box}
.lc-tag{margin:0;font-family:var(--font-display);font-weight:800;letter-spacing:-.04em;line-height:1.04}
.lc-tag span{display:block;opacity:.72}
.lc-pv[lang]:not([lang=en]) .lc-tag{letter-spacing:0;line-height:1.3}
.lc-slip{position:relative;background:var(--card);color:var(--ink);border-radius:14px;box-shadow:var(--sh-1);display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:center;overflow:hidden}
.lc-slip::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--ok)}
.lc-stamp{grid-row:1/4;grid-column:2;display:inline-flex;align-items:center;gap:6px;border:2px solid var(--ok);color:var(--ok);border-radius:8px;padding:3px 10px;font:800 15px var(--font-display);transform:rotate(-6deg);white-space:nowrap}
.lc-orb{flex:none;border-radius:50%;background:var(--field-ink);color:var(--field);display:grid;place-items:center}
@media (prefers-reduced-motion:no-preference){.lc-in{animation:lc-in .3s var(--ease) both}.lc-opt{transition:transform var(--dur-1),background var(--dur-1)}.lc-opt:active{transform:translateY(1px)}}
@keyframes lc-in{from{opacity:0;transform:translateY(8px)}}
`;

/** LanguageOptions({ compact }): the five languages as one tap options; the checked one says "In use now". */
export function LanguageOptions({ compact = false }) {
  const { lang, setLang } = useLang();
  const t = useT();
  const move = (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = ORDER[(ORDER.indexOf(lang) + step + ORDER.length) % ORDER.length];
    setLang(next);
    e.currentTarget.querySelector(`[lang="${next}"]`)?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={t("r3.language.title")}
      onKeyDown={move}
      style={{
        display: "grid",
        gap: compact ? "8px" : "10px",
        gridTemplateColumns: compact ? "1fr 1fr" : "1fr",
      }}
    >
      <style>{CSS}</style>
      {ORDER.map((code) => {
        const on = code === lang;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a button group that reads as radios
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={on}
            lang={code}
            tabIndex={on ? 0 : -1}
            className="lc-opt"
            onClick={() => setLang(code)}
            style={{
              padding: compact ? "10px 14px" : "12px 20px",
              minHeight: compact ? "64px" : "72px",
              gridColumn: compact && code === "en" ? "1 / 3" : undefined,
            }}
          >
            <span>
              <span className="lc-nat" style={{ fontSize: compact ? "20px" : "26px" }}>
                {LANG_NAMES[code]}
              </span>
              <span className="lc-sub" lang={lang}>
                {on
                  ? t("r3.language.inUse")
                  : code === "en"
                    ? t("r3.language.default")
                    : t(`r3.language.nm.${code}`)}
              </span>
            </span>
            <span className="lc-dot" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

/** LanguagePreview({ compact }): the app in the chosen language: headline on --field, a job slip, the read-back. */
export function LanguagePreview({ compact = false }) {
  const { lang } = useLang();
  const t = useT();
  const tag = (compact ? 34 : 64) * (FIT[lang] ?? 1);
  return (
    <div
      className="lc-pv"
      lang={lang}
      style={{
        padding: compact ? "16px 18px 18px" : "34px 40px 36px",
        flex: compact ? "none" : "1",
        minWidth: 0,
      }}
    >
      <div key={lang} className="lc-in">
        <div style={{ fontSize: "13px", fontWeight: 600 }}>
          {t("r3.language.looksIn")} {LANG_NAMES[lang]}
        </div>
        <h2
          className="lc-tag"
          style={{ fontSize: `${tag}px`, marginTop: compact ? "10px" : "26px" }}
        >
          {t("r3.language.tag1")}
          <span>{t("r3.language.tag2")}</span>
        </h2>
        <div
          className="lc-slip"
          style={{
            padding: compact ? "11px 14px 11px 18px" : "16px 20px 16px 24px",
            marginTop: compact ? "14px" : "30px",
            maxWidth: "520px",
          }}
        >
          <b style={{ fontSize: compact ? "17px" : "20px" }}>{t("r3.language.who")}</b>
          <span className="lc-stamp">{t("r3.language.stamp")}</span>
          <span style={{ fontSize: "14px" }}>{t("r3.language.what")}</span>
          <span style={{ fontSize: "13px", color: "var(--muted)" }}>{t("r3.language.meta")}</span>
          <span style={{ gridColumn: "1 / 3", fontSize: "14px" }}>
            <b style={{ fontSize: compact ? "17px" : "20px" }}>{t("r3.language.amt")}</b>{" "}
            {t("r3.language.got")}
          </span>
        </div>
        <div
          style={{
            display: "flex",
            gap: "12px",
            alignItems: "flex-start",
            marginTop: compact ? "14px" : "30px",
            maxWidth: "560px",
          }}
        >
          <span className="lc-orb" aria-hidden="true" style={{ width: "40px", height: "40px" }}>
            <Icon name="mic" size={20} stroke="currentColor" strokeWidth={1.8} />
          </span>
          <div>
            <div style={{ fontSize: "13px", fontWeight: 600 }}>{t("r3.language.readsBack")}</div>
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                fontSize: compact ? "15px" : "20px",
                lineHeight: 1.35,
              }}
            >
              {t("r3.language.read")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
