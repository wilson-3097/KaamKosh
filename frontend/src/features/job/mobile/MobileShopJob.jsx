// /jobs/:id for a team (technician or manager) on the phone: the job and its updates
// (raju-job141), and the reasons sheet a manager's "No" opens (meena-job137).
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "@/api";
import { Tip } from "@/components/ts/HelpTip.jsx";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { useJob } from "@/data/queries.js";
import BillSheet from "@/features/bill/mobile/BillSheet.jsx";
import { PAY_TIP } from "@/features/jobs/payTip.js";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { money, plateLabel } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { changeRows } from "../changeLog.js";
import { rememberDecide } from "../returnFocus.js";
import AssignSheet from "./AssignSheet.jsx";
import FieldEditSheet from "./FieldEditSheet.jsx";
import { jobEditRows } from "./JobFields.jsx";
import {
  BillActions,
  ChangesCard,
  ConfirmButton,
  completedWhen,
  dueValue,
  FieldCard,
  RemoveButton,
} from "./JobFormParts.jsx";
import { CHIP, JobHead, JobRow, JobRows, RowCount, WorkAndBillRows } from "./JobRows.jsx";
import ReasonSheet from "./ReasonSheet.jsx";
import Timeline from "./Timeline.jsx";

const BODY = { padding: "12px 16px 16px", gap: "12px" };
const NO_MARGIN = { margin: "0" };
const ICON = { margin: "0", flex: "none" };

// Undrawn states (ARCHITECTURE 10.18).
const BLOCK = { borderRadius: "8px", background: "var(--surface-subtle)" };
const FAILED = { display: "flex", flexDirection: "column", gap: "12px" };

// The status badge as drawn: tone and icon; the word is the strings key "status.<status>".
const STATUS = {
  new: { tone: "info", icon: "plus" },
  in_progress: { tone: "primary", icon: "wrench" },
  waiting_parts: { tone: "warning", icon: "package" },
  completed: { tone: "success", icon: "check" },
};
// Paid is drawn on the Payment row; Pending and Part paid are not (the same badge, warning tone).
const PAYMENT = {
  received: { tone: "success", icon: "wallet", key: "pay.paid" },
  pending: { tone: "warning", icon: "clock", key: "pay.pending" },
  partial: { tone: "warning", icon: "wallet", key: "pay.partial" },
};

function Loading() {
  return (
    <div
      role="status"
      aria-busy="true"
      style={{ display: "flex", flexDirection: "column", gap: "12px" }}
    >
      <div style={{ ...BLOCK, height: "70px", width: "60%" }} />
      <div style={{ ...BLOCK, height: "32px", width: "40%" }} />
      <div style={{ ...BLOCK, height: "200px" }} />
    </div>
  );
}

function LoadFailed({ error, onRetry }) {
  const t = useT();
  const offline = error?.code === "network";
  return (
    <div style={FAILED}>
      <MErrorLine icon={offline ? "wifi-off" : "triangle-alert"}>
        {offline ? t("err.network") : t("err.notLoaded")}
      </MErrorLine>
      <MButton variant="secondary" size="48" onClick={onRetry}>
        {t("action.retry")}
      </MButton>
    </div>
  );
}

