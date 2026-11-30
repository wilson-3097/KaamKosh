import { describe, expect, it } from "vitest";
import { phoneSurface, surfaceKind } from "./surface.js";

const reply = (kind) => ({ phase: "reply", response: { card: kind ? { kind } : null } });

describe("surfaceKind", () => {
  it("is null while nothing is open", () => {
    expect(surfaceKind({ phase: "idle" })).toBeNull();
    expect(surfaceKind({ phase: "idle", localError: "mic_blocked" })).toBeNull();
  });

  it.each(["permission", "listening", "thinking"])("is %s in that phase", (phase) => {
    expect(surfaceKind({ phase })).toBe(phase);
  });

  it.each([
    ["saved", "saved"],
    ["answer", "answer"],
    ["question", "question"],
    ["done", "message"],
    ["error", "message"],
    [null, "message"],
  ])("a reply card of kind %s is %s", (kind, expected) => {
    expect(surfaceKind(reply(kind))).toBe(expected);
  });

  it.each(["network", "not_heard", "slow_down", "too_large", "not_saved"])(
    "a local error %s is a message",
    (localError) => {
      expect(surfaceKind({ phase: "reply", localError })).toBe("message");
    },
  );

  it("opens nothing for a blocked mic or an empty reply", () => {
    expect(surfaceKind({ phase: "reply", localError: "mic_blocked", response: null })).toBeNull();
    expect(surfaceKind({ phase: "reply", response: null })).toBeNull();
  });
});

describe("phoneSurface", () => {
  it("draws nothing at rest", () => {
    expect(phoneSurface({ phase: "idle" })).toBeNull();
    expect(phoneSurface({ phase: "reply", localError: "mic_blocked", response: null })).toBeNull();
  });

  it("keeps the mic explainer, listening and saving in the sheet", () => {
    for (const phase of ["permission", "listening", "thinking"])
      expect(phoneSurface({ phase }), phase).toBe("sheet");
  });

  it("draws the read-back as the note, whatever the detail flag says", () => {
    expect(phoneSurface({ phase: "held" })).toBe("note");
    expect(phoneSurface({ phase: "held", detailOpen: true })).toBe("note");
  });

  it.each([
    ["a save", reply("saved")],
    ["a done card", reply("done")],
    ["a refusal", reply("error")],
    ["an answer with no card", reply(null)],
    ["no network", { phase: "reply", localError: "network" }],
    ["a cancelled read-back", { phase: "reply", response: null, ending: "cancelled" }],
  ])("draws %s as the note, and as the sheet once Details is open", (_name, voice) => {
    expect(phoneSurface(voice)).toBe("note");
    expect(phoneSurface({ ...voice, detailOpen: true })).toBe("sheet");
  });

  it.each(["answer", "question"])("keeps a card of kind %s in the sheet", (kind) => {
    expect(phoneSurface(reply(kind))).toBe("sheet");
  });
});
