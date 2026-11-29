// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider, useLang } from "@/i18n/index.jsx";
import { AccountControls } from "./AccountBody.jsx";

vi.mock("@/session/index.jsx", () => ({ useSession: () => ({ me: null, logout: vi.fn() }) }));

afterEach(cleanup);

function Now() {
  return <output data-testid="now">{useLang().lang}</output>;
}

describe("AccountControls language switch", () => {
  it("lists five languages and switches to Kannada", () => {
    render(
      <LanguageProvider initial="hi">
        <MemoryRouter>
          <AccountControls />
          <Now />
        </MemoryRouter>
      </LanguageProvider>,
    );
    const group = screen.getByRole("group");
    expect(group.querySelectorAll("button")).toHaveLength(5);
    expect(screen.getByRole("button", { name: "हिंदी" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    expect(screen.getByTestId("now").textContent).toBe("kn");
  });
});
