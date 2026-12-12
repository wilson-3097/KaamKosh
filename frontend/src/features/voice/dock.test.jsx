import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const flag = vi.hoisted(() => ({ web: true }));
vi.mock("@/layouts/useIsWide.js", async (original) => ({
  ...(await original()),
  useIsWide: () => flag.web,
}));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({
    status: "in",
    me: { user: { id: 3, name: "Raju" }, shop: { kind: "team" } },
  }),
}));

import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import RepliesGallery from "./mobile/RepliesGallery.jsx";
import Dock from "./mobile/VoiceDock.jsx";
import { focusComposer } from "./web/composerFocus.js";
import StatesGallery from "./web/StatesGallery.jsx";
import VoicePanel from "./web/VoicePanel.jsx";

// The dock's mic is the r3 VoiceBar: it listens on pointer events; a short press is a tap.
const tap = (el) => {
  fireEvent.pointerDown(el);
  fireEvent.pointerUp(el);
};

function show(ui, { name = "idle", value, lang = "en" } = {}) {
  return render(
    <LanguageProvider initial={lang}>
      <MemoryRouter initialEntries={["/jobs"]}>
        <StaticVoice name={name} value={value}>
          {ui}
        </StaticVoice>
      </MemoryRouter>
    </LanguageProvider>,
  );
}

const box = () => screen.getByRole("textbox", { name: /sentence/i });
// With a mic the panel has no text box until the person asks to type.
const reveal = () =>
  act(() => {
    focusComposer();
  });
const press = (target, init) => fireEvent.keyDown(target, init);
const SPACE = { key: " ", code: "Space" };

afterEach(cleanup);

beforeEach(() => {
  flag.web = true;
  vi.clearAllMocks();
});

