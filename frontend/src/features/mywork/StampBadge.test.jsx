// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import { StampBadge } from "./StampBadge.jsx";

afterEach(cleanup);

describe("StampBadge", () => {
  it.each([
    ["self", "Self Recorded", "Recorded by the worker. The shop has not confirmed it."],
    ["employer", "Employer Attested", "The shop confirmed this job. It counts on the passport."],
  ])("%s keeps its word for screen readers and shows its tip on a tap", (stamp, word, tip) => {
    render(
      <LanguageProvider initial="en">
        <StampBadge stamp={stamp} />
      </LanguageProvider>,
    );
    const badge = screen.getByText(word);
    expect(badge.textContent).toBe(word);
    expect(badge.getAttribute("style")).toContain("1px");
    fireEvent.click(badge);
    expect(screen.getByRole("tooltip").textContent).toBe(tip);
  });
});
