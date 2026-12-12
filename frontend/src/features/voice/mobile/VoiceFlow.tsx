import { QueryClientContext } from "@tanstack/react-query";
import { type CSSProperties, Fragment, useContext, useEffect, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { Modal } from "@/components/ts/Modal.jsx";
import { useColumnHost } from "@/components/ts/m/MSheet.jsx";
import { KEYS } from "@/data/keys.js";
import HeardEdit from "@/features/voice/HeardEdit.jsx";
import ReadbackBulb from "@/features/voice/ReadbackBulb.jsx";
import ReadbackStatus from "@/features/voice/ReadbackStatus.jsx";
import {
  contextLabel,
  TITLE_ID,
  useHeldLook,
  useIsTeam,
  useReadback,
  useReplyActions,
} from "@/features/voice/shared.js";
import { closeSurface } from "@/features/voice/surface.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { countdown } from "@/lib/format.js";
import { type HeldField, heldFields } from "./heldFields.ts";

// The phone's voice view: one dark full-screen layer that grows from the mic and one orb that changes with the loop
// (listening, understanding, read-back, confirm, saved). It only draws the provider's state: the 4 s save clock,
// the read-back and the save itself stay the provider's.
export type FlowKind = "listening" | "thinking" | "held" | "saved";
export type Stage = "listening" | "understanding" | "readback" | "confirm" | "saved";
// biome-ignore lint/suspicious/noExplicitAny: the provider's value is plain JS with a documented shape
type Voice = Record<string, any>;

const STEP_MS = 550; // one field fills, one phrase lights up
const ORIGIN = "50% 92%"; // the mic's place in the dock
const ROOT: CSSProperties = {
  position: "absolute",
  inset: 0,
  zIndex: 40,
  display: "flex",
  flexDirection: "column",
  background: "var(--shell)",
  color: "var(--on-shell)",
  transition: "clip-path 550ms var(--ease)",
};
const GLOW: CSSProperties = {
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
  background: "radial-gradient(120% 60% at 50% 100%, rgba(29,201,140,0.2), transparent 70%)",
};
const TOP: CSSProperties = {
  position: "relative",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
  padding: "20px 18px 0",
  minHeight: 68,
};
const CHIPS: CSSProperties = { display: "flex", alignItems: "center", gap: 8, minWidth: 0 };
export const CHIP: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  height: 32,
  padding: "0 12px",
  borderRadius: 16,
  background: "var(--shell-overlay)",
  color: "var(--on-shell-muted)",
  fontSize: 13,
  fontWeight: 600,
  minWidth: 0,
};
export const ELLIPSIS: CSSProperties = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};
export const ROUND: CSSProperties = {
  width: 48,
  height: 48,
  borderRadius: 24,
  background: "var(--shell-overlay)",
  color: "var(--on-shell)",
  display: "grid",
  placeItems: "center",
  border: 0,
  padding: 0,
  cursor: "pointer",
};
const MID: CSSProperties = {
  position: "relative",
  flex: 1,
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  padding: "6px 22px 0",
  overflowY: "auto",
};
export const STATE: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  margin: "14px 0 4px",
};
export const TITLE: CSSProperties = { fontSize: 20, fontWeight: 600, color: "var(--on-shell)" };
export const SUB: CSSProperties = { fontSize: 14, color: "var(--on-shell-muted)", fontWeight: 600 };
export const TIMER: CSSProperties = {
  fontSize: 28,
  fontWeight: 600,
  letterSpacing: "-0.02em",
  fontVariantNumeric: "tabular-nums",
};
export const TRACK: CSSProperties = {
  width: "100%",
  height: 6,
  borderRadius: 999,
  background: "var(--shell-overlay)",
  overflow: "hidden",
  margin: "8px 0 4px",
};
export const SAY: CSSProperties = {
  position: "relative",
  width: "100%",
  fontSize: 24,
  lineHeight: 1.35,
  fontWeight: 600,
  letterSpacing: "-0.01em",
  margin: "14px 0 0",
  minHeight: 96,
  overflow: "hidden",
  overflowWrap: "anywhere",
};
const SHEET: CSSProperties = {
  width: "calc(100% - 36px)",
  margin: "0 auto 18px",
  background: "var(--shell-raised)",
  border: "1px solid var(--line-a-dark)",
  borderRadius: "var(--r-card)",
  padding: "var(--pad-card)",
  display: "flex",
  flexDirection: "column",
  gap: 12,
};
const READ: CSSProperties = { margin: 0, fontSize: 16, lineHeight: 1.45, fontWeight: 600 };
const FIELDS: CSSProperties = {
  margin: 0,
  padding: 0,
  listStyle: "none",
  background: "var(--shell)",
  border: "1px solid var(--line-a-dark)",
  borderRadius: "var(--r-card-inner)",
  overflow: "hidden",
};
const HEARD: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  minWidth: 0,
  fontSize: 13,
  color: "var(--on-shell-muted)",
};
export const FOOT: CSSProperties = {
  position: "relative",
  padding: "0 18px 20px",
  display: "grid",
  gap: 10,
  alignContent: "end",
};
export const BTN: CSSProperties = {
  height: 56,
  borderRadius: 28,
  border: 0,
  padding: "0 18px",
  fontFamily: "inherit",
  fontSize: 16,
  fontWeight: 700,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  position: "relative",
  overflow: "hidden",
  cursor: "pointer",
  background: "var(--shell-overlay)",
  color: "var(--on-shell)",
};
export const GO: CSSProperties = {
  ...BTN,
  background: "var(--primary-dark-text)",
  color: "#04140d",
};
const FILL: CSSProperties = {
  position: "absolute",
  inset: 0,
  background: "rgba(255,255,255,0.32)",
  transformOrigin: "left",
  pointerEvents: "none",
};
export const HINT: CSSProperties = {
  textAlign: "center",
  fontSize: 14,
  color: "var(--on-shell-muted)",
};
const SW: CSSProperties = {
  position: "absolute",
  inset: 0,
  display: "grid",
  placeItems: "center",
  transition: "opacity 280ms, transform 280ms var(--ease)",
};

