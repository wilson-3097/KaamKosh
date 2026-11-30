import { describe, expect, it } from "vitest";
import {
  changesData,
  initialVoiceState,
  inputModeOf,
  LEVEL_BARS,
  LISTEN_SECONDS,
  savedJobId,
  voiceReducer,
} from "@/speech/voiceReducer.js";

const run = (actions, from = initialVoiceState) => actions.reduce(voiceReducer, from);

const saved = {
  mode: { speech: "none", nlu: "rules", limited: false },
  transcript: "sharma ji",
  intent: "add_update",
  reply: { hi: "सेव हो गया", en: "Saved" },
  card: { kind: "saved", job: { id: 25 }, changes: [], can_undo: true },
};

describe("voiceReducer", () => {
  it("starts idle with a full countdown and 38 flat bars", () => {
    expect(initialVoiceState.phase).toBe("idle");
    expect(initialVoiceState.secondsLeft).toBe(LISTEN_SECONDS);
    expect(initialVoiceState.levels).toHaveLength(LEVEL_BARS);
    expect(initialVoiceState.context).toEqual({ screen: "jobs", jobId: null });
  });

  it("walks idle -> permission -> listening -> thinking -> reply", () => {
    let state = voiceReducer(initialVoiceState, { type: "permission" });
    expect(state.phase).toBe("permission");

    state = voiceReducer(state, { type: "listen" });
    expect(state.phase).toBe("listening");
    expect(state.secondsLeft).toBe(30);

    state = voiceReducer(state, { type: "think", heard: "sharma ji ka kaam" });
    expect(state.phase).toBe("thinking");
    expect(state.heard).toBe("sharma ji ka kaam");

    state = voiceReducer(state, { type: "reply", response: saved });
    expect(state.phase).toBe("reply");
    expect(state.response).toBe(saved);
    expect(state.highlightJobId).toBe(25);
    expect(state.localError).toBeNull();
  });

  it("counts down each second and stays at 0", () => {
    let state = run([{ type: "listen" }, { type: "tick" }, { type: "tick" }]);
    expect(state.secondsLeft).toBe(28);
    state = run(Array(40).fill({ type: "tick" }), state);
    expect(state.secondsLeft).toBe(0);
  });

  it("does not tick when it is not listening", () => {
    const state = voiceReducer(initialVoiceState, { type: "tick" });
    expect(state).toBe(initialVoiceState);
  });

  it("rolls the levels, newest last, clamped to 0..1", () => {
    const state = run([
      { type: "listen" },
      { type: "level", value: 0.4 },
      { type: "level", value: 7 },
      { type: "level", value: -1 },
    ]);
    expect(state.levels).toHaveLength(LEVEL_BARS);
    expect(state.levels.slice(-3)).toEqual([0.4, 1, 0]);
    expect(voiceReducer(initialVoiceState, { type: "level", value: 1 })).toBe(initialVoiceState);
  });

  it("cancel while listening discards everything and returns to idle", () => {
    const state = run([
      { type: "listen" },
      { type: "level", value: 0.9 },
      { type: "tick" },
      { type: "cancel" },
    ]);
    expect(state.phase).toBe("idle");
    expect(state.secondsLeft).toBe(30);
    expect(state.levels.every((level) => level === 0)).toBe(true);
    expect(state.heard).toBeNull();
  });

  it("shows a network failure as a reply, and Retry keeps the sentence on screen", () => {
    let state = run([
      { type: "think", heard: "gupta ji tubelight" },
      { type: "fail", error: "network" },
    ]);
    expect(state.phase).toBe("reply");
    expect(state.localError).toBe("network");
    expect(state.response).toBeNull();

    state = voiceReducer(state, { type: "think" });
    expect(state.phase).toBe("thinking");
    expect(state.heard).toBe("gupta ji tubelight");
    expect(state.localError).toBeNull();

    state = voiceReducer(state, { type: "reply", response: saved });
    expect(state.phase).toBe("reply");
    expect(state.highlightJobId).toBe(25);
  });

  it("keeps the minutes of a wait with the failure, and drops them with it", () => {
    let state = run([{ type: "fail", error: "slow_down", waitMinutes: 10 }]);
    expect(state.localError).toBe("slow_down");
    expect(state.waitMinutes).toBe(10);
    state = voiceReducer(state, { type: "think" });
    expect(state.waitMinutes).toBeNull();
    // The minutes belong to a wait alone.
    expect(run([{ type: "fail", error: "network", waitMinutes: 10 }]).waitMinutes).toBeNull();
    expect(
      run([{ type: "fail", error: "slow_down", waitMinutes: 3 }, { type: "dismiss" }]).waitMinutes,
    ).toBeNull();
  });

  it("holds a final refusal as not saved", () => {
    const state = run([{ type: "fail", error: "not_saved" }]);
    expect(state.phase).toBe("reply");
    expect(state.localError).toBe("not_saved");
    expect(state.response).toBeNull();
  });

  it("shows nothing heard as a reply with no response", () => {
    const state = run([
      { type: "listen" },
      { type: "think", heard: null },
      { type: "fail", error: "not_heard" },
    ]);
    expect(state.phase).toBe("reply");
    expect(state.localError).toBe("not_heard");
    expect(state.response).toBeNull();
  });

  it("dismiss clears the reply and the highlight", () => {
    const state = run([
      { type: "think", heard: "x" },
      { type: "reply", response: saved },
      { type: "dismiss" },
    ]);
    expect(state.phase).toBe("idle");
    expect(state.response).toBeNull();
    expect(state.highlightJobId).toBeNull();
    expect(state.heard).toBeNull();
  });

  it("switches typing on and off, and the bottom control follows", () => {
    let state = voiceReducer(initialVoiceState, { type: "typing", open: true });
    expect(state.typing).toBe(true);
    expect(inputModeOf(state, true)).toBe("text");

    state = voiceReducer(state, { type: "typing", open: false });
    expect(inputModeOf(state, true)).toBe("voice");
    // With no mic the text box stays, whatever was tapped.
    expect(inputModeOf(state, false)).toBe("text");
  });

  it("closing a reply brings the Type and Speak pills back", () => {
    const state = run([
      { type: "typing", open: true },
      { type: "think", heard: "typed" },
      { type: "reply", response: saved },
      { type: "dismiss" },
    ]);
    expect(state.typing).toBe(false);
    expect(inputModeOf(state, true)).toBe("voice");
  });

  it("a blocked mic opens the text box with its banner and no sheet", () => {
    let state = run([{ type: "permission" }, { type: "blocked" }]);
    expect(state.phase).toBe("idle");
    expect(state.micBlocked).toBe(true);
    expect(state.localError).toBe("mic_blocked");
    expect(inputModeOf(state, true)).toBe("text");

    // Closing the text box does not bring the Speak button back.
    state = voiceReducer(state, { type: "typing", open: false });
    expect(inputModeOf(state, true)).toBe("text");

    // A typed sentence still works, and the banner returns after its reply.
    state = run(
      [{ type: "think", heard: "typed" }, { type: "reply", response: saved }, { type: "dismiss" }],
      state,
    );
    expect(state.phase).toBe("idle");
    expect(state.micBlocked).toBe(true);
    expect(state.localError).toBe("mic_blocked");
    expect(inputModeOf(state, true)).toBe("text");
  });

  it("keeps the context, and the same context is the same state", () => {
    const state = voiceReducer(initialVoiceState, { type: "context", screen: "job", jobId: 141 });
    expect(state.context).toEqual({ screen: "job", jobId: 141 });
    expect(voiceReducer(state, { type: "context", screen: "job", jobId: 141 })).toBe(state);
    expect(voiceReducer(state, { type: "reset" }).context).toEqual({ screen: "job", jobId: 141 });
  });

  it("unblocked brings the Speak control back and drops the banner", () => {
    const state = run([{ type: "blocked" }, { type: "unblocked" }]);
    expect(state.micBlocked).toBe(false);
    expect(state.typing).toBe(false);
    expect(state.localError).toBeNull();
    expect(inputModeOf(state, true)).toBe("voice");
    expect(voiceReducer(initialVoiceState, { type: "unblocked" })).toBe(initialVoiceState);
  });

  it("reset forgets a blocked mic and the last reply", () => {
    const state = run([
      { type: "blocked" },
      { type: "think" },
      { type: "reply", response: saved },
      { type: "reset" },
    ]);
    expect(state.phase).toBe("idle");
    expect(state.micBlocked).toBe(false);
    expect(state.typing).toBe(false);
    expect(state.response).toBeNull();
  });

  it("detail opens the full sheet of a reply; every new reply, read-back and close puts it back", () => {
    const shown = run([{ type: "reply", response: saved }]);
    expect(shown.detail).toBe(false);
    const open = voiceReducer(shown, { type: "detail" });
    expect(open.detail).toBe(true);
    expect(open.response).toBe(saved);
    expect(voiceReducer(open, { type: "detail" })).toBe(open);
    const held = { held: { id: "h1", line: { en: "x" }, commit_after_ms: 1000 } };
    for (const next of [
      { type: "reply", response: saved },
      { type: "hold", response: held, now: 0 },
      { type: "fail", error: "network" },
      { type: "dismiss" },
      { type: "cancel" },
      { type: "listen" },
      { type: "reset" },
    ])
      expect(voiceReducer(open, next).detail, next.type).toBe(false);
  });

  it("ignores an unknown action", () => {
    expect(voiceReducer(initialVoiceState, { type: "nope" })).toBe(initialVoiceState);
  });
});

