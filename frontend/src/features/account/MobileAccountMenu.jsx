import { Dialog } from "radix-ui";
import { useEffect, useId, useRef } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { SCRIM } from "@/components/ts/tokens.js";
import { LANGS, useLang, useT } from "@/i18n/index.jsx";
import { useColumnHost } from "@/layouts/columnHost.js";
import { useIdentity } from "@/layouts/useIdentity.js";
import { useSections } from "@/session/sections.js";
import SpeechLangPicker from "./SpeechLangPicker.jsx";
import { useLogout } from "./useLogout.js";

// en-imran-menu: the tappable scrim over the whole column (drawn as <a aria-label="Close">).
const SCRIM_STYLE = { position: "absolute", inset: "0", background: SCRIM };
// The drawn top: 76px, plus the notch inset when there is one (the header moved down by it).
const PANEL = {
  position: "absolute",
  top: "calc(76px + env(safe-area-inset-top))",
  right: "12px",
  left: "12px",
  // a short phone scrolls the panel instead of cutting Log out off
  maxHeight: "calc(100% - 76px - env(safe-area-inset-top) - 12px)",
  overflowY: "auto",
  background: "var(--surface)",
  borderRadius: "16px",
  boxShadow: "var(--shadow-md)",
  padding: "16px",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
};
const IDENTITY = { display: "flex", alignItems: "center", gap: "12px" };
const IDENTITY_TEXT = { display: "flex", flexDirection: "column" };
const NAME = { fontSize: "18px", fontWeight: "600" };
const LINE = { fontSize: "16px", color: "var(--ink-muted)" };
// Not drawn (ARCHITECTURE 10.12): the team code of a team's manager, under the identity lines.
const TEAM_CODE = {
  display: "flex",
  alignItems: "baseline",
  gap: "8px",
  fontSize: "16px",
  color: "var(--ink-muted)",
};
const TEAM_CODE_VALUE = {
  fontWeight: "500",
  color: "var(--ink)",
  fontVariantNumeric: "tabular-nums",
};
const LANG_BLOCK = { display: "flex", flexDirection: "column", gap: "8px" };
const LANG_CAPTION = { fontSize: "15px", fontWeight: "600", color: "var(--ink-muted)" };
const LANG_TRACK = {
  display: "flex",
  gap: "4px",
  padding: "4px",
  borderRadius: "999px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
};
const LANG_OFF = {
  flex: "1",
  height: "40px",
  borderRadius: "999px",
  border: "0",
  fontFamily: "inherit",
  fontSize: "16px",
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
const ROWS = { display: "flex", flexDirection: "column" };
const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  height: "52px",
  padding: "0 4px",
  textDecoration: "none",
  color: "var(--ink)",
  fontSize: "17px",
  fontWeight: "500",
  borderTop: "1px solid var(--line)",
};
const ROW_DANGER = { ...ROW, color: "var(--danger-text)" };
const ROW_LABEL = { flex: "1" };

/**
 * The phone account menu (en-imran-menu): who is signed in, the language switch, My work and
 * Log out, over a scrim that closes it. Escape and a tap outside close it; focus returns to the
 * account button (`returnFocusRef`, or whatever had focus when the menu opened).
 */
export default function MobileAccountMenu({ open, onClose, returnFocusRef }) {
  const t = useT();
  const { lang, setLang } = useLang();
  const host = useColumnHost();
  const me = useIdentity();
  const sections = useSections();
  const { leave, leaving } = useLogout(onClose);
  const captionId = useId();
  const hasMyWork = sections.some((item) => item.key === "mywork");
  const owner = me.role === "manager" || me.role === "solo";
  const opener = useRef(null);

  // The element focused when the menu opens is where focus goes back to when it closes.
  useEffect(() => {
    if (open) opener.current = document.activeElement;
  }, [open]);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal container={host}>
        <Dialog.Overlay asChild>
          <button
            type="button"
            tabIndex={-1}
            aria-label={t("shell.close")}
            className="kk-btn-reset kk-fade-in"
            onClick={onClose}
            style={SCRIM_STYLE}
          />
        </Dialog.Overlay>
        <Dialog.Content
          aria-describedby={undefined}
          className="kk-fade-in"
          style={PANEL}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            (returnFocusRef?.current ?? opener.current)?.focus?.();
          }}
        >
          <div style={IDENTITY}>
            <Avatar name={me.name} size={44} />
            <div style={IDENTITY_TEXT}>
              <Dialog.Title asChild>
                <span style={NAME}>{me.name}</span>
              </Dialog.Title>
              <span style={LINE}>{me.roleLine}</span>
              {me.phone ? <span style={LINE}>{me.phone}</span> : null}
              {me.teamCode ? (
                <span data-part="team-code" style={TEAM_CODE}>
                  {t("shell.teamCode")}
                  <span style={TEAM_CODE_VALUE}>{me.teamCode}</span>
                </span>
              ) : null}
            </div>
          </div>
          <div style={LANG_BLOCK}>
            <span id={captionId} style={LANG_CAPTION}>
              {t("gap.account.screenLang")}
            </span>
            {/* biome-ignore lint/a11y/useSemanticElements: a two-button switch, not a form fieldset */}
            <div role="group" aria-labelledby={captionId} style={LANG_TRACK}>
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
          <SpeechLangPicker variant="phone" />
          <div style={ROWS}>
            {hasMyWork ? (
              <Link to="/my-work" onClick={onClose} className="kk-hover-surface" style={ROW}>
                <Icon name="shield-check" size={22} stroke="var(--ink)" strokeWidth={1.75} />
                <span style={ROW_LABEL}>{t("shell.mywork")}</span>
                <Icon name="chevron-right" size={20} stroke="var(--ink-muted)" strokeWidth={1.75} />
              </Link>
            ) : null}
            {owner ? (
              <Link to="/words" onClick={onClose} className="kk-hover-surface" style={ROW}>
                <Icon name="list" size={22} stroke="var(--ink)" strokeWidth={1.75} />
                <span style={ROW_LABEL}>{t("gap.account.words")}</span>
                <Icon name="chevron-right" size={20} stroke="var(--ink-muted)" strokeWidth={1.75} />
              </Link>
            ) : null}
            <button
              type="button"
              onClick={leave}
              disabled={leaving}
              aria-busy={leaving ? true : undefined}
              className="kk-btn-reset kk-hover-surface"
              style={ROW_DANGER}
            >
              <Icon name="log-out" size={22} stroke="var(--danger-text)" strokeWidth={1.75} />
              <span style={ROW_LABEL}>{t("shell.logout")}</span>
              <Icon name="chevron-right" size={20} stroke="var(--ink-muted)" strokeWidth={1.75} />
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
