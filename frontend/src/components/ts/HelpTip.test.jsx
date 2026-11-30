// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HelpBulb, Tip } from "./HelpTip.jsx";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const tap = (el) => {
  fireEvent.pointerDown(el, { pointerType: "touch" });
  fireEvent.pointerUp(el, { pointerType: "touch" });
  fireEvent.click(el);
};

describe("Tip (a display icon)", () => {
  it("opens on a tap, closes on a second tap, Escape and a press outside", () => {
    render(
      <div>
        <Tip text="Paid in full.">
          <span data-testid="icon">$</span>
        </Tip>
        <button type="button">outside</button>
      </div>,
    );
    const icon = screen.getByTestId("icon");
    expect(screen.queryByRole("tooltip")).toBeNull();
    tap(icon);
    expect(screen.getByRole("tooltip").textContent).toBe("Paid in full.");
    tap(icon);
    expect(screen.queryByRole("tooltip")).toBeNull();
    tap(icon);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    tap(icon);
    fireEvent.pointerDown(screen.getByText("outside"), { pointerType: "touch" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("opens on mouse hover and on keyboard focus, and describes its child while open", () => {
    render(
      <Tip text="Not paid yet.">
        <span data-testid="icon">$</span>
      </Tip>,
    );
    const wrap = screen.getByTestId("icon").parentElement;
    fireEvent.pointerEnter(wrap, { pointerType: "mouse" });
    const tip = screen.getByRole("tooltip");
    expect(wrap.getAttribute("aria-describedby")).toBe(tip.id);
    fireEvent.pointerLeave(wrap, { pointerType: "mouse" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.focus(wrap);
    expect(screen.getByRole("tooltip").textContent).toBe("Not paid yet.");
    fireEvent.blur(wrap);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("closes by itself a few seconds after a tap opened it", () => {
    vi.useFakeTimers();
    render(
      <Tip text="Past the due date.">
        <span data-testid="icon">!</span>
      </Tip>,
    );
    tap(screen.getByTestId("icon"));
    expect(screen.getByRole("tooltip")).toBeTruthy();
    act(() => vi.advanceTimersByTime(4100));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

describe("Tip (an action button)", () => {
  it("a tap only does the button's job; a long press shows the tip and swallows the click", () => {
    vi.useFakeTimers();
    const send = vi.fn();
    render(
      <Tip action text="Send the bill to the customer.">
        <button type="button" aria-label="Send bill" onClick={send}>
          x
        </button>
      </Tip>,
    );
    const button = screen.getByRole("button", { name: "Send bill" });
    tap(button);
    expect(send).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.pointerDown(button, { pointerType: "touch" });
    act(() => vi.advanceTimersByTime(600));
    expect(screen.getByRole("tooltip").textContent).toBe("Send the bill to the customer.");
    expect(button.getAttribute("aria-describedby")).toBe(screen.getByRole("tooltip").id);
    fireEvent.pointerUp(button, { pointerType: "touch" });
    fireEvent.click(button);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("shows on hover and keyboard focus", () => {
    render(
      <Tip action text="Remind the customer to pay.">
        <button type="button" aria-label="Remind">
          x
        </button>
      </Tip>,
    );
    const button = screen.getByRole("button", { name: "Remind" });
    fireEvent.pointerEnter(button.parentElement, { pointerType: "mouse" });
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.pointerLeave(button.parentElement, { pointerType: "mouse" });
    fireEvent.focus(button);
    expect(screen.getByRole("tooltip").textContent).toBe("Remind the customer to pay.");
  });
});

describe("HelpBulb", () => {
  it("is a button named by its text, opens on a tap and closes on Escape", () => {
    render(<HelpBulb text="Profit = what you charged minus parts cost." />);
    const bulb = screen.getByRole("button", {
      name: "Profit = what you charged minus parts cost.",
    });
    tap(bulb);
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
