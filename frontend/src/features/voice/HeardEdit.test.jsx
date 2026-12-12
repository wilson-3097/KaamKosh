import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const wide = vi.hoisted(() => ({ on: true }));
vi.mock("@/layouts/useIsWide.js", async (original) => ({
  ...(await original()),
  useIsWide: () => wide.on,
}));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({
    status: "in",
    me: { user: { id: 3, name: "Raju" }, shop: { kind: "team" }, mode: { speech: "sarvam" } },
  }),
}));

import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import gapShared from "@/strings/gapShared.js";
import bn from "@/strings/locales/bn.js";
import kn from "@/strings/locales/kn.js";
import ta from "@/strings/locales/ta.js";
import VoiceNote from "./mobile/VoiceNote.jsx";
import VoiceOverlay from "./mobile/VoiceOverlay.jsx";
import VoicePanel from "./web/VoicePanel.jsx";

const show = (name, ui, value) =>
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

afterEach(cleanup);

describe("the heard line is tappable", () => {
  it("web read-back: opens prefilled, pauses the clock, Resend sends the text, closing resumes", () => {
    const voice = { resendHeard: vi.fn(), setHeardEditing: vi.fn() };
    show("held", <VoicePanel />, voice);
    fireEvent.click(document.querySelector('[data-part="heard-edit"]'));
    const field = screen.getByRole("textbox", { name: "Corrected sentence" });
    expect(field.value.length).toBeGreaterThan(0);
    expect(voice.setHeardEditing).toHaveBeenLastCalledWith(true);
    fireEvent.change(field, { target: { value: "sharma ji pandrah sau liye" } });
    fireEvent.click(screen.getByRole("button", { name: "Resend" }));
    expect(voice.resendHeard).toHaveBeenCalledWith("sharma ji pandrah sau liye");
    // The modal has its own Close (first); the editor's is the one inside the editor.
    const closes = screen.getAllByRole("button", { name: "Close" });
    fireEvent.click(
      closes.find((button) => button.closest("form, [data-part='heard-editor']")) ??
        closes[closes.length - 1],
    );
    expect(voice.setHeardEditing).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole("textbox", { name: "Corrected sentence" })).toBeNull();
  });

  it("web reply after a save: the same editor", () => {
    const voice = { resendHeard: vi.fn(), setHeardEditing: vi.fn() };
    show("heard_spans", <VoicePanel />, voice);
    fireEvent.click(document.querySelector('[data-part="heard-edit"]'));
    fireEvent.click(screen.getByRole("button", { name: "Resend" }));
    expect(voice.resendHeard).toHaveBeenCalledTimes(1);
  });

  it("phone read-back (the full-screen view) and phone reply", () => {
    wide.on = false;
    const voice = { resendHeard: vi.fn(), setHeardEditing: vi.fn() };
    show("held", <VoiceOverlay />, voice);
    fireEvent.click(document.querySelector('[data-part="heard-edit"]'));
    fireEvent.change(screen.getByRole("textbox", { name: "Corrected sentence" }), {
      target: { value: "kal tak do" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Resend" }));
    expect(voice.resendHeard).toHaveBeenCalledWith("kal tak do");
    cleanup();
    show("heard_spans", <VoiceNote />, voice);
    expect(document.querySelector('[data-part="heard-edit"]')).not.toBeNull();
  });
});

describe("strings", () => {
  const KEYS = ["fix", "field", "resend", "close"].map((k) => `gap.heard.${k}`);
  it("exist in every language, Hindi in Devanagari only", () => {
    for (const key of KEYS) {
      expect(gapShared.en[key].length).toBeGreaterThan(0);
      expect(gapShared.hi[key]).toMatch(/^[ऀ-ॿ\s]+$/);
      for (const table of [kn, ta, bn]) expect(table[key].length).toBeGreaterThan(0);
    }
  });
});
