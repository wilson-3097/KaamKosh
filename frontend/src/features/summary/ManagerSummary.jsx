import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, List, Package, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import { Avatar, Button, Card, CardRow, PaidCheck, Tile } from "@/components/kk";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { usePick, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { Column, Columns, FailedLine, QuietLine, SectionLabel, Tiles } from "./parts.jsx";

/** "Thomas ji · Access": the customer and the vehicle, whichever exist. */
function who(pick, job) {
  return [pick.field(job, "customer"), pick.field(job, "vehicle")].filter(Boolean).join(" · ");
}

/** The finished jobs waiting for the OK, and the one button that gives it to all of them. */
function ToConfirm({ jobs }) {
  const t = useT();
  const pick = usePick();
  const voice = useVoice();
  const queryClient = useQueryClient();
  const confirm = useMutation({
    mutationFn: () => api.confirmAll(),
    onSuccess: (response) => {
      voice.present(response);
      queryClient.invalidateQueries({ queryKey: ["summary"] });
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
  });

  if (jobs.length === 0) return <QuietLine>{t("summary.nothingToConfirm")}</QuietLine>;

  return (
    <>
      <Card>
        {jobs.map((job) => (
          <CardRow
            key={job.id}
            as={Link}
            to={`/jobs/${job.id}`}
            saved={job.id === voice.highlightJobId}
            className="min-h-[56px] items-center gap-3 py-3"
          >
            <span className="min-w-0 flex-1 text-strong font-semibold">
              <span className="tabular font-normal text-ink-2">{job.number} </span>
              {who(pick, job)}
            </span>
            <span className="tabular flex-none text-strong font-semibold">{money(job.total)}</span>
          </CardRow>
        ))}
      </Card>
      <div className="mt-3">
        <Button
          variant="ok"
          icon={Check}
          full
          disabled={confirm.isPending}
          onClick={() => confirm.mutate()}
        >
          {t("summary.allGood")}
        </Button>
      </div>
      {confirm.isError ? <FailedLine className="mt-3" /> : null}
    </>
  );
}

/** One row per technician: the letter, the name, a thin bar and the count of open jobs. */
function ByTechnician({ people }) {
  const pick = usePick();
  const most = Math.max(0, ...people.map((person) => person.open));
  return (
    <Card>
      {people.map((person) => {
        const name = pick.field(person, "name");
        const share = most > 0 ? Math.round((person.open / most) * 100) : 0;
        return (
          <CardRow key={person.id} className="items-center gap-3 py-3">
            <Avatar name={name} size={32} tone="sunken" />
            <span className="w-[64px] flex-none truncate text-strong font-semibold">{name}</span>
            <span aria-hidden="true" className="h-[8px] flex-1 rounded-[4px] bg-sunken">
              <span
                className="block h-[8px] rounded-[4px] bg-ink-2"
                style={{ width: `${share}%` }}
              />
            </span>
            <span className="tabular min-w-[16px] flex-none text-right text-strong font-semibold">
              {person.open}
            </span>
          </CardRow>
        );
      })}
    </Card>
  );
}

/** The manager's Summary (H1, W14): four tiles, the jobs to confirm, and who holds what. */
export default function ManagerSummary({ summary, wide }) {
  const t = useT();
  const { counts, to_confirm: toConfirm, by_technician: people } = summary;
  return (
    <>
      <div className={wide ? undefined : "pt-4"}>
        <Tiles wide={wide} columns={4}>
          <Tile as={Link} to="/jobs" count={counts.open} label={t("summary.open")} icon={List} />
          <Tile count={counts.overdue} label={t("summary.late")} icon={TriangleAlert} tone="late" />
          <Tile
            count={counts.waiting_parts}
            label={t("summary.waitingParts")}
            icon={Package}
            tone="wait"
          />
          <Tile
            count={counts.to_confirm}
            label={t("summary.toConfirm")}
            icon={PaidCheck}
            tone="ok"
          />
        </Tiles>
      </div>
      <Columns wide={wide}>
        <Column>
          <SectionLabel wide={wide}>{t("summary.toConfirm")}</SectionLabel>
          <ToConfirm jobs={toConfirm} />
        </Column>
        {people.length > 0 ? (
          <Column>
            <SectionLabel wide={wide}>{t("summary.byTechnician")}</SectionLabel>
            <ByTechnician people={people} />
          </Column>
        ) : null}
      </Columns>
    </>
  );
}
