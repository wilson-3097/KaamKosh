import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { useT } from "@/i18n/index.jsx";
import { Ico, type IcoName } from "./Ico.tsx";
import type { PayState } from "./jobMoney.ts";
import type { T } from "./types.ts";

const OPTIONS: { key: PayState; icon: IcoName; label: string }[] = [
  { key: "pending", icon: "clock", label: "jd.pay.pending" },
  { key: "part", icon: "half", label: "jd.pay.part" },
  { key: "paid", icon: "check", label: "jd.pay.paid" },
];

export interface PayDropdownProps {
  value: PayState;
  onChange: (next: PayState) => void;
  /** The id of the label element that names this control. */
  labelId: string;
  disabled?: boolean;
  /** Called when the list opens or closes (the field lifts itself above its neighbours). */
  onOpenChange?: (open: boolean) => void;
}

/** A themed listbox for the payment: Pending (clock), Part paid (half circle), Paid (check). Keyboard: arrows, Home, End, Enter, Space, Esc. */
export function PayDropdown({
  value,
  onChange,
  labelId,
  disabled = false,
  onOpenChange,
}: PayDropdownProps) {
  const t = useT() as T;
  const uid = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpenState] = useState(false);
  const [active, setActive] = useState(0);
  const selected = Math.max(
    0,
    OPTIONS.findIndex((o) => o.key === value),
  );
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!open) return undefined;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) {
        setOpenState(false);
        onOpenChange?.(false);
      }
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open, onOpenChange]);

  const choose = (i: number) => {
    setOpen(false);
    if (OPTIONS[i].key !== value) onChange(OPTIONS[i].key);
  };
  const show = () => {
    setActive(selected);
    setOpen(true);
  };

  function onKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    const last = OPTIONS.length - 1;
    const handled = ["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "Escape"];
    if (!handled.includes(e.key)) return;
    if (e.key === "Escape") {
      if (!open) return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (!open) {
      if (e.key !== "Escape") show();
      return;
    }
    if (e.key === "ArrowDown") setActive(Math.min(last, active + 1));
    else if (e.key === "ArrowUp") setActive(Math.max(0, active - 1));
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(last);
    else if (e.key === "Escape") setOpen(false);
    else choose(active);
  }

  const current = OPTIONS[selected];
  return (
    <div className="jd-dd" ref={root} data-dd={value}>
      <button
        type="button"
        id={`${uid}-t`}
        className="jd-ddt"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-l`}
        aria-labelledby={`${labelId} ${uid}-t`}
        aria-activedescendant={open ? `${uid}-o${active}` : undefined}
        aria-disabled={disabled || undefined}
        onClick={() => !disabled && (open ? setOpen(false) : show())}
        onKeyDown={onKey}
        onBlur={(e) => {
          if (open && !root.current?.contains(e.relatedTarget as Node)) setOpen(false);
        }}
      >
        <span className="jd-ddv">
          <Ico name={current.icon} />
          <span>{t(current.label)}</span>
        </span>
        <Ico name="cd" />
      </button>
      {open ? (
        <div
          className="jd-ddl"
          role="listbox"
          id={`${uid}-l`}
          tabIndex={-1}
          aria-labelledby={labelId}
        >
          {OPTIONS.map((o, i) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: keys are handled on the combobox that owns the list
            <div
              key={o.key}
              id={`${uid}-o${i}`}
              role="option"
              tabIndex={-1}
              aria-selected={o.key === value}
              data-value={o.key}
              className={i === active ? "act" : undefined}
              onPointerEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(i)}
            >
              <Ico name={o.icon} />
              <span>{t(o.label)}</span>
              <span className="ck">
                <Ico name="check" />
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