/** The job: the head with its chips and icon actions, Confirm, then one list of rows that open in place (details, finding, work, bill, updates, changes). */
function JobBody({
  detail,
  manager,
  onApprove,
  onSendBack,
  onEdit,
  onAssign,
  onBill,
  onRemoved,
  busyId,
  error,
  errorId,
}) {
  const t = useT();
  const { lang } = useLang();
  const { openTyping } = useVoice();
  const { job } = detail;
  const rest = [job.vehicle].filter(Boolean);
  const title =
    [job.customer, ...rest].filter(Boolean).join(" · ") ||
    pickLine(lang, job.work) ||
    t("m.shop.job.number", { n: job.number });
  const plate = plateLabel(job.plate_last4);
  const completed =
    job.status === "completed" && job.completed_at
      ? t("gap.pm.completed", { when: completedWhen(lang, job.completed_at) })
      : null;
  const subline = [plate, completed].filter(Boolean).join(" · ");
  const status = STATUS[job.status];
  const complaint = pickLine(lang, job.complaint_t) || job.complaint;
  const payment = PAYMENT[job.payment];
  const showMoney = job.total > 0 || Boolean(job.payment);
  const change = (label) => t("gap.pm.changeField", { field: label });

  const rows = [];
  // A job that is not finished can be given to a technician, taken back or given to another.
  const assignable = manager && job.status !== "completed";
  if (job.assignee || manager) {
    const name = job.assignee ? pickField(lang, job, "assignee") : t("gap.pm.notGiven");
    rows.push({
      key: "assigned",
      label: t("reply.fact.with"),
      node: (
        <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span
            style={{ flex: "1", minWidth: "0", whiteSpace: job.assignee ? "normal" : "nowrap" }}
          >
            {name}
          </span>
          {assignable && job.assignee ? (
            <MIconButton label={t("bm.assign.change")} onClick={onAssign} style={NO_MARGIN} />
          ) : null}
          {assignable && !job.assignee ? (
            <MButton variant="secondary" size="48" style={{ padding: "0 12px" }} onClick={onAssign}>
              {t("bm.assign")}
            </MButton>
          ) : null}
        </span>
      ),
    });
  }
  if (job.due || manager) {
    rows.push({
      key: "due",
      label: t("reply.fact.due"),
      value: job.due ? dueValue(lang, job.due) : "—",
      onEdit: manager ? openTyping : null,
      editLabel: change(t("reply.fact.due")),
    });
  }
  if (job.vehicle || manager) {
    rows.push({
      key: "vehicle",
      label: t("reply.fact.vehicle"),
      value: job.vehicle || "—",
      onEdit: manager ? () => onEdit("vehicle") : null,
      editLabel: change(t("reply.fact.vehicle")),
    });
  }
  if (complaint) {
    rows.push({
      key: "complaint",
      label: t("reply.fact.complaint"),
      value: complaint,
      onEdit: manager ? () => onEdit("complaint") : null,
      editLabel: change(t("reply.fact.complaint")),
    });
  }

  const timeline = detail.timeline ?? [];
  // A cost request waits for the manager: the updates stay open so OK / No are never hidden.
  const waiting = timeline.some(
    (item) => item.kind === "cost_request" && item.decision === null && !item.deleted_at,
  );
  const people = [
    job.assignee ? pickField(lang, job, "assignee") : null,
    job.due ? dueValue(lang, job.due) : null,
    complaint,
  ].filter(Boolean);
  const chip = (tone, icon, word, tip) => {
    const badge = (
      <MBadge tone={tone} icon={icon} style={CHIP}>
        {word}
      </MBadge>
    );
    return tip ? <Tip text={t(tip)}>{badge}</Tip> : badge;
  };

  return (
    <>
      <JobHead
        title={
          job.customer ? (
            <>
              <button
                type="button"
                className="kk-btn-reset"
                style={{ font: "inherit", color: "inherit" }}
                onClick={() => onEdit("customer")}
              >
                {job.customer}
              </button>
              {rest.length > 0 ? ` · ${rest.join(" · ")}` : ""}
            </>
          ) : (
            title
          )
        }
        actions={
          manager ? (
            <>
              {job.customer_id ? (
                <Tip action text={t("help.customer")}>
                  <MIconButton
                    to={`/customers/${job.customer_id}`}
                    icon="user"
                    label={t("gap.customer.title")}
                    style={ICON}
                  />
                </Tip>
              ) : null}
              <BillActions job={job} onOpen={onBill} />
            </>
          ) : null
        }
        meta={[t("m.shop.job.number", { n: job.number }), subline].filter(Boolean).join(" · ")}
        chips={
          <>
            {status ? chip(status.tone, status.icon, t(`status.${job.status}`)) : null}
            {job.confirm?.state === "awaiting"
              ? chip("primary", "shield-check", t("gap.pm.awaiting"), "help.status.awaiting")
              : null}
            {/* a manager reads the payment as the icon on the Bill row */}
            {payment && showMoney && !manager
              ? chip(payment.tone, payment.icon, t(payment.key), PAY_TIP[job.payment])
              : null}
            {job.overdue
              ? chip("danger", "triangle-alert", t("status.late"), "help.status.late")
              : null}
            {job.confirmed ? chip("success", "shield-check", t("status.confirmed")) : null}
            {job.is_repeat
              ? chip("neutral", "rotate-ccw", t("status.repeat"), "help.status.repeat")
              : null}
          </>
        }
      />
      {manager ? <ConfirmButton job={job} /> : null}
      <JobRows>
        {rows.length > 0 ? (
          <JobRow
            name="details"
            icon="user-check"
            label={t("reply.fact.with")}
            text={people.join(" · ")}
          >
            <FieldCard rows={rows} />
          </JobRow>
        ) : null}
        {manager ? (
          <WorkAndBillRows
            detail={detail}
            rows={jobEditRows({ t, line: (line) => pickLine(lang, line), job, timeline })}
          />
        ) : null}
        <JobRow
          name="updates"
          icon="message-circle"
          label={t("m.shop.updates")}
          defaultOpen={!manager || waiting}
        >
          <Timeline
            detail={detail}
            canDecide={manager}
            busyId={busyId}
            error={error}
            errorId={errorId}
            onApprove={onApprove}
            onSendBack={onSendBack}
          />
        </JobRow>
        {changeRows(detail.log).length > 0 ? (
          <JobRow
            name="changes"
            icon="history"
            label={t("gap.pm.changes")}
            side={<RowCount n={changeRows(detail.log).length} />}
          >
            <ChangesCard detail={detail} />
          </JobRow>
        ) : null}
      </JobRows>
      {manager ? <RemoveButton job={job} onRemoved={onRemoved} /> : null}
    </>
  );
}

