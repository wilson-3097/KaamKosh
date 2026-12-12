// "Details" under the job cards: the old job page's editable Finding, Work done, Amount and Payment, kept so no edit is lost.
// Amount and Payment are money, so a technician gets Finding and Work done only.
import { api } from "@/api";
import { EditField } from "@/features/job/details/EditField.tsx";
import { factsOf } from "@/features/job/details/jobFacts.ts";
import { jobMoney } from "@/features/job/details/jobMoney.ts";
import { parseRupees } from "@/features/job/details/PartModal.tsx";
import { PaymentField } from "@/features/job/details/PaymentField.tsx";
import { applyAmount, applyText } from "@/features/job/details/patches.ts";
import { ToastView } from "@/features/job/details/ToastView.tsx";
import type { Detail, T, Viewer } from "@/features/job/details/types.ts";
import { useJobEdit } from "@/features/job/details/useJobEdit.ts";
import "@/features/job/details/styles.js";
import { useLang, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import "./cardsCss.js";

export default function JobDetailsCard({ detail, viewer }: { detail: Detail; viewer: Viewer }) {
  const t = useT() as T;
  const { lang } = useLang();
  const { job } = detail;
  const { run, toast } = useJobEdit(job.id);
  const m = jobMoney(job);
  const facts = factsOf(detail, lang);
  const saveText =
    (field: "finding" | "work_done", key: "diagnosis" | "work_done", saved: string) =>
    (text: string) =>
      void run({
        patch: (d: Detail) => applyText(d, key, text),
        call: () => api.editJob(job.id, { field, value: text }),
        saved,
      });
  const saveAmount = (text: string) => {
    const n = parseRupees(text);
    if (n === null) return;
    void run({
      patch: (d: Detail) => applyAmount(d, n),
      call: () => api.editJob(job.id, { field: "amount", value: n }),
      saved: t("jd.saved.amount"),
    });
  };
  return (
    <section className="wa-card" aria-label={t("wa.details.title")} data-part="details">
      <h3>{t("wa.details.title")}</h3>
      <div className={`jd-fields${viewer.money ? "" : " one"}`}>
        <EditField
          label={t("jd.field.finding")}
          display={facts.finding}
          initial={facts.finding}
          onSave={saveText("finding", "diagnosis", t("jd.saved.finding"))}
        />
        <EditField
          label={t("jd.field.work")}
          display={facts.workDone}
          initial={facts.workDone}
          onSave={saveText("work_done", "work_done", t("jd.saved.work"))}
        />
        {viewer.money ? (
          <>
            <EditField
              label={t("jd.field.amount")}
              display={m.billed ? money(m.total) : ""}
              initial={m.billed ? String(m.total) : ""}
              inputMode="numeric"
              validate={(x) => (parseRupees(x) === null ? t("jd.err.amount") : null)}
              onSave={saveAmount}
            />
            <PaymentField jobId={job.id} m={m} run={run} />
          </>
        ) : null}
      </div>
      <ToastView toast={toast} />
    </section>
  );
}
