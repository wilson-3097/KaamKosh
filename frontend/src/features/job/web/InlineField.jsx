// One field of a job, edited in place: the pencil turns the value into an input (a select for the payment) with Save and
// Cancel. Enter saves, Escape cancels, a failure is a line under the input. It never touches the voice panel.
import { useEffect, useRef, useState } from "react";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WIconButton } from "@/components/ts/w/WIconButton.jsx";
import { useT } from "@/i18n/index.jsx";

const FIELD = {
  flex: "1 1 200px",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  padding: "12px 14px",
  border: "1px solid var(--line)",
  borderRadius: "8px",
};
const LABEL = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  fontSize: "13px",
  color: "var(--ink-muted)",
};
const VALUE = { fontSize: "15px", fontWeight: "500" };
const INPUT = {
  minHeight: "40px",
  padding: "8px 12px",
  boxSizing: "border-box",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  background: "var(--surface)",
  fontFamily: "inherit",
  fontSize: "14px",
  color: "var(--ink)",
  width: "100%",
};
const ALERT = { fontSize: "13px", fontWeight: "500", color: "var(--danger-text)" };

/**
 * InlineField({ field, label, initial, kind, options, onSave, children })
 * kind: "text" | "money" | "payment" (options: [[value, label]]: "paid" or "part", then the rupees received now). onSave(value) returns a promise; it rejects with the
 * words to show, or resolves when saved (the card closes). `children` is the value as drawn.
 */
export default function InlineField({
  field,
  label,
  initial,
  kind = "text",
  options,
  onSave,
  children,
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [part, setPart] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const input = useRef(null);
  const pencil = useRef(null);
  useEffect(() => {
    if (editing) {
      input.current?.focus();
      input.current?.select?.(); // typing replaces the old value
    }
  }, [editing]);

  const close = () => {
    setEditing(false);
    setProblem(null);
    requestAnimationFrame(() => pencil.current?.focus());
  };
  const open = () => {
    setText(String(initial ?? ""));
    setPart("");
    setProblem(null);
    setEditing(true);
  };
  async function submit(event) {
    event?.preventDefault();
    if (busy) return;
    let value = text.trim();
    if (kind === "money") {
      value = value.replace(/\D/g, "");
      if (!/^\d{1,9}$/.test(value) || (field === "amount" && Number(value) < 1)) {
        setProblem(t("gap.pw.badPrice"));
        return;
      }
      value = Number(value);
    } else if (kind === "payment") {
      if (value === "part") {
        value = part.replace(/\D/g, "");
        if (!/^\d{1,9}$/.test(value) || Number(value) < 1) {
          setProblem(t("gap.pw.badPrice"));
          return;
        }
        value = Number(value);
      }
    } else if (kind === "text" && !value) {
      setProblem(t("bw.empty"));
      return;
    }
    if (kind !== "payment" && String(value) === String(initial ?? "").trim()) return close();
    setBusy(true);
    setProblem(null);
    try {
      await onSave(value);
      setBusy(false);
      close();
    } catch (error) {
      setBusy(false);
      setProblem(error?.message || t("gap.pw.editFailed"));
    }
  }

  return (
    <div style={FIELD} data-field={field}>
      <span style={LABEL}>
        {label}
        <WIconButton
          ref={pencil}
          label={t("w.customer.edit", { field: label })}
          onClick={editing ? close : open}
        />
      </span>
      {editing ? (
        <form
          noValidate
          onSubmit={submit}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              close();
            }
          }}
          style={{ display: "flex", flexDirection: "column", gap: "8px" }}
        >
          {kind === "payment" ? (
            <>
              <select
                ref={input}
                aria-label={label}
                value={text}
                onChange={(event) => setText(event.target.value)}
                style={INPUT}
              >
                {options.map(([value, words]) => (
                  <option key={value} value={value}>
                    {words}
                  </option>
                ))}
              </select>
              {text === "part" ? (
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  aria-label={t("bw.receivedNow")}
                  placeholder={t("bw.receivedNow")}
                  value={part}
                  onChange={(event) => setPart(event.target.value)}
                  style={INPUT}
                />
              ) : null}
            </>
          ) : (
            <input
              ref={input}
              type="text"
              inputMode={kind === "money" ? "numeric" : undefined}
              maxLength={kind === "money" ? 12 : 300}
              aria-label={label}
              value={text}
              onChange={(event) => setText(event.target.value)}
              style={INPUT}
            />
          )}
          <div style={{ display: "flex", gap: "8px" }}>
            <WButton variant="secondary" size={32} type="submit" busy={busy}>
              {t("gap.pw.save")}
            </WButton>
            <WButton variant="ghost" size={32} onClick={close}>
              {t("action.cancel")}
            </WButton>
          </div>
          {problem ? (
            <span role="alert" style={ALERT}>
              {problem}
            </span>
          ) : null}
        </form>
      ) : (
        <span style={VALUE}>{children}</span>
      )}
    </div>
  );
}
