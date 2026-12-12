// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import { HOLD_MS, HoldDelete } from "./HoldDelete.tsx";

const setup = () => {
  const done = vi.fn();
  render(
    <LanguageProvider initial="en">
      <HoldDelete onDone={done} />
    </LanguageProvider>,
  );
  return { done, hold: screen.getByRole("button", { name: "Hold to delete job" }) };
};
const fill = () => document.querySelector(".kk-hold-fill") as HTMLElement;

describe("HoldDelete", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("holding grows the fill and deletes after the full time", () => {
    const { done, hold } = setup();
    fireEvent.pointerDown(hold);
    expect(fill().style.transform).toBe("scaleX(1)");
    act(() => void vi.advanceTimersByTime(HOLD_MS - 50));
    expect(done).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(60));
    expect(done).toHaveBeenCalledOnce();
    expect(fill().style.transform).toBe("");
  });

  it("letting go early cancels: the fill goes back and nothing is deleted", () => {
    const { done, hold } = setup();
    fireEvent.pointerDown(hold);
    act(() => void vi.advanceTimersByTime(400));
    fireEvent.pointerUp(hold);
    expect(fill().style.transform).toBe("");
    act(() => void vi.advanceTimersByTime(2000));
    expect(done).not.toHaveBeenCalled();
  });

  it("a plain tap deletes nothing", () => {
    const { done, hold } = setup();
    fireEvent.click(hold);
    expect(done).not.toHaveBeenCalled();
  });

  it("hold Enter is the keyboard twin; release cancels", () => {
    const { done, hold } = setup();
    fireEvent.keyDown(hold, { key: "Enter" });
    fireEvent.keyDown(hold, { key: "Enter", repeat: true });
    act(() => void vi.advanceTimersByTime(HOLD_MS + 10));
    expect(done).toHaveBeenCalledOnce();
    fireEvent.keyDown(hold, { key: "Enter" });
    fireEvent.keyUp(hold, { key: "Enter" });
    act(() => void vi.advanceTimersByTime(2000));
    expect(done).toHaveBeenCalledOnce();
  });

  it("Delete now is the button twin", () => {
    const { done } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Delete now" }));
    expect(done).toHaveBeenCalledOnce();
  });
});
