import { CountdownRing } from "@/components/ts/index.js";
import { DarkButton } from "@/components/ts/w/dark/DarkButton.jsx";
import ReadbackBulb from "@/features/voice/ReadbackBulb.jsx";
import HeardBox from "./HeardBox.jsx";

// en-gap-web-held: the read-back. Ring and number, "Saving in 4 s" with the spoken way out, what was
// heard, the server's line, then Cancel and Save now.
const ROW = { display: "flex", alignItems: "center", gap: "12px" };
const RING = {
  position: "relative",
  display: "inline-flex",
  width: "56px",
  height: "56px",
  flex: "none",
};
const NUMBER = {
  position: "absolute",
  inset: "0",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "20px",
  fontWeight: "600",
  color: "#ffffff",
};
const TEXTS = { display: "flex", flexDirection: "column", gap: "2px" };
const TITLE_ROW = { display: "flex", alignItems: "center", gap: "8px" };
const TITLE = { fontSize: "18px", fontWeight: "600" };
const HINT = { fontSize: "13px", color: "var(--on-shell-muted)" };
const LINE = { margin: "0", fontSize: "15px", lineHeight: "1.5" };
const ACTIONS = { display: "flex", gap: "8px" };
const BLOCK = { display: "flex", flexDirection: "column", gap: "14px" };

/**
 * HeldBlock({ look, onAction })
 * `look` is heldLook() (useHeldLook). The two buttons are disabled while the call runs. Nothing
 * here closes the card: a tap beside it does nothing (closeSurface).
 */
export default function HeldBlock({ look, onAction }) {
  return (
    <div data-panel-body="held" style={BLOCK}>
      <div style={ROW}>
        <span style={RING}>
          <CountdownRing
            size={56}
            stroke={5}
            fraction={look.fraction}
            track="var(--shell-line)"
            label={look.ringLabel}
          />
          <span style={NUMBER}>{look.secondsLeft}</span>
        </span>
        <div style={TEXTS} role="status">
          <div style={TITLE_ROW}>
            <span style={TITLE}>{look.title}</span>
            <ReadbackBulb style={{ color: "var(--on-shell-muted)" }} />
          </div>
          <span style={HINT}>{look.hint}</span>
        </div>
      </div>
      <HeardBox heard={look.heardSpans} label={look.heardLabel} />
      <p style={LINE}>{look.line}</p>
      <div style={ACTIONS}>
        {look.actions.map((action) => (
          <DarkButton
            key={action.id}
            variant={action.primary ? "primary" : "secondary"}
            icon={action.icon}
            disabled={look.busy}
            data-action={action.id}
            data-primary={action.primary ? "true" : undefined}
            onClick={() => onAction?.(action.id)}
          >
            {action.label}
          </DarkButton>
        ))}
      </div>
    </div>
  );
}
