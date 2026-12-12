import { useId, useState } from "react";
import { api } from "@/api";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import type { JobMoney, PayState } from "./jobMoney.ts";
import { parseRupees } from "./PartModal.tsx";
import { PayDropdown } from "./PayDropdown.tsx";
import { applyReceived } from "./patches.ts";
import type { T } from "./types.ts";
import type { Edit } from "./useJobEdit.ts";

/**
 * Payment: Pending, Part paid or Paid from the themed dropdown. Part paid asks "Amount received" (above 0, below the
 * bill). Every choice is shown at once and sent as the whole money received so far.
 */
export function PaymentField({
  jobId,
  m,
  run,
}: {
  jobId: number;
  m: JobMoney;
  run: (e: Edit) => Promise<boolean>;
}) {
  const t = useT() as T;
  const uid = useId();
  const [draft, setDraft] = useState<PayState | null>(null);
  const [text, setText] = useState(m.paid > 0 && m.paid < m.total ? String(m.paid) : "");
  const [problem, setProblem] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const shown = draft ?? m.payState;

  const send = (received: number, saved: string) =>
    run({
      patch: (d) => applyReceived(d, received),
      call: () => api.setReceived(jobId, received),
      saved,
    });

  const choose = (next: PayState) => {
    setProblem(null);
    if (next === "part") {
      setDraft("part");
      setText(m.paid > 0 && m.paid < m.total ? String(m.paid) : "");
      return;
    }
    setDraft(null);
    if (next === "paid") void send(m.total, t("jd.saved.paid"));
    else void send(0, t("jd.saved.pending"));
  };

  const saveReceived = () => {
    const n = parseRupees(text);
    if (n === null || n >= m.total)
      return setProblem(t("jd.pay.badReceived", { amount: money(m.total) }));
    setDraft(null);
    void send(n, t("jd.saved.received", { amount: money(n) }));
  };

  return (
    <div className={`jd-ef${open ? " open" : ""}`} data-field="payment">
      <span className="lab" id={`${uid}-l`}>
        {t("jd.field.payment")}
      </span>
      <PayDropdown
        value={shown}
        onChange={choose}
        labelId={`${uid}-l`}
        disabled={!m.billed}
        onOpenChange={setOpen}
      />
      {shown === "part" ? (
        <div className="jd-recv">
          <label htmlFor={`${uid}-r`} className="lab">
            {t("jd.pay.received")}
          </label>
          <div className="jd-row" style={{ flexWrap: "wrap" }}>
            <input
              id={`${uid}-r`}
              className="jd-in-t"
              style={{ flex: "1 1 120px" }}
              inputMode="numeric"
              value={text}
              aria-invalid={problem ? true : undefined}
              onChange={(e) => {
                setText(e.target.value);
                setProblem(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.stopPropagation();
                  saveReceived();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  setDraft(null);
                  setProblem(null);
                }
              }}
            />
            <button type="button" className="jd-btn pri sm" onClick={saveReceived}>
              {t("jd.save")}
            </button>
          </div>
          {problem ? (
            <span className="jd-neg" role="alert" style={{ fontSize: 12.5 }}>
              {problem}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
