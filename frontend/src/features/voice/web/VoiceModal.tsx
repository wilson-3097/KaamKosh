import {
  type CSSProperties,
  type FormEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { Modal } from "@/components/ts/Modal.jsx";
import { DARK_VARS } from "@/components/ts/w/dark/Panel.jsx";
import {
  BTN,
  ContextChip,
  FOOT,
  GO,
  HeldFoot,
  HINT,
  Ic,
  Orb,
  prefersReduced,
  ReadBack,
  ROUND,
  SAY,
  STATE,
  type Stage,
  SUB,
  TIMER,
  TITLE,
  Words,
} from "@/features/voice/mobile/VoiceFlow.tsx";
import ReadbackBulb from "@/features/voice/ReadbackBulb.jsx";
import {
  TITLE_ID,
  useHeldLook,
  useReadback,
  useReplyActions,
  useReplyLook,
} from "@/features/voice/shared.js";
import { surfaceKind } from "@/features/voice/surface.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { countdown } from "@/lib/format.js";
import { focusComposer } from "./composerFocus.js";
import HeardBox from "./HeardBox.jsx";
import { barsOf } from "./ListeningBlock.jsx";
import ReplyCard from "./ReplyCard.jsx";

// The web voice modal: every step of a voice turn (listening, understanding, read-back, a question, a failure, the
// save) in one dark dialog that grows from the mic. The panel itself only shows the idle controls.
// biome-ignore lint/suspicious/noExplicitAny: the provider's value is plain JS with a documented shape
type Voice = Record<string, any>;

// "Latched" = the modal is open. It is closed only by an explicit close (button, Escape, scrim while idle), by the
// save finishing, or by the person dismissing an answer. A turn that ends with nothing (silence, a stop) leaves it open
// on the "I did not catch that" view. Held outside React so a panel that re-mounts does not lose it.
let latched = false;
const subs = new Set<() => void>();
const setLatched = (next: boolean) => {
  if (latched === next) return;
  latched = next;
  for (const fn of subs) fn();
};
const subscribe = (fn: () => void) => {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
};
const getLatched = () => latched;
/** Test helper: forget an open modal. */
export const resetVoiceModal = () => setLatched(false);

const SAVED_CLOSE_MS = 2600;
// Replies that are a failure or "did not understand": the modal says so and offers Speak again.
const FAILS = new Set([
  "not_understood",
  "not_heard",
  "network",
  "slow_down",
  "too_large",
  "not_saved",
  "gave_up",
  "drifted",
  "nothing_saved",
  "speech_down",
]);
const CATCH = new Set(["not_understood", "not_heard", "gave_up", "drifted", "nothing_saved"]);
const REPLY_KINDS = new Set(["answer", "message", "question", "saved"]);

const SCRIM: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 59,
  background: "rgba(6,14,11,0.62)",
};
const CARD: CSSProperties = {
  ...(DARK_VARS as CSSProperties),
  position: "fixed",
  left: "50%",
  top: "50%",
  zIndex: 60,
  boxSizing: "border-box",
  width: "min(520px, calc(100vw - 32px))",
  maxHeight: "calc(100dvh - 32px)",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  background: "var(--shell)",
  color: "var(--on-shell)",
  border: "1px solid var(--line-a-dark)",
  borderRadius: 24,
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
  transition: "transform 420ms var(--ease), opacity 240ms var(--ease)",
};
const TOP: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
  padding: "14px 14px 0 18px",
  minHeight: 62,
};
const BODY: CSSProperties = {
  flex: "1 1 auto",
  minHeight: 0,
  minWidth: 0,
  overflowY: "auto",
  overflowX: "hidden",
  padding: "4px 20px 12px",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 12,
};
const WRAP: CSSProperties = { minWidth: 0, overflowWrap: "anywhere" };
const LIST: CSSProperties = { display: "flex", flexDirection: "column", gap: 8, width: "100%" };
export const CHOICE: CSSProperties = {
  boxSizing: "border-box",
  width: "100%",
  minWidth: 0,
  minHeight: 48,
  padding: "10px 14px",
  display: "flex",
  flexDirection: "column",
  gap: 2,
  textAlign: "left",
  fontFamily: "inherit",
  color: "inherit",
  background: "var(--shell-overlay)",
  border: "1px solid var(--line-a-dark)",
  borderRadius: 14,
  cursor: "pointer",
};
export const CLAMP: CSSProperties = {
  ...WRAP,
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: 2,
  overflow: "hidden",
  textOverflow: "ellipsis",
  fontSize: 15,
  fontWeight: 600,
  lineHeight: 1.35,
};
const INPUT: CSSProperties = {
  flex: 1,
  minWidth: 0,
  height: 48,
  padding: "0 14px",
  borderRadius: 14,
  border: "1px solid #3a4040",
  background: "var(--shell-overlay)",
  color: "inherit",
  fontFamily: "inherit",
  fontSize: 15,
};
const FILLED: CSSProperties = { ...BTN, height: 48, borderRadius: 24 };

