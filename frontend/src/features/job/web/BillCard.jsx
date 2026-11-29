// The Bill card of the web job page as a form (en-gap-web-job): the items as said, each with a
// pencil that edits its price in place, then the Subtotal, Discount, Total, Advance and Balance
// due rows. The API has no call for one item: the new price is sent as the job's new total.
import { useEffect, useRef, useState } from "react";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useEditJob } from "@/data/mutations.js";
import BreakdownTable from "@/features/job/web/BreakdownTable.jsx";
import { billModel, parsePrice, totalAfterEdit } from "@/features/job/web/billModel.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { isLoss, LOSS_COLOR, profitKey, profitMoney } from "@/lib/profit.js";

const AMBER = "#b45309";
const EDIT_BOX = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "36px",
  padding: "0 10px",
  border: "2px solid var(--primary)",
  borderRadius: "8px",
};
const EDIT_INPUT = {
  width: "64px",
  border: "0",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: "600",
  textAlign: "right",
};
const EDIT_BUTTONS = { display: "inline-flex", gap: "6px" };
const TOTALS = { maxWidth: "360px", marginLeft: "auto", width: "100%" };
const TOTAL_ROW = {
  display: "flex",
  justifyContent: "space-between",
  padding: "8px 0",
  borderTop: "1px solid var(--line)",
  fontSize: "14px",
};
const MUTED = { color: "var(--ink-muted)" };
const BIG = { fontWeight: "600", fontSize: "18px" };
const REFUSED = { fontSize: "13px", color: "var(--danger-text)" };
const EMPTY = { fontSize: "14px", color: "var(--ink-muted)" };

// How the payment of the job is badged: Part paid and Paid carry the wallet, as drawn.
const PAY_BADGE = {
  partial: { tone: "warning", icon: "wallet", key: "pay.partial" },
  paid: { tone: "success", icon: "wallet", key: "pay.paid" },
};

