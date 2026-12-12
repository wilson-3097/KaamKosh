import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Modal } from "@/components/ts/Modal.jsx";
import { useColumnHost } from "@/components/ts/m/MSheet.jsx";
import { AskReport } from "@/features/ask/report/AskReport.tsx";
import HandsFreeToggle from "@/features/voice/HandsFreeToggle.jsx";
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
import { ReplyBody } from "./replyParts.jsx";
import { ContextChip, Ic, prefersReduced, useStep } from "./VoiceFlow.tsx";

// The phone's voice screen. ONE element for the whole loop: it grows out of the centre mic, its orb, label and
// buttons cross-fade from state to state, and it shrinks back when the loop is over. It only draws the provider's
// state; the 4 s save clock, the read-back and the save itself stay the provider's.
export type PhoneKind = "listening" | "thinking" | "held" | "saved" | "miss" | "reply" | "answer";
// biome-ignore lint/suspicious/noExplicitAny: the provider's value is plain JS with a documented shape
type Voice = Record<string, any>;

// The shrink back to the mic; none in tests, where a closed screen must be gone at once.
const CLOSE_MS = (import.meta as { env?: { MODE?: string } }).env?.MODE === "test" ? 0 : 600;
const EXAMPLES = ["rd.pv.ex1", "rd.pv.ex2"];
// The live words step down as the sentence grows (px), so a long one stays a few lines, never a wall.
const sayFont = (count: number) => (count <= 10 ? 26 : count <= 20 ? 22 : count <= 32 ? 19 : 17);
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

