import { useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { IconButton } from "@/components/ts/r3/index.ts";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import { LANG_NAMES, LANGS, useLang, useT } from "@/i18n/index.jsx";

// The "Screen language" row of the account menu: one dropdown that shows the chosen language in its own
// script and lists the five when opened. Switching keeps the menu open.
const LOOK = {
  phone: { gap: "8px", caption: "15px", select: { height: "48px", fontSize: "17px" } },
  web: { gap: "6px", caption: "13px", select: { height: "36px", fontSize: "15px" } },
};

/** ScreenLangSelect({ variant: "phone" | "web" }) */
export function ScreenLangSelect({ variant }) {
  const t = useT();
  const { lang, setLang } = useLang();
  const id = useId();
  const look = LOOK[variant];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: look.gap }}>
      <label
        htmlFor={id}
        style={{ fontSize: look.caption, fontWeight: "600", color: "var(--ink-muted)" }}
      >
        {t("gap.account.screenLang")}
      </label>
      <select
        id={id}
        translate="no"
        value={lang}
        onChange={(event) => setLang(event.target.value)}
        style={{
          ...look.select,
          padding: "0 10px",
          borderRadius: "8px",
          border: "1px solid var(--line-strong)",
          background: "var(--surface)",
          color: "var(--ink)",
          fontFamily: "inherit",
          fontWeight: "500",
          cursor: "pointer",
        }}
      >
        {LANGS.map((code) => (
          <option key={code} value={code} lang={code}>
            {LANG_NAMES[code]}
          </option>
        ))}
      </select>
    </div>
  );
}

const POP = {
  position: "absolute",
  top: "calc(100% + 6px)",
  right: "0",
  zIndex: 60,
  minWidth: "176px",
  padding: "6px",
  display: "flex",
  flexDirection: "column",
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  boxShadow: "var(--shadow-md)",
};
const OPTION = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
  minHeight: "44px",
  padding: "0 12px",
  borderRadius: "8px",
  background: "transparent",
  border: "0",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "15px",
  fontWeight: "500",
  cursor: "pointer",
};

/** The globe in the top bar: a popover of the five languages; one tap applies and closes. */
export function LangGlobe({ sm = false }) {
  const t = useT();
  const { lang, setLang } = useLang();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  // Closing by Escape or a pick hands focus back to the globe (a pick unmounts the focused item).
  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) box.current?.querySelector("button")?.focus();
  }, []);
  // Opening puts focus on the language in use.
  useEffect(() => {
    if (open) box.current?.querySelector('[aria-checked="true"]')?.focus();
  }, [open]);
  const move = (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = [...event.currentTarget.querySelectorAll('[role="menuitemradio"]')];
    const at = items.indexOf(document.activeElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    items[(at + step + items.length) % items.length]?.focus();
    event.preventDefault();
  };
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && close();
    const onPointer = (event) => box.current?.contains(event.target) || setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [open, close]);
  return (
    <div ref={box} style={{ position: "relative", flex: "none" }}>
      <IconButton
        icon="globe"
        sm={sm}
        aria-label={t("shell.language")}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((on) => !on)}
        style={{
          background: "var(--bar-pill)",
          borderColor: "var(--bar-pill-line)",
          color: "var(--bar-ink)",
        }}
      />
      {open ? (
        <div
          role="menu"
          aria-label={t("shell.language")}
          translate="no"
          style={POP}
          onKeyDown={move}
        >
          {LANGS.map((code) => (
            <button
              key={code}
              type="button"
              role="menuitemradio"
              aria-checked={code === lang}
              lang={code}
              className="kk-hover-surface"
              onClick={(event) => {
                setLang(code);
                close(event.detail === 0); // a mouse or touch pick must not leave the globe's tooltip showing
              }}
              style={OPTION}
            >
              {LANG_NAMES[code]}
              {code === lang ? <Icon name="check" size={16} stroke="var(--neem)" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * "Listening for Hey KaamKosh": only while hands-free is on AND the browser really listens, so a
 * page without a voice dock never claims it. `compact` (phone) shows just the lit mic.
 */
export function HotwordPill({ compact = false }) {
  const t = useT();
  const hands = useContext(VoiceContext)?.handsFree;
  if (!hands?.on || !hands.listening) return null;
  const text = t("r3.nav.hotword");
  return (
    <span
      role="status"
      title={text}
      aria-label={compact ? text : undefined}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        flex: "none",
        minHeight: compact ? "32px" : "36px",
        padding: compact ? "0 8px" : "0 14px",
        borderRadius: "999px",
        background: "var(--bar-pill)",
        border: "1px solid var(--bar-pill-line)",
        color: "var(--bar-ink)",
        fontSize: "13px",
        fontWeight: "500",
        whiteSpace: "nowrap",
      }}
    >
      <Icon name="mic" size={16} stroke="var(--bar-on)" strokeWidth={1.8} />
      {compact ? null : text}
    </span>
  );
}
