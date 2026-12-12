import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/layouts/useIsWide.js", async (original) => ({
  ...(await original()),
  useIsWide: () => true,
}));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({
    status: "in",
    me: { user: { id: 3, name: "Raju" }, shop: { kind: "team" } },
  }),
}));

import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { STRINGS } from "@/strings/index.js";
import { CHOICE, CLAMP, resetVoiceModal } from "./VoiceModal.tsx";
import VoicePanel from "./VoicePanel.jsx";

const tree = (name, value, lang = "en") => (
  <LanguageProvider initial={lang}>
    <MemoryRouter>
      <StaticVoice name={name} value={value}>
        <VoicePanel />
      </StaticVoice>
    </MemoryRouter>
  </LanguageProvider>
);
const show = (name = "idle", value, lang) => render(tree(name, value, lang));
const dialog = () => screen.queryByRole("dialog");
const loop = (extra) => ({
  dismiss: vi.fn(),
  cancel: vi.fn(),
  cancelHeld: vi.fn(),
  startListening: vi.fn(() => Promise.resolve()),
  stopListening: vi.fn(),
  submitText: vi.fn(() => Promise.resolve({ ok: true })),
  choose: vi.fn(),
  ...extra,
});

beforeEach(() => {
  resetVoiceModal();
  vi.useRealTimers();
});
afterEach(() => {
  cleanup();
  resetVoiceModal();
});

describe("the panel at rest", () => {
  it("shows the mic, the example chip and the hints, and no heard or reply card", () => {
    show("idle");
    expect(dialog()).toBeNull();
    const region = screen.getByRole("region", { name: "Voice" });
    expect(region.querySelector("[data-voice-mic]")).not.toBeNull();
    expect(
      region.querySelector('[data-part="heard-box"], [data-reply], [data-panel-body]'),
    ).toBeNull();
  });

  it("keeps the panel free of every step, whatever the loop is doing", () => {
    for (const name of [
      "listening18",
      "thinking",
      "held",
      "which_job",
      "not_understood",
      "saved-shop",
    ]) {
      cleanup();
      resetVoiceModal();
      show(name, loop());
      const region = screen.getByRole("region", { name: "Voice", hidden: true });
      expect(
        region.querySelector('[data-part="heard-box"], [data-reply], [data-panel-body]'),
        name,
      ).toBeNull();
      expect(document.querySelector("[data-voice-modal]"), name).not.toBeNull();
    }
  });
});

