import { useState } from "react";
import { api } from "@/api";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { Ico } from "./Ico.tsx";
import { type PartDraft, PartModal } from "./PartModal.tsx";
import { applyAddPart, applyEditPart, applyRemovePart } from "./patches.ts";
import type { Detail, T } from "./types.ts";
import type { Edit } from "./useJobEdit.ts";

interface Row {
  id: number;
  description: string;
  amount: number;
}

/** The parts of the job, plus what was said as one figure ("Parts bought"): that row has no id to change. */
export function partRows(detail: Detail, bought: string): Row[] {
  const rows: Row[] = detail.cost_items ?? [];
  const rest = (Number(detail.job.cost) || 0) - rows.reduce((n, r) => n + r.amount, 0);
  return rest > 0 ? [{ id: -1, description: bought, amount: rest }, ...rows] : rows;
}

/** My cost: a row per part with edit and remove icons, "+ Add part" (a small modal), the total, and profit or loss. */
export function MyCost({ detail, run }: { detail: Detail; run: (e: Edit) => Promise<boolean> }) {
  const t = useT() as T;
  const { job } = detail;
  const [modal, setModal] = useState<{ edit: Row | null } | null>(null);
  const rows = partRows(detail, t("r3.myCost.bought"));
  const cost = Number(job.cost) || rows.reduce((n, r) => n + r.amount, 0);
  const total = Number(job.total) || 0;
  const profit = total - cost;

  const submit = (part: PartDraft) => {
    const target = modal?.edit ?? null;
    if (target) {
      void run({
        patch: (d) => applyEditPart(d, target.id, part.description, part.amount),
        call: () => api.editCost(job.id, target.id, part),
        saved: t("jd.saved.part"),
      });
    } else {
      void run({
        patch: (d) => applyAddPart(d, part.description, part.amount),
        call: () => api.addCost(job.id, part),
        saved: t("jd.saved.partAdded"),
      });
    }
  };

  return (
    <section className="jd-in" data-part="my-cost" aria-label={t("r3.myCost.title")}>
      <div className="jd-row" style={{ marginBottom: 4 }}>
        <h2>{t("r3.myCost.title")}</h2>
        <span className="jd-sp" />
        <button type="button" className="jd-btn sm" onClick={() => setModal({ edit: null })}>
          <Ico name="plus" />
          {t("r3.myCost.add")}
        </button>
      </div>
      <div>
        {rows.map((r) => (
          <div className="jd-li jd-pr" key={r.id} data-part="part-row">
            <span className="pn">{r.description}</span>
            <span className="jd-num pv">{money(r.amount)}</span>
            <span className="pa">
              {r.id < 0 ? null : (
                <>
                  <button
                    type="button"
                    className="jd-mi"
                    aria-label={t("jd.part.editAria", { name: r.description })}
                    onClick={() => setModal({ edit: r })}
                  >
                    <Ico name="pencil" />
                  </button>
                  <button
                    type="button"
                    className="jd-mi rm"
                    aria-label={t("jd.part.removeAria", { name: r.description })}
                    onClick={() =>
                      void run({
                        patch: (d) => applyRemovePart(d, r.id),
                        call: () => api.removeCost(job.id, r.id),
                        saved: t("jd.saved.partRemoved"),
                      })
                    }
                  >
                    <Ico name="trash" />
                  </button>
                </>
              )}
            </span>
          </div>
        ))}
      </div>
      <div className="jd-tot">
        <span>{t("job.cost.total")}</span>
        <span className="jd-num">{money(cost)}</span>
      </div>
      <div data-part="profit-line" style={{ paddingTop: 8, fontSize: 14 }}>
        {cost === 0 || total === 0 ? (
          <span className="jd-mut">
            {t(cost === 0 ? "r3.myCost.profitUnknown" : "r3.myCost.profitAfterBill")}
          </span>
        ) : (
          <b className={profit < 0 ? "jd-neg" : "jd-pos"}>
            {t(profit < 0 ? "r3.myCost.loss" : "r3.myCost.profit", {
              amount: money(Math.abs(profit)),
            })}
          </b>
        )}
      </div>
      <PartModal
        open={modal !== null}
        edit={modal?.edit ?? null}
        onClose={() => setModal(null)}
        onSubmit={submit}
      />
    </section>
  );
}
