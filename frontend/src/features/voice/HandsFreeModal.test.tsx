import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HandsFreeModal from "@/features/voice/HandsFreeModal.tsx";
import { LanguageProvider } from "@/i18n/index.jsx";

// biome-ignore lint/suspicious/noExplicitAny: a hand-made voice value
type V = Record<string, any>;
const saved = {
  kind: "saved",
  job: { customer: "Mehta ji" },
  line: "Geyser installed",
  amount: 1200,
  payment: "received",
};

function voice(over: V = {}): V {
  return {
    handsTurn: true,
    phase: "idle",
    response: null,
    localError: null,
    ending: null,
    held: null,
    heard: null,
    levels: [],
    cancel: vi.fn(),
    undo: vi.fn(),
    saveHeld: vi.fn(),
    cancelHeld: vi.fn(),
    ...over,
  };
}
const ui = (v: V) => (
  <LanguageProvider initial="en">
    <HandsFreeModal voice={v} />
  </LanguageProvider>
);
const title = () => screen.getByRole("heading").textContent;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("HandsFreeModal", () => {
  it("draws nothing when no wake turn is on", () => {
    render(ui(voice({ handsTurn: false })));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("moves focus into the card and gives it back on close", () => {
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    const { rerender } = render(ui(voice()));
    expect(document.activeElement).toBe(screen.getByRole("dialog"));
    rerender(ui(voice({ handsTurn: false })));
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it.each([
    ["idle", {}, "Yes, I am listening"],
    ["listening", { phase: "listening" }, "Hearing the job"],
    ["thinking", { phase: "thinking", heard: "Mehta ji ke yahan geyser lagaya" }, "Got it"],
    [
      "held",
      {
        phase: "held",
        held: {
          line: "Mehta ji, 1200",
          secondsLeft: 4,
          status: "waiting",
          response: { card: saved },
        },
      },
      "Did I get it right?",
    ],
    ["saved", { phase: "reply", response: { card: saved } }, "Saved to Job cards"],
  ])("%s shows its step", (_n, over, expected) => {
    render(ui(voice(over as V)));
    expect(title()).toBe(expected);
  });

  it("a tap turn has no Wake word heard step and says Hearing the job at once", () => {
    render(ui(voice({ phase: "listening", handsVia: "tap" })));
    expect(title()).toBe("Hearing the job");
    expect(screen.queryByText("Wake word heard")).toBeNull();
    expect(screen.getByText("Hearing the job", { selector: "li b" })).toBeTruthy();
  });

  it("a tap turn is headed Listening, streams its interim words, and has no Say Stop listening chip", () => {
    const { rerender } = render(
      ui(voice({ phase: "listening", handsVia: "tap", partial: "Mehta ji ke yahan" })),
    );
    expect(screen.getByRole("dialog", { name: "Listening" })).toBeTruthy();
    expect(screen.queryByText("Hands-free", { selector: ".hfm-top span" })).toBeNull();
    expect(screen.queryByText(/Stop listening/)).toBeNull();
    for (const word of ["Mehta", "ji", "ke", "yahan"]) {
      expect(screen.getByText(word, { selector: ".hfm-w" })).toBeTruthy();
    }
    // the final words stay through reading and the read-back
    rerender(ui(voice({ phase: "thinking", handsVia: "tap", heard: "Mehta ji ke yahan geyser" })));
    expect(screen.getByText("geyser", { selector: ".hfm-w" })).toBeTruthy();
    // hands-free on: the hint chip is there
    rerender(
      ui(voice({ phase: "listening", handsVia: "tap", handsFree: { on: true }, partial: "x" })),
    );
    expect(screen.getByText(/Stop listening/)).toBeTruthy();
  });

  it("a wake turn shows Wake word heard briefly, then Hearing the job", () => {
    render(ui(voice({ phase: "listening", handsVia: "wake" })));
    expect(title()).toBe("Yes, I am listening");
    expect(screen.getByText("Wake word heard").closest("li")?.getAttribute("aria-current")).toBe(
      "step",
    );
    act(() => vi.advanceTimersByTime(1300));
    expect(title()).toBe("Hearing the job");
    expect(
      screen
        .getByText("Hearing the job", { selector: "li b" })
        .closest("li")
        ?.getAttribute("aria-current"),
    ).toBe("step");
  });

  it("streams the heard words one by one with a caret, and announces only the final line", () => {
    const { rerender, container } = render(
      ui(voice({ phase: "listening", partial: "Mehta ji ke" })),
    );
    expect(container.querySelectorAll(".hfm-w")).toHaveLength(3);
    expect(container.querySelector(".hfm-caret")).toBeTruthy();
    const live = () => container.querySelector(".hfm-sr")?.textContent;
    expect(live()).toBe("");
    rerender(ui(voice({ phase: "listening", partial: "Mehta ji ke yahan geyser" })));
    expect(container.querySelectorAll(".hfm-w")).toHaveLength(5);
    expect(live()).toBe("");
    rerender(ui(voice({ phase: "thinking", partial: "", heard: "Mehta ji ke yahan geyser" })));
    expect(container.querySelector(".hfm-caret")).toBeNull();
    expect(live()).toBe("Mehta ji ke yahan geyser");
  });

  it("the amount counts up to its value, and shows it at once for reduced motion", () => {
    const held = {
      phase: "held",
      held: { line: "x", secondsLeft: 4, status: "waiting", response: { card: saved } },
    };
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: false, media: q })) as typeof window.matchMedia;
    const first = render(ui(voice(held)));
    expect(screen.queryByText("₹1,200")).toBeNull();
    act(() => vi.advanceTimersByTime(600));
    expect(screen.getByText("₹1,200")).toBeTruthy();
    first.unmount();
    window.matchMedia = ((q: string) => ({ matches: true, media: q })) as typeof window.matchMedia;
    render(ui(voice(held)));
    expect(screen.getByText("₹1,200")).toBeTruthy();
    window.matchMedia = original;
  });

  it("the read-back fills the grid and its buttons act", () => {
    const v = voice({
      phase: "held",
      held: {
        line: "Mehta ji, 1200",
        secondsLeft: 4,
        status: "waiting",
        response: { card: saved },
      },
    });
    render(ui(v));
    expect(screen.getByText("Mehta ji")).toBeTruthy();
    expect(screen.getByText("₹1,200")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    expect(v.saveHeld).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(v.cancelHeld).toHaveBeenCalled();
  });

  it("Esc and the close icon cancel", () => {
    const v = voice();
    render(ui(v));
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(v.cancel).toHaveBeenCalledTimes(2);
  });

  it("Esc and the close icon drop a waiting read-back instead of saving it", () => {
    const v = voice({ held: { status: "waiting", secondsLeft: 8, response: null, line: "x" } });
    render(ui(v));
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(v.cancelHeld).toHaveBeenCalledTimes(2);
    expect(v.cancel).not.toHaveBeenCalled();
  });

  it("Shift+Tab from the card itself goes to the last button, not out of the card", () => {
    render(ui(voice()));
    expect(document.activeElement).toBe(screen.getByRole("dialog"));
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    const buttons = screen.getByRole("dialog").querySelectorAll("button:not([disabled])");
    expect(document.activeElement).toBe(buttons[buttons.length - 1]);
  });

  it("closes 2.4 s after the save, then the Undo bar calls undo and goes after 5 s", () => {
    const v = voice({ phase: "reply", response: { card: saved } });
    const { rerender } = render(ui(v));
    act(() => vi.advanceTimersByTime(2400));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("Saved.");
    // the provider's own timer ends the turn later; the bar outlives it
    rerender(ui({ ...v, handsTurn: false, phase: "idle", response: null }));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(v.undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("the Undo bar goes by itself after 5 s", () => {
    render(ui(voice({ phase: "reply", response: { card: saved } })));
    act(() => vi.advanceTimersByTime(2400));
    expect(screen.getByRole("status")).toBeTruthy();
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("mic not open yet and nothing for 8 s: counts down, then cancels", () => {
    const v = voice();
    render(ui(v));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByText(/Closing quietly in 3 s/)).toBeTruthy();
    act(() => vi.advanceTimersByTime(3000));
    expect(v.cancel).toHaveBeenCalledTimes(1);
  });

  it("no countdown while the mic listens: the engine ends a silent turn", () => {
    const v = voice({ phase: "listening" });
    render(ui(v));
    act(() => vi.advanceTimersByTime(20000));
    expect(screen.queryByText(/Closing quietly/)).toBeNull();
    expect(v.cancel).not.toHaveBeenCalled();
  });

  it("the quiet line sits in the header row, so it never changes the card's height", () => {
    render(ui(voice()));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByText(/Closing quietly/).closest(".hfm-top")).toBeTruthy();
  });

  describe("working line", () => {
    const hint = () => document.querySelector(".hfm-hint")?.textContent ?? "";

    it("moves on while the reply is awaited, and ends with the read-back", () => {
      const { rerender } = render(ui(voice({ phase: "thinking", heard: "Mehta ji 1200" })));
      expect(hint()).toBe("Understanding");
      act(() => vi.advanceTimersByTime(1900));
      expect(hint()).toBe("Checking the amount");
      act(() => vi.advanceTimersByTime(1800));
      expect(hint()).toBe("Filling in the details");
      act(() => vi.advanceTimersByTime(10000));
      expect(hint()).toBe("Filling in the details"); // the last one stays
      rerender(
        ui(
          voice({
            phase: "held",
            held: {
              line: "Mehta ji, 1200",
              secondsLeft: 4,
              status: "waiting",
              response: { card: saved },
            },
          }),
        ),
      );
      expect(document.querySelector(".hfm-working")).toBeNull();
    });

    it("shows once the words stop while listening, and goes when they come again", () => {
      const { rerender } = render(ui(voice({ phase: "listening", partial: "Mehta ji" })));
      expect(document.querySelector(".hfm-working")).toBeNull();
      act(() => vi.advanceTimersByTime(1100));
      expect(hint()).toBe("Understanding");
      rerender(ui(voice({ phase: "listening", partial: "Mehta ji 1200" })));
      expect(document.querySelector(".hfm-working")).toBeNull();
    });

    it("ends on an error and on cancel", () => {
      const { rerender } = render(ui(voice({ phase: "thinking" })));
      expect(document.querySelector(".hfm-working")).not.toBeNull();
      rerender(ui(voice({ phase: "error", localError: "network" })));
      expect(document.querySelector(".hfm-working")).toBeNull();
      rerender(ui(voice({ phase: "thinking" })));
      expect(document.querySelector(".hfm-working")).not.toBeNull();
      rerender(ui(voice({ phase: "idle", handsTurn: false })));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.querySelector(".hfm-working")).toBeNull();
    });
  });

  describe("the read-back", () => {
    const heldView = (over: V = {}) =>
      voice({
        phase: "held",
        held: {
          line: "Mehta ji, 1200",
          secondsLeft: 4,
          status: "waiting",
          response: { card: saved },
          ...over,
        },
      });

    it("draws the status line and a Play button marked as a speech control", () => {
      const retry = vi.fn();
      const v = heldView();
      v.readback = { state: "blocked", reason: "not-allowed", line: "x", retry };
      render(ui(v));
      expect(screen.getByRole("dialog").getAttribute("data-readback-state")).toBe("blocked");
      expect(screen.getByRole("status").textContent).toContain("Tap to hear");
      const button = screen.getByRole("button", { name: "Play" });
      expect(button.hasAttribute("data-speech-control")).toBe(true);
      expect(button.hasAttribute("data-readback-retry")).toBe(true);
      fireEvent.click(button);
      expect(retry).toHaveBeenCalledTimes(1);
    });

    it("draws nothing extra while the voice is fine", () => {
      const v = heldView();
      v.readback = { state: "playing", reason: null, line: "x", retry: vi.fn() };
      render(ui(v));
      expect(screen.queryByRole("status")).toBeNull();
    });

    it("on the saved step too", () => {
      const v = voice({ phase: "reply", response: { card: saved } });
      v.readback = { state: "failed", reason: "error", line: "x", retry: vi.fn() };
      render(ui(v));
      expect(screen.getByRole("status").textContent).toContain(
        "Could not read it aloud. Try again",
      );
    });

    it("asks for a check instead of counting down, and keeps Save and Cancel", () => {
      render(ui(heldView({ review: { required: true, reasons: [] } })));
      expect(screen.getByText("Please check, then tap Save")).toBeTruthy();
      expect(screen.getByRole("button", { name: /Save/ })).toBeTruthy();
      expect(screen.getByRole("button", { name: /Cancel/ })).toBeTruthy();
    });

    it("the saved card stays while the line waits for a tap", () => {
      const v = voice({ phase: "reply", response: { card: saved } });
      v.readback = { state: "blocked", reason: "not-allowed", line: "x", retry: vi.fn() };
      render(ui(v));
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(screen.getByRole("dialog")).toBeTruthy();
    });
  });
  describe("listening: discard by default, Done sends", () => {
    const listening = (over: V = {}) =>
      voice({
        phase: "listening",
        handsVia: "tap",
        stopListening: vi.fn(),
        micEngine: "recorder",
        liveWords: "off",
        ...over,
      });

    it("has a Done button that sends and takes focus", () => {
      const v = listening();
      render(ui(v));
      const done = screen.getByRole("button", { name: "Done" });
      expect(done.hasAttribute("data-voice-done")).toBe(true);
      expect(document.activeElement).toBe(done);
      fireEvent.click(done);
      expect(v.stopListening).toHaveBeenCalledTimes(1);
      expect(v.cancel).not.toHaveBeenCalled();
    });

    it("a tap on the scrim throws the turn away and never sends", () => {
      const v = listening();
      const { container } = render(ui(v));
      fireEvent.click(container.ownerDocument.querySelector(".hfm-scrim") as Element);
      expect(v.cancel).toHaveBeenCalledTimes(1);
      expect(v.stopListening).not.toHaveBeenCalled();
    });

    it("a tap on the scrim does nothing while the read-back waits", () => {
      const v = voice({ phase: "thinking", handsVia: "tap" });
      const { container } = render(ui(v));
      fireEvent.click(container.ownerDocument.querySelector(".hfm-scrim") as Element);
      expect(v.cancel).not.toHaveBeenCalled();
    });

    it("Escape, the X and the browser's Back all discard", () => {
      const v = listening();
      render(ui(v));
      fireEvent.keyDown(document, { key: "Escape" });
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
      act(() => {
        window.dispatchEvent(new PopStateEvent("popstate"));
      });
      expect(v.cancel).toHaveBeenCalledTimes(3);
      expect(v.stopListening).not.toHaveBeenCalled();
    });

    it("says Recording when no words can show, and labels live words when they are on", () => {
      const { rerender, container } = render(ui(listening()));
      expect(screen.getByText("Recording. Words appear when you stop.")).toBeTruthy();
      expect(
        container.ownerDocument.querySelector("[data-live-words]")?.getAttribute("data-live-words"),
      ).toBe("off");
      rerender(ui(listening({ liveWords: "live", partial: "Mehta ji" })));
      expect(screen.queryByText("Recording. Words appear when you stop.")).toBeNull();
      expect(screen.getByText("Live words on")).toBeTruthy();
      expect(screen.getByRole("dialog").getAttribute("data-live-words")).toBe("live");
    });

    it("once the server has answered, the Heard line is its transcript, not the preview", () => {
      render(
        ui(
          voice({
            phase: "held",
            handsVia: "tap",
            heard: "Mehta",
            response: { card: saved, heard: { text: "Sharma ji ka pankha badla" } },
            held: {
              status: "waiting",
              secondsLeft: 4,
              line: "Sharma ji",
              response: { card: saved, heard: { text: "Sharma ji ka pankha badla" } },
            },
          }),
        ),
      );
      expect(screen.getAllByText("pankha", { selector: ".hfm-w" }).length).toBe(1);
      expect(screen.queryByText("Mehta", { selector: ".hfm-w" })).toBeNull();
    });
  });

  it("the hold countdown is a progressbar with its value, and so is the quiet countdown", () => {
    render(
      ui(
        voice({
          phase: "held",
          held: {
            line: "Mehta ji, 1200",
            secondsLeft: 4,
            fraction: 0.8,
            status: "waiting",
            response: { card: saved },
          },
        }),
      ),
    );
    const bar = screen.getByRole("progressbar");
    expect(bar.getAttribute("aria-valuenow")).toBe("80");
    expect(bar.getAttribute("aria-valuetext")).toContain("4");
    cleanup();
    render(ui(voice()));
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    const quiet = screen.getByRole("progressbar");
    expect(quiet.getAttribute("aria-valuemax")).toBe("8");
    expect(Number(quiet.getAttribute("aria-valuenow"))).toBeLessThanOrEqual(2);
  });

  it("focus goes to Done while it listens", () => {
    render(ui(voice({ phase: "listening", handsVia: "tap", stopListening: vi.fn() })));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Done" }));
  });
});