describe("the modal steps", () => {
  it("opens as soon as listening starts, with the live words", () => {
    show("listening18", loop({ partial: "Sharma ji ki Swift" }));
    const box = dialog();
    expect(box).not.toBeNull();
    expect(box.getAttribute("aria-modal")).toBe("true");
    expect(document.querySelector("[data-voice-modal]").getAttribute("data-stage")).toBe(
      "listening",
    );
    expect(screen.getByRole("log").textContent).toContain("Sharma");
  });

  it("a follow-up listen is worded for its situation and the modal stays open", () => {
    const view = show("listening18", loop({ follow: "correct" }));
    const first = document.querySelector("[data-voice-modal]");
    expect(first.textContent).toContain("Listening: say your correction");
    view.rerender(tree("listening18", loop({ follow: "answer" })));
    expect(document.querySelector("[data-voice-modal]")).toBe(first);
    expect(first.textContent).toContain("Listening: say haan or nahi");
    view.rerender(tree("listening18", loop({ follow: "again" })));
    expect(first.textContent).toContain("Listening: say it again");
    expect(dialog()).not.toBeNull();
  });

  it("goes on to understanding and the read-back in the same modal", () => {
    const view = show("listening18", loop());
    const first = document.querySelector("[data-voice-modal]");
    view.rerender(tree("thinking", loop({ heard: "Sharma ji ki Swift" })));
    expect(document.querySelector("[data-voice-modal]")).toBe(first);
    expect(first.getAttribute("data-stage")).toBe("understanding");
    view.rerender(tree("held", loop()));
    expect(document.querySelector("[data-voice-modal]")).toBe(first);
    expect(document.querySelector('[data-part="heard-box"]')).not.toBeNull();
    expect(document.querySelector('[data-part="readback"]')).not.toBeNull();
  });

  it("asks a question with choices that wrap and never overflow; picking one continues", () => {
    const voice = loop();
    show("which_job", voice);
    const choices = document.querySelectorAll("[data-choice]");
    expect(choices.length).toBeGreaterThan(1);
    for (const choice of choices) {
      expect(choice.style.minWidth).toBe("0px");
      expect(choice.style.minHeight).toBe("48px");
      expect(choice.style.width).toBe("100%");
      const text = choice.firstElementChild;
      expect(text.style.overflowWrap).toBe("anywhere");
      expect(text.style.overflow).toBe("hidden");
      expect(text.style.textOverflow).toBe("ellipsis");
      expect(text.style.webkitLineClamp || text.style.getPropertyValue("-webkit-line-clamp")).toBe(
        "2",
      );
    }
    expect(CHOICE.minWidth).toBe(0);
    expect(CLAMP.overflowWrap).toBe("anywhere");
    // The body scrolls inside the card; the card has a max height in dvh, never vh.
    const card = document.querySelector("[data-voice-modal]");
    expect(card.style.maxHeight).toBe("calc(100dvh - 32px)");
    expect(card.style.width).toMatch(/520px.*100vw/);
    fireEvent.click(choices[0]);
    expect(voice.choose).toHaveBeenCalledTimes(1);
  });

  it("asks a yes or no question with full-width buttons", () => {
    const voice = loop();
    show("new_job_q", voice);
    const yes = within(dialog()).getByRole("button", { name: "Yes" });
    expect(yes.style.width).toBe("100%");
    expect(yes.style.minHeight).toBe("48px");
    fireEvent.click(yes);
    expect(voice.choose).toHaveBeenCalledTimes(1);
  });
});

describe("when it does not understand", () => {
  for (const name of ["not_understood", "not_heard", "network", "held-gave_up"]) {
    it(`says so in the modal for ${name}, with Speak again, Type instead and Close`, () => {
      show(name, loop());
      const box = dialog();
      expect(box).not.toBeNull();
      expect(within(box).getByRole("button", { name: "Speak again" })).toBeTruthy();
      expect(within(box).getByRole("button", { name: "Type instead" })).toBeTruthy();
      expect(within(box).getAllByRole("button", { name: "Close" }).length).toBeGreaterThan(0);
    });
  }

  it('says "I did not catch that" in plain words', () => {
    show("not_understood", loop());
    expect(within(dialog()).getByText("I did not catch that")).toBeTruthy();
  });

  it("Speak again restarts listening from the same modal", () => {
    const voice = loop();
    show("not_understood", voice);
    fireEvent.click(screen.getByRole("button", { name: "Speak again" }));
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    expect(voice.startListening).toHaveBeenCalledTimes(1);
    // The modal does not blink out while the mic opens.
    expect(dialog()).not.toBeNull();
  });

  it("Type instead shows a field that sends the sentence", () => {
    const voice = loop();
    show("not_understood", voice);
    fireEvent.click(screen.getByRole("button", { name: "Type instead" }));
    const field = screen.getByRole("textbox", { name: "Your sentence" });
    fireEvent.change(field, { target: { value: " brake pad 500 " } });
    fireEvent.submit(field.closest("form"));
    expect(voice.submitText).toHaveBeenCalledWith("brake pad 500");
  });

  it("an empty transcript or a stop that ends the turn with nothing says so too", () => {
    const view = show("listening18", loop());
    view.rerender(tree("idle", loop()));
    const box = dialog();
    expect(box).not.toBeNull();
    expect(within(box).getByText("I did not catch that")).toBeTruthy();
    expect(within(box).getByRole("button", { name: "Speak again" })).toBeTruthy();
  });

  it("a blocked microphone says so and offers the same buttons", () => {
    const voice = loop({ micBlocked: false });
    const view = show("idle", voice);
    view.rerender(tree("idle", { ...voice, micBlocked: true, micAvailable: true }));
    const box = dialog();
    expect(box).not.toBeNull();
    expect(within(box).getByText("The microphone is blocked")).toBeTruthy();
    expect(within(box).getByRole("button", { name: "Speak again" })).toBeTruthy();
  });
});

