// The sentence that was heard, with what the server understood underlined (en-gap-heard-spans,
// en-gap-web-held): a name in blue, money in amber. The colours are the artboards' own.
const UNDERLINE = {
  textDecorationLine: "underline",
  textDecorationThickness: "3px",
  textUnderlineOffset: "5px",
};

/** The underline colour of a span kind on a white card and on the dark shell. */
export const SPAN_COLOR = {
  light: { name: "#2563eb", money: "#b45309", phone: "var(--ink-muted)" },
  dark: {
    name: "var(--primary-light)",
    money: "var(--data-yellow)",
    phone: "var(--on-shell-muted)",
  },
};

/** The text cut into plain pieces and spans: [{ text, kind: null | "name" | "money" | "phone" }]. */
export function heardPieces(heard) {
  const text = heard?.text ?? "";
  const pieces = [];
  let at = 0;
  for (const span of heard?.spans ?? []) {
    if (span.start < at || span.end > text.length || span.end <= span.start) continue;
    if (span.start > at) pieces.push({ text: text.slice(at, span.start), kind: null });
    pieces.push({ text: text.slice(span.start, span.end), kind: span.kind });
    at = span.end;
  }
  if (at < text.length) pieces.push({ text: text.slice(at), kind: null });
  return pieces;
}

/**
 * HeardText({ heard, dark, style }): `heard` is `{ text, spans }` as the API sent it (a look's
 * `heardSpans`). The text is drawn in the script it was said in. `style` is the line's own font.
 */
export function HeardText({ heard, dark = false, style }) {
  const colors = dark ? SPAN_COLOR.dark : SPAN_COLOR.light;
  return (
    <span style={style}>
      {heardPieces(heard).map((piece, index) =>
        piece.kind ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: pieces never reorder
          <span key={index} style={{ ...UNDERLINE, textDecorationColor: colors[piece.kind] }}>
            {piece.text}
          </span>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: pieces never reorder
          <span key={index}>{piece.text}</span>
        ),
      )}
    </span>
  );
}
