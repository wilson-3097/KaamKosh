// "Got payment" on a part-paid job: how much came. One inline amount field (the EditBox look of the details fields), pre-filled
// with what is still due; the check saves, the cross or Esc cancels. Shared by the full job page and the customer's job sheet.
import "@/features/job/details/styles.js";
import { EditBox } from "@/features/job/details/EditField.tsx";
import type { T } from "@/features/job/details/types.ts";
import { useT } from "@/i18n/index.jsx";

export function PayAsk({
  id,
  pay,
  setPay,
  onSave,
}: {
  id: string;
  pay: { text: string; bad: boolean };
  setPay: (next: { text: string; bad: boolean } | null) => void;
  onSave: () => void;
}) {
  const t = useT() as T;
  return (
    <div data-part="pay-ask" className="jd-ef kk-ask">
      <label htmlFor={id}>{t("jd.pay.received")}</label>
      <EditBox
        id={id}
        value={pay.text}
        onChange={(text) => setPay({ text, bad: false })}
        onSave={onSave}
        onCancel={() => setPay(null)}
        inputMode="numeric"
        prefix="₹"
        problem={pay.bad ? t("jd.err.amount") : null}
        describedBy={pay.bad ? `${id}-e` : undefined}
        changed={false}
      />
      {pay.bad ? (
        <span className="err" id={`${id}-e`} role="alert">
          {t("jd.err.amount")}
        </span>
      ) : null}
    </div>
  );
}
