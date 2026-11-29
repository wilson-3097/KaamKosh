// The back link at the top of a pushed phone page. Lifted from en-otp ("Change number").
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";

const BACK = {
  alignSelf: "flex-start",
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  height: "48px",
  margin: "-8px 0 -4px -6px",
  paddingRight: "8px",
  color: "var(--ink)",
  textDecoration: "none",
  fontSize: "16px",
  fontWeight: "500",
};

/** MBackLink({ to, state, children }): a router Link with the 22px chevron and the label. */
export function MBackLink({ to, state, children, ...rest }) {
  return (
    <Link {...rest} to={to} state={state} style={BACK}>
      <Icon name="chevron-left" size={22} stroke="var(--ink)" strokeWidth={1.75} />
      {children}
    </Link>
  );
}
