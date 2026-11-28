import { describe, expect, it } from "vitest";
import { surfaceKind } from "./surface.js";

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
