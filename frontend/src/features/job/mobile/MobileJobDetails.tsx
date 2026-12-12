// The phone's job details: a three-dot menu (Share bill, Bill PDF, Delete job) over the shared middle pane in its phone
// layout (compact tiles, the timeline as one collapsed card). The voice dock stays at the bottom, as on every phone page.
import { type ReactNode, useState } from "react";
import { JobMain } from "@/features/job/details/index.ts";
import { JobMenu, type MenuItem } from "@/features/job/details/JobMenu.tsx";
import { canDelete, DeleteDialog, useBillActions } from "@/features/job/details/RailActions.tsx";
import type { Detail, Viewer } from "@/features/job/details/types.ts";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";

export interface MobileJobDetailsProps {
  detail: Detail;
  viewer: Viewer;
  /** Opens the bill sheet. */
  onBill: (kind: "bill") => void;
  onRemoved: () => void;
  /** Under the work area: what only a team has. */
  extras?: ReactNode;
}

export default function MobileJobDetails({
  detail,
  viewer,
  onBill,
  onRemoved,
  extras,
}: MobileJobDetailsProps) {
  const t = useT() as (key: string) => string;
  const { lang } = useLang();
  const { job } = detail;
  const { pdf } = useBillActions(detail, pickLine(lang, job.work));
  const [ask, setAsk] = useState(false);
  const billed = Number(job.total) > 0;
  const items: MenuItem[] = [];
  if (viewer.money && billed) {
    items.push({ key: "share", label: t("jd.share"), onSelect: () => onBill("bill") });
    items.push({ key: "pdf", label: t("jd.billPdf"), onSelect: pdf });
  }
  if (canDelete(viewer, job))
    items.push({
      key: "delete",
      label: t("bw.delete"),
      danger: true,
      onSelect: () => setAsk(true),
    });
  const head =
    items.length > 0 ? (
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
        <JobMenu items={items} />
      </div>
    ) : null;
  return (
    <>
      <JobMain detail={detail} viewer={viewer} variant="phone" head={head} extras={extras} />
      <DeleteDialog open={ask} onClose={() => setAsk(false)} job={job} onDeleted={onRemoved} />
    </>
  );
}
