// @vitest-environment jsdom
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import { createQueryClient } from "@/session/index.jsx";
import MyWorkPage from "./MyWorkPage.jsx";
import PassportPage from "./PassportPage.jsx";

const layout = vi.hoisted(() => ({ wide: false }));

// The shell is not ours: the body and the pinned footer are drawn bare.
vi.mock("@/layouts/index.jsx", () => ({
  useIsWide: () => layout.wide,
  AppShell: ({ children, footer }) => (
    <div>
      <main>{children}</main>
      {layout.wide ? null : <footer>{footer}</footer>}
    </div>
  ),
}));

let client;

function show(node, { lang = "hi", path = "/" } = {}) {
  client = createQueryClient();
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // The day of the drawings, so "Today" and "Yesterday" do not move with the real calendar.
  vi.useFakeTimers({ shouldAdvanceTime: true, now: CANVAS_NOW });
  setMockDelay(0);
  freshWorld();
  layout.wide = false;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("MyWorkPage", () => {
  it("lists the finished work in Hindi, with stamps and Share", async () => {
    await loginAs("raju");
    show(<MyWorkPage />);
    expect((await screen.findAllByText("शर्मा जी · स्विफ्ट")).length).toBeGreaterThan(0);
    expect(screen.getByText("क्लच केबल बदली")).toBeTruthy();
    expect(screen.getByText("कल")).toBeTruthy();
    expect(screen.getByText("19 नवंबर")).toBeTruthy();
    expect(screen.getAllByText("मालिक ने पक्का किया").length).toBe(3);
    expect(screen.getAllByRole("listitem").length).toBe(3);
    const share = screen.getByRole("button", { name: "शेयर करें" });
    expect(share.className).toContain("h-[64px]");
    expect(document.body.textContent).not.toMatch(/[A-Za-z₹]/);
  });

  it("lists the same in English on the web, with the 56px Share", async () => {
    layout.wide = true;
    await loginAs("raju");
    show(<MyWorkPage />, { lang: "en" });
    expect((await screen.findAllByText("Sharma ji · Swift")).length).toBeGreaterThan(0);
    expect(screen.getByText("Replaced the clutch cable")).toBeTruthy();
    expect(screen.getByText("Yesterday")).toBeTruthy();
    expect(screen.getByText("19 Nov")).toBeTruthy();
    expect(screen.getAllByText("Employer attested").length).toBe(3);
    expect(screen.getByRole("button", { name: "Share" }).className).toContain("h-[56px]");
    expect(document.body.textContent).not.toMatch(/[ऀ-ॿ]/);
  });

  it("copies the public address and says so for 2 seconds", async () => {
    const writeText = vi.fn().mockResolvedValue();
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const { passport_token } = await loginAs("raju").then(() => api.myWork());
    show(<MyWorkPage />, { lang: "en" });
    await screen.findByText("Replaced the clutch cable");
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => expect(screen.getByText("Link copied")).toBeTruthy());
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/p/${passport_token}`);
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.queryByText("Link copied")).toBeNull();
    expect(screen.getByRole("button", { name: "Share" })).toBeTruthy();
  });

  it("uses the share sheet when the device has one", async () => {
    const share = vi.fn().mockResolvedValue();
    vi.stubGlobal("navigator", { share });
    await loginAs("raju");
    show(<MyWorkPage />);
    await screen.findByText("क्लच केबल बदली");
    fireEvent.click(screen.getByRole("button", { name: "शेयर करें" }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0][0].url).toMatch(/\/p\/kk3raju/);
    expect(screen.queryByText("लिंक कॉपी हो गया")).toBeNull();
  });

  it("marks today's own entry Today and Self recorded", async () => {
    await loginAs("raju");
    const real = await api.myWork();
    const mine = {
      job_id: 141,
      at: "2026-11-26T09:00:00.000Z",
      customer: "Sharma ji",
      customer_hi: "शर्मा जी",
      vehicle: "Swift",
      vehicle_hi: "स्विफ्ट",
      work: { hi: "नए ब्रेक पैड लगा दिए", en: "Fitted new brake pads" },
      stamp: "self",
    };
    const spy = vi.spyOn(api, "myWork").mockResolvedValue({ ...real, rows: [mine, ...real.rows] });
    show(<MyWorkPage />);
    expect(await screen.findByText("नए ब्रेक पैड लगा दिए")).toBeTruthy();
    expect(screen.getByText("आज")).toBeTruthy();
    expect(screen.getByText("खुद दर्ज किया")).toBeTruthy();
    expect(screen.getAllByRole("listitem").length).toBe(4);
    spy.mockRestore();
  });

  it("keeps the list on screen when a later read fails", async () => {
    await loginAs("raju");
    const spy = vi.spyOn(api, "myWork");
    show(<MyWorkPage />, { lang: "en" });
    await screen.findByText("Replaced the clutch cable");
    spy.mockClear();
    spy.mockRejectedValue(Object.assign(new Error("x"), { status: 400, code: "bad" }));
    await act(() => client.refetchQueries({ queryKey: ["mywork"] }));
    expect(spy).toHaveBeenCalled();
    expect(screen.getByText("Replaced the clutch cable")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    spy.mockRestore();
  });

  it("says so when nothing is finished yet", async () => {
    await loginAs("raju");
    const spy = vi
      .spyOn(api, "myWork")
      .mockResolvedValue({ rows: [], passport_url: "/p/x", passport_token: "x" });
    show(<MyWorkPage />, { lang: "en" });
    expect(await screen.findByText("No finished work yet")).toBeTruthy();
    spy.mockRestore();
  });
});

describe("PassportPage", () => {
  const page = (token, lang) =>
    show(
      <Routes>
        <Route path="/p/:token" element={<PassportPage />} />
      </Routes>,
      { lang, path: `/p/${token}` },
    );

  async function rajuToken() {
    await loginAs("raju");
    const { passport_token } = await api.myWork();
    freshWorld();
    return passport_token;
  }

  it("shows the name, trade, count and work in Hindi, with no customer", async () => {
    page(await rajuToken(), "hi");
    expect(await screen.findByRole("heading", { name: "राजू" })).toBeTruthy();
    expect(screen.getByText("कामकोश")).toBeTruthy();
    expect(screen.getByText("गाड़ी मैकेनिक")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.getByText("काम पूरे किए")).toBeTruthy();
    expect(screen.getByText("क्लच केबल बदली")).toBeTruthy();
    expect(screen.getByText("25 नवंबर")).toBeTruthy();
    expect(screen.getAllByText("मालिक ने पक्का किया").length).toBe(3);
    expect(document.body.textContent).not.toMatch(/शर्मा|स्विफ्ट|₹|[A-Za-z]/);
    expect(document.querySelector("a")).toBeNull();
  });

  it("shows the same in English", async () => {
    page(await rajuToken(), "en");
    expect(await screen.findByRole("heading", { name: "Raju" })).toBeTruthy();
    expect(screen.getByText("KaamKosh")).toBeTruthy();
    expect(screen.getByText("Vehicle technician")).toBeTruthy();
    expect(screen.getByText("jobs finished")).toBeTruthy();
    expect(screen.getByText("Replaced the clutch cable")).toBeTruthy();
    expect(screen.getByText("25 Nov")).toBeTruthy();
    expect(screen.getAllByText("Employer attested").length).toBe(3);
    expect(document.body.textContent).not.toMatch(/Sharma|Swift|[ऀ-ॿ]/);
  });

  it("keeps the page on screen when a later read fails", async () => {
    page(await rajuToken(), "en");
    await screen.findByRole("heading", { name: "Raju" });
    const spy = vi
      .spyOn(api, "passport")
      .mockRejectedValue(Object.assign(new Error("x"), { status: 400, code: "bad" }));
    await act(() => client.refetchQueries({ queryKey: ["passport"] }));
    expect(spy).toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Raju" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    spy.mockRestore();
  });

  it("says Not found for an unknown token", async () => {
    page("nope", "en");
    expect(await screen.findByText("Not found")).toBeTruthy();
    cleanup();
    page("nope", "hi");
    expect(await screen.findByText("नहीं मिला")).toBeTruthy();
  });
});
