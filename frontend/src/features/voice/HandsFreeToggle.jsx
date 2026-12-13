// The Hands-free switch of the voice area, on the phone dock (light) and the web panel (dark): on, the app
// listens for "Hey KaamKosh" and takes the next sentence with no tap. Draws nothing where the voice context
// has no hands-free (a screen without a voice loop).
import { useEffect, useId, useRef, useState } from "react";
import { HelpBulb } from "@/components/ts/HelpTip.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { handsNeedsAction, handsStatusKey } from "@/features/voice/handsWords.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { buzz } from "@/lib/haptic.ts";

const TONES = {
  light: { ink: "var(--ink)", muted: "var(--ink-muted)", off: "var(--line-strong)" },
  dark: { ink: "var(--on-shell)", muted: "var(--on-shell-muted)", off: "#4a4a4a" },
};
const ROW = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "4px 10px",
  minHeight: "32px",
};
const TRACK = {
  position: "relative",
  flex: "none",
  width: "40px",
  height: "24px",
  borderRadius: "999px",
  border: "0",
  padding: "0",
  cursor: "pointer",
};
const KNOB = {
  position: "absolute",
  top: "3px",
  left: "3px",
  width: "18px",
  height: "18px",
  borderRadius: "999px",
  background: "#ffffff",
};
const DOT = { flex: "none", width: "8px", height: "8px", borderRadius: "999px" };

const statusKey = handsStatusKey;
// True while the browser really listens for the wake phrase.
export const isLive = (hf) =>
  hf.on &&
  hf.available &&
  (hf.state ? hf.state === "listening" : hf.mode === "wake" && hf.listening);
// The switch's tap: while it is on and needs something (the microphone, a retry) it tries again; it never switches off then.
// A blocked mic or a dead listener cannot be fixed by a retry here: the tap then switches off.
export const tapSwitch = (hf) => {
  const retryable =
    hf.on && hf.retry && handsNeedsAction(hf) && (hf.state !== "error" || hf.available);
  if (retryable) return hf.retry();
  buzz(hf.on ? 8 : [12, 30, 18]); // a light buzz when the switch lands
  return hf.set(!hf.on);
};
const ACTION = {
  fontSize: "14px",
  color: "var(--primary-text)",
  textAlign: "left",
  padding: "0",
  textDecoration: "underline",
};

/**
 * What the person can do about an error: Retry (the focus goes there when it appears) and Turn off. The words of a
 * blocked microphone say where to allow it. Draws nothing for any other state.
 */
function ErrorActions({ hf, t, style }) {
  const retry = useRef(null);
  const shown = hf.on && hf.state === "error";
  const canRetry = Boolean(hf.available);
  useEffect(() => {
    if (shown && canRetry) retry.current?.focus();
  }, [shown, canRetry]);
  if (!shown) return null;
  return (
    <span style={{ display: "inline-flex", gap: "16px", ...style }}>
      {canRetry ? (
        <button
          ref={retry}
          type="button"
          className="kk-btn-reset"
          data-hands-retry=""
          onClick={() => hf.retry?.()}
          style={ACTION}
        >
          {t("voice.hf.retry")}
        </button>
      ) : null}
      <button
        type="button"
        className="kk-btn-reset"
        data-hands-off=""
        onClick={() => hf.set(false)}
        style={ACTION}
      >
        {t("voice.hf.turnOff")}
      </button>
    </span>
  );
}

// The phone dock's compact switch: a 44px round icon toggle (an ear: it listens for "Hey KaamKosh").
const ROUND = {
  position: "relative",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flex: "none",
  width: "44px",
  height: "44px",
  padding: "0",
  borderRadius: "999px",
  fontFamily: "inherit",
};
const CORNER_DOT = { ...DOT, position: "absolute", top: "6px", right: "6px" };

/**
 * The phone dock's one-row switch (`compact`): the same switch as an icon, lit when on, with the
 * listening dot. Its words go in the dock's hint line through HandsFreeStatus.
 */
function CompactToggle({ hf, t }) {
  const on = hf.on;
  const live = isLive(hf);
  const [bump, setBump] = useState(false);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={t("voice.hf.label")}
      title={`${t("voice.hf.label")}: ${t(statusKey(hf))}`}
      disabled={!hf.available && !hf.on}
      onClick={() => {
        setBump(true);
        tapSwitch(hf);
      }}
      onAnimationEnd={() => setBump(false)}
      data-hands-free=""
      data-hands-state={hf.state}
      className={bump ? "kk-btn-reset kk-bump" : "kk-btn-reset"}
      style={{
        ...ROUND,
        border: on ? "1px solid var(--primary-line)" : "1px solid var(--line)",
        background: on ? "var(--primary-soft)" : "var(--surface)",
        opacity: hf.available || hf.on ? 1 : 0.5,
        cursor: hf.available || hf.on ? "pointer" : "not-allowed",
      }}
    >
      <Icon
        name="ear"
        size={22}
        stroke={on ? "var(--primary-text)" : "var(--ink-muted)"}
        strokeWidth={1.75}
      />
      {live ? (
        <span
          className="kk-pulse"
          aria-hidden="true"
          style={{ ...CORNER_DOT, background: "var(--primary)" }}
        />
      ) : null}
    </button>
  );
}

