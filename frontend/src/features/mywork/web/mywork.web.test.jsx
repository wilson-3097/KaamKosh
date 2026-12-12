// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import WebMyWork from "./WebMyWork.jsx";
import WebPassport from "./WebPassport.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));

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
            <Route path="/my-work" element={<WebMyWork />} />
            <Route path="/p/:token" element={<WebPassport />} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

const rowsOf = () => within(screen.getByRole("table")).getAllByRole("row").slice(1);

describe("WebMyWork", () => {
  it("draws the stat strip, the tabs and one table row per finished job", async () => {
    const work = await api.myWork();
    show("/my-work");
    expect(await screen.findByRole("heading", { level: 1, name: "My work" })).toBeTruthy();
    await waitFor(() => expect(rowsOf().length).toBe(work.rows.length));
    expect(screen.getByText("Jobs completed")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^All/ })).toBeTruthy();
    for (const word of ["No.", "Vehicle", "Work, as said", "Date", "Stamp"])
      expect(screen.getByRole("columnheader", { name: word })).toBeTruthy();
  });

  it("leaves out the Vehicle column when no row has a vehicle", async () => {
    vi.spyOn(api, "myWork").mockResolvedValue({
      count: 1,
      counts: { employer: 0, self: 1, since: "2026-06-02T05:30:00.000Z" },
      rows: [
        {
          job_id: 1,
          at: "2026-11-28T05:30:00.000Z",
          work: { en: "Fitted pads", hi: "पैड लगाए" },
          stamp: "self",
        },
      ],
      passport_url: "/p/x",
      passport_token: "x",
    });
    show("/my-work");
    await waitFor(() => expect(rowsOf().length).toBe(1));
    expect(screen.queryByRole("columnheader", { name: "Vehicle" })).toBeNull();
  });

  it("the tabs filter the rows by stamp and keep the choice in the address", async () => {
    vi.spyOn(api, "myWork").mockResolvedValue({
      count: 2,
      counts: { employer: 1, self: 1, since: "2026-06-02T05:30:00.000Z" },
      rows: [
        {
          job_id: 1,
          at: "2026-11-28T05:30:00.000Z",
          work: { en: "Fitted pads", hi: "पैड लगाए" },
          vehicle: "Swift",
          stamp: "employer",
        },
        {
          job_id: 2,
          at: "2026-11-27T05:30:00.000Z",
          work: { en: "Oil change", hi: "ऑयल बदला" },
          vehicle: "Innova",
          stamp: "self",
        },
      ],
      passport_url: "/p/x",
      passport_token: "x",
    });
    show("/my-work");
    await waitFor(() => expect(rowsOf().length).toBe(2));
    fireEvent.click(screen.getByRole("button", { name: /^Self recorded/ }));
    await waitFor(() => expect(rowsOf().length).toBe(1));
    expect(within(screen.getByRole("table")).getByText("Oil change")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Employer attested/ }));
    await waitFor(() => expect(rowsOf().length).toBe(1));
    expect(within(screen.getByRole("table")).getByText("Fitted pads")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^All/ }));
    await waitFor(() => expect(rowsOf().length).toBe(2));
  });

  it("speaks Hindi", async () => {
    show("/my-work", { lang: "hi" });
    expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
  });

  it("Copy link copies the page address and says so for two seconds", async () => {
    const write = vi.fn().mockResolvedValue();
    const share = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: write },
      configurable: true,
    });
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    show("/my-work");
    const button = await screen.findByRole("button", { name: "Copy link" });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(write).toHaveBeenCalledWith(expect.stringMatching(/\/p\/.+/));
    expect(share).not.toHaveBeenCalled();
    expect(screen.getByText("Link copied")).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.getByText("Copy link")).toBeTruthy();
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
  });

  it("Open page is a link to the public page in a new tab", async () => {
    const work = await api.myWork();
    show("/my-work");
    const link = await screen.findByRole("link", { name: "Open page" });
    expect(link.getAttribute("href")).toContain(`/p/${work.passport_token}`);
    expect(link.getAttribute("target")).toBe("_blank");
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
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows a failure with Retry, and Retry asks again", async () => {
    const spy = vi
      .spyOn(api, "myWork")
      .mockRejectedValue(Object.assign(new Error("x"), { code: "network" }));
    show("/my-work");
    expect(await screen.findByRole("alert")).toBeTruthy();
    const before = spy.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(spy.mock.calls.length).toBeGreaterThan(before));
  });
});

describe("WebPassport", () => {
  it("shows the name, the stats and the recent rows, and no customer or price", async () => {
    const work = await api.myWork();
    const page = await api.passport(work.passport_token);
    show(`/p/${work.passport_token}`);
    expect(await screen.findByRole("heading", { level: 1, name: page.name })).toBeTruthy();
    expect(screen.getByText("· Work record")).toBeTruthy();
    expect(screen.getByText("Jobs completed")).toBeTruthy();
    expect(screen.getByText("Working since")).toBeTruthy();
    expect(screen.getByText("Recent work")).toBeTruthy();
    expect(screen.getByText("No customer details or prices are shown on this page.")).toBeTruthy();
    expect(rowsOf().length).toBeLessThanOrEqual(10);
    expect(document.body.textContent).not.toMatch(/₹/);
    expect(screen.queryByText("Work by type")).toBeNull();
  });

  it("says not found for a token nobody has", async () => {
    show("/p/nobody");
    expect(await screen.findByText("Not found")).toBeTruthy();
  });

  it("shows a failure with Retry when the page could not load", async () => {
    vi.spyOn(api, "passport").mockRejectedValue(Object.assign(new Error("x"), { code: "network" }));
    show("/p/abc");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });
});
