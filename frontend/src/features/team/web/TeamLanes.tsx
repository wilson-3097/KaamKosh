// The Team page's shared parts (web and phone): the data hook, one technician's lane and the cost requests.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, type ReactNode, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import { loadFailedKey } from "@/api/errors.js";
import type { JobSummary } from "@/api/types.js";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { IconButton, Skeleton } from "@/components/ts/r3/index.ts";
import { WColumns, WMain, WSide } from "@/components/ts/w/WPage.jsx";
import { didChange, refresh } from "@/data/mutations.js";
import { useJobs, usePendingCostRequests, useSummary } from "@/data/queries.js";
import ReasonMenu from "@/features/home/web/ReasonMenu.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { clock24, istDay, money } from "@/lib/format.js";

// biome-ignore lint/suspicious/noExplicitAny: the summary and the technician list come from untyped JS seams */
type Any = any;

export type Person = {
  id: number;
  name: string;
  name_hi: string;
  open: number;
  done_today: number;
};
export type CostRequest = {
  updateId: number;
  job: JobSummary;
  author: string;
  author_hi: string;
  at: string;
  amount: number | null;
  text: Any;
};

const AvatarOf = Avatar as unknown as (p: { name: string; size: number }) => ReactNode;
const SHOWN = 3; // slips drawn per lane; the rest is a link to Job cards
const STATUS_COLOR: Record<string, string> = {
  new: "var(--muted)",
  in_progress: "var(--neem)",
  waiting_parts: "var(--warn)",
  completed: "var(--ok)",
};

/** What the page reads: the lanes, each technician's open and done-today jobs, the cost requests. */
export function useTeam() {
  const summary = useSummary();
  const jobs = useJobs();
  const techs = useQuery({
    queryKey: ["team", "technicians"],
    queryFn: () => api.teamTechnicians(),
  });
  const data = summary.data as Any;
  const all = (jobs.data?.jobs ?? []) as JobSummary[];
  const today = istDay();
  const people: Person[] = data?.by_technician ?? [];
  const { requests } = usePendingCostRequests(all.filter((j) => j.status !== "completed")) as {
    requests: CostRequest[];
  };
  const asked = new Map(requests.map((r) => [r.job.id, r]));
  const lanes = people.map((person) => {
    const mine = all.filter((j) => j.assignee === person.name);
    // cost-asked jobs first, then the order the API sends
    const open = mine
      .filter((j) => j.status !== "completed")
      .sort((a, b) => Number(asked.has(b.id)) - Number(asked.has(a.id)));
    const done = mine.filter(
      (j) =>
        j.status === "completed" && j.completed_at && istDay(new Date(j.completed_at)) === today,
    );
    return { person, open, done };
  });
  return {
    loaded: Boolean(data) && Boolean(jobs.data),
    failed: (summary.isError && !data) || (jobs.isError && !jobs.data),
    error: summary.error ?? jobs.error,
    retry: () => {
      summary.refetch();
      jobs.refetch();
    },
    lanes,
    requests,
    asked,
    technicians: (techs.data ?? []) as Any[],
  };
}

const SLIP: CSSProperties = {
  position: "relative",
  display: "flex",
  flexDirection: "column",
  gap: 4,
  padding: "12px 14px 12px 18px",
  background: "var(--card)",
  border: "1px solid var(--rule)",
  borderRadius: "var(--r-m)",
  boxShadow: "var(--sh-1)",
  minWidth: 0,
};
const TINT = (color: string): CSSProperties => ({
  position: "absolute",
  left: 0,
  top: 12,
  bottom: 12,
  width: 5,
  borderRadius: "0 4px 4px 0",
  background: color,
});
const CHIP: CSSProperties = {
  padding: "3px 9px",
  borderRadius: 999,
  fontSize: "var(--t13)",
  fontWeight: 700,
  background: "var(--warn-soft)",
  color: "var(--warn)",
};
const SELECT: CSSProperties = {
  minHeight: 36,
  maxWidth: "100%",
  padding: "4px 10px",
  border: "1px solid var(--rule)",
  borderRadius: 999,
  background: "var(--paper)",
  fontFamily: "inherit",
  fontSize: 13.5,
  fontWeight: 600,
  color: "var(--ink)",
};
const MUTED: CSSProperties = { fontSize: 13.5, color: "var(--muted)" };
const NONE: CSSProperties = {
  ...MUTED,
  padding: "10px 8px",
  border: "1px dashed var(--rule)",
  borderRadius: "var(--r-s)",
  textAlign: "center",
};

