// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useRubberBand } from "./useRubberBand.ts";

afterEach(cleanup);

function Box({ axis }: { axis?: "x" | "y" }) {
  const ref = useRef<HTMLDivElement>(null);
  useRubberBand(ref, { axis, resist: 0.5 });
  return <div ref={ref} data-testid="box" />;
}

// jsdom has no PointerEvent, so the coordinates ride on a plain Event.
const at = (el: Element, type: string, clientY = 0, clientX = 0) => {
  const e = new Event(type, { bubbles: true });
  Object.assign(e, { clientY, clientX, pointerId: 1 });
  fireEvent(el, e);
};

describe("useRubberBand", () => {
  it("follows the drag at the resistance, then springs back", () => {
    const el = render(<Box />).getByTestId("box");
    at(el, "pointerdown", 100);
    at(el, "pointermove", 160);
    expect(el.style.transform).toBe("translateY(30px)");
    at(el, "pointerup", 160);
    expect(el.style.transform).toBe("");
    expect(el.style.transition).toContain("--ease-spring");
  });
  it("moves along x when asked", () => {
    const el = render(<Box axis="x" />).getByTestId("box");
    at(el, "pointerdown", 0, 10);
    at(el, "pointermove", 0, 30);
    expect(el.style.transform).toBe("translateX(10px)");
  });
  it("ignores a move with no press", () => {
    const el = render(<Box />).getByTestId("box");
    at(el, "pointermove", 50);
    expect(el.style.transform).toBe("");
  });
});
