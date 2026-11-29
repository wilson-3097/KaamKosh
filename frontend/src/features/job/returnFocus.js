// The "No" of a cost request on Home opens the job with the reasons sheet. When the sheet closes
// the person is back on Home: this remembers which request they came from, so Home can give the
// keyboard back to that card's "No" link.
let pending = null;

/** The job page calls this just before it leaves for Home. */
export function rememberDecide(updateId) {
  pending = updateId ?? null;
}

/** Home calls this once its cards are drawn: the remembered request (once), or null. */
export function takeDecide() {
  const found = pending;
  pending = null;
  return found;
}
