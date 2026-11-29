/** The spelling the server heard, drawn in curly quotes. */
export function quoted(alias) {
  return `“${alias}”`;
}

/** The server's words, in a stable order (the server's own): name, then spelling. */
export function wordKey(word) {
  return `${word.entity}:${word.id}:${word.alias}`;
}