describe("closing", () => {
  const tap = () => {
    const scrim = document.querySelector('[data-part="scrim"]');
    fireEvent.pointerDown(scrim, { button: 0, pointerType: "mouse" });
    fireEvent.mouseDown(scrim);
    fireEvent.pointerUp(scrim);
    fireEvent.mouseUp(scrim);
    fireEvent.click(scrim);
  };

  it("Escape cancels listening", () => {
    const voice = loop();
    show("listening18", voice);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(voice.cancel).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
  });

  it("Escape closes a question and an error", () => {
    for (const name of ["which_job", "not_understood"]) {
      cleanup();
      const voice = loop();
      show(name, voice);
      fireEvent.keyDown(document.body, { key: "Escape" });
      expect(voice.dismiss, name).toHaveBeenCalledTimes(1);
      expect(dialog(), name).toBeNull();
    }
  });

  it("the Close button closes", () => {
    const voice = loop();
    show("not_understood", voice);
    fireEvent.click(within(dialog()).getAllByRole("button", { name: "Close" }).pop());
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
  });

  it("a tap on the scrim closes only while idle", async () => {
    const busy = loop();
    show("listening18", busy);
    await new Promise((resolve) => setTimeout(resolve, 20));
    tap();
    expect(busy.cancel).not.toHaveBeenCalled();
    expect(dialog()).not.toBeNull();
    cleanup();
    resetVoiceModal();
    const idle = loop();
    show("which_job", idle);
    await new Promise((resolve) => setTimeout(resolve, 20));
    tap();
    expect(idle.dismiss).toHaveBeenCalledTimes(1);
  });

  it("a save closes it by itself after the tick", () => {
    vi.useFakeTimers();
    const voice = loop();
    show("saved-shop", voice);
    expect(document.querySelector('[data-part="tick"]')).not.toBeNull();
    expect(voice.dismiss).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
  });
});

describe("it never closes on its own", () => {
  it("stays open for 60 s through silence, a question, an error and re-renders", () => {
    vi.useFakeTimers();
    const view = show("listening18", loop());
    const steps = ["listening18", "idle", "which_job", "network", "not_understood", "not_heard"];
    for (const name of steps) {
      view.rerender(tree(name, loop()));
      act(() => {
        vi.advanceTimersByTime(10_000);
      });
      expect(dialog(), name).not.toBeNull();
      view.rerender(tree(name, loop()));
      expect(dialog(), `${name} again`).not.toBeNull();
    }
  });

  it("a turn that ends in nothing keeps the modal until the person closes it", () => {
    vi.useFakeTimers();
    const voice = loop();
    const view = show("thinking", voice);
    view.rerender(tree("idle", voice));
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(dialog()).not.toBeNull();
    expect(voice.dismiss).not.toHaveBeenCalled();
    expect(voice.cancel).not.toHaveBeenCalled();
  });

  it("a panel that re-mounts mid-turn keeps the modal", () => {
    const view = show("which_job", loop());
    view.unmount();
    show("which_job", loop());
    expect(dialog()).not.toBeNull();
  });
});

describe("strings", () => {
  const keys = Object.keys(STRINGS.en).filter((key) => key.startsWith("rdw."));
  it("exist in every language", () => {
    expect(keys.length).toBeGreaterThan(8);
    for (const lang of ["hi", "kn", "bn", "ta"]) {
      for (const key of keys) expect(STRINGS[lang][key], `${lang} ${key}`).toBeTruthy();
    }
  });
});
