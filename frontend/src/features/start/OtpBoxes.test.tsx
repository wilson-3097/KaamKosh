// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OtpBoxes } from "./OtpBoxes.tsx";

const boxes = (invalid: boolean, value = "") => (
  <OtpBoxes value={value} onChange={() => {}} invalid={invalid} label={(n) => `Digit ${n}`} />
);

describe("OtpBoxes wrong code", () => {
  afterEach(cleanup);

  it("shakes, buzzes and focuses the first box when the code turns wrong", () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    const { container, rerender } = render(boxes(false, "123456"));
    expect(container.querySelector(".kk-shake")).toBeNull();
    expect(vibrate).not.toHaveBeenCalled();
    rerender(boxes(true, ""));
    expect(container.querySelector(".kk-shake")).not.toBeNull();
    expect(vibrate).toHaveBeenCalledWith([30, 40, 30]);
    expect(document.activeElement).toBe(screen.getByLabelText("Digit 1"));
  });
});