// The kit's untyped Icon wants a style; the strokes follow the text colour.
export function Ic(props: { name: string; size: number; strokeWidth?: number }) {
  return <Icon stroke="currentColor" strokeWidth={2} style={{}} {...props} />;
}

function useTT() {
  const t0 = useT();
  return (key: string, vars?: Record<string, string | number>) => t0(key, vars);
}

export function prefersReduced() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** 0..total, one more every STEP_MS while `on`; reduced motion shows everything at once. */
export function useStep(total: number, on: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) {
      setN(0);
      return;
    }
    if (prefersReduced()) {
      setN(total);
      return;
    }
    let i = 0;
    setN(0);
    const id = setInterval(() => {
      i += 1;
      setN(i);
      if (i >= total) clearInterval(id);
    }, STEP_MS);
    return () => clearInterval(id);
  }, [on, total]);
  return n;
}

/** The words, newest one dim until the next arrives (or until the sentence is settled). */
export function Words({ text, live, dim }: { text: string; live: boolean; dim?: boolean }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((word, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: words only ever append; a stable index keeps old ones still
        <Fragment key={i}>
          {i ? " " : null}
          <span
            className="kkv-word"
            style={{
              display: "inline-block",
              color: live && i === words.length - 1 ? "var(--on-shell-muted)" : "inherit",
              opacity: dim ? 0.55 : 1,
            }}
          >
            {word}
          </span>
        </Fragment>
      ))}
    </>
  );
}

export function Orb({ stage }: { stage: Stage }) {
  const icon = (name: string, on: boolean, size = 38, sw = 2) => (
    <span style={{ ...SW, opacity: on ? 1 : 0, transform: on ? "none" : "scale(0.8)" }}>
      <Ic name={name} size={size} strokeWidth={sw} />
    </span>
  );
  const small = stage === "readback" || stage === "confirm" || stage === "saved";
  return (
    <div
      aria-hidden="true"
      data-part="orb"
      data-stage={stage}
      style={{
        position: "relative",
        width: 132,
        height: 132,
        display: "grid",
        placeItems: "center",
        marginTop: 12,
        transition: "transform 600ms var(--ease)",
        transform: small ? "scale(0.62) translateY(-16px)" : "none",
        flex: "none",
      }}
    >
      {stage === "listening"
        ? [1, 2, 3].map((n) => (
            <i
              key={n}
              className={`kkv-ring kkv-ring-${n}`}
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "50%",
                border: "1.5px solid rgba(29,201,140,0.5)",
                opacity: 0,
              }}
            />
          ))
        : null}
      {stage === "understanding" ? (
        <i
          className="kkv-spin"
          style={{
            position: "absolute",
            inset: -8,
            borderRadius: "50%",
            background: "conic-gradient(from 0deg, transparent 0 55%, var(--primary-dark-text))",
            WebkitMask: "radial-gradient(circle, transparent 58%, #000 60%)",
            mask: "radial-gradient(circle, transparent 58%, #000 60%)",
          }}
        />
      ) : null}
      <div
        style={{
          position: "relative",
          width: 96,
          height: 96,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          color: stage === "saved" ? "#04140d" : "#fff",
          background:
            stage === "understanding"
              ? "var(--shell-high)"
              : stage === "saved"
                ? "var(--primary-dark-text)"
                : "var(--primary)",
          boxShadow: "0 0 0 8px rgba(29,201,140,0.15)",
          transition: "background-color 500ms",
        }}
      >
        <span style={{ ...SW, opacity: stage === "listening" ? 1 : 0 }}>
          <span style={{ display: "flex", gap: 4, alignItems: "center", height: 30 }}>
            {[0, 1, 2, 3, 4].map((n) => (
              <i
                key={n}
                className="kkv-bar"
                style={{
                  width: 4,
                  height: 28,
                  borderRadius: 2,
                  background: "#fff",
                  animationDelay: `${n * 0.12}s`,
                }}
              />
            ))}
          </span>
        </span>
        {icon("zap", stage === "understanding")}
        {icon("volume-2", stage === "readback")}
        {icon("mic", stage === "confirm")}
        {icon("check", stage === "saved", 38, 2.5)}
      </div>
    </div>
  );
}