function Tick() {
  return (
    <span
      data-part="tick"
      style={{
        width: 72,
        height: 72,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        background: "var(--primary-dark-text)",
        flex: "none",
      }}
    >
      <svg className="kk-tick" width="36" height="36" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          fill="none"
          stroke="#04140d"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export default function VoiceModal() {
  const voice = useVoice() as Voice;
  const t0 = useT();
  const t = (key: string, vars?: Record<string, string | number>) => t0(key, vars);
  const { lang } = useLang();
  const look = useReplyLook("web");
  const held = useHeldLook();
  const readback = useReadback();
  const { onAction, onRow, onChip } = useReplyActions(look, {
    focusComposer: () => {
      focusComposer();
    },
  });
  const open = useSyncExternalStore(subscribe, getLatched, () => false);
  const kind: string | null = surfaceKind(voice as Parameters<typeof surfaceKind>[0]);
  const [starting, setStarting] = useState(false);
  const [blockedNote, setBlockedNote] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const live = useRef(voice);
  live.current = voice;
  const prevKind = useRef<string | null>(null);
  // A modal left latched by a panel that went away, with no turn on, must not appear from nowhere.
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    if (surfaceKind(live.current as Parameters<typeof surfaceKind>[0]) === null) setLatched(false);
    setReady(true);
  }, []);
  const prevBlocked = useRef(Boolean(voice.micBlocked));

  // Open on any step; close only when an answer the person was looking at is dismissed (OK, No, Close).
  useEffect(() => {
    const was = prevKind.current;
    prevKind.current = kind;
    if (voice.handsTurn) return; // the hands-free card draws this turn
    if (kind !== null && kind !== "permission") {
      setStarting(false);
      setLatched(true);
    } else if (kind === null && was && REPLY_KINDS.has(was) && !starting) setLatched(false);
  }, [kind, voice.handsTurn, starting]);
  // A refused microphone says so here instead of leaving a silent panel.
  useEffect(() => {
    const was = prevBlocked.current;
    prevBlocked.current = Boolean(voice.micBlocked);
    if (voice.micBlocked && !was) {
      setBlockedNote(true);
      setLatched(true);
    }
  }, [voice.micBlocked]);
  useEffect(() => {
    if (kind !== null) setBlockedNote(false);
  }, [kind]);

  const close = useCallback(() => {
    const v = live.current;
    const k = surfaceKind(v as Parameters<typeof surfaceKind>[0]);
    if (k === "thinking") return; // the API is working: the modal waits for it
    setLatched(false);
    setBlockedNote(false);
    setStarting(false);
    setTyping(false);
    if (k === "listening") v.cancel();
    else if (k === "held") v.cancelHeld();
    else if (k !== null && k !== "permission") v.dismiss();
  }, []);

  const speakAgain = useCallback(() => {
    const v = live.current;
    setStarting(true);
    setTyping(false);
    if (surfaceKind(v as Parameters<typeof surfaceKind>[0]) !== null) v.dismiss();
    Promise.resolve(v.startListening()).then(() => setTimeout(() => setStarting(false), 2500));
  }, []);

  // Space sends what is being heard (the panel's own handler stands down while a dialog is open).
  const listening = open && kind === "listening";
  useEffect(() => {
    if (!listening) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " || (e.target as Element | null)?.closest?.("button, input, textarea"))
        return;
      e.preventDefault();
      live.current.stopListening();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [listening]);

  // Saved: the tick shows, then the modal closes onto the page.
  const speaking = readback?.state === "preparing" || readback?.state === "playing";
  useEffect(() => {
    if (!open || kind !== "saved" || speaking) return;
    const id = setTimeout(() => {
      live.current.dismiss();
      setLatched(false);
    }, SAVED_CLOSE_MS);
    return () => clearTimeout(id);
  }, [open, kind, speaking]);

  // Grow from the mic: scale in from where the Speak button is (transform and opacity only).
  const card = useRef<HTMLDivElement>(null);
  const [grown, setGrown] = useState(prefersReduced());
  const [origin, setOrigin] = useState("50% 50%");
  useLayoutEffect(() => {
    if (!open) {
      setGrown(prefersReduced());
      return;
    }
    const el = card.current;
    const mic = document.querySelector("[data-voice-mic]")?.getBoundingClientRect();
    if (el && mic) {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const left = window.innerWidth / 2 - w / 2;
      const top = window.innerHeight / 2 - h / 2;
      setOrigin(`${mic.left + mic.width / 2 - left}px ${mic.top + mic.height / 2 - top}px`);
    }
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, [open]);

  // The primary button of a new view takes the keyboard.
  const view = !open
    ? "none"
    : kind === "listening"
      ? "listening"
      : kind === "thinking"
        ? "thinking"
        : kind === "held"
          ? "held"
          : kind === "saved"
            ? "saved"
            : kind === "question"
              ? "question"
              : kind !== null && look && FAILS.has(look.id)
                ? "error"
                : kind !== null && look
                  ? "answer"
                  : starting
                    ? "listening"
                    : "error"; // the turn ended with nothing: say so
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (view !== "error" && view !== "question") return;
    body.current
      ?.querySelector<HTMLElement>("[data-primary-focus]")
      ?.focus({ preventScroll: true });
  }, [view]);

  if (!ready || !open || voice.handsTurn || view === "none") return null;

  const idle = view === "error" || view === "question" || view === "answer" || view === "saved";
  const speakingNow = readback?.state === "preparing" || readback?.state === "playing";
  const stage: Stage =
    view === "listening"
      ? "listening"
      : view === "thinking"
        ? "understanding"
        : view === "held"
          ? speakingNow && !held?.review
            ? "readback"
            : "confirm"
          : "saved";
  const left = Math.max(0, Math.min(30, voice.secondsLeft ?? 0));
  const heardNow = pickLine(lang, voice.heard);
  const words = view === "listening" ? (voice.partial ?? "") : heardNow || (voice.partial ?? "");
  const fallbackJob = voice.held?.response?.card?.job ?? null;
  const micError = view === "error" && kind === null && blockedNote;
  const sub =
    stage === "readback" ? t("rd.voice.reading") : stage === "confirm" ? t("rd.voice.check") : null;
  const titleText =
    view === "listening"
      ? voice.follow
        ? t(`rd.fl.${voice.follow}`)
        : t("m.voice.listening")
      : view === "thinking"
        ? t("rd.voice.understanding")
        : view === "held"
          ? (held?.title ?? t("rd.voice.understanding"))
          : view === "error"
            ? micError
              ? t("rdw.micTitle")
              : look && !CATCH.has(look.id)
                ? look.title
                : t("rdw.catch")
            : (look?.title ?? "");
  const reason = micError
    ? t("rdw.micReason")
    : (look && FAILS.has(look.id) ? look.line : "") || t("rdw.reason");

  function send(e: FormEvent) {
    e.preventDefault();
    const sentence = text.trim();
    if (!sentence) return;
    Promise.resolve(voice.submitText(sentence)).then((out: { ok?: boolean } | undefined) => {
      if (out?.ok !== false) setText("");
    });
  }

  return (
    <Modal
      open
      host={undefined}
      label={undefined}
      scrimLabel={undefined}
      onClose={close}
      labelledBy={TITLE_ID}
      scrim={SCRIM}
      scrimTap={idle ? "close" : "none"}
      fallbackFocus={() => document.querySelector<HTMLElement>("[data-voice-mic]")}
    >
      <div
        ref={card}
        data-voice-modal=""
        data-view={view}
        data-stage={
          view === "error" || view === "question" || view === "answer" ? undefined : stage
        }
        style={{
          ...CARD,
          transformOrigin: origin,
          transform: `translate(-50%, -50%) scale(${grown ? 1 : 0.4})`,
          opacity: grown ? 1 : 0,
        }}
      >
        <div style={TOP}>
          <ContextChip voice={voice} fallback={fallbackJob} />
          {view === "thinking" ? (
            <span />
          ) : (
            <button type="button" aria-label={t("shell.close")} style={ROUND} onClick={close}>
              <Ic name="x" size={22} strokeWidth={2} />
            </button>
          )}
        </div>

        <div ref={body} style={BODY}>
          {view === "listening" || view === "thinking" || view === "held" ? (
            <>
              <Orb stage={stage} />
              <div role="status" aria-live="polite" style={STATE}>
                {view === "listening" ? (
                  <span
                    className="kk-rec"
                    aria-hidden="true"
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      background: "var(--danger-solid)",
                    }}
                  />
                ) : null}
                <span id={TITLE_ID} style={{ ...TITLE, ...WRAP }}>
                  {titleText}
                </span>
                {view === "held" ? <ReadbackBulb style={{}} /> : null}
              </div>
              {sub ? <span style={SUB}>{sub}</span> : null}
            </>
          ) : null}

          {view === "listening" ? (
            <>
              <div
                aria-hidden="true"
                style={{ display: "flex", alignItems: "center", gap: 3, height: 40 }}
              >
                {barsOf(voice.levels, prefersReduced()).map(
                  (bar: { height: number; lit: boolean }, i: number) => (
                    <span
                      // biome-ignore lint/suspicious/noArrayIndexKey: 28 fixed slots
                      key={i}
                      style={{
                        width: 4,
                        height: bar.height,
                        borderRadius: 999,
                        background: bar.lit ? "var(--primary-dark-text)" : "var(--shell-overlay)",
                      }}
                    />
                  ),
                )}
              </div>
              <span style={TIMER}>{countdown(left)}</span>
            </>
          ) : null}
          {view === "listening" || view === "thinking" ? (
            <p
              role="log"
              aria-live="polite"
              aria-atomic="false"
              aria-label={t("rd.voice.words")}
              data-part="words"
              style={{ ...SAY, fontSize: 20, minHeight: 56, margin: "4px 0 0" }}
            >
              <Words text={words} live={view === "listening"} dim={view === "thinking"} />
            </p>
          ) : null}

          {view === "held" && held ? (
            <>
              {held.heardSpans ? (
                <HeardBox heard={held.heardSpans} label={held.heardLabel} />
              ) : null}
              <ReadBack stage={stage} voice={voice} hideHeard />
            </>
          ) : null}

          {view === "error" ? (
            <div
              role="alert"
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 10,
                textAlign: "center",
                minWidth: 0,
              }}
            >
              <Icon
                name={micError ? "mic-off" : (look?.icon ?? "circle-help")}
                size={40}
                stroke="var(--warning-text-dark)"
                strokeWidth={2}
                style={{}}
              />
              <span id={TITLE_ID} style={{ ...TITLE, ...WRAP }}>
                {titleText}
              </span>
              <span style={{ ...SUB, ...WRAP, fontWeight: 500, fontSize: 15 }}>{reason}</span>
            </div>
          ) : null}

          {view === "question" && look ? (
            <>
              <span id={TITLE_ID} style={{ ...TITLE, ...WRAP, textAlign: "center" }}>
                {look.title}
              </span>
              {look.line ? (
                <span style={{ ...SUB, ...WRAP, fontWeight: 500, textAlign: "center" }}>
                  {look.line}
                </span>
              ) : (
                <span style={{ ...SUB, ...WRAP }}>{t("rdw.pick")}</span>
              )}
              <div style={LIST} data-part="choices">
                {(look.rows ?? []).map(
                  (row: { key: string; title: string; subtitle?: string }, i: number) => (
                    <button
                      key={row.key}
                      type="button"
                      data-choice=""
                      data-primary-focus={i === 0 ? "" : undefined}
                      style={CHOICE}
                      onClick={() => onRow(row)}
                    >
                      <span style={CLAMP}>{row.title}</span>
                      {row.subtitle ? (
                        <span
                          style={{
                            ...CLAMP,
                            WebkitLineClamp: 1,
                            fontSize: 12,
                            fontWeight: 500,
                            color: "var(--on-shell-muted)",
                          }}
                        >
                          {row.subtitle}
                        </span>
                      ) : null}
                    </button>
                  ),
                )}
                {(look.actions ?? []).map(
                  (action: { id: string; label: string; primary?: boolean }) => (
                    <button
                      key={action.id}
                      type="button"
                      data-action={action.id}
                      data-primary-focus={
                        action.primary && !(look.rows ?? []).length ? "" : undefined
                      }
                      style={{
                        ...CHOICE,
                        ...(action.primary
                          ? { background: "var(--primary-dark-text)", color: "#04140d" }
                          : null),
                      }}
                      onClick={() => onAction(action.id)}
                    >
                      <span style={CLAMP}>{action.label}</span>
                    </button>
                  ),
                )}
              </div>
            </>
          ) : null}

          {view === "saved" ? <Tick /> : null}
          {(view === "saved" || view === "answer") && look ? (
            <div
              style={{
                width: "100%",
                minWidth: 0,
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <ReplyCard
                look={look}
                onAction={onAction}
                onRow={onRow}
                onChip={onChip}
                onChangeLang={undefined}
              />
            </div>
          ) : null}
        </div>

        {view === "held" ? <HeldFoot voice={voice} /> : null}
        {view === "listening" ? (
          <div style={FOOT}>
            <button
              type="button"
              aria-label={t("m.voice.listening.stop")}
              style={{ ...GO, height: 64, borderRadius: 32 }}
              onClick={() => voice.stopListening()}
            >
              <Ic name="square" size={26} strokeWidth={2} />
            </button>
            <span style={HINT}>{t("m.voice.listening.hint")}</span>
          </div>
        ) : null}
        {view === "thinking" ? (
          <div style={FOOT}>
            <span style={HINT}>{t("m.voice.thinking.hint")}</span>
          </div>
        ) : null}
        {view === "error" ? (
          <div style={FOOT}>
            <button
              type="button"
              data-primary-focus=""
              data-action="speak_again"
              style={{ ...GO, height: 52 }}
              onClick={speakAgain}
            >
              <Ic name="mic" size={20} strokeWidth={2} />
              {t("rdw.speakAgain")}
            </button>
            {typing ? (
              <form onSubmit={send} style={{ display: "flex", gap: 8 }}>
                <input
                  // biome-ignore lint/a11y/noAutofocus: the person just asked to type
                  autoFocus
                  aria-label={t("rdw.typeLabel")}
                  placeholder={t("rdw.typePlaceholder")}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  style={INPUT}
                />
                <button type="submit" style={{ ...FILLED, minWidth: 80 }}>
                  {t("rdw.send")}
                </button>
              </form>
            ) : (
              <button
                type="button"
                data-action="type_instead"
                style={FILLED}
                onClick={() => setTyping(true)}
              >
                <Ic name="keyboard" size={18} strokeWidth={2} />
                {t("rdw.typeInstead")}
              </button>
            )}
            <button
              type="button"
              data-action="close"
              style={{ ...FILLED, background: "transparent" }}
              onClick={close}
            >
              {t("rdw.close")}
            </button>
          </div>
        ) : null}
        {view === "question" ? (
          <div style={FOOT}>
            <button
              type="button"
              data-action="close"
              style={{ ...FILLED, background: "transparent" }}
              onClick={close}
            >
              {t("rdw.close")}
            </button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
