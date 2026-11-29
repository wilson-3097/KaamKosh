import { ICON_NODES } from "./iconNodes.js";

/**
 * One of the 42 icons the artboards draw (the 40 of the first design, chevron-down and sparkle). Pass the size, stroke and stroke width the generated JSX
 * of the artboard prints: they differ per use.
 */
export function Icon({
  name,
  size = 24,
  stroke = "currentColor",
  strokeWidth = 2,
  fill = "none",
  style,
}) {
  const nodes = ICON_NODES[name];
  if (!nodes) {
    if (import.meta.env.DEV) console.error(`Icon: unknown name "${name}"`);
    return null;
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: "none", ...style }}
    >
      {nodes.map(([Tag, attrs], i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed path lists that never reorder
        <Tag key={i} {...attrs} />
      ))}
    </svg>
  );
}
