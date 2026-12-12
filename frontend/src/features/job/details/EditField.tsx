import { type KeyboardEvent, type RefObject, useEffect, useId, useRef, useState } from "react";
import { useT } from "@/i18n/index.jsx";
import { Ico } from "./Ico.tsx";
import type { T } from "./types.ts";

export interface EditBoxProps {
  id: string;
  value: string;
  onChange: (text: string) => void;
  /** Check button, Enter and blur-after-change. */
  onSave: () => void;
  onCancel: () => void;
  /** Leaves without a change: the box closes quietly. */
  onBlurSame?: () => void;
  inputMode?: "numeric" | "text";
  /** Shown before the text, e.g. the rupee sign. */
  prefix?: string;
  problem?: string | null;
  describedBy?: string;
  busy?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** True when the text differs from what the box opened with (blur then saves). */
  changed: boolean;
}

/** The inline editor: same grey field as the read-only value, a check and a cross inside its right edge. */
export function EditBox({
  id,
  value,
  onChange,
  onSave,
  onCancel,
  onBlurSame,
  inputMode = "text",
  prefix,
  problem,
  describedBy,
  busy = false,
  inputRef,
  changed,
}: EditBoxProps) {
  const t = useT() as T;
  const wrap = useRef<HTMLDivElement>(null);
  const keep = (e: { preventDefault: () => void }) => e.preventDefault(); // a click on a button must not blur the input first
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: focus-out of the whole box (input and its two buttons), not a control
    <div
      ref={wrap}
      className={`ev editing${problem ? " bad" : ""}`}
      aria-busy={busy || undefined}
      onBlur={(e) => {
        if (busy || wrap.current?.contains(e.relatedTarget as Node)) return;
        if (changed) onSave();
        else onBlurSame?.();
      }}
    >
      {prefix ? (
        <span className="pre" aria-hidden="true">
          {prefix}
        </span>
      ) : null}
      <input
        id={id}
        ref={inputRef}
        className="jd-ee-in"
        value={value}
        inputMode={inputMode}
        disabled={busy}
        aria-invalid={problem ? true : undefined}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            onSave();
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          }
        }}
      />
      <button
        type="button"
        className="jd-ib ok"
        aria-label={t("jd.save")}
        disabled={busy}
        onMouseDown={keep}
        onClick={onSave}
      >
        <Ico name="check" />
      </button>
      <button
        type="button"
        className="jd-ib"
        aria-label={t("jd.cancel")}
        disabled={busy}
        onMouseDown={keep}
        onClick={onCancel}
      >
        <Ico name="x" />
      </button>
    </div>
  );
}

/** The drawn tick shown for a moment on the field that was just saved. */
export function SavedTick() {
  return (
    <svg className="jd-tick" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export interface EditFieldProps {
  label: string;
  /** What is shown at rest; empty shows a muted dash. */
  display: string;
  /** The text the box starts with when editing. */
  initial: string;
  /** Returns the reason the text is not acceptable (shown under the box), or null. */
  validate?: (text: string) => string | null;
  /** Saves; the field closes at once (the caller updates the page ahead and rolls back on failure). A promise keeps the box disabled until it settles; a rejection shows its message. */
  onSave: (text: string) => void | Promise<unknown>;
  inputMode?: "numeric" | "text";
  /** Cannot be edited (no pencil). */
  readOnly?: boolean;
}

/** Finding, Work done, Amount: the value with a pencil; editing happens in the same grey field with a check and a cross. Enter or leaving the box saves a change, Esc cancels. */
export function EditField({
  label,
  display,
  initial,
  validate,
  onSave,
  inputMode = "text",
  readOnly = false,
}: EditFieldProps) {
  const t = useT() as T;
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pen = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  useEffect(() => {
    if (editing) {
      input.current?.focus();
      input.current?.select();
    } else if (wasEditing.current) pen.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  const begin = () => {
    setText(initial);
    setProblem(null);
    setEditing(true);
  };
  const cancel = () => setEditing(false);
  const done = () => {
    setBusy(false);
    setEditing(false);
    setFlash(true);
    setTimeout(() => setFlash(false), 400);
  };
  const save = () => {
    if (busy) return;
    const next = text.trim();
    const bad = validate ? validate(next) : next === "" ? t("jd.err.empty") : null;
    if (bad) return setProblem(bad);
    if (next === initial.trim()) return cancel();
    const result = onSave(next);
    if (!result) return done();
    setBusy(true);
    result.then(done, (e: Error) => {
      setBusy(false);
      setProblem(e.message || t("jd.err.empty"));
    });
  };

  const keyStop = readOnly
    ? {}
    : {
        role: "button",
        tabIndex: 0,
        onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            begin();
          }
        },
      };

  return (
    <div className="jd-ef" data-field={label}>
      <label htmlFor={`${id}-i`} id={`${id}-l`}>
        {label}
      </label>
      {editing ? (
        <>
          <EditBox
            id={`${id}-i`}
            inputRef={input}
            value={text}
            onChange={(x) => {
              setText(x);
              setProblem(null);
            }}
            onSave={save}
            onCancel={cancel}
            onBlurSame={cancel}
            inputMode={inputMode}
            prefix={inputMode === "numeric" ? "₹" : undefined}
            problem={problem}
            describedBy={problem ? `${id}-e` : undefined}
            busy={busy}
            changed={text.trim() !== initial.trim()}
          />
          {problem ? (
            <span className="err" id={`${id}-e`} role="alert">
              {problem}
            </span>
          ) : null}
        </>
      ) : (
        // The whole grey field opens the editor; the value is the keyboard stop (Enter or Space), the pencil stays too.
        // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard path is the focusable value and the pencil inside
        // biome-ignore lint/a11y/noStaticElementInteractions: same
        <div
          className={`ev${flash ? " saved" : ""}`}
          style={readOnly ? undefined : { cursor: "pointer" }}
          onClick={readOnly ? undefined : begin}
        >
          <span
            className={`val${display ? "" : " jd-mut"}`}
            id={`${id}-i`}
            title={display || undefined}
            {...keyStop}
          >
            {display || "–"}
          </span>
          {flash ? <SavedTick /> : null}
          {readOnly ? null : (
            <button
              type="button"
              className="jd-pen"
              ref={pen}
              aria-label={t("jd.edit", { field: label })}
            >
              <Ico name="pencil" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
