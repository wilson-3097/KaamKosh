// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMockDelay } from "@/api";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import WebShopJob from "./WebShopJob.jsx";

const world = vi.hoisted(() => ({ me: null, detail: null, fail: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));
// A test that sets `world.detail` shows that JobDetail instead of the mock world's job.
vi.mock("@/data/queries.js", async (original) => {
  const real = await original();
  return {
    ...real,
    useJob: (id) => {
      const live = real.useJob(id);
      if (world.fail) {
        return {
          ...live,
          data: undefined,
          isError: true,
          error: new Error("x"),
          refetch: world.fail,
        };
      }
      return world.detail ? { ...live, data: world.detail, error: null, isError: false } : live;
    },
  };
});

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  world.detail = null;
  world.fail = null;
  const { token: _token, ...me } = await loginAs("meena");
  world.me = me;
});
afterEach(cleanup);

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}

function show({ lang = "en", path = "/jobs/141", state } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[state ? { pathname: path, state } : path]}>
          <StaticVoice name="idle">
            <Routes>
              <Route path="/jobs/:id" element={<WebShopJob now={CANVAS_NOW} />} />
              <Route path="*" element={null} />
            </Routes>
            <Where />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

/** The Back link of the page head (the top nav has a Job cards link too). */
const backLink = () =>
  screen.getAllByRole("link", { name: "Job cards" }).find((link) => !link.closest("nav"));

const L = (hi, en) => ({ hi, en });
const at = (hhmm) => `2026-11-26T${hhmm}:00+05:30`;
const item = (over) => ({
  id: 1,
  kind: "update",
  author: "Raju",
  author_hi: "Raju",
  at: at("10:42"),
  transcript: "",
  text: null,
  diagnosis: null,
  work_done: null,
  needs: null,
  work: null,
  amount: null,
  amount_kind: null,
  payment: null,
  status: null,
  old_amount: null,
  changed_by: null,
  changed_by_hi: null,
  decision: null,
  reason: null,
  decided_by: null,
  decided_by_hi: null,
  decided_at: null,
  deleted_by: null,
  deleted_by_hi: null,
  deleted_at: null,
  ...over,
});

/** Job 141 of the canvas (web-raju-job141): completed, confirmed, repeat, five updates. */
function canvasJob() {
  return {
    job: {
      id: 141,
      number: 141,
      customer_id: 8,
      customer: "Sharma ji",
      customer_hi: "Sharma ji",
      vehicle: "Swift",
      vehicle_hi: "Swift",
      plate_last4: "1234",
      status: "completed",
      total: 1200,
      payment: "received",
      paid: 1200,
      advance: 0,
      due_amount: 0,
      visit_time: null,
      due: "2026-11-29",
      is_repeat: true,
      assignee: "Raju",
      assignee_hi: "Raju",
      overdue: false,
      confirmed: true,
      confirmed_by: "Meena",
      confirmed_by_hi: "Meena",
      confirmed_at: "2026-11-28T18:05:00+05:30",
      completed_at: at("12:10"),
      work: null,
      at: at("18:05"),
      complaint: "Brake se awaaz aa rahi hai",
      complaint_t: L("Brake से आवाज़ आ रही है", "Brake se awaaz aa rahi hai"),
      place: null,
      place_hi: null,
      visit_number: 3,
    },
    neighbors: { prev_id: 140, next_id: null },
    timeline: [
      item({
        id: 1,
        text: L("आगे के brake pad घिस गए हैं", "aage ke brake pad ghis gaye hain, naye lagane padenge"),
        diagnosis: "aage ke brake pad ghis gaye hain",
        needs: "naye lagane padenge",
        amount: 1500,
        amount_kind: "estimate",
        status: "in_progress",
        kind: "cost_request",
        decision: "yes",
        decided_by: "Meena",
        decided_at: at("10:50"),
      }),
      item({
        id: 2,
        at: at("12:10"),
        text: L(
          "नए brake pad लगा दिए",
          "naye brake pad laga diye, pandrah sau rupaye, gaadi de di",
        ),
        work_done: "naye brake pad laga diye",
        amount: 1200,
        old_amount: 1500,
        amount_kind: "charged",
        status: "completed",
        changed_by: "Raju",
      }),
      item({
        id: 3,
        author: "Salim",
        at: at("12:15"),
        text: L("1500 रुपये लिए", "1500 rupaye liye"),
        deleted_at: at("12:16"),
        deleted_by: "Salim",
      }),
      item({
        id: 4,
        at: at("12:20"),
        text: L("1200 रुपये लिए", "1200 rupaye liye"),
        amount: 1200,
        amount_kind: "payment",
        payment: "received",
      }),
    ],
    changes: [
      {
        id: 1,
        update_id: 2,
        field: "amount",
        old_value: "1500",
        new_value: "1200",
        by: "Raju",
        by_hi: "Raju",
        at: at("12:11"),
      },
    ],
    items: [],
    earlier: [
      {
        id: 120,
        number: 120,
        at: "2026-08-12T11:00:00+05:30",
        work: "clutch plate badli",
        amount: 3400,
      },
      {
        id: 96,
        number: 96,
        at: "2026-03-03T11:00:00+05:30",
        work: "general service",
        amount: 2100,
      },
    ],
  };
}

