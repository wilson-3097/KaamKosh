// Merge this customer into another, on the phone (not drawn: the web's MergeDialog flow in a
// bottom sheet): pick the customer to keep, one confirm step naming both, then `api.mergeCustomer`.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/api/index.js";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine, MTextInput } from "@/components/ts/m/MField.jsx";
import { MBottomSheet } from "@/components/ts/m/MSheet.jsx";
import { useJobs } from "@/data/queries.js";
import { LoadFailed } from "@/features/jobs/mobile/soloParts.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import { jobsCount } from "@/lib/format.js";
import { othersOf } from "../web/MergeDialog.jsx";

const TITLE = { margin: "0", fontSize: "20px", fontWeight: "600" };
const TEXT = { margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--ink-muted)" };
const LIST = {
  display: "flex",
  flexDirection: "column",
  gap: "4px",
  maxHeight: "260px",
  overflowY: "auto",
};
const CHOICE = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
  minHeight: "48px",
  padding: "0 10px",
  borderRadius: "8px",
  border: "0",
  background: "transparent",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "500",
  textAlign: "left",
  cursor: "pointer",
};
const COUNT = { fontWeight: "400", color: "var(--ink-muted)" };
const ROW = { display: "flex", gap: "10px" };

/** MergeSheet({ onClose, customer }): `customer` is { id, name } of the one to remove. Mount while open. */
export default function MergeSheet({ onClose, customer }) {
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
      // The merged customer is gone: mark its page stale without asking again (it would answer not_found).
      const gone = (query) => query.queryKey[0] === "customer" && query.queryKey[1] === customer.id;
      client.invalidateQueries({ predicate: gone, refetchType: "none" });
      const touched = ["jobs", "customer", "hisaab", "summary"];
      client.invalidateQueries({
        predicate: (query) => touched.includes(query.queryKey[0]) && !gone(query),
      });
    },
  });

  return (
    <MBottomSheet open onClose={onClose} gap="14px" labelledBy="customer-merge-title">
      <h2 id="customer-merge-title" style={TITLE}>
        {t("w.customer.merge")}
      </h2>
      {into === null ? (
        <>
          <p style={TEXT}>{t("w.customer.merge.lede", { name: customer.name })}</p>
          <MTextInput
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder={t("w.customer.merge.search")}
            aria-label={t("w.customer.merge.search")}
            autoComplete="off"
          />
          {!jobs.data ? (
            jobs.isError ? (
              <LoadFailed error={jobs.error} onRetry={() => jobs.refetch()} />
            ) : null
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
          <MButton variant="ghost" onClick={onClose}>
            {t("action.cancel")}
          </MButton>
        </>
      ) : (
        <>
          <p style={TEXT}>
            {t("w.customer.merge.confirm", { from: customer.name, into: into.name })}
          </p>
          {merge.isError ? (
            <MErrorLine icon={merge.error?.code === "network" ? "wifi-off" : "triangle-alert"}>
              {merge.error?.code === "network" ? t("err.network") : t("err.tryAgain")}
            </MErrorLine>
          ) : null}
          <div style={ROW}>
            <MButton
              variant="secondary"
              size="56"
              flex
              disabled={merge.isPending}
              onClick={() => {
                merge.reset();
                setInto(null);
              }}
            >
              {t("action.back")}
            </MButton>
            <MButton
              variant="primary"
              size="56"
              flex
              busy={merge.isPending}
              onClick={() => merge.mutate(into.id)}
            >
              {t("w.customer.merge.go")}
            </MButton>
          </div>
        </>
      )}
    </MBottomSheet>
  );
}
