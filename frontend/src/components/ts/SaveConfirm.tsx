import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useT } from "@/i18n/index.jsx";

export type SaveState = "idle" | "saving" | "done";
const DONE_MS = 2400;

/** `run(fn)` calls `fn` unchanged and returns its result; `state` goes idle, saving, done (for 2.4 s), idle. A throw is rethrown. */
export function useSaveConfirm() {
  const [state, setState] = useState<SaveState>("idle");
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
    };
  }, []);
  const run = useCallback(async <T,>(fn: () => Promise<T> | T): Promise<T | undefined> => {
    if (busy.current) return undefined;
    busy.current = true;
    clearTimeout(timer.current);
    setState("saving");
    try {
      const result = await fn();
      if (alive.current) {
        setState("done");
        timer.current = setTimeout(() => setState("idle"), DONE_MS);
      }
      return result;
    } catch (error) {
      if (alive.current) setState("idle");
      throw error;
    } finally {
      busy.current = false;
    }
  }, []);
  return { state, run };
}

/**
 * A save button. `onSave` is the caller's own action, run as is. On success the button turns green, draws a tick and
 * a soft toast shows for 2.4 s, with an Undo button when `onUndo` is given. Reduced motion: the colour changes, nothing moves.
 */
export function SaveButton({
  onSave,
  onUndo,
  children,
  disabled,
  style,
}: {
  onSave: () => Promise<unknown> | unknown;
  onUndo?: () => void;
  children: ReactNode;
  disabled?: boolean;
  style?: CSSProperties;
}) {
  const t = useT() as (key: string) => string;
  const { state, run } = useSaveConfirm();
  const [toastOff, setToastOff] = useState(false);
  const done = state === "done";
  return (
    <>
      <button
        type="button"
        disabled={disabled || state === "saving"}
        aria-busy={state === "saving"}
        data-state={state}
        onClick={() => {
          setToastOff(false);
          run(onSave).catch(() => {});
        }}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          minHeight: 48,
          padding: "0 20px",
          border: 0,
          borderRadius: "var(--r-pill)",
          font: "inherit",
          fontWeight: 700,
          cursor: "pointer",
          background: done ? "var(--ok)" : "var(--primary)",
          color: "var(--on-primary)",
          transition: "background-color var(--dur-base) var(--ease-out)",
          ...style,
        }}
      >
        {done ? (
          <svg
            className="kk-tick"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12.5l4.5 4.5L19 7" />
          </svg>
        ) : null}
        {children}
      </button>
      {done && !toastOff ? (
        <div
          role="status"
          className="kk-fade-in"
          style={{
            position: "fixed",
            left: "50%",
            bottom: 24,
            transform: "translateX(-50%)",
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "8px 14px",
            borderRadius: 20,
            background: "var(--shell)",
            color: "var(--on-shell)",
            fontSize: 13,
            fontWeight: 600,
            zIndex: 50,
          }}
        >
          <span>{t("rd.web.saved")}</span>
          {onUndo ? (
            <button
              type="button"
              className="kk-btn-reset"
              style={{ color: "var(--field)", fontWeight: 700 }}
              onClick={() => {
                setToastOff(true);
                onUndo();
              }}
            >
              {t("rd.web.undo")}
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
