import { useEffect, useId, useRef } from "react";
import { AccountControls, AccountIdentity } from "@/features/account/AccountBody.jsx";
import { useT } from "@/i18n/index.jsx";

/**
 * The web account menu (canvas W16): a 320px card under the account trigger, over a
 * transparent click-catcher. Escape or a click outside closes it. Place it inside a
 * `relative` box that fills the page.
 */
export default function AccountMenu({ open, onClose }) {
  const t = useT();
  const titleId = useId();
  const card = useRef(null);

  useEffect(() => {
    if (!open) return;
    card.current?.focus();
    function onKey(event) {
      if (event.key === "Escape") onClose?.();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <>
      <button
        type="button"
        aria-label={t("shell.close")}
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 z-40 block cursor-default"
      />
      <div
        ref={card}
        role="dialog"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="absolute top-[72px] right-[32px] z-50 flex w-[320px] flex-col gap-[12px] rounded-card border border-line bg-surface p-[20px] shadow-popup outline-none"
      >
        <AccountIdentity titleId={titleId} />
        <AccountControls onDone={onClose} />
      </div>
    </>
  );
}
