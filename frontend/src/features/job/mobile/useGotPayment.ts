// "Got payment" on the phone, shared by the full job page and the customer's job sheet.
// Nothing paid yet: one tap marks the bill received. Part paid: ask how much came, pre-filled with what is still due.
import { useState } from "react";
import { api } from "@/api";
import type { JobMoney } from "@/features/job/details/jobMoney.ts";
import { parseRupees } from "@/features/job/details/PartModal.tsx";
import { applyReceived } from "@/features/job/details/patches.ts";
import type { T } from "@/features/job/details/types.ts";
import type { Edit } from "@/features/job/details/useJobEdit.ts";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

export function useGotPayment(jobId: number, m: JobMoney, run: (edit: Edit) => Promise<boolean>) {
  const t = useT() as T;
  const [pay, setPay] = useState<{ text: string; bad: boolean } | null>(null);
  const receive = (received: number, saved: string) =>
    void run({
      patch: (d) => applyReceived(d, received),
      call: () => api.setReceived(jobId, received),
      saved,
    });
  const gotPayment = () => {
    if (m.paid > 0) {
      setPay({ text: String(m.left), bad: false });
      return;
    }
    receive(m.total, t("jd.saved.paid"));
  };
  const savePay = () => {
    const n = parseRupees(pay?.text ?? "");
    if (n === null) return setPay({ text: pay?.text ?? "", bad: true });
    setPay(null);
    const received = Math.min(m.total, m.paid + n);
    receive(
      received,
      received >= m.total ? t("jd.saved.paid") : t("jd.saved.received", { amount: money(n) }),
    );
  };
  return { pay, setPay, gotPayment, savePay };
}
