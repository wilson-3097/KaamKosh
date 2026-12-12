// Merge this customer into another (ARCHITECTURE 10.17; the flow is not drawn): a dialog in the
// box of the mic dialog with a search field and the other customers by name, then one confirm step
// naming both, then `api.mergeCustomer`. A refusal shows as a line in the dialog.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/api/index.js";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WSearchField } from "@/components/ts/w/WFilters.jsx";
import { useJobs } from "@/data/queries.js";
import { FailedLine, failedWords, LoadingBlock } from "@/features/jobs/web/soloTable.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import { jobsCount } from "@/lib/format.js";
import { DIALOG_BUTTONS, DialogFrame } from "./FieldEditor.jsx";

const TEXT = { margin: "0", fontSize: "15px", lineHeight: "1.55", color: "var(--ink-muted)" };
const LIST = {
  display: "flex",
  flexDirection: "column",
  gap: "4px",
  maxHeight: "240px",
  overflowY: "auto",
};
const CHOICE = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
  height: "44px",
  padding: "0 10px",
  borderRadius: "8px",
  border: "0",
  background: "transparent",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: "500",
  textAlign: "left",
  cursor: "pointer",
};
const COUNT = { fontWeight: "400", color: "var(--ink-muted)" };
const ALERT = { fontSize: "13px", fontWeight: "500", color: "var(--danger-text)" };

/** The other customers of the shop, from the job list: { id, name, jobs }, by name. */
export function othersOf(jobs, currentId) {
  const byId = new Map();
  for (const job of jobs ?? []) {
    if (!job.customer_id || job.customer_id === currentId || !job.customer) continue;
    const found = byId.get(job.customer_id);
    if (found) found.jobs += 1;
    else byId.set(job.customer_id, { id: job.customer_id, name: job.customer, jobs: 1 });
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** MergeDialog({ open, onClose, customer }): `customer` is { id, name } of the one to remove. */
export default function MergeDialog({ open, onClose, customer }) {
  const t = useT();
  const { lang } = useLang();
  const navigate = useNavigate();
  const client = useQueryClient();
  const jobs = useJobs();
  const [q, setQ] = useState("");
  const [into, setInto] = useState(null);
  const others = useMemo(() => othersOf(jobs.data?.jobs, customer.id), [jobs.data, customer.id]);
  const shown = others.filter((other) => other.name.toLowerCase().includes(q.trim().toLowerCase()));

  const merge = useMutation({
    mutationFn: (target) => api.mergeCustomer(customer.id, { into: target }),
    onSuccess: (result) => {
      onClose();
      navigate(`/customers/${result.into}`, { replace: true });
      // The merged customer is gone, and its page stays mounted until the address changes. Mark its
      // query stale without asking the server again: a refetch would answer not_found and send the
      // page to /jobs, racing the navigation above.
      const gone = (query) => query.queryKey[0] === "customer" && query.queryKey[1] === customer.id;
      client.invalidateQueries({ predicate: gone, refetchType: "none" });
      const touched = ["jobs", "customer", "hisaab", "summary"];
      client.invalidateQueries({
        predicate: (query) => touched.includes(query.queryKey[0]) && !gone(query),
      });
    },
  });

  return (
    <DialogFrame
      open={open}
      onClose={onClose}
      titleId="customer-merge-title"
      title={t("w.customer.merge")}
    >
      {into === null ? (
        <>
          <p style={TEXT}>{t("w.customer.merge.lede", { name: customer.name })}</p>
          <WSearchField value={q} onChange={setQ} label={t("w.customer.merge.search")} />
          {!jobs.data ? (
            jobs.isError ? (
              <FailedLine error={jobs.error} onRetry={() => jobs.refetch()} />
            ) : (
              <LoadingBlock height={120} />
            )
          ) : shown.length === 0 ? (
            <p style={TEXT}>{t("w.customer.merge.none")}</p>
          ) : (
            <div style={LIST}>
              {shown.map((other) => (
                <button
                  key={other.id}
                  type="button"
                  className="kk-hover-surface"
                  style={CHOICE}
                  onClick={() => setInto(other)}
                >
                  {other.name}
                  <span style={COUNT}>{jobsCount(lang, other.jobs)}</span>
                </button>
              ))}
            </div>
          )}
          <div style={DIALOG_BUTTONS}>
            <WButton variant="secondary" onClick={onClose}>
              {t("action.cancel")}
            </WButton>
          </div>
        </>
      ) : (
        <>
          <p style={TEXT}>
            {t("w.customer.merge.confirm", { from: customer.name, into: into.name })}
          </p>
          {merge.isError ? (
            <span role="alert" style={ALERT}>
              {failedWords(merge.error, t)}
            </span>
          ) : null}
          <div style={DIALOG_BUTTONS}>
            <WButton
              variant="secondary"
              disabled={merge.isPending}
              onClick={() => {
                merge.reset();
                setInto(null);
              }}
            >
              {t("action.back")}
            </WButton>
            <WButton variant="primary" busy={merge.isPending} onClick={() => merge.mutate(into.id)}>
              {t("w.customer.merge.go")}
            </WButton>
          </div>
        </>
      )}
    </DialogFrame>
  );
}