describe("response helpers", () => {
  it("finds the saved job", () => {
    expect(savedJobId(saved)).toBe(25);
    expect(savedJobId({ card: { kind: "done" } })).toBeNull();
    expect(savedJobId(null)).toBeNull();
  });

  it("knows which responses changed stored data", () => {
    expect(changesData(saved)).toBe(true);
    expect(changesData({ intent: "x", card: { kind: "done" } })).toBe(true);
    expect(changesData({ intent: "undo", card: null })).toBe(true);
    expect(changesData({ intent: "confirm_jobs", card: null })).toBe(true);
    expect(
      changesData({ intent: "history", card: { kind: "answer", about: null, list: [] } }),
    ).toBe(false);
    expect(changesData({ intent: "unknown", card: { kind: "error", retry: false } })).toBe(false);
  });

  it("a receipt that says saved changes stored data", () => {
    expect(changesData({ intent: "x", card: null, receipt: { saved: true } })).toBe(true);
    expect(
      changesData({
        intent: "ask_count",
        card: { kind: "answer", about: null, list: [] },
        receipt: { saved: false },
      }),
    ).toBe(false);
    expect(changesData({ intent: "x", card: null })).toBe(false);
  });
});

describe("the read-back countdown while it is spoken", () => {
  it("stands still on a paused tick and runs on from where it stood", () => {
    const held = { held: { id: "h1", line: { en: "x" }, commit_after_ms: 5000 } };
    let s = run([{ type: "hold", response: held, now: 0 }]);
    s = voiceReducer(s, { type: "holdTick", now: 1000 });
    expect(s.held.msLeft).toBe(4000);
    s = voiceReducer(s, { type: "holdTick", now: 4000, paused: true });
    expect(s.held.msLeft).toBe(4000);
    s = voiceReducer(s, { type: "holdTick", now: 5000 });
    expect(s.held.msLeft).toBe(3000);
  });
});
