import { IndianRupee, User, Wrench } from "lucide-react";
import { useT } from "@/i18n/index.jsx";
import { cn } from "./cn.js";
import { Mark } from "./StatusMark.jsx";

/** The 38 bar heights the canvas draws, used when no live levels are given. */
export const WAVE_HEIGHTS = [
  20, 27, 15, 11, 15, 32, 15, 20, 40, 22, 35, 46, 53, 33, 23, 31, 31, 38, 21, 50, 14, 48, 10, 24,
  29, 33, 35, 37, 39, 23, 39, 9, 10, 20, 31, 10, 24, 20,
];

const MIN = 6;
const MAX = 56;

function reducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

/**
 * The listening waveform: 38 voice-blue bars, 4px wide with 4px gaps, in a 64px row.
 * `levels` is an array of 38 numbers from 0 to 1; without it the canvas's still heights are drawn.
 * With prefers-reduced-motion the bars stay still whatever the levels are.
 */
export function Waveform({ levels: given, className }) {
  const levels = reducedMotion() ? undefined : given;
  const heights = WAVE_HEIGHTS.map((still, i) => {
    const level = levels?.[i];
    if (typeof level !== "number" || Number.isNaN(level)) return levels ? MIN : still;
    return Math.round(MIN + Math.min(1, Math.max(0, level)) * (MAX - MIN));
  });
  return (
    <div
      aria-hidden="true"
      data-part="waveform"
      className={cn("flex h-[64px] items-center justify-center gap-1", className)}
    >
      {heights.map((height, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: 38 fixed bars that never reorder
          key={i}
          className="w-1 flex-none rounded-[2px] bg-voice transition-[height] duration-75"
          style={{ height }}
        />
      ))}
    </div>
  );
}

/** The three reminders under the waveform: Who, What, How much. */
export function HintMarks({ className }) {
  const t = useT();
  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-2", className)}>
      <Mark icon={User}>{t("parts.hintWho")}</Mark>
      <Mark icon={Wrench}>{t("parts.hintWhat")}</Mark>
      <Mark icon={IndianRupee}>{t("parts.hintHowMuch")}</Mark>
    </div>
  );
}