/** One open job: status colour, who and what, "cost asked", and the select that hands it over. */
function Slip({
  job,
  request,
  technicians,
}: {
  job: JobSummary;
  request?: CostRequest;
  technicians: Any[];
}) {
  const t = useT() as Any;
  const { lang } = useLang() as Any;
  const client = useQueryClient();
  const voice = useVoice() as Any;
  const [refusal, setRefusal] = useState<string | null>(null);
  const give = useMutation({
    mutationFn: (userId: number | null) => api.assignJob(job.id, userId),
    onSuccess: (response: Any) => {
      if (response?.refused) {
        setRefusal(pickLine(lang, response.refused.text) || t("err.tryAgain"));
        return;
      }
      setRefusal(null);
      if (didChange(response)) refresh(client);
      voice.present(response);
    },
  });
  const current = technicians.find((tech) => tech.name === job.assignee);
  const who = [pickField(lang, job, "customer"), pickField(lang, job, "vehicle")]
    .filter(Boolean)
    .join(", ");
  return (
    <div style={SLIP} data-job={job.id} data-status={job.status}>
      <i aria-hidden="true" style={TINT(STATUS_COLOR[job.status] ?? "var(--muted)")} />
      <span style={{ fontSize: 16, fontWeight: 600 }}>{who}</span>
      <span style={MUTED}>{`${t(`status.${job.status}`)} · ${job.number}`}</span>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          marginTop: 6,
        }}
      >
        <select
          style={SELECT}
          aria-label={t("r3.team.handOver", { no: job.number })}
          value={current ? String(current.id) : ""}
          disabled={give.isPending || technicians.length === 0}
          onChange={(event) =>
            give.mutate(event.target.value === "" ? null : Number(event.target.value))
          }
        >
          <option value="">{t("r3.team.noOne")}</option>
          {technicians.map((tech) => (
            <option key={tech.id} value={tech.id}>
              {pickField(lang, tech, "name")}
            </option>
          ))}
        </select>
        {request ? (
          <span style={CHIP}>{t("r3.team.costAsked", { amount: money(request.amount ?? 0) })}</span>
        ) : null}
      </div>
      {refusal || give.isError ? (
        <span role="alert" style={{ fontSize: 13, color: "var(--danger-text)" }}>
          {refusal ?? t("err.tryAgain")}
        </span>
      ) : null}
    </div>
  );
}

export type Lane = ReturnType<typeof useTeam>["lanes"][number];

