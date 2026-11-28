const QUIET = { height: "100dvh", background: "var(--shell)" };

/** Shown while the kept session is checked: the dark page and nothing else. */
export default function Quiet() {
  return <div aria-busy="true" style={QUIET} />;
}
