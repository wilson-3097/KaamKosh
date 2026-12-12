import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useT } from "@/i18n/index.jsx";
import { Ico } from "./Ico.tsx";
import { ModalShell } from "./ModalShell.tsx";
import type { T } from "./types.ts";

export interface PartDraft {
  description: string;
  amount: number;
}

/** A cost typed as rupees: "1500", "1,500", "₹1500". Whole rupees 1 to 999,999,999, else null. */
export function parseRupees(text: string): number | null {
  const digits = text.trim().replace(/^₹\s*/, "").replace(/,/g, "");
  if (!/^\d{1,9}$/.test(digits)) return null;
  const n = Number(digits);
  return n >= 1 ? n : null;
}

export interface PartModalProps {
  open: boolean;
  onClose: () => void;
  /** Edit: the part's own words and cost; the button reads Save and "Add another" is not offered. */
  edit?: PartDraft | null;
  onSubmit: (part: PartDraft) => void;
}

/** The small modal for one part: item name, cost, Add / Cancel and "Add another". */
export function PartModal({ open, onClose, edit = null, onSubmit }: PartModalProps) {
  const t = useT() as T;
  const uid = useId();
  const [name, setName] = useState("");
  const [cost, setCost] = useState("");
  const [more, setMore] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; cost?: string }>({});
  const nameBox = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    setName(edit?.description ?? "");
    setCost(edit ? String(edit.amount) : "");
    setMore(false);
    setErrors({});
    // after the dialog's own focus handling
    const id = setTimeout(() => nameBox.current?.focus(), 0);
    return () => clearTimeout(id);
  }, [open, edit]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const description = name.trim();
    const amount = parseRupees(cost);
    const next = {
      name: description === "" || [...description].length > 80 ? t("jd.part.badName") : undefined,
      cost: amount === null ? t("jd.part.badCost") : undefined,
    };
    setErrors(next);
    if (next.name || next.cost || amount === null) return;
    onSubmit({ description, amount });
    if (more && !edit) {
      setName("");
      setCost("");
      nameBox.current?.focus();
    } else onClose();
  }

  return (
    <ModalShell open={open} onClose={onClose} labelledBy={`${uid}-h`}>
      <form className="jd-dlg" onSubmit={submit} noValidate>
        <div className="jd-row">
          <h2 id={`${uid}-h`}>{t(edit ? "jd.part.editTitle" : "jd.part.title")}</h2>
          <span className="jd-sp" />
          <button type="button" className="jd-mi" aria-label={t("jd.close")} onClick={onClose}>
            <Ico name="x" />
          </button>
        </div>
        <p className="jd-mut" style={{ margin: "2px 0 0", fontSize: 13 }}>
          {t("jd.part.sub")}
        </p>
        <div className="field">
          <label htmlFor={`${uid}-n`}>{t("jd.part.name")}</label>
          <input
            id={`${uid}-n`}
            ref={nameBox}
            className="jd-in-t"
            value={name}
            placeholder={t("jd.part.namePh")}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${uid}-ne` : undefined}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
          />
          {errors.name ? (
            <span className="jd-neg" id={`${uid}-ne`} role="alert" style={{ fontSize: 12.5 }}>
              {errors.name}
            </span>
          ) : null}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-c`}>{t("jd.part.cost")}</label>
          <input
            id={`${uid}-c`}
            className="jd-in-t"
            value={cost}
            inputMode="numeric"
            placeholder={t("jd.part.costPh")}
            aria-invalid={errors.cost ? true : undefined}
            aria-describedby={errors.cost ? `${uid}-ce` : undefined}
            onChange={(e) => setCost(e.target.value)}
            autoComplete="off"
          />
          {errors.cost ? (
            <span className="jd-neg" id={`${uid}-ce`} role="alert" style={{ fontSize: 12.5 }}>
              {errors.cost}
            </span>
          ) : null}
        </div>
        {edit ? null : (
          <label className="jd-chk">
            <input type="checkbox" checked={more} onChange={(e) => setMore(e.target.checked)} />
            {t("jd.part.another")}
          </label>
        )}
        <div className="jd-row" style={{ justifyContent: "flex-end", marginTop: 14 }}>
          <button type="button" className="jd-btn" onClick={onClose}>
            {t("jd.cancel")}
          </button>
          <button type="submit" className="jd-btn pri">
            {t(edit ? "jd.save" : "jd.part.add")}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
