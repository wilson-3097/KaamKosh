// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMockDelay } from "@/api";
import { freshWorld } from "@/api/mock/testkit.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import { STRINGS } from "@/strings/index.js";
import MobileLogin from "./mobile/MobileLogin.jsx";
import WebLogin from "./web/WebLogin.jsx";

const session = vi.hoisted(() => ({ login: vi.fn() }));
vi.mock("@/session/index.jsx", () => ({ useSession: () => session }));

beforeEach(() => {
  freshWorld();
  setMockDelay(0);
  session.login = vi.fn();
});
afterEach(cleanup);

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}
function show(Page) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial="en">
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<Page />} />
            <Route path="*" element={null} />
          </Routes>
          <Where />
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

const CASES = [
  ["Imran", "Solo", "9000000001", "111111", "solo"],
  ["Meena", "Manager", "9000000002", "222222", "manager"],
  ["Raju", "Technician", "9000000003", "333333", "technician"],
];

describe.each([
  ["web", WebLogin],
  ["mobile", MobileLogin],
])("demo roles on the %s login", (_, Page) => {
  it("shows the three chips", () => {
    show(Page);
    expect(screen.getByText("Try a demo role")).toBeTruthy();
    for (const [name, role] of CASES) {
      expect(screen.getByRole("button", { name: `Log in as ${name}, ${role}` })).toBeTruthy();
    }
  });

  it.each(CASES)(
    "%s logs in with the demo number and OTP, then leaves the login",
    async (name, role, mobile, otp, kind) => {
      session.login.mockResolvedValue({ role: kind });
      show(Page);
      fireEvent.click(screen.getByRole("button", { name: `Log in as ${name}, ${role}` }));
      await waitFor(() => expect(screen.getByTestId("where").textContent).not.toBe("/login"));
      expect(session.login).toHaveBeenCalledWith(mobile, otp);
    },
  );

  it("says why a failed tap failed and leaves the form alone", async () => {
    session.login.mockRejectedValue(Object.assign(new Error("x"), { code: "slow_down" }));
    show(Page);
    fireEvent.click(screen.getByRole("button", { name: "Log in as Imran, Solo" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/wait|minute|many/i);
    expect(screen.getByTestId("where").textContent).toBe("/login");
    expect(screen.getByRole("button", { name: "Log in as Imran, Solo" }).disabled).toBe(false);
  });
});

describe("demo role strings", () => {
  it("exist in all five languages", () => {
    const keys = Object.keys(STRINGS.en).filter((key) => key.startsWith("start.demo."));
    expect(keys.length).toBe(8);
    for (const lang of ["hi", "en", "kn", "bn", "ta"]) {
      for (const key of keys) expect(STRINGS[lang][key], `${lang} ${key}`).toBeTruthy();
    }
    expect(STRINGS.hi["start.demo.title"]).not.toMatch(/[A-Za-z]/);
  });
});
