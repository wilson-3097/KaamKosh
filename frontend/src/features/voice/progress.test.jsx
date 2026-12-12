import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ListeningSheet from "@/features/voice/mobile/ListeningSheet.jsx";
import ListeningBlock from "@/features/voice/web/ListeningBlock.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

afterEach(cleanup);
const draw = (ui) => render(<LanguageProvider initial="en">{ui}</LanguageProvider>);

describe("the listening countdowns are progress bars", () => {
  it("the web block gives the seconds left", () => {
    draw(<ListeningBlock levels={[]} secondsLeft={21} onStop={vi.fn()} />);
    const bar = screen.getByRole("progressbar");
    expect(bar.getAttribute("aria-valuenow")).toBe("21");
    expect(bar.getAttribute("aria-valuemax")).toBe("30");
  });

  it("the phone sheet gives the seconds left", () => {
    draw(<ListeningSheet secondsLeft={12} onStop={vi.fn()} />);
    const bar = screen.getByRole("progressbar");
    expect(bar.getAttribute("aria-valuenow")).toBe("12");
  });
});
