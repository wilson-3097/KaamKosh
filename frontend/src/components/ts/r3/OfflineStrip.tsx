import { Icon } from "../Icon.jsx";

/** Thin status strip shown while offline. `text` comes from strings. */
export function OfflineStrip({ text }: { text: string }) {
  return (
    <div
      role="status"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        minHeight: 32,
        padding: "4px 12px",
        background: "var(--warn-soft, #FFF1D6)",
        color: "var(--warn, #7A4B00)",
        fontSize: "var(--t13, 13px)",
        fontWeight: 700,
      }}
    >
      <Icon name="wifi-off" size={16} strokeWidth={1.8} style={{}} />
      {text}
    </div>
  );
}
