import { Ico } from "@/features/job/details/Ico.tsx";
import { useT } from "@/i18n/index.jsx";
import { CustomerHead } from "./CustomerHead.tsx";
import { JobList, type JobListProps } from "./JobList.tsx";
import { OwedBar } from "./OwedBar.tsx";
import { SelectBar } from "./SelectBar.tsx";
import type { BulkDelete } from "./useBulkDelete.ts";
import "./styles.js";

type T = (key: string, vars?: Record<string, unknown>) => string;

export interface LeftPaneProps {
  name: string;
  phone: string | null;
  sub: string;
  jobs: JobListProps["jobs"];
  current: number | null;
  money: boolean;
  bulk: BulkDelete;
  onOpen: JobListProps["onOpen"];
  onCollapse: () => void;
  /** Collapsed: nothing in the pane can take focus. */
  inert?: boolean;
  /** Owner only: the owed amount, Remind and the read-out under the name. */
  onRemind?: () => void;
}

/** The web left pane: the customer (avatar, name, place and job count), Select, the collapse button, all the jobs by month. */
export function LeftPane(p: LeftPaneProps) {
  const t = useT() as T;
  const { bulk } = p;
  return (
    <aside
      {...(p.inert ? { inert: true } : {})}
      className={`cj-left${bulk.selecting ? " cj-sel" : ""}`}
      aria-label={t("cp.list", { name: p.name })}
    >
      <div className="cj-hd">
        <CustomerHead name={p.name} phone={p.phone} sub={p.sub} />
        {p.onRemind ? <OwedBar name={p.name} jobs={p.jobs as never} onRemind={p.onRemind} /> : null}
        <div className="cj-acts">
          {bulk.allowed ? (
            <button
              type="button"
              className="cj-q"
              aria-pressed={bulk.selecting}
              onClick={() => (bulk.selecting ? bulk.cancel() : bulk.start())}
            >
              <Ico name="chk" size={16} />
              {t(bulk.selecting ? "cp.done" : "cp.select")}
            </button>
          ) : null}
          <button
            type="button"
            className="cj-lcb"
            aria-expanded="true"
            aria-label={t("cp.hide")}
            title={t("cp.hide")}
            onClick={p.onCollapse}
          >
            <Ico name="back" size={16} />
          </button>
        </div>
      </div>
      <JobList
        jobs={p.jobs}
        current={p.current}
        selecting={bulk.selecting}
        selected={bulk.selected}
        leaving={bulk.leaving}
        arrived={bulk.arrived}
        money={p.money}
        label={t("cp.list", { name: p.name })}
        onOpen={p.onOpen}
        onToggle={(job) => bulk.toggle(job.id)}
      />
      {bulk.selecting ? (
        <SelectBar
          count={bulk.selected.size}
          of={bulk.selectableCount}
          onAll={bulk.selectAll}
          onClear={bulk.clear}
          onCancel={bulk.cancel}
          onDelete={bulk.ask}
        />
      ) : null}
    </aside>
  );
}

/** The small emerald pill at the top-left of the middle pane that brings the collapsed list back. */
export function ListPill({ count, onShow }: { count: number; onShow: () => void }) {
  const t = useT() as T;
  return (
    <button
      type="button"
      className="cj-pill"
      aria-label={t("cp.showN", { n: count })}
      title={t("cp.show")}
      onClick={onShow}
    >
      <Ico name="list" size={16} />
      {count}
    </button>
  );
}
