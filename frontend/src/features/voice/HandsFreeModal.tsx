import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { subscribeUndo, undoDepth } from "@/lib/undoStack.ts";
import ReadbackStatus from "./ReadbackStatus.jsx";
import { surfaceKind } from "./surface.js";
import { useWorking } from "./working.ts";

// The wake-word or tap turn as one card: a view of the voice loop's state, no logic of its own besides its timers.
const SAVED_CLOSES_MS = 2400; // the card closes itself this long after the save
const UNDO_BAR_MS = 5000;
const QUIET_S = 8; // nothing heard for this long: close quietly
const WAKE_SHOWN_MS = 1200; // "Wake word heard" stays this long on a hands-free turn, then "Hearing the job"
const COUNT_MS = 450; // the amount counts up to its value
const PAY = new Set(["received", "pending", "partial", "none"]);

// biome-ignore lint/suspicious/noExplicitAny: the provider's value is plain JS with a documented shape
type Voice = Record<string, any>;

/** The wave: three lines that follow the voice level (a still line when nothing is heard). */
function Wave({ levels }: { levels: number[] }) {
  const W = 300;
  const H = 120;
  const last = levels.slice(-24);
  const paths = [0, 1, 2].map((k) => {
    const step = W / Math.max(1, last.length - 1);
    return last
      .map(
        (v, i) =>
          `${i ? "L" : "M"}${(i * step).toFixed(0)} ${(H / 2 + (i % 2 ? 1 : -1) * v * (H * 0.4 - k * 12)).toFixed(1)}`,
      )
      .join("");
  });
  return (
    <svg className="hfm-wave" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {paths.map((d, k) => (
        <path
          key={k === 0 ? "a" : k === 1 ? "b" : "c"}
          d={d}
          strokeWidth={k === 2 ? 3 : 2}
          data-k={k}
        />
      ))}
    </svg>
  );
}

/** The sentence, one word at a time: a word that is already there stays still, a new one fades in. */
function Words({ text, caret }: { text: string; caret?: boolean }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((w, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a word keeps its place; only a new place animates in
        <span key={i}>
          <span className="hfm-w">{w}</span>{" "}
        </span>
      ))}
      {caret ? <i className="hfm-caret" aria-hidden="true" /> : null}
    </>
  );
}

/** A number that eases up to its value (instant when the person prefers less motion). */
function useCountUp(target: number | null): number | null {
  const still =
    typeof window === "undefined" ||
    !window.matchMedia ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [step, setStep] = useState<{ of: number | null; value: number }>({ of: null, value: 0 });
  const from = useRef(0);
  useEffect(() => {
    if (target === null || still) return;
    const start = Date.now();
    const base = from.current;
    const id = setInterval(() => {
      const k = Math.min(1, (Date.now() - start) / COUNT_MS);
      const value = Math.round(base + (target - base) * (1 - (1 - k) ** 3));
      setStep({ of: target, value });
      if (k === 1) {
        from.current = target;
        clearInterval(id);
      }
    }, 30);
    return () => clearInterval(id);
  }, [target, still]);
  if (target === null) return null;
  return still ? target : step.of === target ? step.value : from.current;
}

