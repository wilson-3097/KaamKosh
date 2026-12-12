import { Link } from "react-router-dom";
import { Icon } from "../../Icon.jsx";

/** The phone back link of the redesign: neem text, a 48px tap row, a bold chevron. */
export function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link
      to={to}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        height: 48,
        padding: "0 18px 0 12px",
        fontWeight: 600,
        color: "var(--neem)",
        textDecoration: "none",
        flex: "none",
        alignSelf: "flex-start",
      }}
    >
      <Icon name="chevron-left" size={20} strokeWidth={2.25} style={undefined} />
      {children}
    </Link>
  );
}
