import { Fragment, useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ts/Modal.jsx";
import { useColumnHost } from "@/components/ts/m/MSheet.jsx";
import HandsFreeToggle from "@/features/voice/HandsFreeToggle.jsx";
import HeardEdit from "@/features/voice/HeardEdit.jsx";
import ReadbackBulb from "@/features/voice/ReadbackBulb.jsx";
import {
  TITLE_ID,
  useHeldLook,
  useIsTeam,
  useReadback,
  useReplyActions,
  useReplyLook,
} from "@/features/voice/shared.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { countdown } from "@/lib/format.js";
import { heldFields } from "./heldFields.ts";
import { ContextChip, Ic, prefersReduced, useStep } from "./VoiceFlow.tsx";

// The phone's voice screen. ONE element for the whole loop: it grows out of the centre mic, its orb, label and
// buttons cross-fade from state to state, and it shrinks back when the loop is over. It only draws the provider's
// state; the 4 s save clock, the read-back and the save itself stay the provider's.
export type PhoneKind = "listening" | "thinking" | "held" | "saved" | "miss" | "type" | "reply";
// biome-ignore lint/suspicious/noExplicitAny: the provider's value is plain JS with a documented shape
type Voice = Record<string, any>;

// The shrink back to the mic; none in tests, where a closed screen must be gone at once.
const CLOSE_MS = (import.meta as { env?: { MODE?: string } }).env?.MODE === "test" ? 0 : 600;
const EXAMPLES = ["rd.pv.ex1", "rd.pv.ex2"];
const ICONS: Record<number, string> = {
  1: "bars",
  2: "zap",
  3: "volume-2",
  4: "mic",
  5: "check",
  6: "triangle-alert",
  7: "pencil",
  8: "circle-help",
};

function Words({ text, live }: { text: string; live: boolean }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((word, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: words only ever append; a stable index keeps old ones still
        <Fragment key={i}>
          <span className="kkp-w" data-live={live && i === words.length - 1 ? "true" : undefined}>
            {word}
          </span>{" "}
        </Fragment>
      ))}
    </>
  );
}

