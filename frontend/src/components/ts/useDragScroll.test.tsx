// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDragScroll } from "./useDragScroll.ts";

afterEach(cleanup);

function Row({ onClick }: { onClick: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDragScroll(ref);
  return (
    <section ref={ref} data-testid="row" aria-label="row">
      <button type="button" onClick={onClick}>
        go
      </button>
    </section>
  );
}

function setup() {
  const onClick = vi.fn();
  const r = render(<Row onClick={onClick} />);
  const row = r.getByTestId("row");
  Object.defineProperty(row, "scrollWidth", { value: 1000 });
  Object.defineProperty(row, "clientWidth", { value: 300 });
  return { row, button: r.getByText("go"), onClick };
}

// jsdom has no PointerEvent, so the fields ride on a plain Event.
const ptr = (el: Element | Window, type: string, clientX: number) => {
  const e = new Event(type, { bubbles: true });
  Object.assign(e, { clientX, pointerType: "mouse", button: 0, pointerId: 1 });
  fireEvent(el, e);
};

describe("useDragScroll", () => {
  it("turns a vertical wheel into sideways scroll, and lets the page have it at the end", () => {
    const { row } = setup();
    expect(fireEvent.wheel(row, { deltaY: 40 })).toBe(false);
    expect(row.scrollLeft).toBe(40);
    row.scrollLeft = 700;
    expect(fireEvent.wheel(row, { deltaY: 40 })).toBe(true);
    expect(fireEvent.wheel(row, { deltaY: 40, deltaX: 80 })).toBe(true);
  });

  it("scrolls on a mouse drag and swallows the click after it", () => {
    const { row, button, onClick } = setup();
    ptr(button, "pointerdown", 200);
    ptr(window, "pointermove", 120);
    expect(row.scrollLeft).toBe(80);
    ptr(window, "pointerup", 120);
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("keeps a drag under 5px as a click", () => {
    const { row, button, onClick } = setup();
    ptr(button, "pointerdown", 200);
    ptr(window, "pointermove", 197);
    ptr(window, "pointerup", 197);
    fireEvent.click(button);
    expect(row.scrollLeft).toBe(0);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("scrolls with the arrow keys when the row has focus", () => {
    const { row } = setup();
    fireEvent.keyDown(row, { key: "ArrowRight" });
    expect(row.scrollLeft).toBeGreaterThan(0);
    const at = row.scrollLeft;
    fireEvent.keyDown(row, { key: "ArrowLeft" });
    expect(row.scrollLeft).toBeLessThan(at);
  });

  it("fades only the side with more content", () => {
    const { row } = setup();
    fireEvent.scroll(row); // sizes were set after mount
    expect(row.style.getPropertyValue("--fade-l")).toBe("0px");
    expect(row.style.getPropertyValue("--fade-r")).not.toBe("0px");
    row.scrollLeft = 700;
    fireEvent.scroll(row);
    expect(row.style.getPropertyValue("--fade-l")).toBe("18px");
    expect(row.style.getPropertyValue("--fade-r")).toBe("0px");
  });
});
