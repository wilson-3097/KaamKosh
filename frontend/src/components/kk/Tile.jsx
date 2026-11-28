import { cn } from "./cn.js";

const TONES = { ink: "text-ink", late: "text-late", wait: "text-wait", ok: "text-ok" };

/**
 * A summary tile: a big figure, a 20px icon in the corner and a word under it.
 * The figure is always ink; `tone` (ink | late | wait | ok) colours the icon and the word.
 * `wide` spans both grid columns. With `onClick` it is a button; `as` swaps the element.
 */
export function Tile({ count, label, icon: Icon, tone = "ink", wide, as, className, ...props }) {
  const Comp = as ?? (props.onClick ? "button" : "div");
  const extra = Comp === "button" ? { type: "button" } : {};
  return (
    <Comp
      {...extra}
      className={cn(
        "flex flex-col gap-1.5 rounded-card border border-line bg-surface px-4 py-[14px]",
        "text-left text-ink no-underline",
        wide && "col-span-full",
        className,
      )}
      {...props}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="tabular text-figure">{count}</span>
        {Icon ? (
          <Icon aria-hidden="true" size={20} className={cn("mt-1.5 flex-none", TONES[tone])} />
        ) : null}
      </span>
      <span className={cn("text-small font-semibold", TONES[tone])}>{label}</span>
    </Comp>
  );
}

/** The two-column grid the tiles sit in (gap 12). */
export function TileGrid({ className, children }) {
  return <div className={cn("grid grid-cols-2 gap-3", className)}>{children}</div>;
}
