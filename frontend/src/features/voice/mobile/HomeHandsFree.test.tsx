// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const hf = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/features/voice/VoiceProvider.jsx", () => ({
  useVoice: () => ({ handsFree: hf.value }),
}));

import { LanguageProvider } from "@/i18n/index.jsx";
import HomeHandsFree from "./HomeHandsFree.tsx";

afterEach(cleanup);
const ui = (lang: string) => (
  <LanguageProvider initial={lang}>
    <HomeHandsFree />
  </LanguageProvider>
);

describe("the Home hands-free switch", () => {
  it("off: a 48 px switch; a tap turns it on (the provider asks for the mic there)", () => {
    const set = vi.fn();
    hf.value = { available: true, on: false, state: "off", set };
    render(ui("en"));
    const sw = screen.getByRole("switch", { name: /Hands-free/ });
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(sw.style.minHeight).toBe("48px");
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.click(sw);
    expect(set).toHaveBeenCalledWith(true);
  });

  it("on and listening: says it is listening for Hey KaamKosh, in every language", () => {
    hf.value = {
      available: true,
      on: true,
      state: "listening",
      mode: "wake",
      listening: true,
      set: vi.fn(),
    };
    for (const [lang, word] of [
      ["en", "Hey KaamKosh"],
      ["hi", "हे कामकोष"],
      ["kn", "ಹೇ ಕಾಮ್ಕೋಶ್"],
      ["bn", "হে কামকোশ"],
      ["ta", "ஹே காம்கோஷ்"],
    ]) {
      const view = render(ui(lang));
      expect(screen.getByRole("status").textContent).toContain(word);
      view.unmount();
    }
  });

  it("a tap while on switches it off", () => {
    const set = vi.fn();
    hf.value = {
      available: true,
      on: true,
      state: "listening",
      mode: "wake",
      listening: true,
      set,
    };
    render(ui("en"));
    fireEvent.click(screen.getByRole("switch"));
    expect(set).toHaveBeenCalledWith(false);
  });

  it("draws nothing where hands-free does not exist", () => {
    hf.value = { available: false, on: false, set: vi.fn() };
    const view = render(ui("en"));
    expect(view.container.firstChild).toBeNull();
  });
});
