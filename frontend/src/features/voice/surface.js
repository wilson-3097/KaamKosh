/**
 * Which surface the voice loop's state asks for, or null when nothing is open:
 * permission | listening | thinking | saved | answer | question | message.
 */
export function surfaceKind({ phase, response, localError }) {
  if (phase === "permission" || phase === "listening" || phase === "thinking") return phase;
  if (phase !== "reply") return null;
  if (localError && localError !== "mic_blocked") return "message";
  if (!response) return null;
  const kind = response.card?.kind;
  if (kind === "saved" || kind === "answer" || kind === "question") return kind;
  return "message";
}

/**
 * Closing the open surface (scrim tap, Escape): while listening it stops AND sends, while the API
 * works it waits, anything else on show is dismissed.
 */
export function closeSurface(voice) {
  const kind = surfaceKind(voice);
  if (kind === "listening") voice.stopListening();
  else if (kind !== null && kind !== "thinking") voice.dismiss();
}

/**
 * What a reply button does. `ctx`: { voice, look, navigate, focusComposer }.
 * `focusComposer` is given on the web only: Type puts the keyboard in the panel's text box there,
 * and opens the text dock on the phone.
 */
export function runReplyAction(id, { voice, look, navigate, focusComposer }) {
  switch (id) {
    case "undo":
      voice.undo();
      return;
    case "ok":
    case "no":
      voice.dismiss();
      return;
    case "yes":
      voice.choose(look?.choice);
      return;
    case "type":
      voice.dismiss();
      if (focusComposer) focusComposer();
      else voice.openTyping();
      return;
    case "speak":
      voice.dismiss();
      voice.startListening();
      return;
    case "retry":
      voice.retry();
      return;
    case "open_job":
      voice.dismiss();
      if (look?.job) navigate(`/jobs/${look.job.id}`);
      return;
    case "open_ask":
      voice.dismiss();
      navigate("/ask");
      return;
    default:
  }
}

/** What a row inside a reply does: open that job, or answer the question with that choice. */
export function runReplyRow(row, { voice, navigate }) {
  if (row.kind === "choose") {
    voice.choose(row.choice);
    return;
  }
  voice.dismiss();
  if (row.jobId !== null && row.jobId !== undefined) navigate(`/jobs/${row.jobId}`);
}