function Row({ label, value, style }) {
  return (
    <div style={{ ...TOTAL_ROW, ...style }}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

/** One item row: its price, or the price box with Cancel and Save while it is being edited. */
function ItemRow({ item, editing, onEdit, onCancel, onSave, saving }) {
  const t = useT();
  const [text, setText] = useState(String(item.amount));
  const inputRef = useRef(null);
  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);
  const submit = (event) => {
    event.preventDefault();
    onSave(text);
  };
  if (!editing) {
    return (
      <tr>
        <WTd>{item.description}</WTd>
        <WTd align="right">{money(item.amount)}</WTd>
        <WTd align="right">
          <WButton
            variant="ghost"
            size={32}
            icon="pencil"
            aria-label={t("gap.pw.edit")}
            onClick={() => {
              setText(String(item.amount));
              onEdit(item.id);
            }}
          />
        </WTd>
      </tr>
    );
  }
  return (
    <tr>
      <WTd highlight>{item.description}</WTd>
      <WTd align="right" highlight>
        <form onSubmit={submit} style={{ display: "inline" }}>
          <label style={EDIT_BOX}>
            ₹
            <input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              value={text}
              onChange={(event) => setText(event.target.value.replace(/\D/g, "").slice(0, 9))}
              onKeyDown={(event) => {
                if (event.key === "Escape") onCancel();
              }}
              aria-label={t("gap.pw.priceOf", { item: item.description })}
              style={EDIT_INPUT}
            />
          </label>
        </form>
      </WTd>
      <WTd align="right" highlight>
        <div style={EDIT_BUTTONS}>
          <WButton variant="secondary" size={32} onClick={onCancel}>
            {t("action.cancel")}
          </WButton>
          <WButton variant="primary" size={32} icon="check" busy={saving} onClick={submit}>
            {t("gap.pw.save")}
          </WButton>
        </div>
      </WTd>
    </tr>
  );
}

/** BillCard({ detail }): `detail` is the JobDetail of the page. */
export default function BillCard({ detail }) {
  const t = useT();
  const { lang } = useLang();
  const voice = useVoice();
  const edit = useEditJob();
  const [editingId, setEditingId] = useState(null);
  const [problem, setProblem] = useState(null);
  const model = billModel(detail);
  const badge = PAY_BADGE[model.state];

  function stop() {
    setEditingId(null);
    setProblem(null);
  }

  function save(item, text) {
    const price = parsePrice(text);
    if (price === null) {
      setProblem(t("gap.pw.badPrice"));
      return;
    }
    if (price === item.amount) {
      stop();
      return;
    }
    const total = totalAfterEdit(model, item, price);
    if (total === null) {
      setProblem(t("gap.pw.badPrice"));
      return;
    }
    setProblem(null);
    edit.mutate(
      { id: detail.job.id, field: "amount", value: total },
      {
        onSuccess: (response) => {
          // A refusal (a locked job, nothing to change) is the server's own words, drawn in place.
          if (response?.refused) {
            setProblem(pickLine(lang, response.refused.text) || t("gap.pw.editFailed"));
            return;
          }
          stop();
          voice.present?.(response);
        },
        onError: () => setProblem(t("gap.pw.editFailed")),
      },
    );
  }

  return (
    <WCard>
      <WCardHead
        title={t("gap.pw.bill")}
        subtitle={t("gap.pw.billSub")}
        action={
          badge ? (
            <WBadge tone={badge.tone} icon={badge.icon}>
              {t(badge.key)}
            </WBadge>
          ) : null
        }
      />
      {model.breakdown.show ? (
        <BreakdownTable model={model.breakdown} total={model.total > 0 ? model.total : null} />
      ) : model.items.length > 0 ? (
        <WTableFrame>
          <WTable minWidth={560} label={t("gap.pw.bill")}>
            <WTHead>
              <WTh>{t("gap.pw.item")}</WTh>
              <WTh align="right">{t("gap.pw.amount")}</WTh>
              <WTh align="right" />
            </WTHead>
            <tbody>
              {model.items.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  editing={editingId === item.id}
                  saving={edit.isPending}
                  onEdit={(id) => {
                    setProblem(null);
                    setEditingId(id);
                  }}
                  onCancel={stop}
                  onSave={(text) => save(item, text)}
                />
              ))}
            </tbody>
          </WTable>
        </WTableFrame>
      ) : (
        <span style={EMPTY}>{t("gap.pw.noItems")}</span>
      )}
      {problem ? (
        <span role="alert" style={REFUSED}>
          {problem}
        </span>
      ) : null}
      {model.hasTotal ? (
        <div style={TOTALS}>
          {model.discount !== null ? (
            <>
              <Row label={t("gap.pw.subtotal")} value={money(model.subtotal)} style={MUTED} />
              <Row
                label={t("gap.pw.discount")}
                value={`− ${money(model.discount)}`}
                style={{ color: "var(--trend-up)" }}
              />
            </>
          ) : null}
          <Row label={t("w.job.total")} value={money(model.total)} style={BIG} />
          {model.advance > 0 ? (
            <Row label={t("gap.pw.advance")} value={`− ${money(model.advance)}`} style={MUTED} />
          ) : null}
          {model.received > 0 ? (
            <Row label={t("gap.pw.received")} value={`− ${money(model.received)}`} style={MUTED} />
          ) : null}
          <Row
            label={t("gap.pw.balanceDue")}
            value={money(model.due)}
            style={model.due > 0 ? { ...BIG, color: AMBER } : BIG}
          />
        </div>
      ) : null}
      {model.cost > 0 ? (
        <>
          {model.costItems.length > 0 && !model.breakdown.show ? (
            <WTableFrame>
              <WTable minWidth={420} label={t("job.cost.title")}>
                <WTHead>
                  <WTh>{t("job.cost.title")}</WTh>
                  <WTh align="right">{t("gap.pw.amount")}</WTh>
                </WTHead>
                <tbody>
                  {model.costItems.map((item) => (
                    <tr key={item.id}>
                      <WTd>{item.description}</WTd>
                      <WTd align="right">{money(item.amount)}</WTd>
                    </tr>
                  ))}
                </tbody>
              </WTable>
            </WTableFrame>
          ) : null}
          <div style={TOTALS}>
            <Row label={t("job.cost.total")} value={money(model.cost)} style={MUTED} />
            {model.profit !== null ? (
              <Row
                label={t(profitKey(model.profit, "job.profit", "job.loss"))}
                value={profitMoney(model.profit)}
                style={isLoss(model.profit) ? { ...BIG, color: LOSS_COLOR } : BIG}
              />
            ) : null}
          </div>
        </>
      ) : null}
    </WCard>
  );
}