/**
 * The hands-free words for the phone dock's single hint line: what it hears, or what went wrong.
 * When there is nothing to say (off and fine, or simply not supported here) the page's hint
 * (`fallback`) shows instead. `style` is the hint line's.
 */
export function HandsFreeStatus({ style, fallback }) {
  const t = useT();
  const hf = useVoice().handsFree;
  // Off and fine: the page's hint shows. Not available in this browser: the reason shows, as visible text.
  const quiet = !hf || (hf.available && !hf.on && !hf.error);
  if (quiet) return <div style={style}>{fallback}</div>;
  if (hf.on && (hf.error === "denied" || hf.state === "needs_permission")) {
    // The browser needs a tap before it opens the microphone.
    return (
      <button
        type="button"
        className="kk-btn-reset"
        data-hands-retry=""
        onClick={() => (hf.retry ? hf.retry() : hf.set(true))}
        style={{ ...style, color: "var(--primary-text)", padding: "0", width: "100%" }}
      >
        {t(statusKey(hf))}
      </button>
    );
  }
  if (hf.on && hf.disclosure && hf.state !== "error") {
    return (
      <span role="status" data-hands-disclosure="" style={style}>
        {t("voice.hf.disclosure")}
      </span>
    );
  }
  return (
    <span role="status" data-hands-state={hf.state} style={style}>
      {t(statusKey(hf))}
      <ErrorActions hf={hf} t={t} style={{ marginLeft: "12px" }} />
    </span>
  );
}

/** Props: `tone` "light" | "dark"; `compact` draws the phone dock's one-row switch. */
export default function HandsFreeToggle({ tone = "light", compact = false }) {
  const t = useT();
  const hf = useVoice().handsFree;
  const switchId = useId();
  if (!hf) return null;
  if (compact) {
    return (
      <>
        <HelpBulb text={t("help.handsfree")} />
        <CompactToggle hf={hf} t={t} />
        {hf.docked === false ? <ErrorActions hf={hf} t={t} style={{ marginLeft: "8px" }} /> : null}
      </>
    );
  }
  const c = TONES[tone];
  const live = isLive(hf);
  return (
    <div
      style={ROW}
      data-hands-free=""
      data-hands-state={hf.state}
      title={hf.on && hf.disclosure ? t("voice.hf.disclosure") : undefined}
    >
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={hf.on}
        aria-label={t("voice.hf.label")}
        aria-description={hf.on && hf.disclosure ? t("voice.hf.disclosure") : undefined}
        disabled={!hf.available && !hf.on}
        onClick={() => tapSwitch(hf)}
        style={{
          ...TRACK,
          background: hf.on ? "var(--primary)" : c.off,
          opacity: hf.available || hf.on ? 1 : 0.5,
          cursor: hf.available || hf.on ? "pointer" : "not-allowed",
        }}
      >
        <span
          className="kk-spring"
          style={{ ...KNOB, transform: hf.on ? "translateX(16px)" : "none" }}
        />
      </button>
      <label
        htmlFor={switchId}
        style={{
          fontSize: "14px",
          fontWeight: "600",
          color: c.ink,
          cursor: hf.available || hf.on ? "pointer" : "not-allowed",
        }}
      >
        {t("voice.hf.label")}
        {live ? (
          <span
            className="kk-pulse"
            aria-hidden="true"
            style={{
              ...DOT,
              background: "var(--primary)",
              display: "inline-block",
              marginLeft: "8px",
            }}
          />
        ) : null}
      </label>
      {hf.on && (hf.error === "denied" || hf.state === "needs_permission") ? (
        // The browser needs a tap before it opens the microphone.
        <button
          type="button"
          className="kk-btn-reset"
          data-hands-retry=""
          onClick={() => (hf.retry ? hf.retry() : hf.set(true))}
          style={ACTION}
        >
          {t(statusKey(hf))}
        </button>
      ) : hf.available && !hf.on && !hf.error ? null : (
        // Off and fine: the switch says it all.
        <span role="status" style={{ fontSize: "13px", color: c.muted }}>
          {t(statusKey(hf))}
        </span>
      )}
      {hf.on && hf.reason === "blocked" ? (
        <span style={{ flexBasis: "100%", fontSize: "13px", color: c.muted }}>
          {t("voice.hf.blockedHint")}
        </span>
      ) : null}
      <ErrorActions hf={hf} t={t} />
    </div>
  );
}
