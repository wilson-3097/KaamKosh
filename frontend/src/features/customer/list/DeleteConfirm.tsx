import { useEffect, useRef } from "react";
import { Ico } from "@/features/job/details/Ico.tsx";
import { ModalShell } from "@/features/job/details/ModalShell.tsx";
import "@/features/job/details/styles.js";
import "./styles.js";

export interface ConfirmItem {
  key: number;
  /** The job number. */
  no: number;
  title: string;
  /** Already formatted money ("₹10,000"), or "" when the viewer sees no money. */
  amount: string;
}

export interface DeleteConfirmProps {
  open: boolean;
  onClose: () => void;
  heading: string;
  note: string;
  /** The amber line ("2 jobs have ₹8,500 received"); null draws none. */
  received: string | null;
  items: ConfirmItem[];
  cancel: string;
  go: string;
  busy: boolean;
  problem: string | null;
  onConfirm: () => void;
}

/** Cancel gets the focus when the dialog opens: the safe answer is the default. */
function Body(props: DeleteConfirmProps) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // after the dialog has taken the focus itself
    const id = setTimeout(() => cancel.current?.focus(), 0);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="jd-dlg cj-cf">
      <div className="cj-cfh">
        <span className="cj-cfi">
          <Ico name="trash" />
        </span>
        <h2>{props.heading}</h2>
      </div>
      <p className="jd-mut" style={{ margin: 0, fontSize: 13.5 }}>
        {props.note}
      </p>
      {props.received ? (
        <div className="cj-warn">
          <Ico name="warn" />
          {props.received}
        </div>
      ) : null}
      <ul className="cj-cfl">
        {props.items.map((item) => (
          <li key={item.key}>
            <b>#{item.no}</b>
            <span>{item.title}</span>
            <span className="jd-num">{item.amount}</span>
          </li>
        ))}
      </ul>
      <div className="jd-row" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="jd-btn" ref={cancel} onClick={props.onClose}>
          {props.cancel}
        </button>
        <button
          type="button"
          className="jd-btn cj-btn dg"
          disabled={props.busy}
          onClick={props.onConfirm}
        >
          {props.go}
        </button>
      </div>
      {props.problem ? (
        <p className="jd-neg" role="alert" style={{ margin: "10px 0 0", fontSize: 13 }}>
          {props.problem}
        </p>
      ) : null}
    </div>
  );
}

/** The themed confirm for deleting one job or several: names them (number, work, amount), warns of money received. */
export function DeleteConfirm(props: DeleteConfirmProps) {
  return (
    <ModalShell open={props.open} onClose={props.onClose} label={props.heading}>
      <Body {...props} />
    </ModalShell>
  );
}
