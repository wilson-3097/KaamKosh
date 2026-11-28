import { initial } from "@/lib/format.js";
import { cn } from "./cn.js";

const SIZES = {
  48: "size-[48px] text-strong",
  40: "size-[40px] text-small font-semibold",
  36: "size-[36px] text-small font-semibold",
  32: "size-[32px] text-small font-semibold",
};

const TONES = { ink: "bg-ink text-white", sunken: "bg-sunken text-ink" };

/** A round mark with the first letter of a name. `size` 48 | 40 | 36 | 32; `tone` ink | sunken. */
export function Avatar({ name, size = 48, tone = "ink", className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex flex-none items-center justify-center rounded-full",
        SIZES[size] ?? SIZES[48],
        TONES[tone] ?? TONES.ink,
        className,
      )}
    >
      {initial(name)}
    </span>
  );
}
