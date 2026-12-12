/** The mockup's rupee coin (the shared "coin" icon draws a dollar). Same box, stroke and caps as Icon. */
export function RupeeIcon({ size = 20, strokeWidth = 2 }: { size?: number; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: "none" }}
    >
      <circle cx="12" cy="12" r="8" />
      <path d="M9 8h6M9 11h6M9.5 8c4 0 4 5 0 5L14 17" />
    </svg>
  );
}
