import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ListeningBlock from "@/features/voice/web/ListeningBlock.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

afterEach(cleanup);
const draw = (ui) => render(<LanguageProvider initial="en">{ui}</LanguageProvider>);

describe("the listening countdown is a progress bar", () => {
  it("the web block gives the seconds left", () => {
    draw(<ListeningBlock levels={[]} secondsLeft={21} onStop={vi.fn()} />);
    const bar = screen.getByRole("progressbar");
    expect(bar.getAttribute("aria-valuenow")).toBe("21");
    expect(bar.getAttribute("aria-valuemax")).toBe("30");
  });
});
