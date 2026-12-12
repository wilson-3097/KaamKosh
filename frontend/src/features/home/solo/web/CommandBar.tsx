import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import HandsFreeToggle from "@/features/voice/HandsFreeToggle.jsx";
import { surfaceKind } from "@/features/voice/surface.js";
import { isMac } from "@/features/voice/undoKey.ts";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { registerComposer } from "@/features/voice/web/composerFocus.js";
import VoiceModal from "@/features/voice/web/VoiceModal.tsx";
import { useT } from "@/i18n/index.jsx";

import { Ic } from "./Ic.tsx";

// What a person might say. The speech parser reads Hinglish, so these are the same in every language.
export const SAY = [
  "Mehta ji ka bill 3000",
  "Naya job, Gupta ji ki scooty, chain badli",
  "Bose ji ne 1400 diye",
  "Aaj kitna baaki hai?",
  "Is mahine kitna kamaya?",
];
const ROTATE_MS = 3600;
const FIELDS = 'input, textarea, select, [contenteditable="true"]';
const TAKEN = 'button, a[href], summary, [role="button"], [role="menuitem"], [role="tab"]';

// biome-ignore lint/suspicious/noExplicitAny: the provider's value is plain JS with a documented shape
type Voice = Record<string, any>;

/** The dark command bar: mic, a rotating example, two example chips, the key hints and hands-free. The voice modal opens from the mic. */
export function CommandBar({ say = SAY }: { say?: string[] } = {}) {
  const t = useT() as (key: string) => string;
  const voice = useVoice() as Voice;
  const { attachDock, setContext, startListening, stopListening, submitText, phase } = voice;
  const usable = Boolean(voice.micAvailable) && !voice.micBlocked;
  const [typed, setTyped] = useState(false);
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const [out, setOut] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setContext({ screen: "home", jobId: null });
    return () => setContext({ screen: "jobs", jobId: null });
  }, [setContext]);
  useEffect(() => attachDock?.(), [attachDock]);

  const focusType = useCallback(() => {
    setTyped(true);
    requestAnimationFrame(() => input.current?.focus());
  }, []);
  useEffect(() => registerComposer(focusType), [focusType]);

  // The example changes by itself, with a cross-fade; reduced motion keeps the first one still.
  useEffect(() => {
    if (typed || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      setOut(true);
      setTimeout(() => {
        setAt((n) => (n + 1) % say.length);
        setOut(false);
      }, 300);
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, [typed, say.length]);

  const live = useRef({ voice, usable });
  live.current = { voice, usable };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const el = e.target instanceof Element ? e.target : null;
      const typing = Boolean(el?.closest(FIELDS));
      const now = surfaceKind(live.current.voice as never);
      if (e.key === "/") {
        if (typing || now === "listening" || now === "thinking") return;
        e.preventDefault();
        focusType();
      } else if (e.code === "Space" || e.key === " ") {
        if (e.repeat || e.shiftKey || !live.current.usable || typing || el?.closest(TAKEN)) return;
        e.preventDefault();
        if (now === "listening") stopListening();
        else if (now !== "thinking") startListening();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [focusType, startListening, stopListening]);

  function send(e: FormEvent) {
    e.preventDefault();
    const sentence = text.trim();
    if (!sentence || phase === "thinking") return;
    Promise.resolve(submitText(sentence)).then((r: { ok?: boolean } | undefined) => {
      if (r?.ok !== false) setText("");
    });
  }
  function pick(sentence: string) {
    setText(sentence);
    focusType();
  }

  const showType = typed || !usable;
  return (
    <section
      className="sh-card dark sh-cmd sh-in"
      style={{ "--i": 1 } as never}
      aria-label={t("w.home.cmd.label")}
    >
      {usable ? (
        <button
          type="button"
          className="sh-mic"
          data-voice-mic=""
          aria-label={t("w.home.cmd.speak")}
          onClick={startListening}
        >
          <Ic n="mic" s={26} w={2.25} />
        </button>
      ) : null}
      <div className="sh-say">
        <div className="sh-lbl">{t("w.home.cmd.label")}</div>
        {showType ? (
          <form className="sh-type" onSubmit={send}>
            <input
              ref={input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label={t("w.home.cmd.typeLabel")}
              placeholder={usable ? t("w.home.cmd.typePlaceholder") : t("w.home.cmd.noMic")}
              disabled={phase === "thinking"}
            />
            <button type="submit" className="sh-btn p" style={{ height: 44 }}>
              {t("w.home.cmd.send")}
            </button>
          </form>
        ) : (
          <div className={`sh-phrase${out ? " out" : ""}`} aria-live="off">
            “{say[at]}”<i className="sh-caret" />
          </div>
        )}
      </div>
      <div className="sh-right">
        <div className="sh-chips">
          {say.slice(0, 2).map((s) => (
            <button key={s} type="button" className="sh-chip" onClick={() => pick(s)}>
              <Ic n="mic" s={14} w={2.25} />“{s}”
            </button>
          ))}
        </div>
        <div className="sh-keys">
          <div className="sh-hint">
            <span className="sh-kbd">/</span>
            {t("w.home.key.type")}
            <span className="sh-kbd">{t("voice.kbd.space")}</span>
            {t("w.home.key.speak")}
            <span className="sh-kbd">{isMac() ? t("voice.kbd.undoMac") : t("voice.kbd.undo")}</span>
            {t("w.home.key.undo")}
          </div>
          <HandsFreeToggle tone="dark" />
        </div>
      </div>
      <VoiceModal />
    </section>
  );
}
