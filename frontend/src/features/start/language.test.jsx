// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileLanguage from "./mobile/MobileLanguage.jsx";
import WebLanguage from "./web/WebLanguage.jsx";

vi.mock("@/layouts/WebShell.jsx", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("@/layouts/MobileShell.jsx", () => ({ default: ({ children }) => <div>{children}</div> }));
afterEach(cleanup);

const show = (Page, props = {}, lang = "en") =>
  render(
    <LanguageProvider initial={lang}>
      <MemoryRouter initialEntries={["/language"]}>
        <Page {...props} />
      </MemoryRouter>
    </LanguageProvider>,
  );

describe.each([
  ["WebLanguage", WebLanguage],
  ["MobileLanguage", MobileLanguage],
])("%s", (_name, Page) => {
  it("shows five options and 'In use now' on the checked one only", () => {
    show(Page);
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(screen.getAllByText("In use now")).toHaveLength(1);
    expect(screen.getByRole("radio", { name: /English/ }).getAttribute("aria-checked")).toBe(
      "true",
    );
  });

  it("one tap applies the language, moves the label and redraws the preview", () => {
    show(Page);
    expect(screen.getByText("Say the work.")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /हिंदी/ }));
    expect(screen.getByRole("radio", { name: /हिंदी/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: /English/ }).getAttribute("aria-checked")).toBe(
      "false",
    );
    expect(screen.getAllByText("अभी इस्तेमाल में")).toHaveLength(1);
    expect(screen.getByText(/काम बोलिए/)).toBeTruthy();
    expect(screen.queryByText("Save")).toBeNull();
  });

  it("arrow keys move the choice", () => {
    show(Page);
    fireEvent.keyDown(screen.getByRole("radiogroup"), { key: "ArrowDown" });
    expect(screen.getByRole("radio", { name: /हिंदी/ }).getAttribute("aria-checked")).toBe("true");
  });

  it("signed out links on to log in; signed in links back to Settings", () => {
    show(Page);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/login");
    cleanup();
    show(Page, { signedIn: true });
    expect(screen.getByRole("link").getAttribute("href")).toBe("/jobs");
  });
});
