// A primary Save button that shows its progress: the label turns into a spinner while the save runs, then a drawn check.
// The click handler must ignore taps while it is not idle (a disabled look would fade the spinner).
// `explain` (set while the form cannot be saved) greys the button but keeps it tappable, so a tap can say why.
import type { CSSProperties, MouseEventHandler } from "react";
import { MButton } from "./MButton.jsx";

export type SaveState = "idle" | "busy" | "ok";

const GREY: CSSProperties = {
  background: "var(--line-strong)",
  borderColor: "transparent",
  color: "var(--ink-muted)",
  boxShadow: "none",
  cursor: "not-allowed",
};

export function SaveButton({
  state,
  label,
  explain = false,
  type = "button",
  flex = false,
  onClick,
}: {
  state: SaveState;
  label: string;
  explain?: boolean;
  type?: "button" | "submit";
  flex?: boolean;
  onClick?: MouseEventHandler;
}) {
  const MB = MButton as unknown as (p: Record<string, unknown>) => React.ReactElement;
  return (
    <MB
      type={type}
      variant="primary"
      flex={flex}
      className="kk-save"
      data-s={state}
      aria-disabled={explain ? "true" : undefined}
      aria-busy={state === "busy" ? "true" : undefined}
      style={explain ? GREY : undefined}
      onClick={onClick}
    >
      <span className="kk-save-l">{label}</span>
      <span className="kk-save-o" aria-hidden="true">
        <i className="kk-save-spin" />
        {/* biome-ignore lint/a11y/noSvgWithoutTitle: decorative, inside an aria-hidden layer */}
        <svg
          className="kk-save-ck"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fff"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
    </MB>
  );
}
