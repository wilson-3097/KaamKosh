// The sheet behind the pencil of the Place and Phone rows (not drawn: built from the kit like
// FieldEditSheet of the job page). The answer goes to the reply sheet, with Undo.
import { useEffect, useRef, useState } from "react";
import { MButton } from "@/components/ts/m/MButton.jsx";
import {
  MErrorLine,
  MField,
  MPhoneField,
  MTextInput,
  mobileDigits,
} from "@/components/ts/m/MField.jsx";
import { MBottomSheet, useColumnHost } from "@/components/ts/m/MSheet.jsx";
import { useKeyboardInset } from "@/components/ts/useKeyboardInset.js";
import { useEditContact } from "@/data/mutations.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";

const FORM = { display: "flex", flexDirection: "column", gap: "14px" };

/**
 * ContactEditSheet({ jobId, field: "place" | "phone", current, onClose }): mount it while open.
 * `jobId` is any job of the customer (the API reads the edit as a sentence said on that job).
 */
export default function ContactEditSheet({ jobId, field, current, onClose }) {
  const t = useT();
  const inset = useKeyboardInset();
  const column = useColumnHost();
  const { present } = useVoice();
  const phone = field === "phone";
  const [value, setValue] = useState(phone ? mobileDigits(current) : (current ?? ""));
  const inputRef = useRef(null);
  const save = useEditContact();
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);
  const label = t(phone ? "gap.customer.phone" : "gap.customer.place");

  function submit(event) {
    event.preventDefault();
    const next = value.trim();
    if (!next || next === (current ?? "") || save.isPending) {
      if (!save.isPending) onClose();
      return;
    }
    save.mutate(
      { jobId, field, value: next },
      {
        onSuccess: (response) => {
          onClose();
          present(response);
        },
      },
    );
  }

  return (
    <MBottomSheet
      open
      onClose={onClose}
      gap="14px"
      label={label}
      keyboardInset={inset}
      fallbackFocus={() => (column ?? document).querySelector("[data-dock-primary]")}
    >
      <form onSubmit={submit} noValidate style={FORM}>
        <MField label={label} helper={phone ? t("gap.customer.edit.phoneHelp") : undefined}>
          {phone ? (
            <MPhoneField ref={inputRef} value={value} onChange={setValue} enterKeyHint="done" />
          ) : (
            <MTextInput
              ref={inputRef}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              autoComplete="off"
              enterKeyHint="done"
              maxLength={80}
            />
          )}
        </MField>
        {save.isError ? (
          <MErrorLine icon={save.error?.code === "network" ? "wifi-off" : "triangle-alert"}>
            {save.error?.code === "network" ? t("reply.network") : t("err.tryAgain")}
          </MErrorLine>
        ) : null}
        <MButton type="submit" variant="primary" size="56" busy={save.isPending}>
          {t("action.ok")}
        </MButton>
      </form>
    </MBottomSheet>
  );
}
