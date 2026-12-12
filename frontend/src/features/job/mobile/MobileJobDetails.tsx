// The phone's job details: a three-dot menu (Delete job) over the redesigned body (hero with Share and Bill PDF, money split,
// work and parts, fields). The voice dock stays at the bottom, as on every phone page.
import { type ReactNode, useState } from "react";
import { Paper } from "@/components/ts/m/redesign/index.ts";
import { JobMenu, type MenuItem } from "@/features/job/details/JobMenu.tsx";
import { canDelete, DeleteDialog, useBillActions } from "@/features/job/details/RailActions.tsx";
import type { Detail, Viewer } from "@/features/job/details/types.ts";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import MobileJobMain from "./MobileJobMain.tsx";

export interface MobileJobDetailsProps {
  detail: Detail;
  viewer: Viewer;
  /** Opens the bill sheet (Share) or the reminder sheet (Remind). */
  onBill: (kind: "bill" | "remind") => void;
  /** The page's back link: it stays put above the scrolling job. */
  back: ReactNode;
  /** Right after Work and parts: the Changes. */
  changes?: ReactNode;
  onRemoved: () => void;
  /** Under the work area: what only a team has. */
  extras?: ReactNode;
}

export default function MobileJobDetails({
  detail,
  viewer,
  onBill,
  onRemoved,
  back,
  changes,
  extras,
}: MobileJobDetailsProps) {
  const t = useT() as (key: string) => string;
  const { lang } = useLang();
  const { job } = detail;
  const { pdf } = useBillActions(detail, pickLine(lang, job.work));
  const [ask, setAsk] = useState(false);
  const billed = Number(job.total) > 0;
  const items: MenuItem[] = [];
  if (viewer.money && billed) items.push({ key: "pdf", label: t("jd.billPdf"), onSelect: pdf });
  if (canDelete(viewer, job))
    items.push({
      key: "delete",
      label: t("bw.delete"),
      danger: true,
      onSelect: () => setAsk(true),
    });
  const head = (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        paddingRight: 10,
      }}
    >
      {back}
      {items.length > 0 ? <JobMenu items={items} /> : null}
    </div>
  );
  return (
    <>
      <Paper head={head} pad="0 18px 24px">
        <MobileJobMain
          detail={detail}
          viewer={viewer}
          changes={changes}
          extras={extras}
          onShare={viewer.money && billed ? () => onBill("bill") : undefined}
          onRemind={viewer.money && billed ? () => onBill("remind") : undefined}
        />
      </Paper>
      <DeleteDialog open={ask} onClose={() => setAsk(false)} job={job} onDeleted={onRemoved} />
    </>
  );
}
