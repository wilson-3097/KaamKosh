// The edit states of the customer page, which the canvas does not draw: the Amount card turning
// into a field with Save and Cancel (ARCHITECTURE 10.16), the customer's name dialog, and the
// dialog frame both dialogs of this page use (the box of the mic dialog, en-web-mic-permission).
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "@/api/index.js";
import { Modal } from "@/components/ts/Modal.jsx";
import { SCRIM_WEB } from "@/components/ts/tokens.js";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { failedWords } from "@/features/jobs/web/soloTable.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { useColumnHost } from "@/layouts/columnHost.js";

// en-web-mic-permission: the dialog box. FOUNDATION: the artboard says position: absolute; top: 180px
// inside a root as tall as the screen. The page here scrolls, so the box is fixed to the screen.
const DIALOG = {
  position: "fixed",
  top: "180px",
  left: "0",
  right: "0",
  margin: "0 auto",
  width: "min(480px, calc(100% - 32px))",
  background: "var(--surface)",
  borderRadius: "16px",
  padding: "28px",
  boxSizing: "border-box",
  boxShadow: "var(--shadow-md)",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  fontFamily: "Inter, 'Noto Sans Devanagari', system-ui, sans-serif",
};
const DIALOG_TITLE = { margin: "0", fontSize: "20px", fontWeight: "600" };
const DIALOG_BUTTONS = { display: "flex", justifyContent: "flex-end", gap: "8px" };
// Not drawn: a text field and a failure line, built from the search field's look.
const FIELD = {
  height: "40px",
  padding: "0 12px",
  boxSizing: "border-box",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  background: "var(--surface)",
  fontFamily: "inherit",
  fontSize: "14px",
  color: "var(--ink)",
  width: "100%",
};
const FORM = { display: "flex", flexDirection: "column", gap: "8px" };
const BUTTONS = { display: "flex", gap: "8px" };
const ALERT = { fontSize: "13px", fontWeight: "500", color: "var(--danger-text)" };

/** The frame of a dialog of this page: scrim, the box, its heading (named by `titleId`). */
export function DialogFrame({ open, onClose, titleId, title, children }) {
  const host = useColumnHost();
  return (
    <Modal open={open} onClose={onClose} host={host} scrim={SCRIM_WEB} labelledBy={titleId}>
      <div style={DIALOG}>
        <h2 id={titleId} style={DIALOG_TITLE}>
          {title}
        </h2>
        {children}
      </div>
    </Modal>
  );
}

export { DIALOG_BUTTONS, FIELD };

/** Puts the keyboard in a field when it appears (after a dialog has taken focus for itself). */
function useFocusOnMount() {
  const ref = useRef(null);
  useEffect(() => {
    const timer = setTimeout(() => ref.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, []);
  return ref;
}

/**
 * AmountEditor({ job, label, onClose })
 * The Amount card in edit mode: a field with Save and Cancel. Saves through `api.editJob` (whole
 * rupees, 1 to 999999999) and hands the answer to the voice panel (Saved, with Undo).
 */
export function AmountEditor({ job, label, onClose }) {
  const t = useT();
  const voice = useVoice();
  const field = useFocusOnMount();
  const [text, setText] = useState(String(job.total ?? ""));
  const [invalid, setInvalid] = useState(false);
  const save = useMutation({
    mutationFn: (value) => api.editJob(job.id, { field: "amount", value }),
    onSuccess: (response) => {
      voice.present(response);
      onClose();
    },
  });

  function submit(event) {
    event.preventDefault();
    if (save.isPending) return;
    const digits = text.replace(/\D/g, "");
    const value = Number(digits);
    if (!digits || value < 1 || value > 999999999) {
      setInvalid(true);
      return;
    }
    if (value === job.total) {
      onClose();
      return;
    }
    setInvalid(false);
    save.mutate(value);
  }

  return (
    <form
      noValidate
      style={FORM}
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <input
        ref={field}
        type="text"
        inputMode="numeric"
        aria-label={label}
        aria-invalid={invalid ? "true" : undefined}
        value={text}
        onChange={(event) => setText(event.target.value)}
        style={FIELD}
      />
      <div style={BUTTONS}>
        <WButton variant="secondary" size={32} type="submit" busy={save.isPending}>
          {t("w.customer.save")}
        </WButton>
        <WButton variant="ghost" size={32} onClick={onClose}>
          {t("action.cancel")}
        </WButton>
      </div>
      {invalid || save.isError ? (
        <span role="alert" style={ALERT}>
          {invalid ? t("err.tryAgain") : failedWords(save.error, t)}
        </span>
      ) : null}
    </form>
  );
}

/**
 * RenameDialog({ open, onClose, jobId, name })
 * Changes the customer's name (`api.editJob` with field "customer" on one of their jobs); the
 * answer shows in the voice panel with Undo.
 */
export function RenameDialog({ open, onClose, jobId, name }) {
  const t = useT();
  const voice = useVoice();
  const field = useFocusOnMount();
  const [text, setText] = useState(name);
  const save = useMutation({
    mutationFn: (value) => api.editJob(jobId, { field: "customer", value }),
    onSuccess: (response) => {
      voice.present(response);
      onClose();
    },
  });

  function submit(event) {
    event.preventDefault();
    const next = text.trim();
    if (save.isPending) return;
    if (!next || next === name) {
      onClose();
      return;
    }
    save.mutate(next);
  }

  return (
    <DialogFrame
      open={open}
      onClose={onClose}
      titleId="customer-name-title"
      title={t("w.customer.name")}
    >
      <form noValidate style={FORM} onSubmit={submit}>
        <input
          ref={field}
          type="text"
          maxLength={80}
          aria-label={t("w.customer.name")}
          value={text}
          onChange={(event) => setText(event.target.value)}
          style={FIELD}
        />
        {save.isError ? (
          <span role="alert" style={ALERT}>
            {failedWords(save.error, t)}
          </span>
        ) : null}
        <div style={DIALOG_BUTTONS}>
          <WButton variant="secondary" onClick={onClose}>
            {t("action.cancel")}
          </WButton>
          <WButton variant="primary" type="submit" busy={save.isPending}>
            {t("w.customer.save")}
          </WButton>
        </div>
      </form>
    </DialogFrame>
  );
}
