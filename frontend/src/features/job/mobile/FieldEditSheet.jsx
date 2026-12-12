// The sheet that edits one field of a job on the phone (en-gap-edit-sheet): a title, the job it
// is about, one field (a ₹ prefix for the amount), what it was, Cancel and Save. Customer,
// vehicle, complaint and amount are the fields the API edits. Mount it only while it is open.
import { useMutation } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { api } from "@/api";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MBottomSheet, useColumnHost } from "@/components/ts/m/MSheet.jsx";
import { SheetTitle22 } from "@/components/ts/m/MTitles.jsx";
import { SaveButton } from "@/components/ts/m/SaveButton.tsx";
import { useKeyboardInset } from "@/components/ts/useKeyboardInset.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { buzz } from "@/lib/haptic.ts";
import { prefersReducedMotion } from "@/lib/motion.ts";

const FORM = { display: "flex", flexDirection: "column", gap: "14px" };
const SUBTITLE = { fontSize: "16px", color: "var(--ink-muted)" };
// en-gap-edit-sheet: the label wraps its words and the box.
const LABEL = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  fontSize: "16px",
  fontWeight: "500",
};
const BOX = {
  display: "flex",
  height: "56px",
  border: "2px solid var(--primary)",
  borderRadius: "8px",
  overflow: "hidden",
};
const PREFIX = {
  display: "inline-flex",
  alignItems: "center",
  padding: "0 14px",
  borderRight: "1px solid var(--line)",
  color: "var(--ink-muted)",
  fontSize: "18px",
};
const INPUT = {
  flex: "1",
  minWidth: "0",
  border: "0",
  padding: "0 14px",
  fontFamily: "inherit",
  fontSize: "20px",
  fontWeight: "600",
  color: "var(--ink)",
  background: "transparent",
  outline: "none",
};
const WAS = { fontSize: "15px", fontWeight: "400", color: "var(--ink-muted)" };
const BUTTONS = { display: "flex", gap: "12px" };

const LABEL_KEY = {
  customer: "reply.fact.customer",
  amount: "reply.fact.amount",
  complaint: "reply.fact.complaint",
  vehicle: "reply.fact.vehicle",
};

/**
 * FieldEditSheet({ job, field: "customer" | "amount" | "complaint" | "vehicle", current, subtitle,
 * onClose }): `current` is the value now, as text; `subtitle` names the job ("Sharma ji · Sector
 * 12 · naya MCB lagaya"). Save sends `api.editJob` and hands the answer to the reply sheet (with
 * Undo). When the server refuses (a confirmed job, nothing to change) the sheet stays and shows
 * the server's text. An empty or unchanged value only closes.
 */
export default function FieldEditSheet({ job, field, current, subtitle, onClose }) {
  const t = useT();
  const { lang } = useLang();
  const inset = useKeyboardInset();
  const column = useColumnHost();
  const { present } = useVoice();
  const titleId = useId();
  const [value, setValue] = useState(current);
  const [refusal, setRefusal] = useState(null);
  const [done, setDone] = useState(false);
  const inputRef = useRef(null);
  // Focus without scrolling: the sheet is still sliding up, and a scroll would shift the column.
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);
  const isAmount = field === "amount";
  const label = t(LABEL_KEY[field]);
  const was = isAmount ? money(Number(current)) : current;

  const save = useMutation({
    mutationFn: (next) => api.editJob(job.id, { field, value: next }),
    onSuccess: (response) => {
      if (response?.refused) {
        setRefusal(pickLine(lang, response.refused.text) || t("err.tryAgain"));
        return;
      }
      // The check and a buzz for a moment, then the sheet closes onto the reply.
      setDone(true);
      buzz(25);
      setTimeout(
        () => {
          onClose();
          present(response);
        },
        prefersReducedMotion() ? 200 : 600,
      );
    },
  });

  function submit(event) {
    event.preventDefault();
    const text = value.trim();
    const next = isAmount ? Number(text) : text;
    if (!text || text === current || (isAmount && !(next > 0))) {
      onClose();
      return;
    }
    setRefusal(null);
    if (!save.isPending && !done) save.mutate(next);
  }

  function change(event) {
    const text = event.target.value;
    setRefusal(null);
    setValue(isAmount ? text.replace(/\D/g, "").slice(0, 9) : text);
  }

  return (
    <MBottomSheet
      open
      onClose={onClose}
      gap="14px"
      labelledBy={titleId}
      keyboardInset={inset}
      fallbackFocus={() => (column ?? document).querySelector("[data-dock-primary]")}
    >
      <SheetTitle22 id={titleId}>{t(`gap.pm.change.${field}`)}</SheetTitle22>
      {subtitle ? <span style={SUBTITLE}>{subtitle}</span> : null}
      <form onSubmit={submit} noValidate style={FORM}>
        <label style={LABEL}>
          {label}
          <span style={BOX}>
            {isAmount ? <span style={PREFIX}>₹</span> : null}
            <input
              ref={inputRef}
              type="text"
              aria-label={label}
              style={INPUT}
              value={value}
              onChange={change}
              autoComplete="off"
              enterKeyHint="done"
              inputMode={isAmount ? "numeric" : undefined}
              maxLength={isAmount ? undefined : 80}
            />
          </span>
          {current ? <span style={WAS}>{t("gap.pm.was", { value: was })}</span> : null}
        </label>
        {refusal ? <MErrorLine icon="lock">{refusal}</MErrorLine> : null}
        {save.isError ? (
          <MErrorLine icon={save.error?.code === "network" ? "wifi-off" : "triangle-alert"}>
            {save.error?.code === "network" ? t("reply.network") : t("err.tryAgain")}
          </MErrorLine>
        ) : null}
        <div style={BUTTONS}>
          <MButton variant="secondary" flex icon="x" onClick={onClose}>
            {t("action.cancel")}
          </MButton>
          <SaveButton
            type="submit"
            flex
            state={done ? "ok" : save.isPending ? "busy" : "idle"}
            label={t("gap.pm.save")}
          />
        </div>
      </form>
    </MBottomSheet>
  );
}
