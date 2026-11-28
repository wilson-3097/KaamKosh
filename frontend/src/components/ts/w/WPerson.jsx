// A person in a table cell, a team row or a board card: the 28px initial disc and the name.
// Lifted from en-web-meena-home (Done by, Team today) and en-web-raju-jobs (With). The text takes
// its size and colour from the parent (14px ink in a cell, 13px muted on a board card).
import { Avatar } from "@/components/ts/Avatar.jsx";

const CHIP = { display: "inline-flex", alignItems: "center", gap: "8px" };

/** WPersonChip({ name }): Avatar 28 + `name`. */
export function WPersonChip({ name }) {
  return (
    <span style={CHIP}>
      <Avatar name={name} size={28} />
      {name}
    </span>
  );
}
