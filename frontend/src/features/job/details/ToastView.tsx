import { createPortal } from "react-dom";
import { useT } from "@/i18n/index.jsx";
import type { T } from "./types.ts";
import type { ToastState } from "./useJobEdit.ts";

/** The save toast: the words and Undo. An error is announced as an alert; the rest politely. */
export function ToastView({ toast }: { toast: ToastState | null }) {
  const t = useT() as T;
  if (!toast || typeof document === "undefined") return null;
  return createPortal(
    <div
      className={`jd-toast${toast.bad ? " bad" : ""}`}
      role={toast.bad ? "alert" : "status"}
      data-part="toast"
    >
      <span>{toast.text}</span>
      {toast.undo ? (
        <button type="button" onClick={toast.undo}>
          {t("jd.undo")}
        </button>
      ) : null}
    </div>,
    document.body,
  );
}
