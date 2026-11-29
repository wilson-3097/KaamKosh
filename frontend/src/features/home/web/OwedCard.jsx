// "Pending money" on the web Home (en-gap-web-home): the money still due as a table, most owed
// first, with a Remind button per row and the export of exactly these rows. The total is the
// server's one pending number; the rows are the server's order.
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/api";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WPersonChip } from "@/components/ts/w/WPerson.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useExportJobs } from "@/data/mutations.js";
import BillDialog from "@/features/bill/web/BillDialog.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { sinceText, useOwed } from "../gapShared.js";
import { EmptyLine, FailedLine, LoadFailed, LoadingBlock } from "./homeParts.jsx";

const DUE = { fontWeight: "600", color: "#b45309" };

/** Saves a CSV blob as a file through a temporary link. */
function saveBlob({ filename, blob }) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** OwedCard(): reads the owed list itself; Remind opens the bill dialog in "remind" mode. */
export default function OwedCard() {
  const t = useT();
  const { lang } = useLang();
  const owed = useOwed();
  const [remindFor, setRemindFor] = useState(null);
  const voice = useVoice();
  const paid = useMutation({
    mutationFn: (id) => api.markPaid(id),
    onSuccess: (response) => voice.present?.(response),
  });
  const exporter = useExportJobs();
  const save = useMutation({
    mutationFn: () => exporter.mutateAsync({ payment: "due", sort: "due_high" }),
    onSuccess: saveBlob,
  });

  const title =
    owed.total === null
      ? t("gap.home.owed.title")
      : `${t("gap.home.owed.title")} · ${money(owed.total)}`;
  return (
    <WCard>
      <WCardHead
        title={title}
        subtitle={t("gap.home.owed.sortLong")}
        action={
          owed.count > 0 ? (
            <WButton
              variant="ghost"
              size={32}
              icon="list"
              busy={save.isPending}
              onClick={() => save.mutate()}
            >
              {t("gap.home.export", { n: owed.count })}
            </WButton>
          ) : null
        }
      />
      {!owed.loaded && owed.failed ? (
        <LoadFailed onRetry={owed.retry} busy={owed.fetching} />
      ) : !owed.loaded ? (
        <LoadingBlock rows={3} />
      ) : owed.rows.length === 0 ? (
        <EmptyLine>{t("gap.home.owed.empty")}</EmptyLine>
      ) : (
        <WTableFrame>
          <WTable minWidth={720} label={t("gap.home.owed.title")}>
            <WTHead>
              <WTh>{t("w.home.col.no")}</WTh>
              <WTh>{t("w.home.col.customerVehicle")}</WTh>
              <WTh>{t("gap.home.col.with")}</WTh>
              <WTh>{t("gap.home.col.since")}</WTh>
              <WTh align="right">{t("gap.home.col.due")}</WTh>
              <WTh align="right" />
            </WTHead>
            <tbody>
              {owed.rows.map((job) => (
                <tr key={job.id} data-owed={job.id}>
                  <WTd>
                    <b>{job.number}</b>
                  </WTd>
                  <WTd>
                    {[pickField(lang, job, "customer"), pickField(lang, job, "vehicle")]
                      .filter(Boolean)
                      .join(" · ")}
                  </WTd>
                  <WTd>
                    {job.assignee ? <WPersonChip name={pickField(lang, job, "assignee")} /> : null}
                  </WTd>
                  <WTd>{sinceText(t, lang, job)}</WTd>
                  <WTd align="right">
                    <span style={DUE}>{job.labels?.due_amount ?? money(job.due_amount)}</span>
                  </WTd>
                  <WTd align="right">
                    <WButton
                      variant="secondary"
                      size={32}
                      icon="check"
                      busy={paid.isPending && paid.variables === job.id}
                      disabled={paid.isPending}
                      onClick={() => paid.mutate(job.id)}
                      style={{ marginRight: "8px" }}
                    >
                      {t("gap.pw.received")}
                    </WButton>
                    <WButton
                      variant="secondary"
                      size={32}
                      icon="clock"
                      onClick={() => setRemindFor(job.id)}
                    >
                      {t("gap.home.remind")}
                    </WButton>
                  </WTd>
                </tr>
              ))}
            </tbody>
          </WTable>
        </WTableFrame>
      )}
      {save.isError ? <FailedLine>{t("gap.home.exportFailed")}</FailedLine> : null}
      <BillDialog
        open={remindFor !== null}
        onClose={() => setRemindFor(null)}
        jobId={remindFor}
        kind="remind"
      />
    </WCard>
  );
}
