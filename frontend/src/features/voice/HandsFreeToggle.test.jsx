import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HandsFreeToggle, { HandsFreeStatus } from "@/features/voice/HandsFreeToggle.jsx";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

function show(handsFree) {
  return render(
    <LanguageProvider initial="en">
      <VoiceContext.Provider value={{ handsFree }}>
        <HandsFreeToggle />
      </VoiceContext.Provider>
    </LanguageProvider>,
  );
}
const base = {
  available: true,
  reason: null,
  on: false,
  mode: null,
  listening: false,
  error: null,
};

describe("HandsFreeToggle", () => {
  afterEach(cleanup);

  it("off: an unchecked switch and what it would do", () => {
    show({ ...base, set: vi.fn() });
    expect(screen.getByRole("switch", { name: "Hands-free" }).getAttribute("aria-checked")).toBe(
      "false",
    );
    expect(screen.getByText("Off. Switch on to start by voice")).toBeTruthy();
  });

  it("a tap turns it on", () => {
    const set = vi.fn();
    show({ ...base, set });
    fireEvent.click(screen.getByRole("switch"));
    expect(set).toHaveBeenCalledWith(true);
  });

  it("on and listening: says what to say; on and starting: starting", () => {
    const { unmount } = show({ ...base, on: true, mode: "wake", listening: true, set: vi.fn() });
    expect(screen.getByText("Listening for “Hey KaamKosh”")).toBeTruthy();
    unmount();
    show({ ...base, on: true, mode: "wake", listening: false, set: vi.fn() });
    expect(screen.getByText("Starting…")).toBeTruthy();
  });

  it("while a read-back waits it says how to cancel", () => {
    show({ ...base, on: true, mode: "cancel", set: vi.fn() });
    expect(screen.getByText("Say “hata do” to cancel")).toBeTruthy();
  });

  it("unsupported or blocked: the switch is disabled with the reason", async () => {
    const { unmount } = show({ ...base, available: false, reason: "unsupported", set: vi.fn() });
    expect(screen.getByRole("switch").disabled).toBe(true);
    expect(screen.getByText("Not available here. Use the mic.")).toBeTruthy();
    unmount();
    show({ ...base, available: false, reason: "blocked", set: vi.fn() });
    expect(
      screen.getByText("The microphone is blocked in the browser settings. Use the mic."),
    ).toBeTruthy();
  });

  it("a mic that needs a tap: the words are a button that tries again", () => {
    const set = vi.fn();
    show({ ...base, on: true, error: "denied", set });
    fireEvent.click(screen.getByText("Tap to allow the microphone"));
    expect(set).toHaveBeenCalledWith(true);
  });

  it("draws nothing where there is no voice loop", () => {
    const { container } = render(
      <LanguageProvider initial="en">
        <VoiceContext.Provider value={{}}>
          <HandsFreeToggle />
        </VoiceContext.Provider>
      </LanguageProvider>,
    );
    expect(container.firstChild).toBeNull();
  });

  it("compact (the phone dock): one icon switch, its words in the hint line instead of the hint", () => {
    const set = vi.fn();
    const draw = (hf) =>
      render(
        <LanguageProvider initial="en">
          <VoiceContext.Provider value={{ handsFree: { ...base, set, ...hf } }}>
            <HandsFreeToggle compact />
            <HandsFreeStatus fallback="Say: whose job" />
          </VoiceContext.Provider>
        </LanguageProvider>,
      );
    let view = draw({});
    const sw = screen.getByRole("switch", { name: "Hands-free" });
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Say: whose job")).toBeTruthy();
    fireEvent.click(sw);
    expect(set).toHaveBeenCalledWith(true);
    view.unmount();
    view = draw({ on: true, mode: "wake", listening: true });
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("Listening for “Hey KaamKosh”")).toBeTruthy();
    expect(screen.queryByText("Say: whose job")).toBeNull();
    view.unmount();
    view = draw({ available: false, reason: "blocked" });
    expect(screen.getByRole("switch").disabled).toBe(true);
    expect(
      screen.getByText("The microphone is blocked in the browser settings. Use the mic."),
    ).toBeTruthy();
    view.unmount();
    view = draw({ available: false, reason: "unsupported" });
    expect(screen.getByText("Say: whose job")).toBeTruthy();
    view.unmount();
    draw({ on: true, error: "denied" });
    set.mockClear();
    fireEvent.click(screen.getByText("Tap to allow the microphone"));
    expect(set).toHaveBeenCalledWith(true);
  });
});
