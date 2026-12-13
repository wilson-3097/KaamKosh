// The phone's job details: the redesigned body (hero with Share, Bill PDF under the tiles, money split, work and parts, Delete job
// at the end). The voice dock stays at the bottom, as on every phone page.
import { type ReactNode, useState } from "react";
import { api } from "@/api";
import { Paper } from "@/components/ts/m/redesign/index.ts";
import { canDelete, DeleteDialog, useBillActions } from "@/features/job/details/RailActions.tsx";
import type { Detail, Viewer } from "@/features/job/details/types.ts";
import { useJobWrite } from "@/features/job/web/useJobWrite.js";
import { pickLine, useLang } from "@/i18n/index.jsx";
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
  const { lang } = useLang();
  const { job } = detail;
  const { pdf, send } = useBillActions(detail, pickLine(lang, job.work));
  const [ask, setAsk] = useState(false);
  const write = useJobWrite() as (call: () => Promise<unknown>) => Promise<unknown>;
  // The hold is the confirmation: delete at once; if the server refuses, the dialog opens and shows why.
  const removeNow = () => write(() => api.removeJob(job.id)).then(onRemoved, () => setAsk(true));
  const billed = Number(job.total) > 0;
  const mayDelete = canDelete(viewer, job);
  return (
    <>
      <Paper head={back} pad="0 18px 24px">
        <MobileJobMain
          detail={detail}
          viewer={viewer}
          changes={changes}
          extras={extras}
          onPdf={viewer.money && billed ? pdf : undefined}
          onSendPdf={viewer.money && billed ? send : undefined}
          onDelete={mayDelete ? removeNow : undefined}
          onShare={viewer.money && billed ? () => onBill("bill") : undefined}
          onRemind={viewer.money && billed ? () => onBill("remind") : undefined}
        />
      </Paper>
      <DeleteDialog open={ask} onClose={() => setAsk(false)} job={job} onDeleted={onRemoved} />
    </>
  );
}
