// The 32px status badge of the phone-width design. Lifted from en-raju-job141 (Completed,
// Confirmed, Repeat), en-raju-jobs (New, In progress, Waiting for parts, Late) and en-signup-otp.
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE } from "@/components/ts/tokens.js";

// One string for every tone: only the border, the fill and the text colour change.
const look = (c) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "32px",
  padding: "0 10px",
  boxSizing: "border-box",
  borderRadius: "6px",
  border: `1px solid ${c.line}`,
  background: c.soft,
  color: c.text,
  fontSize: "16px",
  fontWeight: "500",
  whiteSpace: "nowrap",
});

const BY = {
  success: look(TONE.success),
  info: look(TONE.info),
  warning: look(TONE.warning),
  danger: look(TONE.danger),
  primary: look(TONE.primary),
  neutral: look(TONE.neutral),
};

/**
 * MBadge({ tone: "success"|"info"|"warning"|"danger"|"primary"|"neutral", icon, style, children }).
 * A <span>. `icon` is an icon name, drawn 16px with stroke 2 in the tone's text colour.
 */
export function MBadge({ tone = "neutral", icon, style, children, ...rest }) {
  const key = BY[tone] ? tone : "neutral";
  return (
    <span {...rest} data-tone={key} style={style ? { ...BY[key], ...style } : BY[key]}>
      {icon ? <Icon name={icon} size={16} stroke={TONE[key].text} strokeWidth={2} /> : null}
      {children}
    </span>
  );
}
