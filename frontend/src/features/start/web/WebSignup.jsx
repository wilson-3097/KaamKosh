// Placeholder written by F2. U6 replaces this whole file (web-signup).
import { FONT } from "@/components/ts/tokens.js";

const PAGE = {
  minHeight: "100vh",
  boxSizing: "border-box",
  padding: "24px",
  background: "var(--shell)",
  color: "#ffffff",
  fontFamily: FONT,
};

/** Placeholder of WebSignup. Props (final): `step` 1 | 2 | 3. */
export default function WebSignup({ step }) {
  return (
    <main style={PAGE}>
      <p data-placeholder="WebSignup">{`WebSignup ${step}`}</p>
    </main>
  );
}
