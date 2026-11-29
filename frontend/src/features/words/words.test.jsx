// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileWords from "./mobile/MobileWords.jsx";
import WebWords from "./web/WebWords.jsx";

const state = vi.hoisted(() => ({ words: null, mutate: null, remove: {} }));
vi.mock("@/data/queries.js", () => ({
  useWords: () => state.words,
  useTrade: () => ({ data: undefined }),
}));
vi.mock("@/data/mutations.js", () => ({ useDeleteWord: () => state.remove }));
vi.mock("@/layouts/MobileShell.jsx", () => ({
  default: ({ children }) => <main>{children}</main>,
}));
vi.mock("@/layouts/WebShell.jsx", () => ({ default: ({ children }) => <main>{children}</main> }));

const WORDS = [
  { entity: "customer", id: 1, name: "Sharma ji", alias: "sarma ji" },
  { entity: "vehicle", id: 7, name: "WagonR", alias: "wagon aar" },
];

function show(Page, words, lang = "en") {
  state.mutate = vi.fn();
  state.remove = { mutate: state.mutate, isPending: false, isError: false };
  state.words = words;
  return render(
    <LanguageProvider initial={lang}>
      <MemoryRouter>
        <Page />
      </MemoryRouter>
    </LanguageProvider>,
  );
}
afterEach(cleanup);

describe.each([
  ["phone", MobileWords],
  ["web", WebWords],
])("Words I learned on the %s", (_name, Page) => {
  it("lists the server's words and deletes one spelling", () => {
    show(Page, { data: { words: WORDS }, isError: false });
    expect(screen.getByRole("heading", { name: "Words I learned" })).toBeTruthy();
    expect(screen.getByText("Sharma ji")).toBeTruthy();
    expect(screen.getByText(/“sarma ji”/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete WagonR" }));
    expect(state.mutate).toHaveBeenCalledWith({ entity: "vehicle", id: 7, alias: "wagon aar" });
  });

  it("says so when nothing was learned", () => {
    show(Page, { data: { words: [] }, isError: false });
    expect(screen.getByText("No words learned yet.")).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: /^Delete/ })).toHaveLength(0);
  });

  it("offers Retry when the list could not be read", () => {
    const refetch = vi.fn();
    show(Page, { data: undefined, isError: true, error: { code: "network" }, refetch });
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("speaks Hindi", () => {
    show(Page, { data: { words: WORDS }, isError: false }, "hi");
    expect(screen.getByRole("heading", { name: "सीखे हुए शब्द" })).toBeTruthy();
  });
});