/** "Goes to this job: Job 141 · Sharma ji · Swift" when the sentence lands on the open job. */
export function ContextChip({
  voice,
  fallback,
  style,
}: {
  voice: Voice;
  fallback: Record<string, string> | null;
  style?: CSSProperties;
}) {
  const t = useTT();
  const team = useIsTeam();
  const client = useContext(QueryClientContext);
  const jobId = voice.context?.jobId ?? null;
  if (jobId === null || jobId === undefined) return null;
  const row = client
    ?.getQueryData<{ jobs?: { id: number }[] }>(KEYS.jobs)
    ?.jobs?.find((job) => job.id === jobId);
  const name = contextLabel(t, row ?? fallback ?? {}, team) ?? t("rd.voice.ctx.thisJob");
  return (
    <span data-part="context" style={{ ...CHIP, ...style }}>
      <Ic name="file-text" size={14} strokeWidth={2} />
      <span style={ELLIPSIS}>{t("rd.voice.ctx", { name })}</span>
    </span>
  );
}

function Fields({ fields, shown }: { fields: HeldField[]; shown: number }) {
  const t = useTT();
  return (
    <ul aria-label={t("rd.voice.fields")} style={FIELDS}>
      {fields.map((f, i) => (
        <li
          key={f.key}
          data-field={f.key}
          data-filled={i < shown ? "true" : "false"}
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            minHeight: 48,
            padding: "12px 14px",
            borderTop: i === 0 ? 0 : "1px solid var(--line-a-dark)",
          }}
        >
          <span style={{ fontSize: 13, color: "var(--on-shell-muted)", display: "flex", gap: 6 }}>
            {f.lock ? <Ic name="lock" size={14} strokeWidth={2} /> : null}
            {f.label}
            {f.lock ? (
              <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>
                {t("rd.voice.f.locked")}
              </span>
            ) : null}
          </span>
          {i < shown ? (
            <b
              className="kkv-field"
              style={{
                fontSize: 16,
                textAlign: "right",
                color: f.due ? "var(--warning-text-dark)" : "inherit",
              }}
            >
              {f.was ? (
                <s style={{ color: "var(--on-shell-muted)", fontWeight: 500, marginRight: 8 }}>
                  {f.was}
                </s>
              ) : null}
              {f.value}
            </b>
          ) : (
            <i
              aria-hidden="true"
              style={{
                width: 80,
                height: 12,
                borderRadius: 6,
                background: "var(--shell-overlay)",
                overflow: "hidden",
                position: "relative",
              }}
            >
              <span
                className="kkv-shim"
                style={{
                  position: "absolute",
                  inset: 0,
                  background:
                    "linear-gradient(100deg, transparent 30%, rgba(255,255,255,0.14) 50%, transparent 70%)",
                }}
              />
            </i>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The read-back sheet: the spoken sentence (the phrase being read lit), the fields filling in, what was heard. */
export function ReadBack({
  stage,
  voice,
  hideHeard,
}: {
  stage: Stage;
  voice: Voice;
  hideHeard?: boolean;
}) {
  const { lang } = useLang();
  const t = useTT();
  const team = useIsTeam();
  const held = useHeldLook();
  const readback = useReadback();
  const jobContext = voice.context?.jobId !== null && voice.context?.jobId !== undefined;
  const fields = held ? heldFields(voice.held?.response, { jobContext, team, lang, t }) : [];
  const phrases = ((held?.line ?? "") as string).split(/(?<=[,.;])\s+/).filter(Boolean);
  const step = useStep(Math.max(fields.length, phrases.length), Boolean(held));
  if (!held) return null;
  const hot = stage === "readback" ? Math.min(step, phrases.length - 1) : -1;
  const handsFree = Boolean(voice.handsFree?.on && voice.handsFree.available);
  return (
    <div style={SHEET} data-part="readback">
      <p style={READ} data-part="line">
        {held.line
          ? phrases.map((p, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: the phrases of one sentence never reorder
                key={i}
                data-hot={i === hot ? "true" : undefined}
                style={{
                  color: i === hot ? "var(--primary-dark-text)" : "var(--on-shell-muted)",
                  transition: "color 200ms",
                }}
              >
                {i ? " " : ""}
                {p}
              </span>
            ))
          : null}
      </p>
      <ReadbackStatus readback={readback} />
      {fields.length ? <Fields fields={fields} shown={step} /> : null}
      {handsFree && !held.review ? (
        <span style={HINT}>{held.hint}</span>
      ) : held.heardSpans && !hideHeard ? (
        <div data-part="heard" style={HEARD}>
          <Ic name="mic" size={14} strokeWidth={1.75} />
          <span style={{ ...ELLIPSIS, minWidth: 0 }}>{`“${held.heardSpans.text}”`}</span>
        </div>
      ) : null}
    </div>
  );
}

export function HeldFoot({ voice }: { voice: Voice }) {
  const t = useTT();
  const held = useHeldLook();
  const { onAction } = useReplyActions(null);
  if (!held) return null;
  const handsFree = Boolean(voice.handsFree?.on && voice.handsFree.available);
  const [cancel, save] = held.actions;
  // The fill is the provider's own clock: it runs out when the save happens, and stands still while Edit is open.
  const fill = held.review ? 0 : held.busy ? 1 : 1 - (held.fraction ?? 0);
  return (
    <div style={FOOT}>
      {held.heardSpans && !handsFree ? (
        <HeardEdit dark text={held.heardSpans.text}>
          <span style={BTN}>
            <Ic name="pencil" size={18} strokeWidth={2} />
            {t("rd.voice.edit")}
          </span>
        </HeardEdit>
      ) : null}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.6fr", gap: 10 }}>
        <button type="button" style={BTN} disabled={held.busy} onClick={() => onAction(cancel.id)}>
          <Ic name={cancel.icon} size={18} strokeWidth={2} />
          {cancel.label}
        </button>
        <button type="button" style={GO} disabled={held.busy} onClick={() => onAction(save.id)}>
          <span
            data-part="save-fill"
            data-fraction={fill.toFixed(2)}
            style={{ ...FILL, transform: `scaleX(${fill})`, transition: "transform 200ms linear" }}
          />
          <span style={{ position: "relative", display: "flex", gap: 8, alignItems: "center" }}>
            <Ic name={save.icon} size={18} strokeWidth={2.5} />
            {save.label}
          </span>
        </button>
      </div>
    </div>
  );
}

/**
 * The full-screen voice view of the phone. `kind` is the loop's surface (listening | thinking | held) or "saved" for the
 * moment after a save; it stays mounted between them, so the dialog, the focus and the orb carry on.
 */
export default function VoiceFlow({ kind }: { kind: FlowKind }) {
  const voice = useVoice() as Voice;
  const t = useTT();
  const { lang } = useLang();
  const column = useColumnHost();
  const held = useHeldLook();
  const readback = useReadback();
  const [open, setOpen] = useState(prefersReduced());
  useEffect(() => {
    // The next frame, so the clip-path has a start to grow from.
    const id = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const speaking = readback?.state === "preparing" || readback?.state === "playing";
  const stage: Stage =
    kind === "listening"
      ? "listening"
      : kind === "thinking"
        ? "understanding"
        : kind === "saved"
          ? "saved"
          : speaking && !held?.review
            ? "readback"
            : "confirm";
  const heardNow = pickLine(lang, voice.heard);
  const words = kind === "listening" ? (voice.partial ?? "") : heardNow || (voice.partial ?? "");
  const left = Math.max(0, Math.min(30, voice.secondsLeft ?? 0));
  const heldTitle = held?.title;
  const title =
    kind === "held" && heldTitle
      ? heldTitle
      : stage === "listening"
        ? t("m.voice.listening")
        : stage === "saved"
          ? t("rd.voice.saved")
          : t("rd.voice.understanding");
  const sub =
    stage === "readback" ? t("rd.voice.reading") : stage === "confirm" ? t("rd.voice.check") : null;
  const langName =
    voice.speechLangRows?.find((row: { code: string }) => row.code === voice.speechLang)?.name ??
    voice.speechLang;
  const fallbackJob = voice.held?.response?.card?.job ?? null;

  return (
    <Modal
      open
      host={column}
      onClose={() => closeSurface(voice)}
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
        data-voice-flow=""
        data-stage={stage}
        data-voice-note={kind === "held" ? "held" : undefined}
        data-review={kind === "held" && held?.review ? "true" : undefined}
        style={{
          ...ROOT,
          clipPath: open ? `circle(150% at ${ORIGIN})` : `circle(0 at ${ORIGIN})`,
        }}
      >
        <div aria-hidden="true" style={GLOW} />
        <div style={TOP}>
          <div style={CHIPS}>
            {voice.speechLangVisible !== false && langName ? (
              <span data-part="lang" style={CHIP}>
                <Ic name="languages" size={14} strokeWidth={1.75} />
                {langName}
              </span>
            ) : null}
            <ContextChip voice={voice} fallback={fallbackJob} />
          </div>
          {kind === "listening" ? (
            <button
              type="button"
              aria-label={t("shell.close")}
              style={ROUND}
              onClick={() => voice.cancel()}
            >
              <Ic name="x" size={22} strokeWidth={2} />
            </button>
          ) : null}
        </div>

        <div style={MID}>
          <Orb stage={stage} />
          <div role={kind === "held" ? undefined : "status"} style={STATE}>
            {stage === "listening" ? (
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
            <span id={TITLE_ID} style={TITLE}>
              {title}
            </span>
            {kind === "held" ? <ReadbackBulb style={{}} /> : null}
          </div>
          {/* Held: the title counts down, so only this line (it changes once per stage) is the live region. */}
          {sub ? (
            <span role={kind === "held" ? "status" : undefined} style={SUB}>
              {sub}
            </span>
          ) : null}

          {stage === "listening" ? (
            <>
              <span style={TIMER}>{countdown(left)}</span>
              <div
                style={TRACK}
                role="progressbar"
                aria-label={t("m.voice.listening")}
                aria-valuemin={0}
                aria-valuemax={30}
                aria-valuenow={Math.ceil(left)}
                aria-valuetext={t("m.voice.listening.left", { n: Math.ceil(left) })}
              >
                <div
                  className="kk-progress"
                  style={{
                    width: `${(left / 30) * 100}%`,
                    height: "100%",
                    borderRadius: 999,
                    background: "var(--primary-dark-text)",
                  }}
                />
              </div>
              <span style={SUB}>{t("m.voice.listening.left", { n: Math.ceil(left) })}</span>
            </>
          ) : null}

          {stage === "listening" || stage === "understanding" ? (
            <p
              role="log"
              aria-live="polite"
              aria-atomic="false"
              aria-label={t("rd.voice.words")}
              data-part="words"
              style={SAY}
            >
              <Words text={words} live={stage === "listening"} dim={stage === "understanding"} />
              {stage === "understanding" ? (
                <span
                  aria-hidden="true"
                  className="kkv-shim"
                  style={{
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    background:
                      "linear-gradient(100deg, transparent 30%, rgba(255,255,255,0.16) 50%, transparent 70%)",
                  }}
                />
              ) : null}
            </p>
          ) : null}

          <div style={{ flex: 1 }} />
          {kind === "held" ? <ReadBack stage={stage} voice={voice} /> : null}
        </div>

        {kind === "held" ? <HeldFoot voice={voice} /> : null}
        {stage === "listening" ? (
          <div style={FOOT}>
            <button
              type="button"
              aria-label={t("m.voice.listening.stop")}
              style={{ ...GO, height: 64, borderRadius: 32 }}
              onClick={() => voice.stopListening()}
            >
              <Ic name="square" size={26} strokeWidth={2} />
            </button>
            <button
              type="button"
              style={{ ...BTN, height: 48, background: "transparent" }}
              onClick={() => {
                voice.cancel();
                voice.openTyping?.();
              }}
            >
              <Ic name="keyboard" size={18} strokeWidth={2} />
              {t("rd.voice.type")}
            </button>
            <span style={HINT}>{t("m.voice.listening.hint")}</span>
          </div>
        ) : null}
        {stage === "understanding" ? (
          <div style={FOOT}>
            <span style={HINT}>{t("m.voice.thinking.hint")}</span>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