export default function HandsFreeModal({ voice }: { voice: Voice }) {
  const t0 = useT();
  const t = (key: string, vars?: Record<string, string | number>) => t0(key, vars);
  const { lang } = useLang();
  const [closed, setClosed] = useState(false); // the card closed itself after a save; the turn ends with the reply
  const [bar, setBar] = useState(false);
  const [left, setLeft] = useState(QUIET_S);
  const kind: string | null = surfaceKind(voice as Parameters<typeof surfaceKind>[0]);
  // On the phone the one dark voice screen (mobile/PhoneFlow, which marks the page) draws every turn, wake word or tap;
  // this card is the web's. Its quiet timer below still ends a turn that never got a mic.
  const phone = document.documentElement.dataset.kkPhoneVoice === "1";
  const open = Boolean(voice.handsTurn) && !closed;
  const shown = open && !phone;
  // The countdown runs only before the mic is open; once it listens, the engines end a silent turn themselves.
  const quiet = open && kind === null;
  const live = useRef(voice);
  live.current = voice;
  // Esc and the X mean "stop": a read-back still waiting is dropped, never saved by the close.
  const stop = useCallback(() => {
    const v = live.current;
    // A read-back on the way (saving or cancelling) finishes by itself: cancel() would drop its reply.
    if (v.held) v.cancelHeld();
    else v.cancel();
  }, []);
  const box = useRef<HTMLElement>(null);
  const doneButton = useRef<HTMLButtonElement>(null);
  // A hands-free turn shows "Wake word heard" for a moment; a tap turn never does.
  const wakeTurn = voice.handsVia === "wake";
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    if (!shown || !wakeTurn) {
      setWarm(false);
      return;
    }
    setWarm(true);
    const id = setTimeout(() => setWarm(false), WAKE_SHOWN_MS);
    return () => clearTimeout(id);
  }, [shown, wakeTurn]);
  const cardAmount = (voice.held ? voice.held.response : voice.response)?.card?.amount;
  const counted = useCountUp(typeof cardAmount === "number" ? cardAmount : null);
  const working = useWorking(shown ? kind : null, String(voice.partial ?? "").trim());

  // A new turn (the loop has left the reply) opens the card again.
  useEffect(() => {
    if (voice.phase !== "reply") setClosed(false);
  }, [voice.phase]);

  // Saved: close by itself, leave the Undo bar.
  const saved = shown && kind === "saved";
  // The card waits while the read-back is still being fetched, spoken or waiting for a tap.
  const readbackState: string = voice.readback?.state ?? "idle";
  const voiceBusy = ["preparing", "playing", "blocked"].includes(readbackState);
  useEffect(() => {
    if (!saved || voiceBusy) return;
    const undoable = live.current.response?.card?.can_undo !== false;
    const id = setTimeout(() => {
      setClosed(true);
      setBar(undoable);
    }, SAVED_CLOSES_MS);
    return () => clearTimeout(id);
  }, [saved, voiceBusy]);
  useEffect(() => {
    if (!bar) return;
    const id = setTimeout(() => setBar(false), UNDO_BAR_MS);
    return () => clearTimeout(id);
  }, [bar]);
  // An undo made elsewhere (Ctrl+Z) takes the bar away too.
  useEffect(() => subscribeUndo(() => undoDepth() === 0 && setBar(false)), []);
  // A new turn takes the bar away.
  useEffect(() => {
    if (voice.handsTurn && !closed) setBar(false);
  }, [voice.handsTurn, closed]);

  // Nothing heard: count down, then cancel.
  useEffect(() => {
    if (!quiet) {
      setLeft(QUIET_S);
      return;
    }
    const began = Date.now();
    const id = setInterval(() => {
      const n = Math.max(0, QUIET_S - Math.floor((Date.now() - began) / 1000));
      setLeft(n);
      if (n === 0) live.current.cancel();
    }, 1000);
    return () => clearInterval(id);
  }, [quiet]);

  // Focus moves into the card while it is open and goes back to where it was when it closes.
  useEffect(() => {
    if (!shown) return;
    const at = document.activeElement as HTMLElement | null;
    // A tap can leave the body focused: the Speak control is the fallback, as in the phone sheet.
    const back =
      at && at !== document.body && at.isConnected
        ? at
        : document.querySelector<HTMLElement>(
            "button[data-dock-primary], [data-dock-primary] button",
          );
    box.current?.focus();
    return () => back?.focus?.();
  }, [shown]);

  // The Done button is where the focus goes when the mic opens: it is the one way to send besides the end of speech.
  const isListening = shown && kind === "listening";
  useEffect(() => {
    if (isListening) doneButton.current?.focus();
  }, [isListening]);
  // The browser's Back while listening throws the turn away; it never sends.
  useEffect(() => {
    if (!isListening) return;
    const onBack = () => live.current.cancel();
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, [isListening]);

  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop();
      // Space sends a sentence being heard, as on the ordinary panel (a focused button keeps its own Space).
      if (e.key === " " && !(e.target as Element | null)?.closest?.("button")) {
        if (surfaceKind(live.current as Parameters<typeof surfaceKind>[0]) === "listening") {
          e.preventDefault();
          live.current.stopListening();
        }
      }
      // Tab stays inside the card.
      if (e.key === "Tab" && box.current) {
        const items = [...box.current.querySelectorAll<HTMLElement>("button:not([disabled])")];
        const first = items[0];
        const last = items[items.length - 1];
        const at = document.activeElement;
        if (!first || !last) e.preventDefault();
        else if (e.shiftKey && (at === first || at === box.current || !box.current.contains(at))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (at === last || !box.current.contains(at))) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shown, stop]);

  const undo = () => {
    setBar(false);
    voice.undo();
  };

  const undoBar = bar ? (
    <div className="hfm-bar" role="status">
      <b>{t("r3.handsFreeModal.saved")}</b>
      <button type="button" className="hfm-undo" aria-label={t("action.undo")} onClick={undo}>
        <Icon name="rotate-ccw" size={20} strokeWidth={2} style={{}} />
      </button>
      <span className="hfm-m">{t("r3.handsFreeModal.undo")}</span>
      <i className="hfm-life" />
    </div>
  ) : null;
  if (!shown) return undoBar;

  const held = voice.held;
  const step =
    kind === "saved"
      ? 5
      : kind === "held"
        ? 4
        : kind === "thinking"
          ? 3
          : kind === "listening"
            ? 2
            : 1;
  const response = held ? held.response : voice.response;
  const card = response?.card;
  // Once the server has answered, the line is what it heard (its transcript), not the preview shown while listening.
  const serverHeard = response?.heard?.text ?? response?.transcript;
  const heard = response
    ? pickLine(lang, serverHeard) || pickLine(lang, voice.heard)
    : pickLine(lang, voice.heard);
  const pay = typeof card?.payment === "string" && PAY.has(card.payment) ? card.payment : null;
  const chips: [string, string][] = [
    [t("reply.fact.customer"), card?.job?.customer ?? ""],
    [t("reply.fact.work"), pickLine(lang, card?.line ?? card?.job?.work)],
    [t("reply.fact.amount"), typeof card?.amount === "number" ? money(counted ?? card.amount) : ""],
    [t("reply.fact.payment"), pay ? t(`pay.${pay}`) : ""],
  ];
  const title =
    kind === "listening"
      ? wakeTurn && warm
        ? t("r3.handsFreeModal.t1")
        : t("r3.handsFreeModal.step.hearing")
      : t(`r3.handsFreeModal.t${step}`);
  const hint = t(`r3.handsFreeModal.h${step}`);
  // The strip: Waiting, Wake word heard, Hearing the job, Reading the fields, Read back, Saved. A tap has no wake step.
  const all = ["waiting", "wake", "hearing", "reading", "readback", "saved"] as const;
  const at =
    kind === "saved"
      ? "saved"
      : kind === "held"
        ? "readback"
        : kind === "thinking"
          ? "reading"
          : kind === "listening"
            ? wakeTurn && warm
              ? "wake"
              : "hearing"
            : wakeTurn
              ? "wake"
              : "waiting";
  const names = all.filter((n) => wakeTurn || n !== "wake");
  const cur = names.indexOf(at);
  const readback = held ? pickLine(lang, held.line) : "";
  const listening = kind === "listening";
  const partial = listening ? String(voice.partial ?? "").trim() : "";
  const said = partial || heard;
  const liveWords: string = voice.liveWords ?? "off";
  // A recording with no words to show yet (a phone, or live words off): say so instead of an empty area.
  const noWords = listening && !said && liveWords === "off" && voice.micEngine === "recorder";

  return (
    <>
      <div
        className="hfm-scrim"
        aria-hidden="true"
        onClick={() => {
          // Only a turn that is being heard is thrown away; a read-back has its own buttons.
          if (surfaceKind(live.current as Parameters<typeof surfaceKind>[0]) === "listening")
            live.current.cancel();
        }}
      />
      <div className="hfm-layer">
        <section
          ref={box}
          tabIndex={-1}
          className="hfm"
          role="dialog"
          aria-modal="true"
          aria-label={t(wakeTurn ? "r3.handsFreeModal.title" : "r3.handsFreeModal.tap")}
          data-step={step}
          data-readback-state={readbackState}
          data-live-words={liveWords}
        >
          <div className="hfm-top">
            <span>{t(wakeTurn ? "r3.handsFreeModal.title" : "r3.handsFreeModal.tap")}</span>
            {quiet && left <= QUIET_S - 3 ? (
              // in the header row so the line never changes the card's height: the X stays put
              <span
                className="hfm-quiet"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={QUIET_S}
                aria-valuenow={left}
                aria-valuetext={t("r3.handsFreeModal.idle", { s: Math.max(1, left) })}
              >
                {t("r3.handsFreeModal.idle", { s: Math.max(1, left) })}
              </span>
            ) : null}
            {voice.handsFree?.on ? (
              <span className="hfm-ghost">{t("r3.handsFreeModal.stop")}</span>
            ) : null}
            <button type="button" className="hfm-x" aria-label={t("action.close")} onClick={stop}>
              <Icon name="x" size={22} strokeWidth={2} style={{}} />
            </button>
          </div>
          <div className="hfm-stage">
            <div className="hfm-left">
              <Wave levels={voice.levels ?? []} />
              <div className="hfm-orbwrap">
                <span className="hfm-ring" />
                <span className="hfm-ring" />
                <span className="hfm-ring" />
                <div className="hfm-orb">
                  <Icon
                    name={step === 5 ? "check" : "mic"}
                    size={44}
                    strokeWidth={1.7}
                    style={{}}
                  />
                </div>
              </div>
            </div>
            <div className="hfm-txt">
              <h2 key={title} className="hfm-title hfm-fade" aria-live="polite">
                {title}
              </h2>
              <p className="hfm-hint" aria-live="polite">
                {step === 4 && held ? (
                  held.review ? (
                    t("voice.review.check")
                  ) : held.updating ? (
                    <span className="hfm-working hfm-fade">
                      {t("gap.hold.updating")}
                      <i className="hfm-dots" aria-hidden="true">
                        <i className="hfm-dot" />
                        <i className="hfm-dot" />
                        <i className="hfm-dot" />
                      </i>
                    </span>
                  ) : (
                    <span
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round((held.fraction ?? 0) * 100)}
                      aria-valuetext={t("gap.hold.title", { n: held.secondsLeft })}
                    >
                      {t("gap.hold.title", { n: held.secondsLeft })}
                    </span>
                  )
                ) : working ? (
                  <span key={working} className="hfm-working hfm-fade">
                    {t(working)}
                    <i className="hfm-dots" aria-hidden="true">
                      <i className="hfm-dot" />
                      <i className="hfm-dot" />
                      <i className="hfm-dot" />
                    </i>
                  </span>
                ) : (
                  hint
                )}
              </p>
              {listening && liveWords !== "off" ? (
                <span className="hfm-livewords" data-live-words-label={liveWords}>
                  {t(liveWords === "live" ? "voice.liveWords.live" : "voice.liveWords.preview")}
                </span>
              ) : null}
              {noWords ? <p className="hfm-nowords">{t("voice.recording.noWords")}</p> : null}
              {said ? (
                <div className="hfm-heard hfm-fade">
                  <div className="hfm-lab">{t("gap.heard")}</div>
                  {/* the words stream in for the eye; the screen reader gets the final line once, below */}
                  <div className="hfm-say" aria-hidden="true">
                    “<Words text={said} caret={listening} />”
                  </div>
                  <span className="hfm-sr" aria-live="polite">
                    {listening ? "" : heard}
                  </span>
                </div>
              ) : null}
              {step >= 3 && card ? (
                <div className="hfm-chips">
                  {chips.map(([label, value], i) => (
                    <div
                      key={label}
                      className="hfm-chip"
                      data-q={value === "?" || undefined}
                      data-k={i === 2 ? "amount" : undefined}
                      style={{ "--i": i } as CSSProperties}
                    >
                      {label}
                      <b>{value || "-"}</b>
                    </div>
                  ))}
                </div>
              ) : null}
              {listening ? (
                <button
                  ref={doneButton}
                  type="button"
                  className="hfm-done"
                  data-voice-done=""
                  onClick={() => voice.stopListening()}
                >
                  {t("voice.done")}
                </button>
              ) : null}
              {step === 5 ? <ReadbackStatus readback={voice.readback} /> : null}
              {step === 4 && readback ? (
                <div className="hfm-box hfm-rise">
                  <div className="hfm-lab">{t("r3.handsFreeModal.says")}</div>
                  <div className="hfm-rbl">{`“${readback}”`}</div>
                  <ReadbackStatus readback={voice.readback} />
                  <div className="hfm-acts">
                    <button
                      type="button"
                      className="hfm-act"
                      aria-label={t("gap.hold.cancel")}
                      disabled={held.status !== "waiting"}
                      onClick={() => voice.cancelHeld()}
                    >
                      <Icon name="x" size={22} strokeWidth={2} style={{}} />
                    </button>
                    <button
                      type="button"
                      className="hfm-act hfm-go"
                      aria-label={t("gap.hold.saveNow")}
                      disabled={held.status !== "waiting"}
                      onClick={() => voice.saveHeld()}
                    >
                      <Icon name="check" size={22} strokeWidth={2} style={{}} />
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
          <ol className="hfm-steps" aria-label={t("r3.handsFreeModal.progress")}>
            {names.map((n, i) => (
              <li
                key={n}
                className="hfm-st"
                data-done={i < cur || undefined}
                aria-current={i === cur ? "step" : undefined}
                data-cur={i === cur || undefined}
              >
                <i>{i + 1}</i>
                <b>{t(`r3.handsFreeModal.step.${n}`)}</b>
              </li>
            ))}
          </ol>
        </section>
      </div>
      {undoBar}
    </>
  );
}
