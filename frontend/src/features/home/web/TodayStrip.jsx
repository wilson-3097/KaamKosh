// The brief strip above the day's figures (en-gap-web-home): the greeting and the server's
// morning line, with the sparkle icon, on the mist background.
import { Icon } from "@/components/ts/Icon.jsx";

const STRIP = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "12px",
  padding: "14px 18px",
  borderRadius: "12px",
  background: "var(--primary-mist)",
  border: "1px solid var(--line)",
};
const LINE = { fontSize: "16px", fontWeight: "500" };

/** TodayStrip({ line }): `line` is the greeting and the brief sentence in the screen language. */
export default function TodayStrip({ line }) {
  return (
    <div data-part="brief" style={STRIP}>
      <Icon name="sparkle" size={18} stroke="var(--primary-text)" strokeWidth={1.75} />
      <span style={LINE}>{line}</span>
    </div>
  );
}
