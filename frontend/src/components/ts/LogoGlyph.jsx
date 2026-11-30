// The KaamKosh mark: a microphone (say it) with a rupee coin (kosh, the money box) at its foot.
export function LogoGlyph({ size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 2.5a2.5 2.5 0 0 0-2.5 2.5v5.5a2.5 2.5 0 0 0 5 0V5A2.5 2.5 0 0 0 10 2.5Z" />
        <path d="M15.5 9.5v1a5.5 5.5 0 0 1-11 0v-1" />
        <path d="M10 16v2.5" />
      </g>
      <circle cx="17.5" cy="17.5" r="6" fill="#f5b942" />
      <path
        d="M14.9 15.2h5.2M14.9 17h5.2M16.1 15.2c2.4 0 2.4 3.6 0 3.6l2.3 2.2"
        stroke="#0f3d38"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
