import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { KEYS } from "./keys.js";
import {
  useCancelHeld,
  useCommitHeld,
  useDeleteWord,
  useEditContact,
  useEditJob,
  useExportJobs,
} from "./mutations.js";
import { useBill, useBrief, useHints, useJobs, useToday, useWords } from "./queries.js";

afterEach(cleanup);

vi.mock("@/session/index.jsx", () => ({ useSession: () => ({ me: { features: [] } }) }));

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
});

describe("useJobs with filters", () => {
  it("no filters keeps the key it always had; filtered lists live under it", async () => {
    await loginAs("meena");
    const plain = render(() => useJobs());
    await waitFor(() => expect(plain.result.current.isSuccess).toBe(true));
    expect(plain.client.getQueryCache().find({ queryKey: KEYS.jobs })).toBeTruthy();
    expect(plain.result.current.data.counts.all).toBeGreaterThan(0);

    const filtered = render(({ f } = { f: { payment: "due" } }) => useJobs(f));
    await waitFor(() => expect(filtered.result.current.isSuccess).toBe(true));
    expect(filtered.result.current.data.jobs.every((j) => j.due_amount > 0)).toBe(true);
    expect(
      filtered.client.getQueryCache().find({ queryKey: KEYS.jobsFiltered({ payment: "due" }) }),
    ).toBeTruthy();
    // invalidating ["jobs"] reaches the filtered list too
    expect(KEYS.jobsFiltered({ payment: "due" }).slice(0, 1)).toEqual(KEYS.jobs);
  });

  it("changing the filters keeps the old list on screen until the new one is in", async () => {
    await loginAs("meena");
    const { result, rerender } = render(({ f } = { f: { payment: "due" } }) => useJobs(f));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    rerender({ f: { payment: "paid" } });
    expect(result.current.data).toBeDefined();
    await waitFor(() => expect(result.current.isPlaceholderData).toBe(false));
  });
});

describe("the new reads", () => {
  it("hints, brief, today, words and the bill", async () => {
    await loginAs("meena");
    const hints = render(() => useHints("jobs"));
    const brief = render(() => useBrief());
    const today = render(() => useToday());
    const words = render(() => useWords());
    await waitFor(() => expect(hints.result.current.data?.hints.length).toBeGreaterThan(0));
    await waitFor(() => expect(brief.result.current.data?.line).toBeTruthy());
    await waitFor(() => expect(today.result.current.data?.line).toBeTruthy());
    await waitFor(() => expect(words.result.current.data?.words.length).toBeGreaterThan(0));
    const { jobs } = await api.jobs();
    const job = jobs.find((j) => j.total > 0);
    const bill = render(() => useBill(job.id, "bill"));
    await waitFor(() => expect(bill.result.current.data?.kind).toBe("bill"));
  });

  it("waits when told to, and for a real job id", async () => {
    await loginAs("meena");
    expect(render(() => useHints("jobs", { enabled: false })).result.current.fetchStatus).toBe(
      "idle",
    );
    expect(render(() => useWords({ enabled: false })).result.current.fetchStatus).toBe("idle");
    expect(render(() => useBill("abc", "bill")).result.current.fetchStatus).toBe("idle");
    expect(render(() => useBill(37, "bill", { enabled: false })).result.current.fetchStatus).toBe(
      "idle",
    );
  });
});

describe("the writes refresh what they make stale", () => {
  it("an edit refreshes the lists, the job page and the customer page", async () => {
    await loginAs("meena");
    const { jobs } = await api.jobs();
    const job = jobs.find((j) => j.customer_id);
    const { client, result } = render(() => useEditJob());
    const spy = vi.spyOn(client, "invalidateQueries");
    await act(async () => {
      await result.current.mutateAsync({
        id: job.id,
        field: "complaint",
        value: "A new complaint",
      });
    });
    const keys = spy.mock.calls.map(([arg]) => arg.queryKey[0]);
    expect(keys).toEqual(
      expect.arrayContaining(["jobs", "job", "summary", "customer", "brief", "today", "words"]),
    );
  });

  it("a refused edit (a technician's phone change) refreshes nothing", async () => {
    await loginAs("raju");
    const { jobs } = await api.jobs();
    const { client, result } = render(() => useEditContact());
    const spy = vi.spyOn(client, "invalidateQueries");
    let reply;
    await act(async () => {
      reply = await result.current.mutateAsync({
        jobId: jobs[0].id,
        field: "phone",
        value: "9876543210",
      });
    });
    expect(reply.refused.code).toBe("not_allowed");
    expect(spy).not.toHaveBeenCalled();
  });

  it("commit refreshes when it saved; cancel refreshes nothing", async () => {
    await loginAs("meena");
    const held = await api.say({
      screen: "jobs",
      source: "typed",
      text: "Sharma ji ki Swift, brake pad lagaye, 1500 liye",
      hold: true,
    });
    const commit = render(() => useCommitHeld());
    const commitSpy = vi.spyOn(commit.client, "invalidateQueries");
    await act(async () => {
      await commit.result.current.mutateAsync(held.held.id);
    });
    expect(commitSpy).toHaveBeenCalled();
    const second = await api.say({
      screen: "jobs",
      source: "typed",
      text: "Sharma ji ki Swift, brake pad lagaye, 900 liye",
      hold: true,
    });
    const cancel = render(() => useCancelHeld());
    const cancelSpy = vi.spyOn(cancel.client, "invalidateQueries");
    await act(async () => {
      await cancel.result.current.mutateAsync(second.held.id);
    });
    expect(cancelSpy).not.toHaveBeenCalled();
  });

  it("deleting a word refreshes the words; the export is the filtered file", async () => {
    await loginAs("meena");
    const { words } = await api.words();
    const del = render(() => useDeleteWord());
    const spy = vi.spyOn(del.client, "invalidateQueries");
    await act(async () => {
      await del.result.current.mutateAsync(words[0]);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: KEYS.words });
    const exp = render(() => useExportJobs());
    let file;
    await act(async () => {
      file = await exp.result.current.mutateAsync({ payment: "due" });
    });
    expect(file.filename).toBe("kaamkosh-jobs.pdf");
  });
});
