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

  it("off: an unchecked switch and no words under it", () => {
    show({ ...base, set: vi.fn() });
    expect(screen.getByRole("switch", { name: "Hands-free" }).getAttribute("aria-checked")).toBe(
      "false",
    );
    expect(screen.queryByRole("status")).toBeNull();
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
    expect(screen.getByText("Not available in this browser. Use the mic.")).toBeTruthy();
    unmount();
    show({ ...base, available: false, reason: "blocked", set: vi.fn() });
    expect(
      screen.getByText("The microphone is blocked in the browser settings. Use the mic."),
    ).toBeTruthy();
  });

  it("on while the mic is unavailable: drawn on, enabled, a click switches it off; off stays disabled", () => {
    const set = vi.fn();
    const { unmount } = show({ ...base, on: true, available: false, reason: "blocked", set });
    const sw = screen.getByRole("switch");
    expect(sw.disabled).toBe(false);
    expect(sw.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(sw);
    expect(set).toHaveBeenCalledWith(false);
    unmount();
    show({ ...base, on: false, available: false, reason: "blocked", set: vi.fn() });
    expect(screen.getByRole("switch").disabled).toBe(true);
  });

  it("a blocked mic with the real value: the switch turns hands-free off, it does not retry", () => {
    const set = vi.fn();
    const retry = vi.fn();
    show({ ...base, on: true, available: false, reason: "blocked", state: "error", retry, set });
    expect(screen.getByRole("button", { name: "Turn off" })).toBeTruthy();
    expect(screen.queryByText("Try again")).toBeNull();
    fireEvent.click(screen.getByRole("switch"));
    expect(set).toHaveBeenCalledWith(false);
    expect(retry).not.toHaveBeenCalled();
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
    // visible text on the phone dock, in place of the page's hint
    expect(screen.getByText("Not available in this browser. Use the mic.")).toBeTruthy();
    expect(screen.queryByText("Say: whose job")).toBeNull();
    view.unmount();
    draw({ on: true, error: "denied" });
    set.mockClear();
    fireEvent.click(screen.getByText("Tap to allow the microphone"));
    expect(set).toHaveBeenCalledWith(true);
  });
});

describe("HandsFreeToggle: the truthful state", () => {
  afterEach(cleanup);
  const on = { ...base, on: true, set: vi.fn(), retry: vi.fn() };

  it.each([
    ["starting", "Starting…"],
    ["listening", "Listening for “Hey KaamKosh”"],
    ["speaking", "Speaking. It listens again after."],
    ["busy", "Working on your sentence"],
    ["hidden", "Paused while this tab is in the background"],
    ["needs_permission", "Hands-free needs the microphone. Tap to allow."],
    ["error", "Hands-free stopped working."],
  ])("state %s says its own words", (state, words) => {
    show({ ...on, state, mode: "wake" });
    expect(screen.getByText(words)).toBeTruthy();
    expect(
      screen.getByRole("switch").closest("[data-hands-free]").getAttribute("data-hands-state"),
    ).toBe(state);
  });

  it("an error has Retry and Turn off, the focus goes to Retry, and nothing clears it", () => {
    const set = vi.fn();
    const retry = vi.fn();
    show({ ...on, state: "error", error: "failed", set, retry });
    const button = screen.getByRole("button", { name: "Try again" });
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(retry).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Turn off" }));
    expect(set).toHaveBeenCalledWith(false);
  });

  it("the switch, tapped while it is on and in need of something, tries again instead of switching off", () => {
    const set = vi.fn();
    const retry = vi.fn();
    show({ ...on, state: "needs_permission", set, retry });
    fireEvent.click(screen.getByRole("switch"));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(set).not.toHaveBeenCalled();
  });

  it("the tap that allows the microphone calls retry, inside the tap", () => {
    const retry = vi.fn();
    show({ ...on, state: "needs_permission", retry });
    fireEvent.click(screen.getByText("Hands-free needs the microphone. Tap to allow."));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("the first-use line is the switch's description, not a visible sentence", () => {
    show({ ...on, state: "listening", mode: "wake", listening: true, disclosure: true });
    const text =
      "While hands-free is on, your browser’s speech service listens for “Hey KaamKosh”.";
    expect(screen.queryByText(text)).toBeNull();
    expect(screen.getByRole("switch").getAttribute("aria-description")).toBe(text);
  });

  it("a blocked microphone says where to allow it", () => {
    show({ ...on, available: false, reason: "blocked", state: "error", error: "blocked" });
    expect(
      screen.getByText("Allow the microphone in your browser’s site settings, then come back."),
    ).toBeTruthy();
  });

  it("the phone hint line shows the first-use line and the retry of an error", () => {
    const retry = vi.fn();
    const draw = (hf) =>
      render(
        <LanguageProvider initial="en">
          <VoiceContext.Provider value={{ handsFree: { ...on, retry, ...hf } }}>
            <HandsFreeStatus fallback="Say: whose job" />
          </VoiceContext.Provider>
        </LanguageProvider>,
      );
    const view = draw({ state: "listening", disclosure: true });
    expect(screen.getByText(/speech service listens/)).toBeTruthy();
    view.unmount();
    draw({ state: "error", error: "failed" });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