export default function PhoneFlow({
  kind,
  onTypedDone,
}: {
  kind: PhoneKind | null;
  onTypedDone?: () => void;
}) {
  const voice = useVoice() as Voice;
  const t0 = useT();
  const t = (key: string, vars?: Record<string, string | number>) => t0(key, vars);
  const { lang } = useLang();
  const team = useIsTeam();
  const column = useColumnHost();
  const held = useHeldLook();
  const readback = useReadback();
  const look = useReplyLook("phone");
  const { onAction, onRow } = useReplyActions(look);

  // Mounted while open and for the shrink after; the last kind stays so the shrinking screen is not blank.
  const last = useRef<PhoneKind>("listening");
  if (kind) last.current = kind;
  const shown = kind ?? last.current;
  const [mounted, setMounted] = useState(kind !== null);
  const [open, setOpen] = useState(prefersReduced());
  useEffect(() => {
    if (kind !== null) {
      setMounted(true);
      // The next frame, so the clip-path has a start to grow from.
      const id = requestAnimationFrame(() => setOpen(true));
      return () => cancelAnimationFrame(id);
    }
    setOpen(false);
    if (CLOSE_MS === 0) {
      setMounted(false);
      return;
    }
    const id = setTimeout(() => setMounted(false), prefersReduced() ? 0 : CLOSE_MS);
    return () => clearTimeout(id);
  }, [kind]);

  const [picking, setPicking] = useState(false);
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const draftSeq = voice.draft?.seq;
  useEffect(() => {
    // A typed sentence the server did not take comes back into the box.
    if (draftSeq !== undefined && voice.draft) setText(voice.draft.text);
  }, [draftSeq, voice.draft]);
  useEffect(() => {
    if (kind === "type" && open) box.current?.focus({ preventScroll: true });
    if (kind !== "listening" && kind !== "miss" && kind !== "type") setPicking(false);
  }, [kind, open]);

  const speaking = readback?.state === "preparing" || readback?.state === "playing";
  const p =
    shown === "listening"
      ? 1
      : shown === "thinking"
        ? 2
        : shown === "held"
          ? speaking && !held?.review
            ? 3
            : 4
          : shown === "saved"
            ? 5
            : shown === "miss"
              ? 6
              : shown === "type"
                ? 7
                : 8;

  const heardNow = pickLine(lang, voice.heard);
  const words = shown === "listening" ? (voice.partial ?? "") : heardNow || (voice.partial ?? "");
  const left = Math.max(0, Math.min(30, voice.secondsLeft ?? 0));
  const level = Math.max(0, Math.min(1, Number(voice.levels?.at?.(-1) ?? 0)));
  const labels: Record<number, string> = {
    1:
      voice.phase !== "listening" && voice.handsTurn
        ? t("r3.handsFreeModal.t1") // the wake phrase was heard, the mic opens right after the prompt
        : voice.follow
          ? t(`rd.fl.${voice.follow}`)
          : t("m.voice.listening"),
    2: t("rd.voice.understanding"),
    3: t("rd.voice.reading"),
    4: held?.review || held?.busy ? held.title : t("rd.voice.check"),
    5: t("rd.voice.saved"),
    6:
      look?.id === "not_heard" || look?.id === "not_understood"
        ? t("rd.pv.miss")
        : (look?.title ?? t("rd.pv.miss")),
    7: t("rd.pv.typeTitle"),
    8: look?.title ?? t("rd.pv.question"),
  };
  const langName =
    voice.speechLangRows?.find((row: { code: string }) => row.code === voice.speechLang)?.name ??
    voice.speechLang;

  // Held: the fields and the sentence being read.
  const jobContext = voice.context?.jobId !== null && voice.context?.jobId !== undefined;
  const fields = held ? heldFields(voice.held?.response, { jobContext, team, lang, t }) : [];
  const phrases = ((held?.line ?? "") as string).split(/(?<=[,.;])\s+/).filter(Boolean);
  const step = useStep(Math.max(fields.length, phrases.length), Boolean(held));
  const hot = p === 3 ? Math.min(step, phrases.length - 1) : -1;
  const handsFree = Boolean(voice.handsFree?.on && voice.handsFree.available);
  const [cancelAct, saveAct] = held?.actions ?? [];
  const fill = !held || held.review ? 0 : held.busy ? 1 : 1 - (held.fraction ?? 0);
  const canEdit = Boolean(held?.heardSpans) && !handsFree;

  const hintKey = `voice.hint.${voice.context?.screen ?? "jobs"}`;
  const hintText = t(hintKey, { name: "", amount: "" });
  const hint = hintText === hintKey ? t("rd.pv.hint") : hintText;
  const noMic = voice.micAvailable === false || voice.micBlocked === true;
  const missActions = (shown === "miss" ? (look?.actions ?? []) : []).filter(
    (a: { id: string }) => a.id !== "ok",
  );
  const questionActions = (shown === "reply" ? (look?.actions ?? []) : []) as {
    id: string;
    label: string;
    primary?: boolean;
  }[];
  const fallbackJob = voice.held?.response?.card?.job ?? null;

  function close() {
    if (kind === "listening") voice.cancel();
    else if (kind === "held") {
      if (cancelAct && !held?.busy) onAction(cancelAct.id);
    } else if (kind === "type") {
      voice.closeTyping();
      onTypedDone?.();
    } else if (kind === "miss" || kind === "reply") voice.dismiss();
  }
  async function send(sentence: string) {
    const outcome = await voice.submitText(sentence);
    if (outcome?.ok !== false) {
      setText("");
      voice.closeTyping();
      onTypedDone?.();
    }
  }
  function say(sentence: string) {
    if (kind === "listening") voice.cancel();
    send(sentence);
  }
  function typeInstead() {
    if (kind === "listening") voice.cancel();
    voice.openTyping();
  }

  if (!mounted) return null;
  const askAloud = (p === 3 || p === 4) && handsFree && Boolean(held?.hint);
  const underOn = p === 1 || p === 6 || p === 7 || askAloud;
  return (
    <Modal
      open
      host={column}
      onClose={close}
      labelledBy={TITLE_ID}
      scrim={{ display: "none" }}
      scrimTap="none"
      label={undefined}
      scrimLabel={undefined}
      fallbackFocus={() =>
        (column ?? document).querySelector(
          "button[data-dock-primary], textarea[data-dock-primary], [data-dock-primary] button",
        ) as HTMLElement | null
      }
    >
      <div
        className="kkp"
        data-voice-flow=""
        data-p={p}
        data-open={open ? "true" : "false"}
        data-follow={shown === "listening" && voice.follow ? voice.follow : undefined}
        data-stage={
          [
            "",
            "listening",
            "understanding",
            "readback",
            "confirm",
            "saved",
            "miss",
            "type",
            "reply",
          ][p]
        }
        data-voice-note={shown === "held" ? "held" : undefined}
        data-review={shown === "held" && held?.review ? "true" : undefined}
      >
        <div className="kkp-top">
          <span className="kkp-tag">
            {voice.speechLangVisible !== false && langName ? (
              <button
                type="button"
                className="kkp-lang"
                data-part="lang"
                aria-label={t("rd.pv.lang")}
                aria-expanded={picking}
                onClick={() => (p === 1 || p === 6 || p === 7) && setPicking((on) => !on)}
              >
                <Ic name="languages" size={14} strokeWidth={1.75} />
                {langName}
              </button>
            ) : null}
            <ContextChip
              voice={voice}
              fallback={fallbackJob}
              style={{
                background: "oklch(0.78 0.15 165 / 0.16)",
                color: "var(--primary-dark-text)",
                fontSize: 12,
                fontWeight: 700,
              }}
            />
            {p === 1 ? (
              <span className="kkp-clock" data-part="clock">
                {countdown(left)}
              </span>
            ) : null}
          </span>
          {p === 2 || p === 5 ? (
            <span className="kkp-x" aria-hidden="true" data-hide="true" />
          ) : (
            <button
              type="button"
              className="kkp-x"
              disabled={shown === "held" && held?.busy}
              aria-label={shown === "held" && cancelAct ? cancelAct.label : t("shell.close")}
              onClick={close}
            >
              <Ic name="x" size={22} strokeWidth={2} />
            </button>
          )}
        </div>
        {picking ? (
          <div className="kkp-langs" role="radiogroup" aria-label={t("rd.pv.lang")}>
            {(voice.speechLangRows ?? []).map((row: { code: string; name: string }) => (
              // biome-ignore lint/a11y/useSemanticElements: a dark pick list, not a form field
              <button
                key={row.code}
                type="button"
                role="radio"
                aria-checked={row.code === voice.speechLang}
                onClick={() => {
                  voice.setSpeechLang(row.code);
                  setPicking(false);
                }}
              >
                <span lang={row.code}>{row.name}</span>
                <small>{t(`gap.speechLang.${row.code}`)}</small>
              </button>
            ))}
          </div>
        ) : null}

        <div className="kkp-mid">
          <div className="kkp-orbw" data-part="orb" aria-hidden="true">
            <i className="kkp-ring" />
            <i className="kkp-ring" />
            <i className="kkp-ring" />
            <i className="kkp-spin" />
            <div
              className="kkp-lv"
              style={{ transform: `scale(${1 + (p === 1 ? level * 0.14 : 0)})` }}
            >
              <span className="kkp-orb">
                {Object.entries(ICONS).map(([n, name]) => (
                  <span key={n} className="kkp-sw" data-on={Number(n) === p ? "true" : "false"}>
                    {name === "bars" ? (
                      <span className="kkp-bars">
                        <i />
                        <i />
                        <i />
                        <i />
                        <i />
                      </span>
                    ) : name === "check" ? (
                      <span className="kkp-tick" style={{ display: "grid" }}>
                        <Ic name="check" size={38} strokeWidth={2.5} />
                      </span>
                    ) : (
                      <Ic
                        name={n === "8" ? (look?.icon ?? name) : name}
                        size={38}
                        strokeWidth={2}
                      />
                    )}
                  </span>
                ))}
              </span>
            </div>
          </div>
          <div className="kkp-state" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <span key={n} data-on={n === p ? "true" : "false"}>
                {labels[n]}
              </span>
            ))}
          </div>
          <span
            id={TITLE_ID}
            role="status"
            style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}
          >
            {labels[p]}
          </span>
          {shown === "held" ? (
            <span style={{ position: "absolute", top: 150, right: 22 }}>
              <ReadbackBulb style={{}} />
            </span>
          ) : null}

          <p
            className="kkp-say"
            role="log"
            aria-live="polite"
            aria-atomic="false"
            aria-label={t("rd.voice.words")}
            data-part="words"
            data-empty={words ? undefined : ""}
          >
            <Words text={words} live={p === 1} />
          </p>
          {p === 6 ? (
            <p className="kkp-msg" data-part="miss">
              {look?.id === "not_heard" || look?.id === "not_understood"
                ? t("rd.pv.missMsg")
                : look?.line}
            </p>
          ) : null}
          {p === 8 ? (
            <>
              {look?.line ? (
                <p
                  className="kkp-msg"
                  style={{ color: "var(--on-shell)", fontSize: 18, fontWeight: 600 }}
                >
                  {look.line}
                </p>
              ) : null}
              <div className="kkp-q" data-part="choices">
                {(look?.rows ?? []).map(
                  (row: { title: string; subtitle?: string; kind: string }, i: number) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: the rows of one question never reorder
                    <button key={i} type="button" onClick={() => onRow(row)}>
                      {row.title}
                      {row.subtitle ? <small>{row.subtitle}</small> : null}
                    </button>
                  ),
                )}
              </div>
            </>
          ) : null}
          <div
            className="kkp-tips"
            data-part="tips"
            aria-hidden={p === 1 && !words ? undefined : true}
            data-on={p === 1 && !words ? "true" : "false"}
          >
            <small>{t("rd.pv.try")}</small>
            <div className="kkp-chips">
              {EXAMPLES.map((key) => (
                <button
                  key={key}
                  type="button"
                  tabIndex={p === 1 && !words ? 0 : -1}
                  onClick={() => say(t(key))}
                >
                  {t(key)}
                </button>
              ))}
            </div>
          </div>

          <div className="kkp-type" aria-hidden={p === 7 ? undefined : true}>
            {noMic ? <small>{t("voice.type.noMic")}</small> : null}
            <textarea
              ref={box}
              aria-label={t("rd.pv.typeLabel")}
              placeholder={t("rd.pv.typePlaceholder")}
              value={text}
              enterKeyHint="send"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (text.trim() && voice.phase !== "thinking") send(text.trim());
              }}
            />
            <div className="kkp-chips">
              {EXAMPLES.map((key) => (
                <button
                  key={key}
                  type="button"
                  tabIndex={p === 7 ? 0 : -1}
                  onClick={() => setText(t(key))}
                >
                  {t(key)}
                </button>
              ))}
            </div>
          </div>

          <div className="kkp-sheet" data-part="readback">
            <p className="kkp-read" data-part="line">
              {phrases.map((phrase, i) => (
                <Fragment
                  // biome-ignore lint/suspicious/noArrayIndexKey: the phrases of one sentence never reorder
                  key={i}
                >
                  {i ? " " : ""}
                  <span data-hot={i === hot ? "true" : undefined}>{phrase}</span>
                </Fragment>
              ))}
            </p>
            {fields.length ? (
              <ul className="kkp-fields" aria-label={t("rd.voice.fields")}>
                {fields.map((f, i) => (
                  <li
                    key={f.key}
                    data-field={f.key}
                    data-filled={i < step ? "true" : "false"}
                    data-lock={f.lock ? "true" : undefined}
                    data-due={f.due ? "true" : undefined}
                  >
                    <span>
                      {f.label}
                      {f.lock ? (
                        <span
                          style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}
                        >
                          {t("rd.voice.f.locked")}
                        </span>
                      ) : null}
                    </span>
                    {i < step ? (
                      <b>
                        {f.was ? <s>{f.was}</s> : null}
                        {f.value}
                      </b>
                    ) : (
                      <i className="kkp-sk" aria-hidden="true" />
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        <div className="kkp-foot">
          <div className="kkp-btns" data-on={p === 1 ? "true" : "false"}>
            <button
              type="button"
              className="kkp-vb ghost"
              tabIndex={p === 1 ? 0 : -1}
              onClick={typeInstead}
            >
              <Ic name="keyboard" size={18} strokeWidth={2} />
              {t("rd.voice.type")}
            </button>
            <button
              type="button"
              className="kkp-vb go"
              aria-label={t("m.voice.listening.stop")}
              tabIndex={p === 1 ? 0 : -1}
              onClick={() => voice.stopListening()}
            >
              <span>
                <Ic name="square" size={18} strokeWidth={2.5} />
                {t("rd.pv.done")}
              </span>
            </button>
          </div>
          <div
            className="kkp-btns"
            data-part="held-foot"
            data-on={p === 3 || p === 4 ? "true" : "false"}
            data-solo={canEdit ? undefined : "true"}
          >
            {canEdit && held?.heardSpans ? (
              <HeardEdit dark text={held.heardSpans.text}>
                <span className="kkp-vb ghost">
                  <Ic name="pencil" size={18} strokeWidth={2} />
                  {t("rd.voice.edit")}
                </span>
              </HeardEdit>
            ) : null}
            {saveAct ? (
              <button
                type="button"
                className="kkp-vb go"
                disabled={held?.busy}
                tabIndex={p === 3 || p === 4 ? 0 : -1}
                onClick={() => onAction(saveAct.id)}
              >
                <span
                  className="kkp-fill"
                  data-part="save-fill"
                  data-fraction={fill.toFixed(2)}
                  style={{ transform: `scaleX(${fill})` }}
                />
                <span>{saveAct.label}</span>
              </button>
            ) : null}
          </div>
          <div className="kkp-btns" data-part="miss-foot" data-on={p === 6 ? "true" : "false"}>
            {missActions.map((a: { id: string; label: string }) => (
              <button
                key={a.id}
                type="button"
                className={`kkp-vb ${a.id === "type" ? "ghost" : "go"}`}
                tabIndex={p === 6 ? 0 : -1}
                onClick={() => onAction(a.id)}
              >
                <span style={a.id === "type" ? { display: "flex", gap: 8 } : undefined}>
                  <Ic name={a.id === "type" ? "pencil" : "mic"} size={18} strokeWidth={2} />
                  {a.id === "type"
                    ? t("rd.pv.typeInstead")
                    : a.id === "speak"
                      ? t("rd.pv.speakAgain")
                      : a.label}
                </span>
              </button>
            ))}
          </div>
          <div
            className="kkp-btns"
            data-part="type-foot"
            data-on={p === 7 ? "true" : "false"}
            data-solo={noMic ? "true" : undefined}
          >
            {noMic ? null : (
              <button
                type="button"
                className="kkp-vb ghost"
                tabIndex={p === 7 ? 0 : -1}
                onClick={() => {
                  voice.closeTyping();
                  onTypedDone?.();
                  voice.startListening();
                }}
              >
                <Ic name="mic" size={18} strokeWidth={2} />
                {t("rd.pv.speakInstead")}
              </button>
            )}
            <button
              type="button"
              className="kkp-vb go"
              disabled={voice.phase === "thinking"}
              tabIndex={p === 7 ? 0 : -1}
              onClick={() => text.trim() && send(text.trim())}
            >
              <span>
                <Ic name="send" size={18} strokeWidth={2.5} />
                {t("rd.pv.send")}
              </span>
            </button>
          </div>
          <div
            className="kkp-btns"
            data-part="question-foot"
            data-on={p === 8 && questionActions.length > 0 ? "true" : "false"}
            data-solo={questionActions.length === 1 ? "true" : undefined}
            style={
              questionActions.length > 2
                ? { gridTemplateColumns: `repeat(${questionActions.length}, 1fr)` }
                : undefined
            }
          >
            {questionActions.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`kkp-vb ${a.primary ? "go" : "ghost"}`}
                tabIndex={p === 8 ? 0 : -1}
                onClick={() => onAction(a.id)}
              >
                <span>{a.label}</span>
              </button>
            ))}
          </div>
          <div className="kkp-under" data-on={underOn ? "true" : "false"}>
            {p === 1 ? <span data-part="hint">{hint}</span> : null}
            {askAloud ? <span data-part="hf-hint">{held?.hint}</span> : null}
            {voice.handsFree && !askAloud ? (
              <div className="kkp-hf">
                <HandsFreeToggle tone="dark" />
                <span data-part="hf-line">{t("rd.pv.hf")}</span>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </Modal>
  );
}
