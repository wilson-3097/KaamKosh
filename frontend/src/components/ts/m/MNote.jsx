// The inline note inside a timeline entry or a reply. Lifted from en-raju-job141 (success with a
// check, neutral with a pencil) and en-salim-history (primary with a wrench).
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE } from "@/components/ts/tokens.js";

const look = (c) => ({
  display: "flex",
  alignItems: "flex-start",
  gap: "8px",
  padding: "10px 12px",
  borderRadius: "8px",
  background: c.soft,
  border: `1px solid ${c.line}`,
  color: c.text,
  fontSize: "16px",
  lineHeight: "1.4",
});

const BY = {
  success: look(TONE.success),
  neutral: look(TONE.neutral),
  primary: look(TONE.primary),
  // Not drawn; the same string in the other tones, for the states the artboards leave out.
  info: look(TONE.info),
  warning: look(TONE.warning),
  danger: look(TONE.danger),
};

/**
 * MNote({ tone: "success"|"neutral"|"primary"|"info"|"warning"|"danger", icon, children }).
 * `icon` is an icon name, drawn 18px with stroke 1.75 in the tone's text colour.
 */
export function MNote({ tone = "neutral", icon, children, ...rest }) {
  const key = BY[tone] ? tone : "neutral";
  return (
    <div {...rest} data-tone={key} style={BY[key]}>
      {icon ? <Icon name={icon} size={18} stroke={TONE[key].text} strokeWidth={1.75} /> : null}
      <span>{children}</span>
    </div>
  );
}
