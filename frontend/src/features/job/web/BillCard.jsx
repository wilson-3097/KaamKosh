// The bill of the web job page as a paper receipt: a spine in the money's status colour (as on the slips), who it is
// from and to, the work lines and amounts, then Total, Received and Left to pay. It carries no cost: that is My cost.

import { payChip } from "@/features/job/payChip.ts";
import { billModel } from "@/features/job/web/billModel.js";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { billTable } from "@/lib/breakdown.js";
import { money } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";

const PAPER = {
  position: "relative",
  background: "var(--card, #fff)",
  borderRadius: "4px 4px var(--r-m, 16px) var(--r-m, 16px)",
  boxShadow: "var(--sh-2)",
  padding: "28px 36px 22px 44px",
  display: "flex",
  flexDirection: "column",
  gap: "18px",
  overflow: "hidden",
};
const SPINE = { position: "absolute", left: 0, top: 0, bottom: 0, width: "8px" };
const DASH = { borderTop: "1.5px dashed var(--rule, var(--line))" };
const ROW = { display: "flex", justifyContent: "space-between", gap: "12px", fontSize: "15px" };
const NUM = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const MUTED = { color: "var(--ink-muted)" };
const LINE = {
  display: "grid",
  gridTemplateColumns: "28px minmax(0, 1fr) auto",
  gap: "12px",
  padding: "10px 0",
  borderBottom: "1px solid var(--rule, var(--line))",
  alignItems: "baseline",
};
const STAMP = {
  alignSelf: "flex-start",
  padding: "6px 12px",
  border: "2px solid var(--ok)",
  borderRadius: "6px",
  color: "var(--ok)",
  fontWeight: 700,
  fontSize: "14px",
  transform: "rotate(-3deg)",
};

function Sum({ label, value, style }) {
  return (
    <div style={{ ...ROW, ...style }}>
      <span>{label}</span>
      <span style={NUM}>{value}</span>
    </div>
  );
}

/** BillCard({ detail }): `detail` is the JobDetail of the page. */
export default function BillCard({ detail }) {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession();
  const { job } = detail;
  const model = billModel(detail);
  const rows = billTable(detail, pickLine(lang, job.work)).rows;
  const chip = payChip(job, t);
  const settled = model.hasTotal && model.due <= 0;
  const from = me?.user?.name ?? "";
  return (
    <article data-part="bill" style={PAPER}>
      <i aria-hidden="true" data-part="spine" style={{ ...SPINE, background: chip.spine }} />
      <header style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
        <b style={{ fontSize: "17px" }}>{t("r3.job.billFrom", { name: from })}</b>
        <span style={{ textAlign: "right" }}>
          <b style={{ fontSize: "22px" }}>{t("gap.pw.bill")}</b>
          {job.number ? (
            <div style={{ ...MUTED, fontSize: "13px" }}>{t("r3.job.no", { n: job.number })}</div>
          ) : null}
        </span>
      </header>
      <div style={DASH} />
      <div>
        <div style={{ ...MUTED, fontSize: "13px" }}>{t("r3.job.billTo")}</div>
        <div style={{ fontSize: "34px", fontWeight: 700, lineHeight: 1.15 }}>
          {pickField(lang, job, "customer") || t("reply.noCustomer")}
        </div>
      </div>
      <div style={{ borderTop: "1.5px solid var(--ink)" }}>
        <div style={{ ...LINE, ...MUTED, fontSize: "13px", fontWeight: 600 }}>
          <span />
          <span>{t("r3.job.col.work")}</span>
          <span>{t("r3.job.col.amount")}</span>
        </div>
        {rows.map((row, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: rows are static text, task names may repeat
          <div key={i} data-row="line" style={LINE}>
            <span style={{ ...MUTED, fontSize: "13px" }}>{i + 1}</span>
            <span>{row.task}</span>
            <span style={NUM}>{row.charged === null ? "–" : money(row.charged)}</span>
          </div>
        ))}
      </div>
      {model.hasTotal ? (
        <div style={{ marginLeft: "auto", width: "min(300px, 100%)" }}>
          {model.discount !== null ? (
            <>
              <Sum label={t("gap.pw.subtotal")} value={money(model.subtotal)} style={MUTED} />
              <Sum
                label={t("gap.pw.discount")}
                value={`− ${money(model.discount)}`}
                style={{ color: "var(--ok)" }}
              />
            </>
          ) : null}
          <Sum label={t("w.job.total")} value={money(model.total)} />
          {model.advance > 0 ? (
            <Sum label={t("gap.pw.advance")} value={`− ${money(model.advance)}`} style={MUTED} />
          ) : null}
          {model.received > 0 ? (
            <Sum label={t("gap.pw.received")} value={`− ${money(model.received)}`} style={MUTED} />
          ) : null}
          <Sum
            label={t("r3.jobs.left")}
            value={money(model.due)}
            style={{
              borderTop: "1.5px solid var(--ink)",
              marginTop: "6px",
              paddingTop: "10px",
              fontSize: "20px",
              fontWeight: 700,
            }}
          />
        </div>
      ) : null}
      {settled ? <span style={STAMP}>{t("r3.job.received")}</span> : null}
      <footer
        style={{
          ...DASH,
          ...MUTED,
          paddingTop: "12px",
          display: "flex",
          justifyContent: "space-between",
          gap: "12px",
          fontSize: "13px",
        }}
      >
        <span>{t("r3.job.payNote", { name: from })}</span>
        <span>{t("r3.job.madeWith")}</span>
      </footer>
    </article>
  );
}
