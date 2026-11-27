import { cn } from "./cn.js";

const VARIANTS = {
  ink: "bg-ink text-white",
  outline: "border-[1.5px] border-ink bg-surface text-ink",
  voice: "bg-voice text-white",
  ok: "bg-ok text-white",
};

const SIZES = {
  main: "h-[56px] gap-2 rounded-[28px] px-5 text-strong",
  small: "h-[48px] gap-1.5 rounded-[24px] px-4 text-small font-semibold",
  pill: "h-[64px] gap-2.5 rounded-[32px] px-[22px] text-strong",
};

const ICON_SIZES = { main: 22, small: 18, pill: 28 };

/**
 * The app's button. `variant` ink | outline | voice | ok; `size` main (56) | small (48) | pill (64).
 * `icon` is a lucide component drawn before the label, or after it with `iconAfter`.
 * `full` stretches it. `as` swaps the element (a router Link, an anchor); the rest goes to it.
 */
export function Button({
  variant = "ink",
  size = "main",
  icon: Icon,
  iconSize,
  iconAfter = false,
  full = false,
  as: Comp = "button",
  className,
  children,
  ...props
}) {
  const glyph = Icon ? (
    <Icon aria-hidden="true" size={iconSize ?? ICON_SIZES[size]} className="flex-none" />
  ) : null;
  const extra = Comp === "button" ? { type: "button" } : {};
  return (
    <Comp
      {...extra}
      className={cn(
        "inline-flex select-none items-center justify-center whitespace-nowrap no-underline",
        "disabled:cursor-default disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        full && "w-full",
        className,
      )}
      {...props}
    >
      {!iconAfter && glyph}
      {children}
      {iconAfter && glyph}
    </Comp>
  );
}
