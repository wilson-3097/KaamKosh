import { useQuery } from "@tanstack/react-query";
import { RotateCw } from "lucide-react";
import { useParams } from "react-router-dom";
import { api } from "@/api";
import { AppMark, Button, ListSkeleton, Skeleton } from "@/components/kk";
import { usePick, useT } from "@/i18n/index.jsx";
import WorkList from "./WorkList.jsx";

/** The brand row every state of the page starts with. */
function Brand() {
  const t = useT();
  return (
    <div className="flex items-center gap-[10px] px-[4px]">
      <AppMark size={32} />
      <div className="text-strong font-semibold">{t("app.name")}</div>
    </div>
  );
}

/**
 * The public page (J2) at /p/:token: no login, no shell, no links. The name, the trade, how many
 * jobs were finished, and each one with its date and stamp; never a customer, a vehicle or money.
 */
export default function PassportPage() {
  const { token } = useParams();
  const t = useT();
  const pick = usePick();
  const query = useQuery({ queryKey: ["passport", token], queryFn: () => api.passport(token) });

  let body;
  if (query.isPending) {
    body = (
      <div className="flex flex-col">
        <Skeleton className="mx-[4px] mt-[28px] h-[34px] w-2/5" />
        <Skeleton className="mx-[4px] mt-[4px] h-[22px] w-1/3" />
        <Skeleton className="mx-[4px] mt-[20px] h-[38px] w-1/2" />
        <ListSkeleton rows={4} className="mt-[20px]" />
      </div>
    );
  } else if (query.isError && query.error?.code === "not_found") {
    body = <p className="m-0 mt-[28px] px-[4px] text-body">{t("passport.notFound")}</p>;
  } else if (query.isError && !query.data) {
    body = (
      <div className="mt-[28px] flex flex-col items-start gap-[12px] px-[4px]">
        <p role="alert" className="m-0 text-body">
          {t("reply.network")}
        </p>
        <Button variant="outline" size="small" icon={RotateCw} onClick={() => query.refetch()}>
          {t("action.retry")}
        </Button>
      </div>
    );
  } else {
    const page = query.data;
    const trade = pick.line(page.trade);
    body = (
      <>
        <h1 className="m-0 mt-[28px] px-[4px] text-title font-semibold">
          {pick.field(page, "name")}
        </h1>
        {trade ? <div className="mt-[4px] px-[4px] text-small text-ink-2">{trade}</div> : null}
        <div className="mt-[20px] flex items-baseline gap-[10px] px-[4px]">
          <div className="tabular text-figure font-semibold">{page.count}</div>
          <div className="text-small text-ink-2">{t("passport.finished")}</div>
        </div>
        {page.rows.length > 0 ? (
          <div className="mt-[20px]">
            <WorkList rows={page.rows} open />
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div className="min-h-dvh bg-paper pt-safe text-body text-ink">
      <main className="mx-auto flex max-w-[480px] flex-col px-[16px] pt-[24px] pb-[24px]">
        <Brand />
        {body}
      </main>
    </div>
  );
}
