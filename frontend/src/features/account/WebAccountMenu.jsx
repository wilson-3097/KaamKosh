import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { FONT } from "@/components/ts/tokens.js";
import { LANGS, useLang, useT } from "@/i18n/index.jsx";
import { useIdentity } from "@/layouts/useIdentity.js";
import { useSections } from "@/session/sections.js";
import SpeechLangPicker from "./SpeechLangPicker.jsx";
import { useLogout } from "./useLogout.js";

// en-web-imran-menu, at a one-row header.
const AT_REST = { top: "60px", right: "20px" };

/** The popover's drawn style at a given place (top and right in the artboard's order). */
function menuStyle({ top, right }) {
  return {
    position: "absolute",
    top,
    right,
    width: "320px",
    background: "var(--surface)",
    borderRadius: "12px",
    border: "1px solid var(--line)",
    boxShadow: "var(--shadow-md)",
    padding: "14px",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    fontFamily: FONT,
    color: "var(--ink)",
  };
}
const IDENTITY = { display: "flex", alignItems: "center", gap: "10px" };
const IDENTITY_TEXT = { display: "flex", flexDirection: "column" };
const NAME = { fontSize: "15px", fontWeight: "600" };
const SUBLINE = { fontSize: "13px", color: "var(--ink-muted)" };
// Not drawn (ARCHITECTURE 10.12): the team code of a team's manager, at the web's 13/14px.
const TEAM_CODE = {
  display: "flex",
  alignItems: "baseline",
  gap: "6px",
  fontSize: "13px",
  color: "var(--ink-muted)",
};
const TEAM_CODE_VALUE = {
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--ink)",
  fontVariantNumeric: "tabular-nums",
};
const LANG_BLOCK = { display: "flex", flexDirection: "column", gap: "6px" };
const LANG_LABEL = { fontSize: "13px", fontWeight: "600", color: "var(--ink-muted)" };
const LANG_TRACK = {
  display: "flex",
  gap: "2px",
  padding: "4px",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
};
const LANG_OFF = {
  flex: "1",
  height: "32px",
  borderRadius: "6px",
  border: "0",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: "600",
  cursor: "pointer",
  background: "transparent",
  color: "var(--ink-muted)",
  boxShadow: "none",
};
const LANG_ON = {
  ...LANG_OFF,
  background: "var(--surface)",
  color: "var(--ink)",
  boxShadow: "var(--shadow-xs)",
};
const LINKS = {
  borderTop: "1px solid var(--line)",
  paddingTop: "6px",
  display: "flex",
  flexDirection: "column",
};
const ITEM = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  height: "40px",
  padding: "0 8px",
  borderRadius: "8px",
  textDecoration: "none",
  color: "var(--ink)",
  fontSize: "14px",
  fontWeight: "500",
};
const ITEM_DANGER = { ...ITEM, color: "var(--danger-text)" };

/** Keeps the popover 4px under the account pill and right-aligned with it, as the header wraps. */
function useAnchoredPlace(open, anchorRef) {
  const [place, setPlace] = useState(AT_REST);
  useLayoutEffect(() => {
    if (!open) return undefined;
    function measure() {
      const pill = anchorRef.current;
      const root = pill?.offsetParent;
      if (!pill || !root) return;
      setPlace({
        top: `${pill.offsetTop + pill.offsetHeight + 4}px`,
        right: `${root.clientWidth - pill.offsetLeft - pill.offsetWidth}px`,
      });
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open, anchorRef]);
  return place;
}

/**
 * The web account menu (en-web-imran-menu): who is signed in, the language switch, My work and
 * Log out. No scrim: Escape (focus back to the pill) or a click outside closes it.
 */
export default function WebAccountMenu({ open, onClose, anchorRef }) {
  const t = useT();
  const { lang, setLang } = useLang();
  const me = useIdentity();
  const sections = useSections();
  const { leave, leaving } = useLogout(onClose);
  const menuRef = useRef(null);
  const labelId = useId();
  const place = useAnchoredPlace(open, anchorRef);
  const hasMyWork = sections.some((item) => item.key === "mywork");
  const owner = me.role === "manager" || me.role === "solo";
  const subline = [me.roleLine, me.phone].filter(Boolean).join(" · ");

  useEffect(() => {
    if (!open) return undefined;
    menuRef.current?.querySelector("button, a")?.focus({ preventScroll: true });
    function onKey(event) {
      if (event.key !== "Escape") return;
      onClose();
      anchorRef.current?.focus();
    }
    function onPointer(event) {
      const target = event.target;
      if (menuRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      onClose();
    }
    // Tabbing out of the menu closes it, so the keyboard is never left on the page body.
    const node = menuRef.current;
    function onFocusOut(event) {
      if (node?.contains(event.relatedTarget) || anchorRef.current?.contains(event.relatedTarget)) {
        return;
      }
      onClose();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer, true);
    node?.addEventListener("focusout", onFocusOut);
    return () => {
      node?.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;
  return (
    <div
      ref={menuRef}
      role="dialog"
      aria-label={t("shell.accountMenu")}
      className="kk-fade-in"
      style={menuStyle(place)}
    >
      <div style={IDENTITY}>
        <Avatar name={me.name} size={36} />
        <div style={IDENTITY_TEXT}>
          <span style={NAME}>{me.name}</span>
          <span style={SUBLINE}>{subline}</span>
          {me.teamCode ? (
            <span data-part="team-code" style={TEAM_CODE}>
              {t("shell.teamCode")}
              <span style={TEAM_CODE_VALUE}>{me.teamCode}</span>
            </span>
          ) : null}
        </div>
      </div>
      <div style={LANG_BLOCK}>
        <span id={labelId} style={LANG_LABEL}>
          {t("gap.account.screenLang")}
        </span>
        {/* biome-ignore lint/a11y/useSemanticElements: a two-button switch, not a form fieldset */}
        <div role="group" aria-labelledby={labelId} style={LANG_TRACK}>
          {LANGS.map((code) => (
            <button
              key={code}
              type="button"
              lang={code}
              aria-pressed={lang === code}
              onClick={() => {
                if (lang !== code) setLang(code);
              }}
              style={lang === code ? LANG_ON : LANG_OFF}
            >
              {t(`lang.${code}`)}
            </button>
          ))}
        </div>
      </div>
      <SpeechLangPicker variant="web" />
      <div style={LINKS}>
        {hasMyWork ? (
          <Link to="/my-work" onClick={onClose} className="kk-hover-surface" style={ITEM}>
            <Icon name="shield-check" size={16} stroke="var(--ink)" strokeWidth={1.75} />
            {t("shell.mywork")}
          </Link>
        ) : null}
        {owner ? (
          <Link to="/words" onClick={onClose} className="kk-hover-surface" style={ITEM}>
            <Icon name="list" size={16} stroke="var(--ink)" strokeWidth={1.75} />
            {t("gap.account.words")}
          </Link>
        ) : null}
        <button
          type="button"
          onClick={leave}
          disabled={leaving}
          aria-busy={leaving ? true : undefined}
          className="kk-btn-reset kk-hover-surface"
          style={ITEM_DANGER}
        >
          <Icon name="log-out" size={16} stroke="var(--danger-text)" strokeWidth={1.75} />
          {t("shell.logout")}
        </button>
      </div>
    </div>
  );
}