/**
 * A team's job page. The back link says where the person came from: Home when a manager arrived
 * from there (router state `from: "home"`), else Jobs. Router state `decide: <updateId>` opens
 * the reasons sheet for that cost request (the manager's "No" on Home); any way out of the sheet
 * goes back Home. Only a manager can decide; a technician sees the entries and nothing to press.
 */
export default function MobileShopJob() {
  const { id } = useParams();
  const jobId = Number(id);
  const t = useT();
  const { lang } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const { me } = useSession();
  const { present } = useVoice();
  const query = useJob(jobId);
  const detail = query.data;
  const manager = me?.user?.role === "manager";
  const fromHome = location.state?.from === "home";
  const [deciding, setDeciding] = useState(location.state?.decide ?? null);

  const decide = useMutation({
    mutationFn: ({ updateId, body }) => api.decide(updateId, body),
    onSuccess: (response) => {
      present(response);
      setDeciding(null);
    },
  });
  const [editing, setEditing] = useState(null);
  const [assigning, setAssigning] = useState(false);
  const [bill, setBill] = useState(null);
  const busyId = decide.isPending ? decide.variables?.updateId : null;
  const errorId = decide.isError ? decide.variables?.updateId : null;

  // Not this shop's job (403) reads the same as no such job (404).
  const gone = query.error?.code === "not_found" || query.error?.code === "not_allowed";
  if (gone) return <Navigate to="/jobs" replace />;

  const target =
    manager && deciding && detail
      ? detail.timeline.find(
          (item) =>
            item.id === deciding &&
            item.kind === "cost_request" &&
            item.decision === null &&
            !item.deleted_at,
        )
      : null;
  // Back to Home as it was: one step back when Home is the entry before this page, so the Back
  // button does not meet a second Home.
  const backHome = (updateId) => {
    rememberDecide(updateId);
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate("/home", { replace: true });
  };
  const closeSheet = () => {
    decide.reset();
    setDeciding(null);
    if (fromHome) backHome(deciding);
  };
  const who = detail
    ? [
        `${detail.job.number}`,
        [detail.job.customer, detail.job.vehicle].filter(Boolean).join(" · "),
      ]
        .filter(Boolean)
        .join(" ")
    : "";

  const sheet = target ? (
    <ReasonSheet
      open
      who={who}
      amount={money(target.amount ?? 0)}
      busy={decide.isPending}
      error={decide.error}
      onPick={(reason) =>
        decide.mutate(
          { updateId: target.id, body: { decision: "no", reason } },
          {
            onSuccess: () => {
              if (fromHome) backHome(target.id);
            },
          },
        )
      }
      onClose={closeSheet}
    />
  ) : null;

  const overlay =
    sheet || editing || assigning || bill ? (
      <>
        {sheet}
        {editing && detail ? (
          <FieldEditSheet
            key={editing}
            job={detail.job}
            field={editing}
            current={
              editing === "complaint"
                ? (detail.job.complaint ?? "")
                : editing === "vehicle"
                  ? (detail.job.vehicle ?? "")
                  : (detail.job.customer ?? "")
            }
            subtitle={[detail.job.customer, detail.job.vehicle, pickLine(lang, detail.job.work)]
              .filter(Boolean)
              .join(" · ")}
            onClose={() => setEditing(null)}
          />
        ) : null}
        {assigning && detail ? (
          <AssignSheet job={detail.job} onClose={() => setAssigning(false)} />
        ) : null}
        <BillSheet
          open={Boolean(bill)}
          kind={bill ?? "bill"}
          jobId={jobId}
          onClose={() => setBill(null)}
        />
      </>
    ) : null;

  let content;
  if (detail) {
    content = (
      <JobBody
        detail={detail}
        manager={manager}
        busyId={busyId}
        error={target ? null : decide.error}
        errorId={errorId}
        onEdit={setEditing}
        onAssign={() => setAssigning(true)}
        onBill={setBill}
        onRemoved={() => navigate("/jobs", { replace: true })}
        onApprove={(item) => decide.mutate({ updateId: item.id, body: { decision: "yes" } })}
        onSendBack={(item) => {
          decide.reset();
          setDeciding(item.id);
        }}
      />
    );
  } else if (query.isError) {
    content = <LoadFailed error={query.error} onRetry={() => query.refetch()} />;
  } else {
    content = <Loading />;
  }

  return (
    <MobileShell
      body={BODY}
      footer={<VoiceDock screen="job" jobId={jobId} hint={t("voice.hint.job")} />}
      overlay={overlay}
    >
      <MBackLink to={fromHome ? "/home" : "/jobs"}>
        {t(fromHome ? "nav.home" : "m.shop.back.jobs")}
      </MBackLink>
      {content}
    </MobileShell>
  );
}
