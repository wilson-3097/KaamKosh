// One field of a job on the phone, edited in place: the pencil turns the value into an input (a select for the
// payment) with Save and Cancel. It calls api.editJob; no voice is involved, but the answer goes to the reply sheet so
// the change has its Undo. A refusal or a failure is a line under the input.
import { useEffect, useRef, useState } from "react";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { useEditJob } from "@/data/mutations.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";

const VALUE_ROW = { display: "flex", alignItems: "center", gap: "8px" };
const VALUE = { flex: "1", minWidth: "0", overflowWrap: "anywhere" };
// An amount or a payment ends beside its pencil, on the edge the bill's amounts end on.
const VALUE_END = { ...VALUE, textAlign: "right", fontVariantNumeric: "tabular-nums" };
const FORM = { display: "flex", flexDirection: "column", gap: "10px", flex: "1", minWidth: "0" };
const INPUT = {
  width: "100%",
  boxSizing: "border-box",
  minHeight: "48px",
  padding: "0 12px",
  border: "2px solid var(--primary)",
  borderRadius: "8px",
  background: "var(--surface)",
  fontFamily: "inherit",
  fontSize: "18px",
  color: "var(--ink)",
};
// The form sits beside the label, so the two buttons share about 200px.
const TIGHT = { padding: "0 8px", minWidth: "0" };
const BUTTONS = { display: "flex", gap: "10px" };

/**
 * InlineEdit({ job, field, label, initial, kind, children }): `field` is what api.editJob takes (finding, work_done,
 * amount, parts_cost, payment). kind: "text" | "money" | "payment". `initial` is the value as text; `children` the
 * value as drawn. It is the value cell of a row: put it inside a field row.
 */
export default function InlineEdit({ job, field, label, initial = "", kind = "text", children }) {
  const t = useT();
  const { lang } = useLang();
  const { present } = useVoice();
  const edit = useEditJob();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [how, setHow] = useState("paid");
  const [problem, setProblem] = useState(null);
  const input = useRef(null);
  // The person just tapped the pencil to type here.
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    setProblem(null);
  };
  const start = () => {
    setText(kind === "payment" ? "" : initial);
    setHow("paid");
    setProblem(null);
    setOpen(true);
  };

  function submit(event) {
    event.preventDefault();
    if (edit.isPending) return;
    let value;
    if (kind === "text") {
      value = text.trim();
      if (!value) return setProblem(t("bm.bad.text"));
      if (value === initial.trim()) return close();
    } else if (kind === "payment" && how === "paid") {
      value = "paid";
    } else {
      if (!/^\d{1,9}$/.test(text.trim())) return setProblem(t("bm.bad.money"));
      value = Number(text.trim());
      // Parts cost 0 clears it; an amount or a part payment of 0 means nothing.
      if (value < 1 && field !== "parts_cost") return setProblem(t("bm.bad.amount"));
    }
    setProblem(null);
    edit.mutate(
      { id: job.id, field, value },
      {
        onSuccess: (response) => {
          if (response?.refused) {
            setProblem(pickLine(lang, response.refused.text) || t("err.tryAgain"));
            return;
          }
          close();
          present(response);
        },
        onError: (error) =>
          setProblem(error?.code === "network" ? t("reply.network") : t("err.tryAgain")),
      },
    );
  }

  if (!open) {
    return (
      <span style={VALUE_ROW}>
        <span style={kind === "text" ? VALUE : VALUE_END}>{children}</span>
        <MIconButton label={t("gap.pm.changeField", { field: label })} onClick={start} />
      </span>
    );
  }
  const numeric = kind === "money" || (kind === "payment" && how === "partial");
  return (
    <form noValidate onSubmit={submit} style={FORM} data-edit={field}>
      {kind === "payment" ? (
        <select
          aria-label={label}
          value={how}
          onChange={(event) => setHow(event.target.value)}
          style={INPUT}
        >
          <option value="paid">{t("bm.pay.full")}</option>
          <option value="partial">{t("pay.partial")}</option>
        </select>
      ) : null}
      {kind !== "payment" || numeric ? (
        <input
          ref={input}
          type="text"
          aria-label={kind === "payment" ? t("bm.payNow") : label}
          style={INPUT}
          value={text}
          inputMode={numeric ? "numeric" : undefined}
          maxLength={numeric ? 9 : 300}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(event) => {
            setProblem(null);
            setText(numeric ? event.target.value.replace(/\D/g, "") : event.target.value);
          }}
        />
      ) : null}
      {problem ? <MErrorLine icon="triangle-alert">{problem}</MErrorLine> : null}
      <div style={BUTTONS}>
        <MButton variant="secondary" size="48" flex style={TIGHT} onClick={close}>
          {t("action.cancel")}
        </MButton>
        <MButton type="submit" variant="primary" size="48" flex style={TIGHT} busy={edit.isPending}>
          {t("gap.pm.save")}
        </MButton>
      </div>
    </form>
  );
}
