// The web back link above a page title. Lifted from en-web-raju-job141 ("Job cards") and
// en-web-imran-customer ("Jobs"): same string on both.
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";

const BACK = {
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  fontSize: "14px",
  color: "var(--ink-muted)",
  textDecoration: "none",
};

/** WBackLink({ to, state, children }): a router <Link> with a 16px chevron-left before the label. */
export function WBackLink({ to, state, children }) {
  return (
    <Link to={to} state={state} style={BACK}>
      <Icon name="chevron-left" size={16} stroke="var(--ink-muted)" strokeWidth={1.75} />
      {children}
    </Link>
  );
}
