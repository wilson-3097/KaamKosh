// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/api";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import ActionsCard from "./ActionsCard.tsx";
import CommunityPage from "./CommunityPage.tsx";
import type { Community } from "./types.ts";

vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: null, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/layouts/MobileShell.jsx", () => ({
  default: ({ children }: { children: unknown }) => <main>{children as never}</main>,
}));
vi.mock("@/layouts/WebShell.jsx", () => ({
  default: ({ children }: { children: unknown }) => <main>{children as never}</main>,
}));
const wide = vi.hoisted(() => ({ on: false }));
vi.mock("@/layouts/useIsWide.js", () => ({ useIsWide: () => wide.on }));

const sam = {
  user_id: 2,
  name: "Salim",
  trade: "Electrician",
  area: "Marol",
  phone: "98765 43210",
  free: true,
};
const base: Community = {
  area: "Andheri East",
  members: 14,
  sample: true,
  me: {
    user_id: 1,
    name: "Imran",
    trade: "Electrician",
    area: "Andheri East",
    free: false,
    show_phone: true,
    can_offer: true,
  },
  jobs_today: 5,
  rates: {
    parts: [{ item: "MCB 32A", low: 280, high: 340, yours: 340, verdict: "over", diff: 40 }],
    labour: [{ item: "Fan repair", low: 300, high: 500, yours: 250, verdict: "under", diff: 150 }],
  },
  offers: [
    {
      id: 1,
      text: "Geyser not heating",
      trade: "Electrician",
      area: "Marol",
      day: "today",
      by: sam,
      status: "open",
      mine: false,
      taken_by_me: false,
      customer: null,
    },
  ],
  my_offers: [],
  my_open_jobs: [{ job_id: 9, work: "Inverter fitting", customer: "Deshmukh ji" }],
  parts: [{ id: 3, text: "1.5 ton compressor", price_text: "₹6,200", by: sam, mine: false }],
  asks: [{ id: 4, text: "Inverter battery 150 Ah", by: sam, mine: false, have: [], i_have: false }],
  people: [sam],
};

function show(ui: React.ReactElement, path = "/community") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial="en">
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}
const calls = api as unknown as Record<string, unknown>;

beforeEach(() => {
  wide.on = false;
  localStorage.clear();
  calls.community = vi.fn().mockResolvedValue(base);
  calls.communityActions = vi.fn().mockResolvedValue({ actions: [] });
});
afterEach(cleanup);

describe("Community", () => {
  it("draws the header, the notice once, and each section behind the switch", async () => {
    show(<CommunityPage />);
    expect(await screen.findByText("Andheri East · 14 technicians · sample data")).toBeTruthy();
    expect(screen.getByText(/visible to other KaamKosh technicians/)).toBeTruthy();
    expect(screen.getByText("MCB 32A")).toBeTruthy();
    expect(screen.getByText("₹280–₹340")).toBeTruthy();
    expect(screen.getByText("₹40 over")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Work you do" }));
    expect(screen.getByText("₹150 under")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Work" }));
    expect(screen.getByText("You have 5 open jobs")).toBeTruthy();
    expect(screen.getByText("Geyser not heating")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Parts" }));
    expect(screen.getByText("1.5 ton compressor")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.queryByText("1.5 ton compressor")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "People" }));
    expect(screen.getByText("Salim")).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Hide my number" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByText(/visible to other/)).toBeNull();
    expect(localStorage.getItem("kk-community-notice")).toBe("1");
  });

  it("on the phone the voice context is the Community screen, and is cleared on leaving", async () => {
    const setContext = vi.fn();
    const { unmount } = show(
      <VoiceContext.Provider value={{ setContext } as never}>
        <CommunityPage />
      </VoiceContext.Provider>,
    );
    await screen.findByText("MCB 32A");
    expect(setContext).toHaveBeenCalledWith({ screen: "community", jobId: null });
    unmount();
    expect(setContext).toHaveBeenLastCalledWith({ screen: "jobs", jobId: null });
  });

  it("takes an open job and offers one of mine", async () => {
    const take = vi.fn().mockResolvedValue({});
    const post = vi.fn().mockResolvedValue({});
    calls.communityTake = take;
    calls.communityPost = post;
    show(<CommunityPage />, "/community?s=work");
    fireEvent.click(await screen.findByRole("button", { name: "I can take it" }));
    await waitFor(() => expect(take).toHaveBeenCalledWith(1));
    fireEvent.click(screen.getByRole("button", { name: "Offer a job" }));
    fireEvent.click(screen.getByRole("button", { name: "Offer" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith({ kind: "job_offer", text: "Inverter fitting", job_id: 9 }),
    );
  });

  it("says so when someone took it first", async () => {
    calls.communityTake = vi.fn().mockRejectedValue({ status: 409 });
    show(<CommunityPage />, "/community?s=work");
    fireEvent.click(await screen.findByRole("button", { name: "I can take it" }));
    expect(await screen.findByText("Someone took it first")).toBeTruthy();
  });

  it("hides Work when the person cannot offer", async () => {
    calls.community = vi.fn().mockResolvedValue({ ...base, me: { ...base.me, can_offer: false } });
    show(<CommunityPage />, "/community?s=work");
    await screen.findByText("MCB 32A");
    expect(screen.queryByRole("tab", { name: "Work" })).toBeNull();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
  });

  it("draws all four sections in two columns on the web", async () => {
    wide.on = true;
    show(<CommunityPage />);
    expect(await screen.findByText("MCB 32A")).toBeTruthy();
    expect(screen.getByText("Open jobs near you")).toBeTruthy();
    expect(screen.getByText("Available near you")).toBeTruthy();
    expect(screen.getAllByText("Salim").length).toBeGreaterThan(0);
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("shows one quiet line and Retry when the read fails", async () => {
    const fail = vi.fn().mockRejectedValue({ code: "server_error", status: 500 });
    calls.community = fail;
    show(<CommunityPage />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(fail.mock.calls.length).toBeGreaterThan(1));
  });
});

describe("Do this next", () => {
  it("draws one row and one button per action", async () => {
    calls.communityActions = vi.fn().mockResolvedValue({
      actions: [
        { id: "service_due", count: 3 },
        { id: "parts_over", amount: 130 },
        { id: "rate_under", item: "Fan repair", diff: 150, yours: 250, low: 300, high: 500 },
        { id: "share_work", count: 5, amount: 2 },
      ],
    });
    show(<ActionsCard />, "/hisaab");
    expect(await screen.findByText("Customers due for service: 3")).toBeTruthy();
    expect(screen.getByText("You paid ₹130 over on parts")).toBeTruthy();
    expect(screen.getByText("Fan repair: ₹150 under the area")).toBeTruthy();
    expect(screen.getByText("5 open jobs, 2 people are free")).toBeTruthy();
    expect(screen.getByText("You ₹250 · area ₹300–₹500")).toBeTruthy();
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      "/pending",
      "/community?s=rates&r=parts",
      "/community?s=rates&r=labour",
      "/community?s=work",
    ]);
  });

  it("draws nothing when there are no actions or the read fails", async () => {
    const { container } = show(<ActionsCard />);
    await waitFor(() =>
      expect((calls.communityActions as ReturnType<typeof vi.fn>).mock.calls.length).toBe(1),
    );
    expect(container.textContent).toBe("");
    cleanup();
    calls.communityActions = vi.fn().mockRejectedValue({ status: 500 });
    const again = show(<ActionsCard />);
    await waitFor(() =>
      expect((calls.communityActions as ReturnType<typeof vi.fn>).mock.calls.length).toBe(1),
    );
    expect(again.container.textContent).toBe("");
  });
});
