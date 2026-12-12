// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HandsFreeToggle from "@/features/voice/HandsFreeToggle.jsx";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

const show = (handsFree, compact = false) =>
  render(
    <LanguageProvider initial="en">
      <VoiceContext.Provider value={{ handsFree }}>
        <HandsFreeToggle compact={compact} />
      </VoiceContext.Provider>
    </LanguageProvider>,
  );
const base = {
  available: true,
  reason: null,
  on: false,
  mode: null,
  listening: false,
  error: null,
};

describe("HandsFreeToggle spring and buzz", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("a tap buzzes lightly and the knob moves by transform, not left", () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    const set = vi.fn();
    show({ ...base, set });
    fireEvent.click(screen.getByRole("switch"));
    expect(set).toHaveBeenCalledWith(true);
    expect(vibrate).toHaveBeenCalledWith([12, 30, 18]);
    const knob = screen.getByRole("switch").firstChild;
    expect(knob.className).toBe("kk-spring");
    expect(knob.style.left).toBe("3px");
  });

  it("an on switch has the knob moved, and the dock's round switch bounces on a tap", () => {
    const set = vi.fn();
    const { unmount } = show({ ...base, on: true, set });
    expect(screen.getByRole("switch").firstChild.style.transform).toBe("translateX(16px)");
    unmount();
    show({ ...base, set }, true);
    fireEvent.click(screen.getByRole("switch"));
    expect(screen.getByRole("switch").className).toContain("kk-bump");
  });
});
