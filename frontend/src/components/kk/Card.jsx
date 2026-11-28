import { cn } from "./cn.js";

/** A white card: 1px line border, radius 14, clipped. Holds CardRows or any block. */
export function Card({ className, children, ...props }) {
  return (
    <div
      className={cn(
        "flex flex-none flex-col overflow-hidden rounded-card border border-line bg-surface",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * A row inside a Card (or an OptionList), with a 1px divider between siblings.
 * `as` picks the element (div, button, a router Link). `selected` tints it sunken (the open job on
 * the web); `saved` tints it green (the row just written). Lay the inside out with `className`.
 */
export function CardRow({ as: Comp = "div", selected, saved, className, children, ...props }) {
  const extra = Comp === "button" ? { type: "button" } : {};
  return (
    <Comp
      {...extra}
      className={cn(
        "flex w-full border-line border-t px-4 py-[14px] text-left text-ink no-underline",
        "first:border-t-0",
        selected && "bg-sunken",
        saved && "bg-ok-tint",
        className,
      )}
      {...props}
    >
      {children}
    </Comp>
  );
}

/** The small grey label above a card: a day ("Today") or a section ("Open jobs · 7"). */
export function DayLabel({ as: Comp = "div", className, children, ...props }) {
  return (
    <Comp
      className={cn("mt-4 mb-2 px-1 text-small font-semibold text-ink-2", className)}
      {...props}
    >
      {children}
    </Comp>
  );
}

/** The paper-coloured box inside a sheet: the saved summary, past work, money pending. */
export function Inset({ rows = false, className, children, ...props }) {
  return (
    <div
      className={cn(
        "rounded-card bg-paper",
        rows ? "px-4 py-1 [&>*+*]:border-line [&>*+*]:border-t" : "flex flex-col p-4",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/** A bordered box of rows to tap inside a question sheet ("Which job?"). Put CardRows in it. */
export function OptionList({ className, children, ...props }) {
  return (
    <div className={cn("overflow-hidden rounded-card border border-line", className)} {...props}>
      {children}
    </div>
  );
}

/** One answer to tap ("Customer refused"): 56px, radius 14, 1.5px border, bold word on the left. */
export function OptionRow({ as: Comp = "button", className, children, ...props }) {
  const extra = Comp === "button" ? { type: "button" } : {};
  return (
    <Comp
      {...extra}
      className={cn(
        "flex min-h-[56px] w-full items-center rounded-card border-[1.5px] border-line-strong",
        "bg-surface px-5 text-left text-strong text-ink no-underline",
        className,
      )}
      {...props}
    >
      {children}
    </Comp>
  );
}

/** The sunken note with an icon and a sentence: the job's complaint, the no-mic banner. */
export function Note({ icon: Icon, iconSize = 20, className, children, ...props }) {
  return (
    <div
      className={cn("flex items-start gap-2.5 rounded-card bg-sunken px-4 py-[14px]", className)}
      {...props}
    >
      {Icon ? (
        <Icon aria-hidden="true" size={iconSize} className="mt-[3px] flex-none text-ink-2" />
      ) : null}
      <div className="min-w-0 flex-1 text-body">{children}</div>
    </div>
  );
}
