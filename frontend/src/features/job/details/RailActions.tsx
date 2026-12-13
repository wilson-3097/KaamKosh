import { useState } from "react";
import { api } from "@/api";
import BillDialog from "@/features/bill/web/BillDialog.jsx";
import { confirmText } from "@/features/customer/list/confirmText.ts";
import { DeleteConfirm } from "@/features/customer/list/DeleteConfirm.tsx";
import { useJobWrite } from "@/features/job/web/useJobWrite.js";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";
import { type BillWho, canShareBill, downloadBill, shareBill } from "./billPdf.ts";
import { Ico } from "./Ico.tsx";
import { JobMenu, type MenuItem } from "./JobMenu.tsx";
import type { Detail, T } from "./types.ts";

/** Delete job, asked once in the same themed confirm as the customer page's bulk delete; the server soft-deletes it and the voice panel's Undo brings it back. */
export function DeleteDialog({
  open,
  onClose,
  job,
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  job: Detail;
  onDeleted: () => void;
}) {
  const t = useT() as T;
  const { lang } = useLang();
  const write = useJobWrite() as (call: () => Promise<unknown>) => Promise<unknown>;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function remove() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await write(() => api.removeJob(job.id));
      onClose();
      onDeleted();
    } catch (error) {
      setProblem((error as Error).message);
      setBusy(false);
    }
  }
  const text = confirmText(t, lang, pickField(lang, job, "customer"), [job]);
  return (
    <DeleteConfirm
      open={open}
      onClose={onClose}
      {...text}
      cancel={t("action.cancel")}
      busy={busy}
      problem={problem}
      onConfirm={remove}
    />
  );
}

/** Whether Delete job is offered: the shop's owner or manager, and not once the manager has confirmed the job. */
export const canDelete = (viewer: { money: boolean }, job: Detail): boolean =>
  viewer.money && !job.confirmed;

/** The shop's name for the bill's letterhead; null where there is no session (a test). */
function useShopName(): string | null {
  try {
    // biome-ignore lint/correctness/useHookAtTopLevel: useSession is one useContext, called every time; it only throws without a provider
    return (useSession() as { me?: { user?: { shop_name?: string } } }).me?.user?.shop_name ?? null;
  } catch {
    return null;
  }
}

/** The pieces Share and Bill PDF need, shared by the rail card (web) and the phone's menu. `who` is what the bill says of the customer and the shop. */
export function useBillActions(detail: Detail, work: string, phone: string | null = null) {
  const t = useT() as T;
  const { lang } = useLang();
  const shop = useShopName();
  const who: BillWho = {
    name: pickField(lang, detail.job, "customer"),
    phone,
    shop,
    lang,
  };
  // a failed PDF says so instead of doing nothing
  const pdf = () =>
    void downloadBill(detail, work, who, t).catch(() => window.alert(t("wa.pdf.failed")));
  // the phone's share sheet, with the PDF attached; offered only where the browser can share a file
  const send = canShareBill()
    ? () => void shareBill(detail, work, who, t).catch(() => window.alert(t("wa.pdf.failed")))
    : undefined;
  return { who, pdf, send };
}

/** The quiet actions of the right rail: Share, Bill PDF and the three-dot menu with Delete job. */
export function RailActions({
  detail,
  viewer,
  work,
  onDeleted,
}: {
  detail: Detail;
  viewer: { money: boolean };
  work: string;
  onDeleted: () => void;
}) {
  const t = useT() as T;
  const { job } = detail;
  const { pdf } = useBillActions(detail, work);
  const [share, setShare] = useState(false);
  const [ask, setAsk] = useState(false);
  if (!viewer.money) return null;
  const items: MenuItem[] = canDelete(viewer, job)
    ? [{ key: "delete", label: t("bw.delete"), danger: true, onSelect: () => setAsk(true) }]
    : [];
  return (
    <div className="jd-card" data-part="actions" style={{ padding: "14px 16px" }}>
      <div className="jd-row">
        <button
          type="button"
          className="jd-btn pri"
          disabled={!(Number(job.total) > 0)}
          onClick={() => setShare(true)}
        >
          <Ico name="share" />
          {t("jd.share")}
        </button>
        <button type="button" className="jd-btn" disabled={!(Number(job.total) > 0)} onClick={pdf}>
          <Ico name="doc" />
          {t("jd.billPdf")}
        </button>
        <span className="jd-sp" />
        {items.length > 0 ? <JobMenu items={items} /> : null}
      </div>
      <BillDialog open={share} onClose={() => setShare(false)} jobId={job.id} kind="bill" />
      <DeleteDialog open={ask} onClose={() => setAsk(false)} job={job} onDeleted={onDeleted} />
    </div>
  );
}
