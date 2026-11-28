import { useQuery } from "@tanstack/react-query";
import { Check, RotateCw, Share2 } from "lucide-react";
import { api } from "@/api";
import { BarFrame, Button, ListSkeleton } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { AppShell, useIsWide } from "@/layouts/index.jsx";
import { useShareLink } from "./useShareLink.js";
import WorkList from "./WorkList.jsx";

/** The outlined Share button. After a copy it says so in place for 2 seconds. */
function ShareButton({ token, size }) {
  const t = useT();
  const { share, copied } = useShareLink(token, t("app.name"));
  return (
    <Button
      variant="outline"
      size={size}
      icon={copied ? Check : Share2}
      iconSize={22}
      full
      disabled={!token}
      onClick={share}
      className="gap-[8px] px-[20px]"
    >
      <span aria-live="polite">{copied ? t("mywork.copied") : t("action.share")}</span>
    </Button>
  );
}

/** The list, or what stands in for it: loading, no network, nothing finished yet. */
function Work({ query, beside }) {
  const t = useT();
  if (query.isPending) return <ListSkeleton rows={4} />;
  if (query.isError && !query.data) {
    return (
      <div className="flex flex-col items-start gap-[12px] px-[4px]">
        <p role="alert" className="m-0 text-body">
          {t("reply.network")}
        </p>
        <Button variant="outline" size="small" icon={RotateCw} onClick={() => query.refetch()}>
          {t("action.retry")}
        </Button>
      </div>
    );
  }
  const rows = query.data?.rows ?? [];
  if (rows.length === 0)
    return <p className="m-0 px-[4px] text-body text-ink-2">{t("mywork.empty")}</p>;
  return <WorkList rows={rows} beside={beside} />;
}

/** My work (J1, W17): the technician's finished work with its stamps, and Share. */
export default function MyWorkPage() {
  const wide = useIsWide();
  const query = useQuery({ queryKey: ["mywork"], queryFn: api.myWork });
  const token = query.data?.passport_token;

  if (wide) {
    return (
      <AppShell section="mywork">
        <div className="min-h-0 flex-1 overflow-y-auto px-[32px] pt-[32px] pb-[32px]">
          <div className="mx-auto max-w-[640px]">
            <Work query={query} beside />
            <div className="mt-[16px]">
              <ShareButton token={token} size="main" />
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      section="mywork"
      footer={
        <BarFrame line={false}>
          <ShareButton token={token} size="pill" />
        </BarFrame>
      }
    >
      <div className="flex flex-col px-[16px] pt-[16px] pb-[16px]">
        <Work query={query} />
      </div>
    </AppShell>
  );
}
