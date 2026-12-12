import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/layouts/useIsWide.js", async (original) => ({
  ...(await original()),
  useIsWide: () => true,
}));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({
    status: "in",
    me: { user: { id: 3, name: "Raju" }, shop: { kind: "team" }, mode: { speech: "sarvam" } },
  }),
}));

import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { useReplyActions, useReplyLook } from "@/features/voice/shared.js";
import { surfaceKind } from "@/features/voice/surface.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import GapStatesGallery, { GAP_STATES } from "./GapStatesGallery.jsx";
import PanelBody from "./PanelBody.jsx";
import VoicePanel from "./VoicePanel.jsx";

const show = (name, value, ui = <VoicePanel />) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LanguageProvider initial="en">
        <MemoryRouter initialEntries={["/jobs"]}>
          <StaticVoice name={name} value={value}>
            {ui}
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );

// The cards the modal draws, on their own (the panel itself shows none).
function Host() {
  const voice = useVoice();
  const look = useReplyLook("web");
  const { onAction, onRow, onChip } = useReplyActions(look);
  const kind = surfaceKind(voice);
  return kind === null ? null : (
    <PanelBody kind="reply" look={look} onAction={onAction} onRow={onRow} onChip={onChip} />
  );
}
const showCard = (name, value) => show(name, value, <Host />);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("the read-back", () => {
  it("draws the heard box, the read-back and the two buttons in the modal", () => {
    show("held");
    const dialog = screen.getByRole("dialog");
    expect(dialog.querySelector("[data-voice-modal]")).not.toBeNull();
    expect(document.querySelector('[data-part="heard-box"]')).not.toBeNull();
    expect(document.querySelector('[data-part="readback"]')).not.toBeNull();
    expect(screen.getByRole("button", { name: /Cancel/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Save now/ })).toBeTruthy();
    // The mic row stays in the panel under the scrim.
    expect(screen.getByRole("button", { name: "Speak", hidden: true })).toBeTruthy();
  });

  it("Save now and Cancel call the loop", () => {
    const voice = { saveHeld: vi.fn(), cancelHeld: vi.fn() };
    show("held", voice);
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(voice.saveHeld).toHaveBeenCalledTimes(1);
    expect(voice.cancelHeld).toHaveBeenCalledTimes(1);
  });

  it("disables both buttons while the call runs", () => {
    show("held-saving");
    expect(screen.getByText("Saving…")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save now" }).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Cancel" }).disabled).toBe(true);
    cleanup();
    show("held-cancelling");
    expect(screen.getByText("Cancelling…")).toBeTruthy();
  });

  it("Escape cancels it, and never saves", () => {
    const voice = { dismiss: vi.fn(), cancelHeld: vi.fn(), saveHeld: vi.fn() };
    show("held", voice);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(voice.cancelHeld).toHaveBeenCalledTimes(1);
    expect(voice.saveHeld).not.toHaveBeenCalled();
  });
});

describe("receipts", () => {
  it("draws the correction under the card, struck out, with the quiet note and the chips", () => {
    const voice = { submitText: vi.fn() };
    const { container } = showCard("receipt_correction", voice);
    const changes = container.querySelector('[data-part="changes"]');
    expect(changes).not.toBeNull();
    expect(changes.querySelector("span[style*='line-through']")).not.toBeNull();
    const chips = container.querySelector('[data-part="next-chips"]');
    expect(chips).not.toBeNull();
    fireEvent.click(chips.querySelector("button"));
    expect(voice.submitText).toHaveBeenCalledTimes(1);
  });

  it("draws what was heard with its legend", () => {
    const { container } = showCard("heard_spans");
    expect(container.querySelector('[data-part="heard-box"]')).not.toBeNull();
    expect(screen.getByText("Customer")).toBeTruthy();
  });

  it("shows the unusual amount as a warning", () => {
    const { container } = showCard("amount_unusual");
    expect(container.querySelector('[data-part="warning"]')?.textContent).toMatch(/usual/i);
  });

  it("shows a discount as before and after in the card", () => {
    const { container } = showCard("discount");
    const card = container.querySelector("[data-reply='discount']");
    expect(card.querySelector("s")).not.toBeNull();
    expect(container.querySelector('[data-part="changes"]')).toBeNull();
  });

  it("Add again sends the repeat sentence", () => {
    const voice = { submitText: vi.fn() };
    showCard("repeat_payment", voice);
    fireEvent.click(screen.getByRole("button", { name: "Add again" }));
    expect(voice.submitText).toHaveBeenCalledTimes(1);
  });

  it("draws the endings of a read-back", () => {
    for (const [name, title] of [
      ["held-cancelled", "Cancelled"],
      ["held-gave_up", "Could not save"],
      ["held-drifted", "Not saved"],
    ]) {
      showCard(name);
      expect(screen.getByText(title)).toBeTruthy();
      cleanup();
    }
    showCard("held-no_answer");
    expect(screen.getByText(/Saved after you did not answer/)).toBeTruthy();
  });
});

