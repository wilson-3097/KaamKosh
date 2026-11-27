import { cn } from "./cn.js";

/** One grey block that pulses while something loads. Size it with `className`. */
export function Skeleton({ className }) {
  return <span className={cn("block animate-pulse rounded-mark bg-sunken", className)} />;
}

/** A card of `rows` placeholder rows, the height of real job rows, shown while a list loads. */
export function ListSkeleton({ rows = 4, className }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        "flex flex-none flex-col overflow-hidden rounded-card border border-line bg-surface",
        className,
      )}
    >
      {Array.from({ length: rows }, (_, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: the rows are identical and never reorder
          key={i}
          className="flex items-start gap-3 border-line border-t px-4 py-[14px] first:border-t-0"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-[22px] w-2/5" />
            <Skeleton className="h-[30px] w-3/5" />
          </div>
          <Skeleton className="h-[22px] w-16" />
        </div>
      ))}
    </div>
  );
}
