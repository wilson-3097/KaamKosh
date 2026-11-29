// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import ProfitLine from "./ProfitLine.jsx";

afterEach(cleanup);
const show = (job) =>
  render(
    <LanguageProvider>
      <ProfitLine job={job} />
    </LanguageProvider>,
  ).container.textContent;

describe("ProfitLine", () => {
  it("says profit, loss, or nothing without a cost", () => {
    expect(show({ cost: 300, profit: 900 })).toBe("मुनाफ़ा ₹900");
    expect(show({ cost: 800, profit: -500 })).toBe("नुकसान ₹500");
    expect(show({ cost: 0, profit: null })).toBe("");
  });
});
