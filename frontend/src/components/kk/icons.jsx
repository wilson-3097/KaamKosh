import { Mic } from "lucide-react";
import { cn } from "./cn.js";

function Stroke({ size = 24, className, children, ...props }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("flex-none", className)}
      {...props}
    >
      {children}
    </svg>
  );
}

/** The canvas's own circle with a wide tick: Paid, Confirmed, Employer attested. */
export function PaidCheck({ size = 16, className, ...props }) {
  return (
    <Stroke size={size} className={className} {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="m16 9-5.5 5.5L8 12" />
    </Stroke>
  );
}

/** The canvas's own circle with a question mark: the doubt badge. */
export function DoubtCircle({ size = 26, className, ...props }) {
  return (
    <Stroke size={size} className={className} {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="M9 9.5a3 2.5 0 016 0c0 2-2 2-3 3.5" />
      <path d="M12 17h.01" />
    </Stroke>
  );
}

/** The tick of the saved badge. It draws itself once when it appears. */
export function SavedTick({ size = 26, className, ...props }) {
  return (
    <Stroke size={size} className={className} {...props}>
      <path d="M20 6 9 17l-5-5" strokeDasharray="24" className="animate-tick" />
    </Stroke>
  );
}

/** The white square inside the Stop pill. Takes the place of an icon in a Button. */
export function StopSquare({ className }) {
  return (
    <span
      aria-hidden="true"
      className={cn("block size-4 flex-none rounded-[4px] bg-white", className)}
    />
  );
}

/** The 48px thinking ring: a voice-tint track and a turning voice-blue arc. */
export function ThinkingRing({ size = 48, className }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={cn("flex-none animate-ring", className)}
    >
      <circle cx="24" cy="24" r="20" fill="none" className="stroke-voice-tint" strokeWidth="5" />
      <circle
        cx="24"
        cy="24"
        r="20"
        fill="none"
        className="stroke-voice"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray="38 88"
        transform="rotate(-90 24 24)"
      />
    </svg>
  );
}

/** The app mark: a voice-blue tile with a white mic. 88 on the language screen, 72 on login. */
export function AppMark({ size = 88, className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex flex-none items-center justify-center bg-voice text-white",
        className,
      )}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.216) }}
    >
      <Mic size={Math.round(size * 0.55)} strokeWidth={2} />
    </span>
  );
}
