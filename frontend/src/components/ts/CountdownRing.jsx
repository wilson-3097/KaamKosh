/**
 * The read-back ring of the "Saving in N s" card (en-gap-held, en-gap-web-held): a track and an
 * arc that runs down. Phone 64px / stroke 6 (52px in the states board), web 56px / stroke 5 (48px).
 * `fraction`: the part still to run, 0..1. `track`: the track colour, `var(--line)` on white and
 * `var(--shell-line)` on the dark shell. The label is for screen readers; draw the number beside it.
 */
export function CountdownRing({
  size = 64,
  stroke = 6,
  fraction = 1,
  track = "var(--line)",
  label,
}) {
  const mid = size / 2;
  const radius = mid - 5;
  const length = 2 * Math.PI * radius;
  const left = Math.max(0, Math.min(1, fraction));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle cx={mid} cy={mid} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
      <circle
        cx={mid}
        cy={mid}
        r={radius}
        fill="none"
        stroke="var(--primary)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={length.toFixed(1)}
        strokeDashoffset={(length * (1 - left)).toFixed(1)}
        transform={`rotate(-90 ${mid} ${mid})`}
      />
    </svg>
  );
}
