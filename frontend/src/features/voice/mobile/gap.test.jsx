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

// The phone's two voice surfaces as MobileShell draws them: the sheet, and the dock with the note above its mic.
const PHONE = (
  <>
    <VoiceOverlay />
    <Dock />
  </>
);
const HANDS_FREE = {
  on: true,
  available: true,
  mode: "cancel",
  listening: true,
  heard: "",
  error: null,
};

function show(name, value = {}, ui = PHONE, lang = "en") {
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
const noteOf = (kind) => document.querySelector(`[data-voice-note="${kind}"]`);
const HINT = "Say “haan” to save now, “nahi” to cancel";

describe("the read-back view", () => {
  it("counts down on the Save button: the sentence, what was heard on one line, Edit, Cancel and Save now", () => {
    const voice = { saveHeld: vi.fn(), cancelHeld: vi.fn(), dismiss: vi.fn() };
    show("held", voice);
    const card = within(noteOf("held"));
    expect(card.getByText("Saving in 4 s")).toBeTruthy();
    // The Save button fills as the provider's clock runs: 4 s of 5 s left is 20 % filled.
    expect(
      card.getByRole("button", { name: "Save now" }).querySelector("[data-fraction]").dataset
        .fraction,
    ).toBe("0.20");
    expect(card.getByText("Check and save")).toBeTruthy();
    expect(noteOf("held").querySelector('[data-part="line"]').textContent).toBe(
      "Sharma ji, Swift: naye brake pad laga diye, ₹1,500, complete.",
    );
    expect(card.getByRole("list", { name: "What I understood" })).toBeTruthy();
    expect(card.getByRole("button", { name: /Fix what was heard/ })).toBeTruthy();
    const heard = card.getByText(/^“Sharma ji ki Swift, naye brake pad laga diye/);
    expect([heard.style.whiteSpace, heard.style.textOverflow]).toEqual(["nowrap", "ellipsis"]);
    // Hands-free is off: nothing would hear a spoken answer, so the note does not ask for one.
    expect(screen.queryByText(HINT)).toBeNull();
    for (const name of ["Cancel", "Save now"]) expect(button(name).style.height).toBe("56px");
    fireEvent.click(button("Save now"));
    fireEvent.click(button("Cancel"));
    expect(voice.saveHeld).toHaveBeenCalledTimes(1);
    expect(voice.cancelHeld).toHaveBeenCalledTimes(1);
    expect(voice.dismiss).not.toHaveBeenCalled();
  });

  it("with hands-free on it says how to answer aloud, and leaves the heard words out", () => {
    show("held", { handsFree: { ...HANDS_FREE, set: vi.fn() } });
    expect(within(noteOf("held")).getByText(HINT)).toBeTruthy();
    expect(screen.queryByText(/^“Sharma ji ki Swift/)).toBeNull();
  });

  it("is the loop's one full-screen dialog; its buttons stop while it works", () => {
    const voice = { dismiss: vi.fn(), saveHeld: vi.fn() };
    show("held-saving", voice);
    expect(screen.getByText("Saving…")).toBeTruthy();
    expect(button("Save now").disabled).toBe(true);
    expect(button("Cancel").disabled).toBe(true);
    fireEvent.click(button("Save now"));
    expect(voice.saveHeld).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Saving…" })).toBeTruthy();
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
  it("the small note keeps the doubt, Undo, Details and Close, and has no OK", () => {
    const voice = { undo: vi.fn(), openDetail: vi.fn(), dismiss: vi.fn() };
    show("receipt_correction", voice);
    const card = within(noteOf("reply"));
    expect(card.getByText(/far from/)).toBeTruthy();
    expect(screen.queryByText("What changed")).toBeNull();
    expect(screen.queryByRole("button", { name: "OK" })).toBeNull();
    fireEvent.click(card.getByRole("button", { name: "Undo" }));
    expect(voice.undo).toHaveBeenCalledTimes(1);
    fireEvent.click(card.getByRole("button", { name: "Details" }));
    expect(voice.openDetail).toHaveBeenCalledTimes(1);
    fireEvent.click(card.getByRole("button", { name: "Close" }));
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
  });

  it("the small note keeps the badge beside the title", () => {
    show("heard_spans");
    expect(within(noteOf("reply")).getByText("Part paid")).toBeTruthy();
    expect(screen.queryByText("Still due")).toBeNull();
  });

  it("in full: before to after, the quiet note beside Undo and the next chips", () => {
    const voice = { undo: vi.fn(), submitText: vi.fn(), choose: vi.fn(), detailOpen: true };
    show("receipt_correction", voice);
    expect(noteOf("reply")).toBeNull();
    expect(screen.getByText("What changed")).toBeTruthy();
    const before = screen.getAllByText("₹2,400")[0];
    expect(before.style.textDecoration).toBe("line-through");
    expect(screen.getAllByText("₹3,000").length).toBeGreaterThan(0);
    const note = screen.getByText(/far from/);
    expect(note).toBeTruthy();
    fireEvent.click(button("Undo"));
    expect(voice.undo).toHaveBeenCalledTimes(1);
  });

  it("in full: underlines what was heard and names the colours of the kinds that are there", () => {
    show("heard_spans", { detailOpen: true });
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
  it("shows the words as said and no English-only note", () => {
    show("lang_heard", { detailOpen: true });
    expect(screen.getByText("Heard")).toBeTruthy();
    expect(screen.queryByText(/Reply is in English/)).toBeNull();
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
