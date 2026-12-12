import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { useT } from "@/i18n/index.jsx";
import { Ico } from "./Ico.tsx";
import type { T } from "./types.ts";

export interface EditFieldProps {
  label: string;
  /** What is shown at rest; empty shows a muted dash. */
  display: string;
  /** The text the box starts with when editing. */
  initial: string;
  /** Returns the reason the text is not acceptable (shown under the box), or null. */
  validate?: (text: string) => string | null;
  /** Saves; the field closes at once (the caller updates the page ahead and rolls back on failure). */
  onSave: (text: string) => void;
  inputMode?: "numeric" | "text";
  /** Cannot be edited (no pencil). */
  readOnly?: boolean;
}

/** Finding, Work done, Amount: the value with a pencil; editing shows a box with Save and Cancel. Enter saves, Esc cancels. */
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
  const input = useRef<HTMLInputElement>(null);
  const pen = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  useEffect(() => {
    if (editing) input.current?.focus();
    else if (wasEditing.current) pen.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  const begin = () => {
    setText(initial);
    setProblem(null);
    setEditing(true);
  };
  const save = () => {
    const next = text.trim();
    const bad = validate ? validate(next) : next === "" ? t("jd.err.empty") : null;
    if (bad) return setProblem(bad);
    setEditing(false);
    if (next !== initial.trim()) onSave(next);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      save();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setEditing(false);
    }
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
        <div className="ee">
          <input
            id={`${id}-i`}
            ref={input}
            className="jd-in-t jd-ee-in"
            value={text}
            inputMode={inputMode}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? `${id}-e` : undefined}
            onChange={(e) => {
              setText(e.target.value);
              setProblem(null);
            }}
            onKeyDown={onKey}
          />
          <button type="button" className="jd-btn pri sm" onClick={save}>
            {t("jd.save")}
          </button>
          <button type="button" className="jd-btn sm" onClick={() => setEditing(false)}>
            {t("jd.cancel")}
          </button>
          {problem ? (
            <span className="err" id={`${id}-e`} role="alert">
              {problem}
            </span>
          ) : null}
        </div>
      ) : (
        // The whole grey field opens the editor; the value is the keyboard stop (Enter or Space), the pencil stays too.
        // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard path is the focusable value and the pencil inside
        // biome-ignore lint/a11y/noStaticElementInteractions: same
        <div
          className="ev"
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
