// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useSoloHome } from "./soloShared.tsx";

afterEach(cleanup);

// The list is sorted by latest activity: job 1 is the oldest but has the newest update (a part cost).
const jobs = [
  { id: 1, status: "completed", owed: true, due_amount: 500, at: "2026-12-07T10:00:00Z" },
  { id: 3, status: "completed", owed: true, due_amount: 300, at: "2026-12-05T10:00:00Z" },
  { id: 2, status: "completed", owed: true, due_amount: 200, at: "2026-12-01T10:00:00Z" },
];
vi.mock("@/data/queries.js", () => ({
  useJobs: () => ({ data: { jobs }, isError: false, refetch: vi.fn() }),
  useHisaab: () => ({ data: null }),
  useBrief: () => ({ data: { pending_total: 1000 }, isError: false, refetch: vi.fn() }),
}));
vi.mock("../gapShared.js", () => ({ useOwed: () => ({ total: 1000, count: 3 }) }));

describe("useSoloHome", () => {
  it("the oldest owing job is the lowest id, not the last in the list", () => {
    const { result } = renderHook(() => useSoloHome());
    expect(result.current.oldest?.id).toBe(1);
  });
});
