import { clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The theme's own text sizes, radii and shadows. Without this the merge takes "text-strong" for a
// text colour and drops it when "text-white" follows.
const merge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["figure", "title", "heading", "strong", "body", "small"] }],
      rounded: [{ rounded: ["mark", "card", "sheet"] }],
      shadow: [{ shadow: ["sheet", "popup"] }],
    },
  },
});

/** Join class names; a later class wins over an earlier one of the same kind. */
export function cn(...inputs) {
  return merge(clsx(inputs));
}
