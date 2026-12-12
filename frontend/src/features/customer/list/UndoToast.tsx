import { createPortal } from "react-dom";
import { useT } from "@/i18n/index.jsx";
import "./styles.js";

type T = (key: string, vars?: Record<string, unknown>) => string;

export interface UndoToastProps {
  text: string;
  /** Absent: a plain notice with no Undo and no ring (a failure). */
  onUndo?: () => void;
  bad?: boolean;
  /** On the phone it sits in the page, above the dock, instead of floating over the window. */
  inline?: boolean;
}

/** "Deleted 3 jobs · Undo" with a ring that runs down the 10 seconds the Undo stays open. */
export function UndoToast({ text, onUndo, bad, inline }: UndoToastProps) {
  const t = useT() as T;
  const node = (
    <div
      className={`cj-toast${bad ? " bad" : ""}${inline ? " m" : ""}`}
      role="status"
      data-part="undo-toast"
    >
      <span>{text}</span>
      {onUndo ? (
        <>
          <button type="button" onClick={onUndo}>
            {t("jd.undo")}
          </button>
          <svg className="cj-ring" viewBox="0 0 24 24" aria-hidden="true">
            <circle className="rb" cx="12" cy="12" r="10" />
            <circle className="rf" cx="12" cy="12" r="10" pathLength="100" />
          </svg>
        </>
      ) : null}
    </div>
  );
  return inline || typeof document === "undefined" ? node : createPortal(node, document.body);
}