/** One technician: avatar, counts, progress dots, the open slips, "N more", and what was done today. */
export function LaneView({
  lane,
  asked,
  technicians,
}: {
  lane: Lane;
  asked: Map<number, CostRequest>;
  technicians: Any[];
}) {
  const t = useT() as Any;
  const { lang } = useLang() as Any;
  const { person, open, done } = lane;
  const more = Math.max(0, person.open - Math.min(open.length, SHOWN));
  const name = pickField(lang, person, "name");
  const dots = [
    ...Array(Math.min(person.open, 12)).fill(false),
    ...Array(Math.min(person.done_today, 12)).fill(true),
  ];
  return (
    <section
      aria-label={name}
      data-lane={person.id}
      style={{
        alignSelf: "start",
        width: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: "8px 8px 12px",
        background: "var(--paper-2, var(--paper))",
        border: "1px solid var(--rule)",
        borderRadius: "var(--r-l)",
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "auto 1fr",
          gap: 10,
          alignItems: "center",
          padding: 8,
        }}
      >
        <AvatarOf name={name} size={40} />
        <div>
          <b style={{ fontFamily: "var(--font-display)", fontSize: 18 }}>{name}</b>
          <div style={{ display: "flex", gap: 3, margin: "5px 0" }} aria-hidden="true">
            {dots.map((isDone, i) => (
              <i
                // biome-ignore lint/suspicious/noArrayIndexKey: identical dots, never reordered
                key={i}
                style={{
                  height: 6,
                  width: 16,
                  borderRadius: 3,
                  background: isDone ? "var(--ok-soft)" : "var(--neem)",
                  outline: isDone ? "1px solid var(--ok)" : "none",
                }}
              />
            ))}
          </div>
          <span style={{ ...MUTED, fontWeight: 600 }}>
            {t("r3.team.openDone", { open: person.open, done: person.done_today })}
          </span>
        </div>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        {open.slice(0, SHOWN).map((job) => (
          <Slip key={job.id} job={job} request={asked.get(job.id)} technicians={technicians} />
        ))}
        {person.open === 0 ? <span style={NONE}>{t("r3.team.noOpen")}</span> : null}
      </div>
      {more > 0 ? (
        <Link
          to="/jobs"
          style={{
            ...NONE,
            border: "1px dashed var(--rule)",
            textAlign: "left",
            color: "var(--muted)",
            textDecoration: "none",
          }}
        >
          <b style={{ color: "var(--ink-2)" }}>{t("r3.team.moreOpen", { n: more })}</b>
          {` ${t("r3.team.inJobCards")}`}
        </Link>
      ) : null}
      {done.length > 0 ? (
        <div style={{ ...MUTED, fontWeight: 600, padding: "8px 8px 0" }}>
          {t("r3.team.doneToday")}
        </div>
      ) : null}
      {done.map((job) => (
        <div
          key={job.id}
          style={{ ...SLIP, flexDirection: "row", justifyContent: "space-between" }}
          data-done={job.id}
        >
          <i aria-hidden="true" style={TINT("var(--ok)")} />
          <span>
            <span style={{ fontWeight: 600 }}>
              {[pickField(lang, job, "customer"), pickField(lang, job, "vehicle")]
                .filter(Boolean)
                .join(", ")}
            </span>
            <br />
            <span style={MUTED}>{t("r3.team.toConfirm", { no: job.number })}</span>
          </span>
          <b>{money(job.total)}</b>
        </div>
      ))}
    </section>
  );
}

