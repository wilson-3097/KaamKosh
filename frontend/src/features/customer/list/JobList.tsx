// biome-ignore-all lint/a11y: rows are div buttons/checkboxes (they hold a chip, so they are not native controls) in a keyboard-reachable scroll box
import { type KeyboardEvent, useRef } from "react";
import { StatusIcon } from "@/components/ts/m/redesign/index.ts";
import { StateChip } from "@/components/ts/r3/index.ts";
import { Ico } from "@/features/job/details/Ico.tsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money, monthDay } from "@/lib/format.js";
import { jobKind, type PageJob } from "../mobile/heroData.ts";
import { canSelect, type ListJob, monthGroups, rowChip } from "./jobList.ts";
import "./styles.js";

type T = (key: string, vars?: Record<string, unknown>) => string;
type Job = ListJob & { total?: number; created_at?: string };

export interface JobListProps {
  jobs: Job[];
  /** The job drawn highlighted (not while ticking). */
  current: number | null;
  selecting: boolean;
  selected: ReadonlySet<number>;
  /** Rows sliding out (just deleted) and rows sliding back in (just restored). */
  leaving: ReadonlySet<number>;
  arrived: ReadonlySet<number>;
  /** The viewer sees money: the chip says how it was paid. */
  money: boolean;
  /** The phone draws each job's bill and the month's sum; the web pane never does. */
  amounts?: boolean;
  label: string;
  onOpen: (job: Job) => void;
  onToggle: (job: Job) => void;
  /** Press and hold on a row starts select mode with it ticked (the phone). */
  onHold?: (job: Job) => void;
}

const HOLD_MS = 550;

/** All the jobs of a customer, grouped by month: title, "Job N · date", a status chip; round ticks while selecting. */
export function JobList(props: JobListProps) {
  const t = useT() as T;
  const { lang } = useLang();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const { selecting } = props;
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const act = (job: Job) => {
    if (held.current) {
      held.current = false;
      return;
    }
    if (!selecting) props.onOpen(job);
    else if (canSelect(job)) props.onToggle(job);
  };
  const key = (event: KeyboardEvent<HTMLDivElement>, job: Job) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    act(job);
  };
  return (
    <div className="cj-list" tabIndex={0} aria-label={props.label}>
      {monthGroups(props.jobs, lang).map((group) => (
        <div key={group.key}>
          <div className="cj-mh">
            <span>{group.label}</span>
            {props.amounts && props.money ? (
              <span className="jd-num">
                {money(group.jobs.reduce((sum, j) => sum + (j.total ?? 0), 0))}
              </span>
            ) : null}
          </div>
          {group.jobs.map((job) => {
            const chip = rowChip(job, props.money);
            const ticked = props.selected.has(job.id);
            const locked = selecting && !canSelect(job);
            const cls = [
              "cj-row",
              !selecting && props.current === job.id ? "on" : "",
              ticked ? "sel" : "",
              locked ? "lock" : "",
              props.leaving.has(job.id) ? "out" : "",
              props.arrived.has(job.id) ? "in" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <div
                key={job.id}
                className={cls}
                data-job={job.id}
                tabIndex={0}
                role={selecting ? "checkbox" : "button"}
                aria-checked={selecting ? ticked : undefined}
                aria-disabled={locked || undefined}
                aria-current={!selecting && props.current === job.id ? "true" : undefined}
                title={locked ? t("cp.confirmed") : undefined}
                onClick={() => act(job)}
                onKeyDown={(event) => key(event, job)}
                onPointerDown={() => {
                  if (!props.onHold || selecting) return;
                  held.current = false;
                  stop();
                  timer.current = setTimeout(() => {
                    held.current = true;
                    props.onHold?.(job);
                  }, HOLD_MS);
                }}
                onPointerUp={stop}
                onPointerLeave={stop}
                onPointerCancel={stop}
              >
                {selecting ? (
                  <span className="cj-rc">
                    <Ico name="check" />
                  </span>
                ) : null}
                {selecting || props.amounts ? null : (
                  <StatusIcon
                    kind={jobKind(job as unknown as PageJob, props.money)}
                    label={t(chip.key)}
                  />
                )}
                <div className="cj-jb">
                  <div className="cj-r1">
                    <b>{pickLine(lang, job.work)}</b>
                    {props.amounts ? (
                      props.money ? (
                        <span className="jd-num">{money(job.total ?? 0)}</span>
                      ) : null
                    ) : (
                      <StateChip label={t(chip.key)} tone={chip.tone} />
                    )}
                  </div>
                  <div className="cj-r2" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span>
                      {t("cp.jobLine", {
                        no: job.number,
                        day: monthDay(lang, job.created_at || job.at),
                      })}
                    </span>
                    {props.amounts ? (
                      <>
                        <span style={{ flex: 1 }} />
                        <StateChip label={t(chip.key)} tone={chip.tone} />
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