describe("the language", () => {
  it("shows no language chip until a language is chosen", () => {
    show("idle");
    expect(screen.queryByText("Silent here")).toBeNull();
    expect(screen.queryByRole("button", { name: /I speak in/ })).toBeNull();
  });

  it("shows the chip, opens the five rows and saves a pick", () => {
    const voice = { setSpeechLang: vi.fn() };
    show("lang_kn", voice);
    const chip = screen.getByRole("button", { name: "I speak in ಕನ್ನಡ. Change" });
    expect(screen.queryByText("Silent here")).toBeNull();
    fireEvent.click(chip);
    const dialog = screen.getByRole("dialog", { name: "I speak in" });
    expect(within(dialog).getAllByRole("radio")).toHaveLength(5);
    expect(within(dialog).getByRole("radio", { checked: true }).value).toBe("kn");
    fireEvent.click(within(dialog).getByRole("radio", { name: /தமிழ்/ }));
    expect(voice.setSpeechLang).toHaveBeenCalledWith("ta");
    expect(screen.queryByRole("dialog", { name: "I speak in" })).toBeNull();
  });

  it("is not drawn when the server has no speech", () => {
    show("lang_kn", { speechLangVisible: false });
    expect(screen.queryByRole("button", { name: /I speak in/ })).toBeNull();
  });

  it("draws Kannada heard with no English-only note", () => {
    const { container } = showCard("lang_heard");
    expect(screen.getByText("Heard")).toBeTruthy();
    expect(container.querySelector('[data-part="reply-note"]')).toBeNull();
  });
});

describe("example sentences", () => {
  it("lists the server's examples in the empty panel and a tap says one", () => {
    const voice = { submitText: vi.fn() };
    show("hints", voice);
    expect(screen.queryByText("Try saying")).toBeNull();
    expect(screen.getAllByRole("button", { name: /“/ }).length).toBeGreaterThan(0);
    const first = screen.getByRole("button", { name: /Gupta ji ke yahan fan lagaya/ });
    fireEvent.click(first);
    expect(voice.submitText).toHaveBeenCalledWith("Gupta ji ke yahan fan lagaya, 300 liye");
  });

  it("on a Tamil screen the chip starts with the server's Tamil reason", () => {
    const hint = {
      say: { hi: "x", en: "Got 500" },
      why: { en: "When money comes in", ta: "பணம் வந்தால்" },
    };
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LanguageProvider initial="ta">
          <MemoryRouter>
            <StaticVoice name="hints" value={{ _hints: [hint] }}>
              <VoicePanel />
            </StaticVoice>
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByRole("button", { name: "பணம் வந்தால் · “Got 500”" })).toBeTruthy();
  });

  it("is left out while a reply is on show", () => {
    show("receipt_correction", { _hints: [{ say: "x", why: null }] });
    expect(screen.queryByText("Try saying")).toBeNull();
  });
});

describe("the gap states board", () => {
  it("draws every card from its fixture", () => {
    const { container } = show("idle", undefined, <GapStatesGallery />);
    const cards = GAP_STATES.flat();
    expect(container.querySelectorAll("[data-state]")).toHaveLength(cards.length);
    for (const node of container.querySelectorAll("[data-state]")) {
      expect(node.querySelector("[data-reply],[data-panel-body]")).not.toBeNull();
    }
  });
});
