// "Got payment" on a part-paid job: how much came. One inline amount field (the EditBox look of the details fields), pre-filled
// with what is still due; the check or the Save payment button saves, the cross or Esc cancels. Shared by the full job page and the customer's job sheet.
// Save payment: spinner while the save runs, then a check and a buzz, then the ask closes. Grey while the amount is empty or
// more than is due; a tap then nudges the field and says why.
import { useEffect, useRef, useState } from "react";
import { SaveButton, type SaveState } from "@/components/ts/m/SaveButton.tsx";
import "@/features/job/details/styles.js";
import { EditBox } from "@/features/job/details/EditField.tsx";
import { parseRupees } from "@/features/job/details/PartModal.tsx";
import type { T } from "@/features/job/details/types.ts";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { buzz } from "@/lib/haptic.ts";
import { prefersReducedMotion } from "@/lib/motion.ts";

export function PayAsk({
  id,
  pay,
  setPay,
  onSave,
  due,
}: {
  id: string;
  pay: { text: string; bad: boolean };
  setPay: (next: { text: string; bad: boolean } | null) => void;
  /** Saves; true when the server took it. */
  onSave: () => Promise<boolean>;
  /** What is still due: more than this is refused. */
  due?: number;
}) {
  const t = useT() as T;
  const [state, setState] = useState<SaveState>("idle");
  const [tip, setTip] = useState<string | null>(null);
  const [nudge, setNudge] = useState(false);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: the line goes when the amount changes
  useEffect(() => setTip(null), [pay.text]);

  const n = parseRupees(pay.text);
  const why =
    n === null
      ? t("mi.pay.empty")
      : due !== undefined && n > due
        ? t("mi.pay.tooHigh", { due: money(due) })
        : null;

  const save = async () => {
    if (state !== "idle") return;
    if (why) {
      setTip(why);
      setNudge(true);
      buzz(15);
      return;
    }
    setState("busy");
    const ok = await onSave();
    if (!alive.current) return;
    if (!ok) return setState("idle");
    setState("ok");
    buzz(25);
    setTimeout(() => alive.current && setPay(null), prefersReducedMotion() ? 200 : 700);
  };

  return (
    <div data-part="pay-ask" className="jd-ef kk-ask">
      <label htmlFor={id}>{t("jd.pay.received")}</label>
      <div className={nudge ? "kk-nudge" : undefined} onAnimationEnd={() => setNudge(false)}>
        <EditBox
          id={id}
          value={pay.text}
          onChange={(text) => setPay({ text, bad: false })}
          onSave={save}
          onCancel={() => setPay(null)}
          inputMode="numeric"
          prefix="₹"
          problem={pay.bad || tip ? t("jd.err.amount") : null}
          describedBy={pay.bad || tip ? `${id}-e` : undefined}
          busy={state !== "idle"}
          changed={false}
        />
      </div>
      {pay.bad || tip ? (
        <span className="err" id={`${id}-e`} role="alert">
          {tip ?? t("jd.err.amount")}
        </span>
      ) : null}
      <div style={{ marginTop: 8, display: "flex" }}>
        <SaveButton
          flex
          state={state}
          explain={state === "idle" && why !== null}
          label={t("mi.pay.save")}
          onClick={save}
        />
      </div>
    </div>
  );
}
