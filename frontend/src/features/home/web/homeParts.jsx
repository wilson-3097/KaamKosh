// Small parts that the cards of the manager's web Home share: the failure line, the loading
// block and the one-line empty state (undrawn; the defaults of ARCHITECTURE 10.18).
import { Icon } from "@/components/ts/Icon.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useT } from "@/i18n/index.jsx";

const ALERT = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--danger-text)",
};
const STILL = { height: "48px", borderRadius: "8px", background: "var(--surface-subtle)" };
const STILLS = { display: "flex", flexDirection: "column", gap: "8px" };
const NONE = { fontSize: "14px", color: "var(--ink-muted)" };

/** Words for a failed call: no network, or a plain "try again". */
export function failedWords(t, error) {
  return error?.code === "network" ? t("err.network") : t("err.tryAgain");
}

/** The error line of a failed save, under the control it came from. */
export function FailedLine({ children }) {
  return (
    <div role="alert" style={ALERT}>
      <Icon name="triangle-alert" size={16} stroke="var(--danger-text)" strokeWidth={1.75} />
      {children}
    </div>
  );
}

/** A list that could not be loaded: the error line and a Retry. */
export function LoadFailed({ onRetry, busy }) {
  const t = useT();
  return (
    <FailedLine>
      {t("err.notLoaded")}
      <WButton variant="secondary" size={32} busy={busy} onClick={onRetry}>
        {t("action.retry")}
      </WButton>
    </FailedLine>
  );
}

/** Still blocks in the shape of a list while it loads (nothing pulses). */
export function LoadingBlock({ rows = 2 }) {
  return (
    <div role="status" aria-busy="true" style={STILLS}>
      {Array.from({ length: rows }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: identical still blocks, never reordered
        <div key={i} style={STILL} />
      ))}
    </div>
  );
}

/** The one line that stands where an empty list would be. */
export function EmptyLine({ children }) {
  return <span style={NONE}>{children}</span>;
}
