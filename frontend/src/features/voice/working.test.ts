import { describe, expect, it } from "vitest";
import { WORKING_STEP_MS, workingKey } from "./working.ts";

describe("workingKey", () => {
  it("is null when nothing is awaited", () => {
    expect(workingKey(false, 5000)).toBeNull();
  });

  it("steps through the lines and stays on the last", () => {
    expect(workingKey(true, 0)).toBe("voice.working.understanding");
    expect(workingKey(true, WORKING_STEP_MS)).toBe("voice.working.amount");
    expect(workingKey(true, 2 * WORKING_STEP_MS)).toBe("voice.working.fields");
    expect(workingKey(true, 60000)).toBe("voice.working.fields");
  });
});
