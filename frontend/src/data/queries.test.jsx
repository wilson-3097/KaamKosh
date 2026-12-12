import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { KEYS } from "./keys.js";
import {
  REFRESH_MS,
  tradeIdOf,
  useHisaab,
  useJob,
  useJobs,
  usePendingCostRequests,
  useTrade,
} from "./queries.js";

afterEach(cleanup);

let session = { me: null };
vi.mock("@/session/index.jsx", () => ({ useSession: () => session }));

function render(hook) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(hook, { wrapper }) };
}

beforeEach(() => {
  freshWorld();
  setMockDelay(0);
  session = { me: null };
});

describe("the polled reads", () => {
  it("poll every 5 s when the account has the refresh feature, and not otherwise", async () => {
    await loginAs("meena");
    session = { me: { features: ["refresh"] } };
    const on = render(() => useJobs());
    await waitFor(() => expect(on.result.current.isSuccess).toBe(true));
    expect(
      on.client.getQueryCache().find({ queryKey: KEYS.jobs }).observers[0].options.refetchInterval,
    ).toBe(REFRESH_MS);
    session = { me: { features: [] } };
    const off = render(() => useJobs());
    await waitFor(() => expect(off.result.current.isSuccess).toBe(true));
    expect(
      off.client.getQueryCache().find({ queryKey: KEYS.jobs }).observers[0].options.refetchInterval,
    ).toBe(false);
  });

  it("useJob waits for a whole-number id", async () => {
    await loginAs("meena");
    const none = render(() => useJob("abc"));
    expect(none.result.current.fetchStatus).toBe("idle");
    const some = render(() => useJob("141"));
    await waitFor(() => expect(some.result.current.data?.job.number).toBe(141));
  });
});

describe("useHisaab", () => {
  it("reads the month asked and keeps the old page while the next one loads", async () => {
    await loginAs("imran");
    const { result, rerender } = render(({ month } = {}) => useHisaab(month));
    await waitFor(() => expect(result.current.data?.month).toBe("2026-11"));
    expect(result.current.isPlaceholderData).toBe(false);
    rerender({ month: "2026-10" });
    await waitFor(() => expect(result.current.data?.month).toBe("2026-10"));
  });
});

describe("useTrade", () => {
  it("reads a solo account's trade from its passport", async () => {
    await loginAs("imran");
    session = { me: { shop: { kind: "solo" } } };
    const { result } = render(() => useTrade());
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data.id).toBe("electrician");
    expect(result.current.data.label.en).toBe("Electrician");
  });

  it("does not ask for a team", async () => {
    await loginAs("meena");
    session = { me: { shop: { kind: "team" } } };
    const { result } = render(() => useTrade());
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("names the trade by its English label", () => {
    expect(tradeIdOf({ en: "Electrician" })).toBe("electrician");
    expect(tradeIdOf({ en: "Vehicle technician" })).toBe("vehicle");
    expect(tradeIdOf({ en: "Plumber" })).toBe("general");
    expect(tradeIdOf(null)).toBe("general");
  });
});

describe("usePendingCostRequests", () => {
  it("reads every open job and gives the requests nobody has answered", async () => {
    await loginAs("meena");
    const { jobs } = await api.jobs();
    const open = jobs.filter((job) => job.status !== "completed");
    const { result } = render(() => usePendingCostRequests(open));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.requests).toHaveLength(2));
    expect(result.current.requests.map((r) => r.job.number).sort()).toEqual([138, 139]);
    expect(result.current.loading).toBe(false);
  });

  it("is empty with no open jobs", () => {
    const { result } = render(() => usePendingCostRequests([]));
    expect(result.current.requests).toEqual([]);
  });
});
