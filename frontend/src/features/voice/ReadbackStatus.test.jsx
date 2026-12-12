import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ReadbackStatus, { readbackWords } from "@/features/voice/ReadbackStatus.jsx";
import { heldLook } from "@/features/voice/replyLook.js";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import HeldBlock from "./web/HeldBlock.jsx";

afterEach(cleanup);

const ui = (node, value = null) => (
  <LanguageProvider initial="en">
    <VoiceContext.Provider value={value}>{node}</VoiceContext.Provider>
  </LanguageProvider>
);
const held = (extra = {}) => ({
  id: "h1",
  line: { en: "Sharma ji, 1500" },
  msLeft: 4000,
  secondsLeft: 4,
  fraction: 1,
  commitAfterMs: 4000,
  status: "waiting",
  response: {},
  ...extra,
});

describe("ReadbackStatus", () => {
  it.each([
    ["idle", null],
    ["preparing", null],
    ["playing", null],
    ["complete", null],
    ["blocked", "voice.readback.blocked"],
    ["timed_out", "voice.readback.timedOut"],
    ["failed", "voice.readback.failed"],
  ])("state %s words", (state, key) => {
    expect(readbackWords({ state, reason: null })).toBe(key);
  });

  it("failed with auth says sign in again", () => {
    expect(readbackWords({ state: "failed", reason: "auth" })).toBe("voice.readback.auth");
  });

  it("draws nothing without a state", () => {
    const { container } = render(ui(<ReadbackStatus readback={null} />));
    expect(container.querySelector("[role=status]")).toBeNull();
  });

  it("the button is a speech control that calls retry", () => {
    const retry = vi.fn();
    render(ui(<ReadbackStatus readback={{ state: "failed", reason: "error", retry }} />));
    const button = screen.getByRole("button", { name: "Try again" });
    expect(button.hasAttribute("data-speech-control")).toBe(true);
    fireEvent.click(button);
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe("the web read-back block", () => {
  it("shows the status from the voice context beside the line", () => {
    const readback = { state: "blocked", reason: "not-allowed", retry: vi.fn() };
    render(
      ui(<HeldBlock look={heldLook({ held: held(), lang: "en" })} onAction={() => {}} />, {
        readback,
      }),
    );
    expect(document.querySelector("[data-readback-state=blocked]")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(readback.retry).toHaveBeenCalled();
  });

  it("a read-back to check has no countdown and says so; Save and Cancel stay", () => {
    const look = heldLook({
      held: held({ review: { required: true, reasons: ["amount"] } }),
      lang: "en",
    });
    expect(look.review).toBe(true);
    render(ui(<HeldBlock look={look} onAction={() => {}} />));
    expect(screen.getByText("Please check, then tap Save")).toBeTruthy();
    expect(document.querySelector("[data-panel-body=held]").textContent).not.toMatch(/^4/);
    expect(document.querySelector("svg[role=img], [data-countdown-ring]")).toBeNull();
    expect(document.querySelector('[data-action="save_held"]')).toBeTruthy();
    expect(document.querySelector('[data-action="cancel_held"]')).toBeTruthy();
  });
});
