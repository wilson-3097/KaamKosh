// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import ReadbackBulb from "./ReadbackBulb.jsx";

const NAME = "Say 'haan' to save now, 'nahi' to cancel. It saves by itself in 2.5 s.";
const readback = () =>
  render(
    <LanguageProvider initial="en">
      <ReadbackBulb />
    </LanguageProvider>,
  );

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ReadbackBulb", () => {
  it("shows on the first three read-backs only", () => {
    for (const shown of [true, true, true, false, false]) {
      readback();
      expect(screen.queryByRole("button", { name: NAME }) !== null).toBe(shown);
      cleanup();
    }
  });

  it("still works when storage throws: it just keeps showing", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    readback();
    expect(screen.getByRole("button", { name: NAME })).toBeTruthy();
  });
});