describe("WebShopJob on the canvas job", () => {
  beforeEach(() => {
    world.detail = canvasJob();
  });

  it("draws the head: title, job number, stamp, back link", () => {
    show();
    const head = screen.getByRole("heading", { level: 1 });
    expect(head.textContent).toBe("Sharma ji · Swift");
    expect(screen.getByText(/^Job 141 · /)).toBeTruthy();
    expect(document.querySelector("[data-stamp]").dataset.stamp).toBe("paid");
    expect(backLink().getAttribute("href")).toBe("/jobs");
  });

  it("goes back to the list as it was (tab and search)", () => {
    show({ state: { from: "/jobs?filter=late&q=sh" } });
    expect(backLink().getAttribute("href")).toBe("/jobs?filter=late&q=sh");
  });

  it("draws the four money tiles, the bill, My cost and the money card for a manager", () => {
    const { container } = show();
    const tiles = container.querySelector('[data-part="money-tiles"]');
    expect(tiles.querySelector('[data-tile="billed"]').textContent).toContain("Billed");
    expect(tiles.querySelector('[data-tile="left"]').dataset.tone).toBe("oweOk");
    expect(tiles.querySelector('[data-tile="profit"]').dataset.tone).toBe("open");
    expect(container.querySelector('[data-part="bill"]').textContent).toContain("₹1,200");
    expect(container.querySelector('[data-part="my-cost"]')).toBeTruthy();
    expect(container.querySelector('[data-part="profit-line"]').textContent).toContain(
      "Profit not known",
    );
    expect(container.querySelector('[data-part="money-card"]')).toBeTruthy();
    expect(container.querySelector('[data-part="actions"]')).toBeTruthy();
  });

  it("shows a technician no money anywhere", async () => {
    const { token: _token, ...tech } = await loginAs("raju");
    world.me = tech;
    const { container } = show();
    for (const part of ["money-tiles", "bill", "my-cost", "money-card", "actions"])
      expect(container.querySelector(`[data-part="${part}"]`)).toBeNull();
    expect(document.querySelector("[data-stamp]")).toBeNull();
    expect(screen.queryByText("Amount")).toBeNull();
    expect(screen.queryByText("Payment")).toBeNull();
    expect(screen.queryByText("Payment received")).toBeNull();
    expect(screen.queryByText("Bill made")).toBeNull();
    expect(screen.getByText("Finding")).toBeTruthy();
  });

  it("merges progress and updates in one rail, oldest first, with the next step last", () => {
    show();
    const steps = [...document.querySelectorAll('[data-part="timeline"] li')].map(
      (li) => li.querySelector("b").textContent,
    );
    // logged, the request, the finished + bill update, the payment; the removed update is not there
    expect(steps[0]).toBe("Job logged");
    expect(steps).toContain("Payment received");
    expect(steps.length).toBe(4);
    expect(document.querySelectorAll('[data-part="timeline"]')).toHaveLength(1);
  });

  it("draws the Confirmed card and the Earlier visits", () => {
    show();
    const confirmed = screen.getByText("Meena gave the OK, Sat 18:05").closest("[data-card]");
    expect(confirmed.textContent).toContain("Only Meena can change this job now.");
    const earlier = screen.getByText("Earlier visits").closest("[data-card]");
    expect(within(earlier).getByText("Aug 12")).toBeTruthy();
    expect(within(earlier).getByText("₹3,400")).toBeTruthy();
  });

  it("scopes the voice panel to the job with the context chip", () => {
    show();
    expect(screen.getByText(/Sharma ji · Job 141/)).toBeTruthy();
  });

  it("disables Next at the last job and opens the neighbour with Previous", () => {
    show();
    expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getByTestId("where").textContent).toBe("/jobs/140");
  });

  it("disables Previous at the first job", () => {
    const detail = canvasJob();
    detail.neighbors = { prev_id: null, next_id: 142 };
    world.detail = detail;
    show();
    expect(screen.getByRole("button", { name: "Previous" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(false);
  });

  it("speaks Hindi: tiles, rail and notes", () => {
    show({ lang: "hi" });
    expect(screen.getByRole("button", { name: /पिछला/ })).toBeTruthy();
    expect(screen.getByText("मिले")).toBeTruthy();
    expect(screen.getByText("Meena ने OK दिया, शनि 18:05")).toBeTruthy();
  });
});

describe("WebShopJob on the mock world", () => {
  it("shows a job of the shop and the waiting cost request", async () => {
    show({ path: "/jobs/139" });
    expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
    await waitFor(() => expect(document.querySelector("[data-cost-request]")).not.toBeNull());
    expect(backLink()).toBeTruthy();
  });

  it("goes to the list when the job is gone", async () => {
    show({ path: "/jobs/99999" });
    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe("/jobs"));
  });

  it("disables Previous on the shop's first job and Next on its last", async () => {
    show({ path: "/jobs/120" });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Previous" }).hasAttribute("disabled")).toBe(true),
    );
    cleanup();
    show({ path: "/jobs/141" });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(true),
    );
  });
});

describe("WebShopJob when the job fails to load", () => {
  it("draws the failed line and Retry calls refetch", async () => {
    world.fail = vi.fn();
    show();
    expect((await screen.findByRole("alert")).textContent).toContain("Could not load this.");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(world.fail).toHaveBeenCalled();
  });
});
