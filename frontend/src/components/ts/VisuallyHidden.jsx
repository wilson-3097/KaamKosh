// The artboards' own screen-reader-only style (en-imran-chat, the "Question" label).
const HIDDEN = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
};

export function VisuallyHidden({ children }) {
  return <span style={HIDDEN}>{children}</span>;
}
