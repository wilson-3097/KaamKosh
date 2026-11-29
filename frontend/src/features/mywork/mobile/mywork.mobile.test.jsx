// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileMyWork from "./MobileMyWork.jsx";
import MobilePassport from "./MobilePassport.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("raju");
  world.me = me;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function show(path, { lang = "en" } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/my-work" element={<MobileMyWork />} />
            <Route path="/p/:token" element={<MobilePassport />} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("MobileMyWork", () => {
  it("shows the three counts, the ownership line and the rows with their stamps", async () => {
    const work = await api.myWork();
    const { container } = show("/my-work");
    expect(await screen.findByText("This record is yours, not the shop’s.")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "My work" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Jobs" })).toBeTruthy();
    for (const word of ["Completed", "Attested", "Self"])
      expect(screen.getByText(word)).toBeTruthy();
    await waitFor(() =>
      expect(container.querySelectorAll("[data-job]").length).toBe(work.rows.length),
    );
    const stamps = [...container.querySelectorAll("[data-job] [data-tone]")].map(
      (b) => b.textContent,
    );
    expect(stamps.length).toBe(work.rows.length);
    for (const s of stamps) expect(["Self recorded", "Employer attested"]).toContain(s);
  });

  it("speaks Hindi", async () => {
    show("/my-work", { lang: "hi" });
    expect(await screen.findByText("ये रिकॉर्ड आपका है, दुकान का नहीं।")).toBeTruthy();
    expect(screen.getByRole("button", { name: "अपना काम page share करें" })).toBeTruthy();
  });

  it("Share copies the link and says so for two seconds", async () => {
    const write = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: write },
      configurable: true,
    });
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    show("/my-work");
    const button = await screen.findByRole("button", { name: "Share my work page" });
    await waitFor(() => expect(button.disabled).toBe(false));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(write).toHaveBeenCalledWith(expect.stringContaining("/p/"));
    expect(screen.getByText("Link copied")).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.getByText("Share my work page")).toBeTruthy();
  });

  it("says so when there is nothing finished yet", async () => {
    vi.spyOn(api, "myWork").mockResolvedValue({
      count: 0,
      counts: { employer: 0, self: 0, since: null },
      rows: [],
      passport_url: "/p/x",
      passport_token: "x",
    });
    show("/my-work");
    expect(await screen.findByText("No finished work yet")).toBeTruthy();
  });

  it("shows a failure with Retry when nothing loaded", async () => {
    vi.spyOn(api, "myWork").mockRejectedValue(Object.assign(new Error("x"), { code: "network" }));
    show("/my-work");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });
});

describe("MobilePassport", () => {
  it("shows the name, the facts and the rows, and no customer, plate or price", async () => {
    const work = await api.myWork();
    const page = await api.passport(work.passport_token);
    show(`/p/${work.passport_token}`);
    expect(await screen.findByRole("heading", { level: 1, name: page.name })).toBeTruthy();
    expect(screen.getByText("Work record · KaamKosh")).toBeTruthy();
    expect(screen.getByText("Jobs completed")).toBeTruthy();
    expect(
      screen.getByText("Employer attested", { selector: "span:not([data-tone])" }),
    ).toBeTruthy();
    expect(screen.getByText("Recent work")).toBeTruthy();
    expect(screen.getByText("No customer details or prices are shown on this page.")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/₹/);
    expect(screen.queryByText("Work by type")).toBeNull();
  });

  it("says not found for a token nobody has", async () => {
    show("/p/nobody");
    expect(await screen.findByText("Not found")).toBeTruthy();
  });
});
