import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ts/r3/index.ts";
import { didChange, useAddCost } from "@/data/mutations.js";
import { dictate } from "@/features/ask/dictate.js";
import { useLang, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { isLoss, LOSS_COLOR, profitMoney } from "@/lib/profit.js";
import { useSession } from "@/session/index.jsx";
import { pickEngine } from "@/speech/capabilities.js";
import { parsePart } from "./parsePart.ts";

export interface CostPartsProps {
  jobId: number;
  /** JobDetail.cost_items: one row each. */
  costItems: { id: number; description: string; amount: number }[];
  /** What was charged (the bill total); 0 before a bill. */
  total: number;
  /** A technician sees no money: nothing is drawn. */
  technician?: boolean;
}

const ROW = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  padding: "6px 0",
  fontSize: 15,
} as const;
const OK = "var(--ok, #0a7a48)";

/** My cost: a row per part, Total cost, profit or loss, and one inline row to add a part (typed or said). */
export function CostParts({ jobId, costItems, total, technician = false }: CostPartsProps) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  const { lang } = useLang();
  const session = useSession() as { me?: { mode?: unknown } };
  const add = useAddCost() as unknown as {
    mutate: (
      v: { jobId: number; description: string; amount: number },
      o: { onSuccess: (r: unknown) => void; onError: () => void },
    ) => void;
    isPending: boolean;
  };
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [failed, setFailed] = useState(false); // the server did not take the cost: the box keeps the text
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const handle = useRef<ReturnType<typeof dictate> | null>(null);
  useEffect(() => () => handle.current?.cancel(), []);
  if (technician) return null;

  const engine = pickEngine(session.me?.mode as never);
  const cost = costItems.reduce((n, c) => n + c.amount, 0);
  const profit = total - cost;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const part = parsePart(text);
    if (!part.ok) return setInvalid(true);
    setFailed(false);
    add.mutate(
      { jobId, description: part.description, amount: part.amount },
      {
        onSuccess: (r) => {
          if (didChange(r)) {
            setText("");
            setHeard("");
          } else setFailed(true);
        },
        onError: () => setFailed(true),
      },
    );
    input.current?.focus();
  };

  const mic = async () => {
    if (handle.current) return void handle.current.stop();
    const h = dictate({ kind: engine as "recorder" | "recognition", lang });
    handle.current = h;
    setListening(true);
    try {
      const said = await h.result;
      setText(said);
      setHeard(said);
      input.current?.focus();
    } catch {
      // not heard or cancelled: the box stays as it was
    } finally {
      handle.current = null;
      setListening(false);
    }
  };

  return (
    <div data-part="cost-parts">
      {costItems.map((c) => (
        <div key={c.id} style={ROW}>
          <span>{c.description}</span>
          <b>{money(c.amount)}</b>
        </div>
      ))}
      {costItems.length > 0 && (
        <div style={{ ...ROW, borderTop: "1px solid var(--rule, var(--line))", fontWeight: 700 }}>
          <span>{t("job.cost.total")}</span>
          <span>{money(cost)}</span>
        </div>
      )}
      <div data-part="profit-line" style={{ padding: "6px 0", fontSize: 14 }}>
        {cost === 0 || total === 0 ? (
          <span style={{ color: "var(--ink-muted)" }}>
            {t(cost === 0 ? "r3.myCost.profitUnknown" : "r3.myCost.profitAfterBill")}
          </span>
        ) : (
          <b style={{ color: isLoss(profit) ? LOSS_COLOR : OK }}>
            {t(isLoss(profit) ? "r3.myCost.loss" : "r3.myCost.profit", {
              amount: profitMoney(profit),
            })}
          </b>
        )}
      </div>
      <form
        onSubmit={submit}
        autoComplete="off"
        style={{ display: "flex", gap: 8, alignItems: "center" }}
      >
        <input
          ref={input}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setInvalid(false);
            setFailed(false);
          }}
          placeholder={t("r3.myCost.add")}
          aria-label={t("r3.myCost.hint")}
          aria-invalid={invalid || undefined}
          style={{
            flex: 1,
            minWidth: 0,
            height: 44,
            padding: "0 10px",
            borderRadius: 10,
            border: `1px solid ${invalid ? LOSS_COLOR : "var(--rule, var(--line))"}`,
          }}
        />
        <IconButton
          icon="plus"
          sm
          pri
          type="submit"
          aria-label={t("r3.myCost.add")}
          disabled={add.isPending}
        />
        {engine && (
          <IconButton
            icon="mic"
            sm
            aria-pressed={listening}
            aria-label={t("r3.myCost.say")}
            onClick={mic}
          />
        )}
      </form>
      <div
        role={invalid || failed ? "alert" : "status"}
        style={{
          fontSize: 13,
          color: invalid || failed ? LOSS_COLOR : "var(--ink-muted)",
          minHeight: 18,
        }}
      >
        {invalid
          ? t("r3.myCost.hint")
          : failed
            ? t("start.tryAgain")
            : heard
              ? t("r3.myCost.heard", { text: heard })
              : ""}
      </div>
    </div>
  );
}
