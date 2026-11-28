import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button, DayLabel, ListSkeleton, Skeleton, TileGrid } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { cn } from "@/lib/utils.js";

/** The grey label above a card. On the web it has no space above it. */
export function SectionLabel({ wide, className, children }) {
  return (
    <DayLabel as="h2" className={cn(wide && "mt-0", className)}>
      {children}
    </DayLabel>
  );
}

/** The tiles: two columns on the phone, `columns` in one row on the web. */
export function Tiles({ wide, columns, children }) {
  return (
    <TileGrid
      className={cn(wide && "gap-4", wide && (columns === 3 ? "grid-cols-3" : "grid-cols-4"))}
    >
      {children}
    </TileGrid>
  );
}

/** Under the tiles: one column on the phone, two equal columns (gap 24) on the web. */
export function Columns({ wide, children }) {
  return (
    <div className={cn(wide ? "mt-8 flex items-start gap-6" : "flex flex-col")}>{children}</div>
  );
}

export function Column({ children }) {
  return <section className="flex min-w-0 flex-1 flex-col">{children}</section>;
}

/** One calm sentence where a list would be. */
export function QuietLine({ children }) {
  return <p className="px-1 text-body text-ink-2">{children}</p>;
}

/** A tap did not go through: the red line under the list. */
export function FailedLine({ className }) {
  const t = useT();
  return (
    <p
      role="alert"
      className={cn("flex items-center gap-2 px-1 text-small font-semibold text-late", className)}
    >
      <TriangleAlert aria-hidden="true" size={18} className="flex-none" />
      {t("reply.network")}
    </p>
  );
}

/** The summary could not be read: a sentence and Retry. */
export function NotLoaded({ wide, onRetry, busy }) {
  const t = useT();
  return (
    <div role="alert" className={cn("flex flex-col items-start gap-3 px-1", !wide && "pt-4")}>
      <p className="flex items-center gap-2 text-body">
        <TriangleAlert aria-hidden="true" size={20} className="flex-none text-late" />
        {t("summary.notLoaded")}
      </p>
      <Button variant="outline" size="small" icon={RotateCcw} onClick={onRetry} disabled={busy}>
        {t("action.retry")}
      </Button>
    </div>
  );
}

function TileSkeleton({ className }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-card border border-line bg-surface px-4 py-[14px]",
        className,
      )}
    >
      <Skeleton className="h-[38px] w-20" />
      <Skeleton className="h-[22px] w-28 max-w-full" />
    </div>
  );
}

/** The page while the summary loads: the tiles and the two cards, in grey. */
export function SummarySkeleton({ wide, solo }) {
  return (
    <div aria-busy="true">
      {solo ? (
        <div className={cn("mb-2 px-1", !wide && "mt-4")}>
          <Skeleton className="h-[22px] w-24" />
        </div>
      ) : null}
      <div className={cn(!solo && !wide && "pt-4")}>
        <Tiles wide={wide} columns={solo ? 3 : 4}>
          {solo ? (
            <>
              <TileSkeleton className={cn(!wide && "col-span-full")} />
              <TileSkeleton />
              <TileSkeleton />
            </>
          ) : (
            <>
              <TileSkeleton />
              <TileSkeleton />
              <TileSkeleton />
              <TileSkeleton />
            </>
          )}
        </Tiles>
      </div>
      <Columns wide={wide}>
        <Column>
          <ListSkeleton rows={2} className={cn(!wide && "mt-4")} />
        </Column>
        <Column>
          <ListSkeleton rows={3} className={cn(!wide && "mt-4")} />
        </Column>
      </Columns>
    </div>
  );
}
