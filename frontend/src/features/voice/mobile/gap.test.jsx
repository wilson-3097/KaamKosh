// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({
    status: "in",
    me: { user: { id: 3, name: "Raju" }, shop: { kind: "team" } },
  }),
}));

import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import Dock from "./VoiceDock.jsx";
import VoiceOverlay from "./VoiceOverlay.jsx";

afterEach(cleanup);

function show(name, value = {}, ui = <VoiceOverlay />, lang = "en") {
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
const button = (name) => screen.getByRole("button", { name });

describe("the read-back card", () => {
  it("counts down, with the heard words, and its two buttons", () => {
    const voice = { saveHeld: vi.fn(), cancelHeld: vi.fn(), dismiss: vi.fn() };
    show("held", voice);
    expect(screen.getByText("Saving in 4 s")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Saving in 4 s" })).toBeTruthy();
    expect(screen.getByText("Say “haan” to save now, “nahi” to cancel")).toBeTruthy();
    expect(screen.getByText("Heard")).toBeTruthy();
    fireEvent.click(button("Save now"));
    fireEvent.click(button("Cancel"));
    expect(voice.saveHeld).toHaveBeenCalledTimes(1);
    expect(voice.cancelHeld).toHaveBeenCalledTimes(1);
  });

  it("is not closed by a tap beside it, and its buttons stop while it works", () => {
    const voice = { dismiss: vi.fn(), saveHeld: vi.fn() };
    const { container } = show("held-saving", voice);
    expect(screen.getByText("Saving…")).toBeTruthy();
    expect(button("Save now").disabled).toBe(true);
    expect(button("Cancel").disabled).toBe(true);
    fireEvent.click(
      container.querySelector('[class*="scrim"], [data-part="scrim"]') ?? document.body,
    );
    expect(voice.dismiss).not.toHaveBeenCalled();
  });

  it("says Cancelling while a cancel is on its way", () => {
    show("held-cancelling");
    expect(screen.getByText("Cancelling…")).toBeTruthy();
  });
});

describe("its endings", () => {
  it.each([
    ["held-cancelled", "Cancelled"],
    ["held-gave_up", "Could not save"],
    ["held-no_answer", "Saved"],
    ["held-drifted", "Not saved"],
  ])("%s is titled %s", (name, title) => {
    show(name);
    expect(screen.getByText(title)).toBeTruthy();
  });

  it("a late save says so, and Add again sends the repeat sentence", () => {
    show("held-no_answer");
    expect(screen.getByText(/Saved after you did not answer\./)).toBeTruthy();
    cleanup();
    const voice = { submitText: vi.fn(), dismiss: vi.fn() };
    show("repeat_payment", voice);
    fireEvent.click(button("Add again"));
    expect(voice.submitText).toHaveBeenCalledTimes(1);
    expect(voice.submitText.mock.calls[0][0]).toMatch(/phir se$/);
  });
});

describe("a receipt", () => {
  it("draws before to after, the quiet note beside Undo and the next chips", () => {
    const voice = { undo: vi.fn(), submitText: vi.fn(), choose: vi.fn() };
    show("receipt_correction", voice);
    expect(screen.getByText("What changed")).toBeTruthy();
    const before = screen.getAllByText("₹2,400")[0];
    expect(before.style.textDecoration).toBe("line-through");
    expect(screen.getAllByText("₹3,000").length).toBeGreaterThan(0);
    const note = screen.getByText(/far from/);
    expect(note).toBeTruthy();
    fireEvent.click(button("Undo"));
    expect(voice.undo).toHaveBeenCalledTimes(1);
  });

  it("underlines what was heard and names the colours of the kinds that are there", () => {
    show("heard_spans");
    const block = document.querySelector('[data-part="heard-block"]');
    expect(block).not.toBeNull();
    expect(within(block).getByText("Gupta ji").style.textDecorationColor).toBe("rgb(37, 99, 235)");
    expect(within(block).getAllByText("800")[0].style.textDecorationColor).toBe("rgb(180, 83, 9)");
    expect(within(block).getByText("Customer")).toBeTruthy();
    expect(within(block).getByText("Money")).toBeTruthy();
    expect(within(block).queryByText("Job")).toBeNull();
    // The bill's lines and the badge beside the title.
    expect(screen.getByText("Part paid")).toBeTruthy();
    expect(screen.getByText("Still due")).toBeTruthy();
  });
});

describe("another script", () => {
  it("shows the words as said, the label with the language and the English-reply note", () => {
    show("lang_heard");
    expect(screen.getByText("Heard · ಕನ್ನಡ")).toBeTruthy();
    expect(screen.getByText("Reply is in English because you spoke Kannada.")).toBeTruthy();
  });

  it("a wrong language offers the picker inside the same sheet, and Done comes back", () => {
    const voice = { setSpeechLang: vi.fn() };
    show("lang_wrong", voice);
    expect(screen.getByText("Heard · set to தமிழ்")).toBeTruthy();
    expect(screen.getByText("Wrong language? Change it here")).toBeTruthy();
    fireEvent.click(button("I speak in தமிழ். Change"));
    expect(screen.getByRole("heading", { name: "I speak in" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /ಕನ್ನಡ/ }));
    expect(voice.setSpeechLang).toHaveBeenCalledWith("kn");
    fireEvent.click(button("Done"));
    expect(screen.getByText("Didn’t understand")).toBeTruthy();
  });
});

describe("the dock", () => {
  it("shows the chosen language beside the mic and opens the picker", () => {
    const voice = { setSpeechLang: vi.fn() };
    show("lang_kn", voice, <Dock />);
    fireEvent.click(button("I speak in ಕನ್ನಡ. Change"));
    expect(screen.getByRole("radio", { name: /ಕನ್ನಡ/ }).checked).toBe(true);
    expect(screen.getByText(/Saved on this phone\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /தமிழ்/ }));
    expect(voice.setSpeechLang).toHaveBeenCalledWith("ta");
    fireEvent.click(button("Done"));
    expect(screen.queryByRole("heading", { name: "I speak in" })).toBeNull();
  });

  it("draws no chip when the server has no speech", () => {
    show("idle", { speechLangVisible: false }, <Dock />);
    expect(screen.queryByRole("button", { name: /I speak in/ })).toBeNull();
  });

  it("lists the example sentences and a tap sends one as typed", () => {
    const voice = { submitText: vi.fn() };
    show(
      "hints",
      voice,
      <QueryClientProvider client={new QueryClient()}>
        <Dock />
      </QueryClientProvider>,
    );
    expect(screen.getByText("Try saying")).toBeTruthy();
    const items = screen.getAllByRole("listitem");
    expect(items.length).toBeGreaterThan(0);
    fireEvent.click(within(items[0]).getByRole("button"));
    expect(voice.submitText).toHaveBeenCalledTimes(1);
  });
});
