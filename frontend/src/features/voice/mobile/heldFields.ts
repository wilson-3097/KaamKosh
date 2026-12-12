import { contextLabel } from "@/features/voice/shared.js";
import { pickLine } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

export type HeldField = {
  key: string;
  label: string;
  value: string;
  due?: boolean;
  lock?: boolean;
  was?: string;
};

type T = (key: string, vars?: Record<string, string | number>) => string;
// biome-ignore lint/suspicious/noExplicitAny: the server's response is plain JSON with a documented shape
type Response = Record<string, any> | null | undefined;

const given = (v: unknown) => v !== null && v !== undefined && v !== "";
const PAY_KEY: Record<string, string> = {
  received: "pay.paid",
  pending: "pay.pending",
  partial: "pay.partial",
};

/**
 * The fields of what was understood, only the ones this sentence changes: the job (locked when it is the open one),
 * the work and findings, the money. In a job's own context a payment reads "Paid now / Total paid / Due".
 */
export function heldFields(
  response: Response,
  { jobContext, team, lang, t }: { jobContext: boolean; team: boolean; lang: string; t: T },
): HeldField[] {
  const card = response?.card ?? {};
  const job = card.job ?? {};
  const receiptMoney = response?.receipt?.money ?? null;
  const rows: HeldField[] = [];
  const title = contextLabel(t, job, team);
  if (title) {
    rows.push({
      key: "job",
      label: t(jobContext ? "rd.voice.f.job" : team ? "reply.fact.job" : "reply.fact.customer"),
      value: title,
      lock: jobContext,
    });
  }
  const changed = (field: string) => {
    const value = (card.changes ?? []).find((c: { field?: string }) => c?.field === field)?.value;
    return given(value) ? pickLine(lang, value) : "";
  };
  for (const [field, label, teamOnly] of [
    ["diagnosis", "finding", false],
    ["needs", "need", true],
    ["work_done", "work", false],
  ] as const) {
    if (changed(field) && (!teamOnly || team)) {
      rows.push({ key: field, label: t(`reply.fact.${label}`), value: changed(field) });
    }
  }
  const paymentNow = card.amount_kind === "payment" && given(card.amount);
  if (paymentNow && jobContext && receiptMoney) {
    const paid = Number(receiptMoney.paid ?? 0);
    rows.push({ key: "paidNow", label: t("rd.voice.f.paidNow"), value: `+ ${money(card.amount)}` });
    rows.push({
      key: "totalPaid",
      label: t("rd.voice.f.totalPaid"),
      value: money(paid),
      was: paid - Number(card.amount) > 0 ? money(paid - Number(card.amount)) : undefined,
    });
    rows.push({
      key: "due",
      label: t("rd.voice.f.due"),
      value: money(Number(receiptMoney.due_amount ?? 0)),
      due: true,
    });
  } else {
    if (given(card.amount)) {
      const label = card.amount_kind === "estimate" ? "estimate" : "amount";
      rows.push({ key: "amount", label: t(`reply.fact.${label}`), value: money(card.amount) });
    }
    if (card.payment && PAY_KEY[card.payment]) {
      rows.push({
        key: "payment",
        label: t("reply.fact.payment"),
        value: t(PAY_KEY[card.payment]),
      });
    }
    if (Number(receiptMoney?.due_amount) > 0) {
      rows.push({
        key: "due",
        label: t("rd.voice.f.due"),
        value: money(Number(receiptMoney.due_amount)),
        due: true,
      });
    }
  }
  if (team && card.status) {
    rows.push({ key: "status", label: t("reply.fact.status"), value: t(`status.${card.status}`) });
  }
  return rows;
}
