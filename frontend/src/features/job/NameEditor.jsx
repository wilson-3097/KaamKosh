import { useMutation } from "@tanstack/react-query";
import { WifiOff } from "lucide-react";
import { Dialog } from "radix-ui";
import { useEffect, useId, useState } from "react";
import { api } from "@/api";
import { Button, Field, Popup } from "@/components/kk";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { usePick, useT } from "@/i18n/index.jsx";
import { useIsWide } from "@/layouts/index.jsx";
import Overlay from "./Overlay.jsx";

/** How much of the screen's foot the on-screen keyboard covers, so the field can sit above it. */
function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    const measure = () =>
      setInset(Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)));
    measure();
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
    };
  }, []);
  return inset;
}

/**
 * Tap a name to type it (canvas G7): the label, the 60px field and the black OK pill take the
 * place of the bottom bar, above the keyboard. OK saves the customer's name and hands the answer
 * to the shared reply surface. On the web the same row is a pop-up card over the text box.
 * Mount it only while it is open: the field starts from the name as it is now.
 */
export default function NameEditor({ job, onClose, popupHost }) {
  const t = useT();
  const pick = usePick();
  const wide = useIsWide();
  const inset = useKeyboardInset();
  const { present } = useVoice();
  const current = pick.field(job, "customer");
  const [value, setValue] = useState(current);
  const labelId = useId();

  const save = useMutation({
    mutationFn: (name) => api.editJob(job.id, { field: "customer", value: name }),
    onSuccess: (response) => {
      onClose();
      present(response);
    },
  });

  const submit = (event) => {
    event.preventDefault();
    const name = value.trim();
    if (!name || name === current) {
      onClose();
      return;
    }
    if (!save.isPending) save.mutate(name);
  };

  const form = (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <Field
            big
            label={t("job.customer")}
            labelId={labelId}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            autoComplete="off"
            enterKeyHint="done"
            maxLength={80}
            autoFocus
          />
        </div>
        <Button
          type="submit"
          disabled={save.isPending}
          className="h-[60px] flex-none rounded-[30px]"
        >
          {t("action.ok")}
        </Button>
      </div>
      {save.isError ? (
        <div role="alert" className="flex items-center gap-1.5 text-small font-semibold text-late">
          <WifiOff aria-hidden="true" size={18} className="flex-none" />
          {t("reply.network")}
        </div>
      ) : null}
    </form>
  );

  if (wide) {
    return (
      <Overlay host={popupHost}>
        <Popup open onClose={onClose} labelledBy={labelId}>
          {form}
        </Popup>
      </Overlay>
    );
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay data-part="scrim" className="fixed inset-0 z-40 animate-fade-in bg-scrim" />
        <Dialog.Content
          aria-describedby={undefined}
          style={{ bottom: inset }}
          className="fixed inset-x-0 z-50 mx-auto w-full max-w-[640px] animate-sheet-up rounded-t-sheet bg-surface p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-sheet outline-none"
        >
          <Dialog.Title className="sr-only">{t("job.customer")}</Dialog.Title>
          {form}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
