import { type KeyboardEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/i18n/index.jsx";
import { Ico } from "./Ico.tsx";
import type { T } from "./types.ts";

export interface MenuItem {
  key: string;
  label: string;
  onSelect: () => void;
  /** Drawn red (Delete job). */
  danger?: boolean;
}

/**
 * The three-dot menu. The list is drawn in a portal on the page itself (position fixed, z-index above every card), so no
 * card, animation or scroll box can cover or clip it. Arrows move, Enter picks, Esc closes and returns to the dots.
 */
export function JobMenu({ items }: { items: MenuItem[] }) {
  const t = useT() as T;
  const uid = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const open = at !== null;

  const close = useCallback((back: boolean) => {
    setAt(null);
    if (back) button.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    list.current?.querySelector<HTMLElement>("button")?.focus();
    const away = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!list.current?.contains(target) && !button.current?.contains(target)) setAt(null);
    };
    const leave = () => setAt(null);
    document.addEventListener("pointerdown", away);
    window.addEventListener("resize", leave);
    window.addEventListener("scroll", leave, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("resize", leave);
      window.removeEventListener("scroll", leave, true);
    };
  }, [open]);

  const toggle = () => {
    if (open) return close(false);
    const r = button.current?.getBoundingClientRect();
    if (r) setAt({ top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right) });
  };

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const buttons = [...(list.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const i = buttons.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      buttons[(i + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
    } else if (e.key === "Tab") close(false);
  }

  return (
    <>
      <button
        type="button"
        ref={button}
        className="jd-ic"
        aria-label={t("jd.more")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${uid}-m` : undefined}
        onClick={toggle}
      >
        <Ico name="more" />
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              id={`${uid}-m`}
              ref={list}
              role="menu"
              className="jd-pop kk-pop"
              style={{ top: at.top, right: at.right }}
              onKeyDown={onKey}
            >
              {items.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  className={item.danger ? undefined : "neutral"}
                  onClick={() => {
                    close(false);
                    item.onSelect();
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
