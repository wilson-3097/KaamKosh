// The sheet that edits one field of a job on the phone (imran-job, P1.2): the customer's name or
// the amount. It is not drawn, so it is built from the kit: a bottom sheet above the keyboard, one
// labelled field and OK. Mount it only while it is open: the field starts from the value as it is.
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "@/api";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine, MField, MTextInput } from "@/components/ts/m/MField.jsx";
import { MBottomSheet, useColumnHost } from "@/components/ts/m/MSheet.jsx";
import { useKeyboardInset } from "@/components/ts/useKeyboardInset.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";

const FORM = { display: "flex", flexDirection: "column", gap: "14px" };

const LABEL_KEY = { customer: "reply.fact.customer", amount: "reply.fact.amount" };

/**
 * FieldEditSheet({ job, field: "customer" | "amount", current, onClose }): `current` is the value
 * now, as text. OK saves it with `api.editJob` and hands the answer to the reply sheet (with Undo);
 * an empty or unchanged value only closes.
 */
export default function FieldEditSheet({ job, field, current, onClose }) {
  const t = useT();
  const inset = useKeyboardInset();
  const column = useColumnHost();
  const { present } = useVoice();
  const [value, setValue] = useState(current);
  const inputRef = useRef(null);
  // Focus without scrolling: the sheet is still sliding up, and a scroll would shift the column.
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);
  const label = t(LABEL_KEY[field]);
  const isAmount = field === "amount";

  const save = useMutation({
    mutationFn: (next) => api.editJob(job.id, { field, value: next }),
    onSuccess: (response) => {
      onClose();
      present(response);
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
    if (!save.isPending) save.mutate(next);
  }

  function change(event) {
    const text = event.target.value;
    setValue(isAmount ? text.replace(/\D/g, "").slice(0, 9) : text);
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
        <MField label={label}>
          <MTextInput
            value={value}
            onChange={change}
            ref={inputRef}
            autoComplete="off"
            enterKeyHint="done"
            inputMode={isAmount ? "numeric" : undefined}
            maxLength={isAmount ? undefined : 80}
          />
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
