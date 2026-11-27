// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import SummaryPage from "./SummaryPage.jsx";

const view = vi.hoisted(() => ({ wide: false, present: null, role: "manager" }));

// Not this builder's: the shell, the dock, the session and the voice loop are stood in for.
vi.mock("@/layouts/index.jsx", () => ({
  useIsWide: () => view.wide,
  AppShell: ({ section, footer, children }) => (
    <div data-testid="shell" data-section={section}>
      {children}
      {footer}
    </div>
  ),
}));
vi.mock("@/features/voice/VoiceDock.jsx", () => ({
  default: ({ screen: where }) => <div data-testid="dock" data-screen={where} />,
}));
vi.mock("@/features/voice/VoiceProvider.jsx", () => ({
  useVoice: () => ({ present: view.present, highlightJobId: null }),
}));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ me: { user: { role: view.role } } }),
}));

function open(lang) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const present = vi.fn(() => client.invalidateQueries({ queryKey: ["summary"] }));
  view.present = present;
  render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={["/summary"]}>
          <SummaryPage />
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
  return present;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(CANVAS_NOW);
  setMockDelay(0);
  freshWorld();
  view.wide = false;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Summary for the manager", () => {
  beforeEach(async () => {
    view.role = "manager";
    await loginAs("meena");
  });

  it("draws H1 in Hindi", async () => {
    open("hi");
    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
    const open7 = await screen.findByRole("link", { name: /खुले जॉब/ });
    expect(open7.getAttribute("href")).toBe("/jobs");
    expect(open7.textContent).toContain("7");
    for (const word of ["लेट", "पार्ट्स का इंतज़ार", "किसके पास", "राजू", "सलीम", "दीपक"]) {
      expect(screen.getByText(word)).toBeTruthy();
    }
    expect(screen.getAllByText("पक्का करना बाकी")).toHaveLength(2);
    const row = screen.getByRole("link", { name: /थॉमस जी · एक्सेस/ });
    expect(row.textContent).toContain("134");
    expect(row.textContent).toContain("₹650");
    expect(screen.getByRole("link", { name: /दुबे जी · डिज़ायर/ }).textContent).toContain("₹2,200");
    expect(screen.getByRole("button", { name: "सब ठीक है" })).toBeTruthy();
    expect(screen.getByTestId("shell").dataset.section).toBe("summary");
    expect(screen.getByTestId("dock").dataset.screen).toBe("jobs");
    expect(document.body.textContent).not.toMatch(/[A-Za-z]/);
  });

  it("draws W14 in English and gives the OK to all", async () => {
    view.wide = true;
    const present = open("en");
    const row = await screen.findByRole("link", { name: /Thomas ji · Access/ });
    expect(row.getAttribute("href")).toMatch(/^\/jobs\/\d+$/);
    for (const word of ["Open jobs", "Late", "Waiting for parts", "By technician", "Raju"]) {
      expect(screen.getByText(word)).toBeTruthy();
    }
    expect(document.body.textContent).not.toMatch(/[ऀ-ॿ]/);

    fireEvent.click(screen.getByRole("button", { name: "All good" }));
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    expect(present.mock.calls[0][0].intent).toBe("confirm_jobs");
    expect(await screen.findByText("Nothing to confirm.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "All good" })).toBeNull();
  });
});

describe("Summary for a solo worker", () => {
  beforeEach(async () => {
    view.role = "solo";
    await loginAs("imran");
  });

  it("draws H4 in Hindi", async () => {
    open("hi");
    expect(await screen.findByText("नवंबर")).toBeTruthy();
    for (const word of ["₹3,300", "₹650", "बाकी", "काम", "पैसा बाकी", "हर हफ़्ते की कमाई"]) {
      expect(screen.getByText(word)).toBeTruthy();
    }
    const mehta = screen.getByRole("link", { name: /मेहता जी/ });
    expect(mehta.textContent).toContain("कल");
    expect(mehta.textContent).toContain("₹400");
    expect(screen.getByRole("link", { name: /राव जी/ }).textContent).toContain("22 नवंबर");
    expect(screen.getAllByRole("button", { name: "मिले" })).toHaveLength(2);
    for (const range of ["2–8", "9–15", "16–22", "23–29"]) {
      expect(screen.getByText(range)).toBeTruthy();
    }
    for (const amount of ["₹1,250", "₹300", "₹550", "₹1,850"]) {
      expect(screen.getByText(amount)).toBeTruthy();
    }
    expect(document.body.textContent).not.toMatch(/[A-Za-z]/);
  });

  it("draws W15 in English and marks a job paid", async () => {
    view.wide = true;
    const reads = vi.spyOn(api, "summary");
    const present = open("en");
    expect(await screen.findByText("November")).toBeTruthy();
    for (const word of ["Pending", "Jobs", "Money pending", "Earned each week"]) {
      expect(screen.getByText(word)).toBeTruthy();
    }
    const mehta = screen.getByRole("link", { name: /Mehta ji/ });
    expect(mehta.textContent).toContain("Yesterday");
    expect(screen.getByRole("link", { name: /Rao ji/ }).textContent).toContain("22 Nov");
    expect(document.body.textContent).not.toMatch(/[ऀ-ॿ]/);

    const row = mehta.parentElement;
    fireEvent.click(within(row).getByRole("button", { name: "Paid" }));
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    expect(present.mock.calls[0][0].intent).toBe("mark_paid");
    await waitFor(() => expect(screen.queryByRole("link", { name: /Mehta ji/ })).toBeNull());
    expect(screen.getByText("₹3,700")).toBeTruthy();
    expect(screen.getAllByText("₹250").length).toBeGreaterThan(0);
    // present() reads the lists again; the button does not ask a second time.
    expect(reads).toHaveBeenCalledTimes(2);
    reads.mockRestore();
  });
});
