import { useId } from "react";
import { Sheet } from "@/components/kk";
import { AccountControls, AccountIdentity } from "@/features/account/AccountBody.jsx";

/** The phone account sheet (canvas F5): who is signed in, the language switch, Log out. */
export default function AccountSheet({ open, onClose }) {
  const titleId = useId();
  return (
    <Sheet open={open} onClose={onClose} labelledBy={titleId}>
      <AccountIdentity titleId={titleId} />
      <div className="mt-[16px]">
        <AccountControls onDone={onClose} />
      </div>
    </Sheet>
  );
}
