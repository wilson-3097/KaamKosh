/**
 * Which surface the voice loop's state asks for, or null when nothing is open:
 * permission | listening | thinking | held | saved | answer | question | message.
 * "held" is the read-back: the sentence waits for Save now, Cancel or the countdown.
 */
export function surfaceKind({ phase, response, localError, ending }) {
  if (phase === "permission" || phase === "listening" || phase === "thinking" || phase === "held") {
    return phase;
  }
  if (phase !== "reply") return null;
  if (localError && localError !== "mic_blocked") return "message";
  // A read-back that ended in nothing saved has no answer, only its ending.
  if (!response) return ending ? "message" : null;
  if (ending === "drifted") return "message";
  const kind = response.card?.kind;
  if (kind === "saved" || kind === "answer" || kind === "question") return kind;
  return "message";
}

/**
 * Where the phone draws the surface: "note" is the small card above the mic row (VoiceNote: nothing behind it is
 * blocked), "sheet" the bottom sheet (VoiceOverlay), null nothing. A read-back is always a note. A save or a short
 * message is a note until Details opens its full sheet (`voice.detailOpen`).
 */
export function phoneSurface(voice) {
  const kind = surfaceKind(voice);
  if (kind === "held") return "note";
  if (kind === "saved" || kind === "message") return voice.detailOpen ? "sheet" : "note";
  return kind === null ? null : "sheet";
}

/**
 * Closing the open surface (scrim tap, Escape, Back): while listening it throws the turn away (it never sends; the
 * Done / Stop button does), while the API works it waits, anything else on show is dismissed.
 */
export function closeSurface(voice) {
  const kind = surfaceKind(voice);
  if (kind === "listening") voice.cancel();
  // A read-back is answered with its own buttons, not by a tap beside it.
  else if (kind !== null && kind !== "thinking" && kind !== "held") voice.dismiss();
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
    case "open_hisaab":
      voice.dismiss();
      navigate("/hisaab");
      return;
    // The repeat-payment guard: the same sentence again, with "phir se". Typed, so not read back.
    case "add_again":
      if (look?.again) voice.submitText(look.again.text);
      return;
    // The read-back card's two buttons.
    case "save_held":
      voice.saveHeld();
      return;
    case "cancel_held":
      voice.cancelHeld();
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

/**
 * What a "next" chip of a receipt does (look.nextChips): `say` sends its example sentence as a
 * typed one, `choose` answers with that choice, `open_job` and `open_chat` go there.
 */
export function runNextChip(chip, { voice, navigate }) {
  switch (chip.action) {
    case "say":
      if (chip.text) voice.submitText(chip.text);
      return;
    case "choose":
      voice.choose({ text: chip.text, job_id: chip.jobId, create: chip.create });
      return;
    case "open_job":
      voice.dismiss();
      if (chip.jobId !== null) navigate(`/jobs/${chip.jobId}`);
      return;
    case "open_chat":
      voice.dismiss();
      navigate("/ask", { state: { text: chip.text } });
      return;
    default:
      voice.dismiss();
  }
}
