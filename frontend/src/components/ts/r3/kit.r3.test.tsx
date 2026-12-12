import { cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prefersReducedMotion, riseStyle, useCountUp } from "../../../lib/motion.ts";
import { HelpBulb } from "../HelpTip.jsx";
import { IconButton, OfflineStrip, Skeleton, StateChip, VoiceBar } from "./index.ts";

function reduceMotion(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: on && q.includes("reduce"),
    media: q,
  }));
}

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("IconButton", () => {
  it("is named by aria-label, sized 40/32 and keeps the global focus ring", () => {
    const onClick = vi.fn();
    const { rerender } = render(<IconButton icon="bell" aria-label="Alerts" onClick={onClick} />);
    const b = screen.getByRole("button", { name: "Alerts" });
    expect(b.style.width).toBe("40px");
    expect(b.style.outline).toBe("");
    b.focus();
    expect(document.activeElement).toBe(b);
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<IconButton icon="bell" aria-label="Alerts" sm />);
    expect(screen.getByRole("button", { name: "Alerts" }).style.width).toBe("32px");
  });
});

describe("VoiceBar", () => {
  it("holds with the pointer and opens the keyboard", () => {
    const h = { onHoldStart: vi.fn(), onHoldEnd: vi.fn(), onKeyboard: vi.fn() };
    render(<VoiceBar label="Hold and say" keyboardLabel="Type" {...h} />);
    const hold = screen.getByRole("button", { name: "Hold and say" });
    expect(hold.style.height).toBe("56px");
    fireEvent.pointerDown(hold);
    fireEvent.pointerUp(hold);
    expect(h.onHoldStart).toHaveBeenCalledTimes(1);
    expect(h.onHoldEnd).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Type" }));
    expect(h.onKeyboard).toHaveBeenCalledTimes(1);
  });
});

describe("small parts", () => {
  it("chip is plain text, no help bulb; offline strip is a status; skeleton is hidden from AT", () => {
    const { container } = render(
      <>
        <StateChip label="Pending" />
        <OfflineStrip text="Offline" />
        <Skeleton />
      </>,
    );
    expect(screen.getByText("Pending").closest("button")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Offline");
    expect(container.querySelector("[aria-hidden=true]")).toBeTruthy();
  });

  it("HelpBulb keeps its name and a 44px hit area", () => {
    render(<HelpBulb text="Help me" />);
    expect(screen.getByRole("button", { name: "Help me" }).style.width).toBe("44px");
  });
});

describe("motion", () => {
  it("riseStyle staggers by 40ms, max 5, and is empty under reduced motion", () => {
    reduceMotion(false);
    expect(riseStyle(2).animation).toContain("80ms");
    expect(riseStyle(9).animation).toContain("200ms");
    reduceMotion(true);
    expect(prefersReducedMotion()).toBe(true);
    expect(riseStyle(2)).toEqual({});
  });

  it("count-up starts at 0 once, then a second mount shows the final value", () => {
    reduceMotion(false);
    vi.stubGlobal("requestAnimationFrame", () => 1);
    vi.stubGlobal("cancelAnimationFrame", () => {});
    expect(renderHook(() => useCountUp(500, "jobs")).result.current).toBe(0);
    expect(renderHook(() => useCountUp(500, "jobs")).result.current).toBe(500);
  });

  it("count-up shows the final value at once under reduced motion", () => {
    reduceMotion(true);
    expect(renderHook(() => useCountUp(500, "other")).result.current).toBe(500);
  });
});
