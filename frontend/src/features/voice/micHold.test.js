import { describe, expect, it, vi } from "vitest";
import { holdMic, micHeld, onMicHold } from "./micHold.js";

describe("micHold", () => {
  it("is held until every holder let go, and a double release counts once", () => {
    const seen = vi.fn();
    const off = onMicHold(seen);
    const a = holdMic();
    const b = holdMic();
    expect(micHeld()).toBe(true);
    a();
    a();
    expect(micHeld()).toBe(true);
    b();
    expect(micHeld()).toBe(false);
    expect(seen).toHaveBeenLastCalledWith(false);
    off();
  });
});