export default function PhoneFlow({ kind }: { kind: PhoneKind | null }) {
  const voice = useVoice() as Voice;
  const t0 = useT();
  const t = (key: string, vars?: Record<string, string | number>) => t0(key, vars);
  const { lang } = useLang();
  const team = useIsTeam();
  const column = useColumnHost();
  const held = useHeldLook();
  const readback = useReadback();
  const look = useReplyLook("phone");
  const { onAction, onRow, onChip } = useReplyActions(look);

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
  // An answer holds job rows and report links: a tap that goes to another page closes it.
  const path = useLocation().pathname;
  const lastPath = useRef(path);
  useEffect(() => {
    if (path !== lastPath.current && kind === "answer") voice.dismiss();
    lastPath.current = path;
  }, [path, kind, voice]);
  useEffect(() => {
    if (kind !== "listening" && kind !== "miss" && kind !== "answer") setPicking(false);
  }, [kind]);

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
              : 8;

  const heardNow = pickLine(lang, voice.heard);
  const words = shown === "listening" ? (voice.partial ?? "") : heardNow || (voice.partial ?? "");
  const wordCount = words.split(/\s+/).filter(Boolean).length;
  // Newest words stay in view: the older ones scroll off the top under a fade.
  const say = useRef<HTMLParagraphElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the words change
  useLayoutEffect(() => {
    const el = say.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    el.toggleAttribute("data-over", el.scrollHeight > el.clientHeight + 1);
  }, [words]);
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
    7: "",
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
  // Edit is by voice only: the clock stops and the mic opens for the change. Hands-free already hears it.
  const canEdit = Boolean(saveAct) && !handsFree;

  const hintKey = `voice.hint.${voice.context?.screen ?? "jobs"}`;
  const hintText = t(hintKey, { name: "", amount: "" });
  const hint = hintText === hintKey ? t("rd.pv.hint") : hintText;
  // A failed send (the recording is kept) offers Retry in place of Speak again.
  const retry: { id: string; label: string } | undefined =
    shown === "miss"
      ? (look?.actions as { id: string; label: string }[] | undefined)?.find(
          (x) => x.id === "retry",
        )
      : undefined;
  // Nothing is typed on this screen: a question's "type" button is left out.
  const questionActions = (shown === "reply" ? (look?.actions ?? []) : []).filter(
    (a: { id: string }) => a.id !== "type",
  ) as {
    id: string;
    label: string;
    primary?: boolean;
  }[];
  const rich = shown === "answer" && look !== null;
  const insight = voice.response?.insight;
  const result = insight?.result;
  const drawsReport =
    Boolean(result) &&
    (result.kind === "table" || result.kind === "series" ? result.rows?.length > 0 : true);
  const fallbackJob = voice.held?.response?.card?.job ?? null;

  function close() {
    if (kind === "listening") voice.cancel();
    else if (kind === "held") {
      if (cancelAct && !held?.busy) onAction(cancelAct.id);
    } else if (kind === "miss" || kind === "reply" || kind === "answer") voice.dismiss();
  }
  // An example sentence: sent as it is, nothing is typed.
  function sayExample(sentence: string) {
    if (kind === "listening") voice.cancel();
    voice.submitText(sentence);
  }

  if (!mounted) return null;
  const askAloud = (p === 3 || p === 4) && handsFree && Boolean(held?.hint);
  const underOn = (p === 1 && !voice.follow) || askAloud;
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
        data-rich={rich ? "true" : undefined}
        data-follow={shown === "listening" && voice.follow ? voice.follow : undefined}
        data-stage={
          ["", "listening", "understanding", "readback", "confirm", "saved", "miss", "", "reply"][p]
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
                onClick={() => (p === 1 || p === 6) && setPicking((on) => !on)}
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
            ref={say}
            className="kkp-say"
            style={{ "--say-fs": `${sayFont(wordCount)}px` } as React.CSSProperties}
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
          {rich ? (
            <div className="kkp-reply" data-part="reply">
              <ReplyBody
                look={look}
                team={team}
                speaking={voice.speaking === true}
                onStopSpeaking={voice.stopSpeaking}
                onAction={onAction}
                onRow={onRow}
                onChip={onChip}
                onPickLang={() => setPicking(true)}
                titleId={undefined}
                report={
                  drawsReport ? (
                    <AskReport
                      message={{ result, reply: insight.reply, text: look.line }}
                      onAsk={(q: string) => voice.submitText(q)}
                      busy={voice.phase === "thinking"}
                      touch
                    />
                  ) : null
                }
              />
            </div>
          ) : p === 8 ? (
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
            aria-hidden={p === 1 && !words && !voice.follow ? undefined : true}
            data-on={p === 1 && !words && !voice.follow ? "true" : "false"}
          >
            <small>{t("rd.pv.try")}</small>
            <div className="kkp-chips">
              {EXAMPLES.map((key) => (
                <button
                  key={key}
                  type="button"
                  tabIndex={p === 1 && !words && !voice.follow ? 0 : -1}
                  onClick={() => sayExample(t(key))}
                >
                  {t(key)}
                </button>
              ))}
            </div>
          </div>

          <div
            className="kkp-sheet"
            data-part="readback"
            data-empty={phrases.length || fields.length ? undefined : ""}
          >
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
          <div
            className="kkp-btns"
            data-on={p === 1 ? "true" : "false"}
            aria-hidden={p === 1 ? undefined : true}
          >
            <button
              type="button"
              className="kkp-vb ghost"
              tabIndex={p === 1 ? 0 : -1}
              onClick={() => voice.cancel()}
            >
              <Ic name="x" size={18} strokeWidth={2} />
              {t("action.cancel")}
            </button>
            <button
              type="button"
              className="kkp-vb go"
              aria-label={t("m.voice.listening.stop")}
              tabIndex={p === 1 ? 0 : -1}
              onClick={() => voice.stopListening()}
            >
              <Ic name="check" size={18} strokeWidth={2.25} />
              {t("rd.pv.done")}
            </button>
          </div>
          <div
            className="kkp-btns"
            data-part="held-foot"
            data-on={p === 3 || p === 4 ? "true" : "false"}
            aria-hidden={p === 3 || p === 4 ? undefined : true}
            data-solo={canEdit ? undefined : "true"}
          >
            {canEdit ? (
              <button
                type="button"
                className="kkp-vb ghost"
                data-part="edit"
                disabled={held?.busy}
                tabIndex={p === 3 || p === 4 ? 0 : -1}
                onClick={() => voice.editByVoice()}
              >
                <Ic name="mic" size={18} strokeWidth={2} />
                {t("rd.voice.edit")}
              </button>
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
                <Ic name="check" size={18} strokeWidth={2.25} />
                {saveAct.label}
              </button>
            ) : null}
          </div>
          <div
            className="kkp-btns"
            data-part="miss-foot"
            data-on={p === 6 ? "true" : "false"}
            aria-hidden={p === 6 ? undefined : true}
          >
            <button
              type="button"
              className="kkp-vb ghost"
              tabIndex={p === 6 ? 0 : -1}
              onClick={() => voice.dismiss()}
            >
              <Ic name="x" size={18} strokeWidth={2} />
              {t("action.cancel")}
            </button>
            <button
              type="button"
              className="kkp-vb go"
              tabIndex={p === 6 ? 0 : -1}
              onClick={() => onAction(retry ? "retry" : "speak")}
            >
              <Ic name={retry ? "send" : "mic"} size={18} strokeWidth={2.25} />
              {retry ? retry.label : t("rd.pv.speakAgain")}
            </button>
          </div>
          <div
            className="kkp-btns"
            data-part="question-foot"
            data-on={p === 8 && questionActions.length > 0 ? "true" : "false"}
            aria-hidden={p === 8 && questionActions.length > 0 ? undefined : true}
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
                {a.label}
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
