// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import { PayAsk } from "./PayAsk.tsx";

const closed = vi.fn();
function Host({ text, onSave }: { text: string; onSave: () => Promise<boolean> }) {
  const [pay, setPay] = useState<{ text: string; bad: boolean } | null>({ text, bad: false });
  if (!pay) {
    closed();
    return null;
  }
  return <PayAsk id="p" pay={pay} setPay={setPay} onSave={onSave} due={4200} />;
}
const view = (text: string, onSave = vi.fn().mockResolvedValue(true)) => {
  render(
    <LanguageProvider initial="en">
      <Host text={text} onSave={onSave} />
    </LanguageProvider>,
  );
  return { onSave, button: screen.getByRole("button", { name: "Save payment" }) };
};

describe("PayAsk save button", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    closed.mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("empty amount: grey button, a tap explains and saves nothing", () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    const { onSave, button } = view("");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(button);
    expect(screen.getByRole("alert").textContent).toBe("Enter the amount you received.");
    expect(document.querySelector(".kk-nudge")).not.toBeNull();
    expect(vibrate).toHaveBeenCalledWith(15);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("too high: says how much is due", () => {
    const { onSave, button } = view("9000");
    fireEvent.click(button);
    expect(screen.getByRole("alert").textContent).toBe("That is more than the ₹4,200 due.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("a good amount: spinner, then check, then the ask closes", async () => {
    const { onSave, button } = view("4200");
    expect(button.getAttribute("aria-disabled")).toBeNull();
    await act(async () => void fireEvent.click(button));
    expect(onSave).toHaveBeenCalledOnce();
    expect(button.getAttribute("data-s")).toBe("ok");
    expect(closed).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(800));
    expect(closed).toHaveBeenCalled();
  });

  it("a refused save goes back to the button and stays open", async () => {
    const { button } = view("4200", vi.fn().mockResolvedValue(false));
    await act(async () => void fireEvent.click(button));
    expect(button.getAttribute("data-s")).toBe("idle");
  });
});