describe("VoiceDock", () => {
  it("rests with Type and Speak", () => {
    const { container, rerender } = show(<Dock />);
    expect(screen.getByRole("button", { name: "Type" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
    expect(screen.getByText("Say: whose job, what you did, how much")).toBeTruthy();
    expect(container.querySelector('[data-dock="voice"]')).not.toBeNull();
    rerender(
      <LanguageProvider initial="en">
        <MemoryRouter>
          <StaticVoice name="idle">
            <Dock hint="Speak here, no name needed" />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>,
    );
    expect(screen.getByText("Speak here, no name needed")).toBeTruthy();
    expect(screen.queryByText("Say: whose job, what you did, how much")).toBeNull();
  });

  it("tells the loop its context and attaches", () => {
    const detach = vi.fn();
    const voice = { setContext: vi.fn(), attachDock: vi.fn(() => detach) };
    const view = show(<Dock screen="job" jobId="37" />, { value: voice });
    expect(voice.setContext).toHaveBeenCalledWith({ screen: "job", jobId: 37 });
    expect(voice.attachDock).toHaveBeenCalledTimes(1);
    expect(detach).not.toHaveBeenCalled();
    view.unmount();
    expect(detach).toHaveBeenCalledTimes(1);
    // leaving the job clears the context
    expect(voice.setContext).toHaveBeenLastCalledWith({ screen: "jobs", jobId: null });
    for (const jobId of ["abc", null]) {
      const loop = { setContext: vi.fn(), attachDock: vi.fn(() => () => {}) };
      show(<Dock screen="job" jobId={jobId} />, { value: loop });
      expect(loop.setContext).toHaveBeenCalledWith({ screen: "job", jobId: null });
    }
  });

  it("Type and Speak call the loop", () => {
    const voice = { openTyping: vi.fn(), startListening: vi.fn() };
    show(<Dock />, { value: voice });
    fireEvent.click(screen.getByRole("button", { name: "Type" }));
    expect(voice.openTyping).toHaveBeenCalledTimes(1);
    tap(screen.getByRole("button", { name: "Speak" }));
    expect(voice.startListening).toHaveBeenCalledTimes(1);
  });

  it("draws the text box when the person chose to type", () => {
    const { container } = show(<Dock />, { name: "type" });
    const field = screen.getByRole("textbox", { name: "Type one sentence" });
    expect(field.getAttribute("placeholder")).toBe("Whose job, what you did, how much");
    expect(document.activeElement).toBe(field);
    expect(screen.getByRole("button", { name: "Speak instead" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Send" })).toBeTruthy();
    expect(screen.queryByText(/Mic won’t work here/)).toBeNull();
    expect(container.querySelector('[data-dock="type"]')).not.toBeNull();
  });

  it("sends on Enter and on Send, trimmed, and clears the box once the sentence is taken", async () => {
    const voice = { submitText: vi.fn(() => Promise.resolve({ ok: true })) };
    show(<Dock />, { name: "type", value: voice });
    fireEvent.change(box(), { target: { value: "  sharma ji 300  " } });
    press(box(), { key: "Enter" });
    expect(voice.submitText).toHaveBeenCalledWith("sharma ji 300");
    // kept while the request is on its way
    expect(box().value).toBe("  sharma ji 300  ");
    await act(async () => {});
    expect(box().value).toBe("");
    fireEvent.change(box(), { target: { value: " brake pad " } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(voice.submitText).toHaveBeenLastCalledWith("brake pad");
    await act(async () => {});
    expect(box().value).toBe("");
  });

  it("keeps the sentence in the box when the server did not take it", async () => {
    const voice = { submitText: vi.fn(() => Promise.resolve({ ok: false, error: "network" })) };
    show(<Dock />, { name: "type", value: voice });
    fireEvent.change(box(), { target: { value: "sharma ji 300" } });
    press(box(), { key: "Enter" });
    await act(async () => {});
    expect(box().value).toBe("sharma ji 300");
  });

  it("puts a sentence the loop gives back (draft) into the box, with the keyboard on it", () => {
    const voice = { draft: { text: "kitna baaki hai", seq: 1 } };
    show(<Dock />, { name: "type", value: voice });
    expect(box().value).toBe("kitna baaki hai");
    expect(document.activeElement).toBe(box());
  });

  it("keeps Shift+Enter and composing Enter for the box", () => {
    const voice = { submitText: vi.fn() };
    show(<Dock />, { name: "type", value: voice });
    fireEvent.change(box(), { target: { value: "hello" } });
    press(box(), { key: "Enter", shiftKey: true });
    press(box(), { key: "Enter", isComposing: true });
    expect(voice.submitText).not.toHaveBeenCalled();
    expect(box().value).toBe("hello");
  });

  it("never sends an empty box and puts the keyboard back", () => {
    const voice = { submitText: vi.fn() };
    show(<Dock />, { name: "type", value: voice });
    press(box(), { key: "Enter" });
    expect(voice.submitText).not.toHaveBeenCalled();
    screen.getByRole("button", { name: "Send" }).focus();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(voice.submitText).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(box());
  });

  it("goes back to the dock when focus leaves the empty box", () => {
    const voice = { closeTyping: vi.fn() };
    show(<Dock />, { name: "type", value: voice });
    fireEvent.blur(box(), { relatedTarget: null });
    expect(voice.closeTyping).toHaveBeenCalledTimes(1);
    voice.closeTyping.mockClear();
    fireEvent.change(box(), { target: { value: "x" } });
    fireEvent.blur(box(), { relatedTarget: null });
    expect(voice.closeTyping).not.toHaveBeenCalled();
    fireEvent.change(box(), { target: { value: "" } });
    fireEvent.blur(box(), { relatedTarget: screen.getByRole("button", { name: "Send" }) });
    expect(voice.closeTyping).not.toHaveBeenCalled();
  });

  it("Speak instead closes the box then listens", () => {
    const voice = { closeTyping: vi.fn(), startListening: vi.fn() };
    show(<Dock />, { name: "type", value: voice });
    fireEvent.click(screen.getByRole("button", { name: "Speak instead" }));
    expect(voice.closeTyping.mock.invocationCallOrder[0]).toBeLessThan(
      voice.startListening.mock.invocationCallOrder[0],
    );
  });

  it("is busy while the answer is awaited", () => {
    const voice = { phase: "thinking", submitText: vi.fn() };
    show(<Dock />, { name: "nomic", value: voice });
    const send = screen.getByRole("button", { name: "Send" });
    expect(send.getAttribute("aria-busy")).toBe("true");
    fireEvent.change(box(), { target: { value: "hello" } });
    press(box(), { key: "Enter" });
    fireEvent.click(send);
    expect(voice.submitText).not.toHaveBeenCalled();
  });

  it("draws the no-mic dock", () => {
    const voice = { closeTyping: vi.fn() };
    show(<Dock />, { name: "nomic", value: voice });
    expect(screen.getByText("Mic won’t work here, please type.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Speak instead" })).toBeNull();
    expect(document.activeElement).not.toBe(box());
    fireEvent.blur(box(), { relatedTarget: null });
    expect(voice.closeTyping).not.toHaveBeenCalled();
  });

  it("draws the same dock when the browser blocks the mic", () => {
    show(<Dock />, {
      name: "idle",
      value: { micAvailable: true, micBlocked: true, inputMode: "text" },
    });
    expect(screen.getByText("Mic won’t work here, please type.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Speak instead" })).toBeNull();
  });

  it("draws the voice note first, right above the controls, in the resting dock and in the text dock", () => {
    for (const value of [undefined, { inputMode: "text" }]) {
      const { container, unmount } = show(<Dock />, { name: "saved-shop", value });
      const note = container.querySelector("[data-voice-note]");
      expect(note).not.toBeNull();
      expect(container.firstElementChild).toBe(note);
      expect(container.querySelector("[data-dock]").previousElementSibling).toBe(note);
      unmount();
    }
    const { container } = show(<Dock />);
    expect(container.querySelector("[data-voice-note]")).toBeNull();
  });

  it("speaks Hindi", () => {
    const view = show(<Dock />, { lang: "hi" });
    expect(screen.getByRole("button", { name: "लिखें" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "बोलिए" })).toBeTruthy();
    expect(screen.getByText("बोलिए: किसका काम, क्या किया, कितने पैसे")).toBeTruthy();
    view.unmount();
    show(<Dock />, { name: "nomic", lang: "hi" });
    expect(screen.getByText("Mic यहाँ नहीं चलेगा, लिखिए।")).toBeTruthy();
    expect(screen.getByText("एक वाक्य लिखें")).toBeTruthy();
    expect(screen.getByRole("button", { name: "भेजें" })).toBeTruthy();
  });
});

describe("VoicePanel", () => {
  it("draws the ready panel", () => {
    show(<VoicePanel />);
    expect(screen.getByRole("region", { name: "Voice" })).toBeTruthy();
    expect(screen.getByText("Speak or type")).toBeTruthy();
    expect(screen.queryByText("Silent here")).toBeNull();
    expect(screen.queryByRole("switch", { name: "Read out loud" })).toBeNull();
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
    // with a mic there is no text box and no "whose job" line
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText(/whose job/)).toBeNull();
    for (const word of ["Space", "speak", "Ctrl Z", "undo"]) {
      expect(screen.getByText(word)).toBeTruthy();
    }
  });

  it("names the job on a job page", () => {
    show(<VoicePanel context="Job 141 · Sharma ji · Swift" />);
    expect(screen.getByText("Job 141 · Sharma ji · Swift")).toBeTruthy();
    expect(screen.getByText("Updates go to this job only")).toBeTruthy();
  });

  it("is text only without a mic", () => {
    show(<VoicePanel />, { name: "nomic" });
    expect(screen.getByText("Mic won’t work here, please type.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Speak" })).toBeNull();
    for (const word of ["Space", "speak", "Ctrl Z"]) expect(screen.queryByText(word)).toBeNull();
    expect(box()).toBeTruthy();
  });

  it("asks for a count on the manager's home", () => {
    show(<VoicePanel screen="home" />);
    reveal();
    expect(box().getAttribute("placeholder")).toBe("Ask a count, or say “Sab theek hai”");
  });

  it("tells the loop its context and attaches", () => {
    const detach = vi.fn();
    const voice = { setContext: vi.fn(), attachDock: vi.fn(() => detach) };
    const view = show(<VoicePanel screen="job" jobId="37" />, { value: voice });
    expect(voice.setContext).toHaveBeenCalledWith({ screen: "job", jobId: 37 });
    expect(voice.attachDock).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(detach).toHaveBeenCalledTimes(1);
    // leaving the job clears the context
    expect(voice.setContext).toHaveBeenLastCalledWith({ screen: "jobs", jobId: null });
    const loop = { setContext: vi.fn(), attachDock: vi.fn(() => () => {}) };
    show(<VoicePanel screen="job" jobId="abc" />, { value: loop });
    expect(loop.setContext).toHaveBeenCalledWith({ screen: "job", jobId: null });
  });

  it("sends what is typed and clears the box once it is taken", async () => {
    const voice = { submitText: vi.fn(() => Promise.resolve({ ok: true })) };
    show(<VoicePanel />, { value: voice });
    reveal();
    fireEvent.change(box(), { target: { value: " brake pad 1500 " } });
    press(box(), { key: "Enter" });
    expect(voice.submitText).toHaveBeenCalledWith("brake pad 1500");
    expect(box().value).toBe(" brake pad 1500 ");
    await act(async () => {});
    expect(box().value).toBe("");
    press(box(), { key: "Enter" });
    expect(voice.submitText).toHaveBeenCalledTimes(1);
  });

  it("keeps the typed sentence in the box when the server did not take it", async () => {
    const voice = { submitText: vi.fn(() => Promise.resolve({ ok: false, error: "slow_down" })) };
    show(<VoicePanel />, { value: voice });
    reveal();
    fireEvent.change(box(), { target: { value: "brake pad 1500" } });
    press(box(), { key: "Enter" });
    await act(async () => {});
    expect(box().value).toBe("brake pad 1500");
  });

  it("puts a sentence the loop gives back (draft) into the box and focuses it", () => {
    const voice = { draft: { text: "brake pad 1500", seq: 2 } };
    show(<VoicePanel />, { value: voice });
    expect(box().value).toBe("brake pad 1500");
    expect(document.activeElement).toBe(box());
  });

  it("still sends while a reply is on show", () => {
    const voice = { submitText: vi.fn() };
    show(<VoicePanel modal={false} />, { name: "saved-shop", value: voice });
    reveal();
    fireEvent.change(box(), { target: { value: "next one" } });
    press(box(), { key: "Enter" });
    expect(voice.submitText).toHaveBeenCalledWith("next one");
  });

  describe("Space", () => {
    const run = (name, init = {}, { target = document.body, value } = {}) => {
      cleanup();
      const voice = { startListening: vi.fn(), stopListening: vi.fn(), ...value };
      show(<VoicePanel />, { name, value: voice });
      if (target === "box") reveal();
      press(target === "box" ? box() : target, { ...SPACE, ...init });
      return voice;
    };

    it("starts and stops", () => {
      expect(run("idle").startListening).toHaveBeenCalledTimes(1);
      const stopping = run("listening18");
      expect(stopping.stopListening).toHaveBeenCalledTimes(1);
      expect(stopping.startListening).not.toHaveBeenCalled();
      const waiting = run("thinking");
      expect(waiting.startListening).not.toHaveBeenCalled();
      expect(waiting.stopListening).not.toHaveBeenCalled();
      // A reply is the modal's: the dialog owns the keys, Space does not start a second turn under it.
      expect(run("saved-shop").startListening).not.toHaveBeenCalled();
    });

    it("leaves the key alone where it has a meaning of its own", () => {
      const none = (voice) => {
        expect(voice.startListening).not.toHaveBeenCalled();
        expect(voice.stopListening).not.toHaveBeenCalled();
      };
      none(run("idle", {}, { target: "box" }));
      const button = document.createElement("button");
      document.body.append(button);
      none(run("idle", {}, { target: button }));
      button.remove();
      for (const init of [
        { ctrlKey: true },
        { metaKey: true },
        { altKey: true },
        { shiftKey: true },
        { repeat: true },
      ]) {
        none(run("idle", init));
      }
      none(run("nomic"));
      const dialog = document.createElement("div");
      dialog.setAttribute("role", "dialog");
      document.body.append(dialog);
      none(run("idle"));
      dialog.remove();
      flag.web = false;
      none(run("idle"));
    });
  });

  it("/ shows the text box and focuses it", async () => {
    const view = show(
      <>
        <input aria-label="other" />
        <VoicePanel />
      </>,
    );
    expect(screen.queryByRole("textbox", { name: /sentence/i })).toBeNull();
    press(document.body, { key: "/" });
    await waitFor(() => expect(document.activeElement).toBe(box()));
    box().blur();
    const other = screen.getByLabelText("other");
    press(other, { key: "/" });
    expect(document.activeElement).not.toBe(box());
    view.unmount();
    show(<VoicePanel />, { name: "listening18" });
    press(document.body, { key: "/" });
    expect(screen.queryByRole("textbox", { hidden: true })).toBeNull();
  });

  it("Escape closes the modal: dismisses a reply, cancels listening, does nothing when idle", () => {
    const run = (name) => {
      cleanup();
      const voice = { dismiss: vi.fn(), stopListening: vi.fn(), cancel: vi.fn() };
      show(<VoicePanel />, { name, value: voice });
      press(document.body, { key: "Escape" });
      return voice;
    };
    expect(run("saved-shop").dismiss).toHaveBeenCalledTimes(1);
    expect(run("idle").dismiss).not.toHaveBeenCalled();
    const listening = run("listening18");
    expect(listening.cancel).toHaveBeenCalledTimes(1);
    expect(listening.dismiss).not.toHaveBeenCalled();
    expect(listening.stopListening).not.toHaveBeenCalled();
  });

  it("draws listening in the modal and keeps the panel idle", () => {
    show(<VoicePanel context="Job 141 · Sharma ji · Swift" />, { name: "listening18" });
    const dialog = screen.getByRole("dialog");
    expect(dialog.querySelector("[data-voice-modal]")).not.toBeNull();
    const region = screen.getByRole("region", { name: "Voice", hidden: true });
    expect(region.querySelector('[data-panel-body], [data-part="listening"]')).toBeNull();
    expect(region.querySelector("[data-voice-mic]")).not.toBeNull();
    expect(screen.getByText("Ctrl Z", { selector: "kbd" })).toBeTruthy();
  });

  it("keeps the mic row under a reply, which is drawn in the modal", () => {
    show(<VoicePanel />, { name: "saved-shop" });
    expect(document.querySelector('[data-voice-modal] [data-reply="saved"]')).not.toBeNull();
    const region = screen.getByRole("region", { name: "Voice", hidden: true });
    expect(region.querySelector("[data-reply]")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("button", { name: "Speak", hidden: true })).toBeTruthy();
  });

  it("lets the mic dialog put the keyboard in the box", async () => {
    const view = show(<VoicePanel />);
    expect(focusComposer()).toBe(true);
    await waitFor(() => expect(document.activeElement).toBe(box()));
    view.unmount();
    expect(focusComposer()).toBe(false);
  });

  it("speaks Hindi", () => {
    show(<VoicePanel />, { lang: "hi" });
    expect(screen.getByText("बोलिए या लिखिए")).toBeTruthy();
    expect(screen.getByRole("region", { name: "आवाज़" })).toBeTruthy();
    expect(screen.getByText("बोलें")).toBeTruthy();
    expect(screen.getByText("हटाएँ")).toBeTruthy();
    expect(screen.getByText("Space")).toBeTruthy();
    expect(screen.getByText("Ctrl Z")).toBeTruthy();
  });
});

describe("galleries", () => {
  it("draws the 20 states of the web board", () => {
    const { container } = show(<StatesGallery />);
    expect(container.querySelectorAll("[data-state]")).toHaveLength(20);
    expect(screen.getAllByRole("region", { name: "Voice" })).toHaveLength(20);
  });

  it("lists every reply", () => {
    const { container } = show(<RepliesGallery />);
    const items = container.querySelectorAll("[data-reply]");
    expect(items).toHaveLength(39);
    for (const item of items) expect(item.getAttribute("data-reply")).not.toBe("");
  });
});