/** The cost requests waiting for the manager: check approves, cross opens the reasons (the API wants one). */
export function CostRequests({ requests }: { requests: CostRequest[] }) {
  const t = useT() as Any;
  const { lang } = useLang() as Any;
  const voice = useVoice() as Any;
  const client = useQueryClient();
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const anchor = useRef<HTMLSpanElement | null>(null);
  const decide = useMutation({
    mutationFn: ({ id, decision, reason }: { id: number; decision: string; reason?: string }) =>
      api.decide(id, { decision, reason }),
    onSuccess: (response: Any) => {
      refresh(client);
      voice.present(response);
    },
  });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }} data-part="cost-requests">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 20 }}>
          {t("r3.team.costRequests")}
        </h2>
        {requests.length > 0 ? (
          <span style={MUTED}>{t("r3.team.waiting", { n: requests.length })}</span>
        ) : null}
      </div>
      {requests.length === 0 ? <span style={NONE}>{t("r3.team.allAnswered")}</span> : null}
      {requests.map((request) => (
        <div
          key={request.updateId}
          style={{ ...SLIP, flexDirection: "row", alignItems: "center", gap: 10 }}
          data-request={request.updateId}
        >
          <i aria-hidden="true" style={TINT("var(--warn)")} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600 }}>
              {t("r3.team.costFor", {
                no: request.job.number,
                who: [
                  pickField(lang, request.job, "customer"),
                  pickField(lang, request.job, "vehicle"),
                ]
                  .filter(Boolean)
                  .join(", "),
              })}
            </div>
            <div
              style={MUTED}
            >{`${pickField(lang, request, "author")} · ${clock24(request.at)}`}</div>
            <div style={{ fontSize: 14, marginTop: 4 }}>{`“${pickLine(lang, request.text)}”`}</div>
          </div>
          <b>{money(request.amount ?? 0)}</b>
          <span
            ref={menuFor === request.updateId ? anchor : undefined}
            style={{ position: "relative", display: "flex", gap: 8 }}
          >
            <IconButton
              sm
              icon="x"
              aria-label={t("r3.team.sendBack")}
              disabled={decide.isPending}
              aria-haspopup="menu"
              aria-expanded={menuFor === request.updateId}
              onClick={() => setMenuFor(menuFor === request.updateId ? null : request.updateId)}
            />
            <IconButton
              pri
              sm
              icon="check"
              aria-label={t("r3.team.approve")}
              disabled={decide.isPending}
              onClick={() => decide.mutate({ id: request.updateId, decision: "yes" })}
            />
            <ReasonMenu
              open={menuFor === request.updateId}
              anchorRef={anchor}
              onClose={() => setMenuFor(null)}
              onPick={(reason: string) => {
                setMenuFor(null);
                decide.mutate({ id: request.updateId, decision: "no", reason });
              }}
            />
          </span>
        </div>
      ))}
      {decide.isError ? (
        <span role="alert" style={{ fontSize: 13, color: "var(--danger-text)" }}>
          {t("err.tryAgain")}
        </span>
      ) : null}
    </div>
  );
}

/** Still blocks while the page loads. */
export function TeamLoading() {
  return (
    <div role="status" aria-busy="true" style={{ display: "grid", gap: 12 }}>
      <Skeleton height={160} radius={16} />
      <Skeleton height={160} radius={16} />
    </div>
  );
}

/** Why the page could not load, with a Retry. */
export function TeamFailed({ error, onRetry }: { error?: unknown; onRetry: () => void }) {
  const t = useT() as Any;
  return (
    <div
      role="alert"
      style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--danger-text)" }}
    >
      {t(loadFailedKey(error))}
      <button
        type="button"
        className="kk-btn-reset"
        onClick={onRetry}
        style={{
          minHeight: 44,
          padding: "0 4px",
          fontWeight: 700,
          color: "var(--neem-text, #0b7a57)",
          cursor: "pointer",
        }}
      >
        {t("action.retry")}
      </button>
    </div>
  );
}

/** /team on a wide screen: the lanes side by side, the voice panel and cost requests in the side column. */
export default function WebTeamLanes() {
  const t = useT() as Any;
  const team = useTeam();
  return (
    <WebShell>
      <WColumns>
        <WMain>
          <div>
            <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "var(--t34)" }}>
              {t("r3.team.today")}
            </h1>
          </div>
          {team.failed ? <TeamFailed error={team.error} onRetry={team.retry} /> : null}
          {!team.loaded && !team.failed ? <TeamLoading /> : null}
          {team.loaded && team.lanes.length === 0 ? (
            <span style={NONE}>{t("r3.team.noTechnicians")}</span>
          ) : null}
          {team.loaded ? (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                gap: 16,
                alignItems: "start",
              }}
            >
              {team.lanes.map((lane) => (
                <LaneView
                  key={lane.person.id}
                  lane={lane}
                  asked={team.asked}
                  technicians={team.technicians}
                />
              ))}
            </div>
          ) : null}
        </WMain>
        <WSide label={t("r3.team.costRequests")}>
          <VoicePanel screen="team" />
          {team.loaded ? <CostRequests requests={team.requests} /> : null}
        </WSide>
      </WColumns>
    </WebShell>
  );
}
