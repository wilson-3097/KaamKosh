// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMockDelay } from "@/api";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import WebShopJobs from "./WebShopJobs.jsx";

const world = vi.hoisted(() => ({ me: null, fail: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));
// A test that sets `world.fail` to a refetch spy gets a failing jobs call.
vi.mock("@/data/queries.js", async (original) => {
  const real = await original();
  return {
    ...real,
    useJobs: (filters) => {
      const live = real.useJobs(filters);
      return world.fail
        ? { ...live, data: undefined, isError: true, error: new Error("x"), refetch: world.fail }
        : live;
    },
  };
});

beforeEach(() => {
  freshWorld();
  setMockDelay(0);
  world.fail = null;
});
afterEach(cleanup);

async function loginAsPerson(name) {
  const { token: _token, ...me } = await loginAs(name);
  world.me = me;
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}

function show({ lang = "en", path = "/jobs", voice = "idle", value } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name={voice} value={value}>
            <WebShopJobs now={CANVAS_NOW} />
            <Where />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

const rows = () => [...document.querySelectorAll("tr[data-job]")].map((r) => r.dataset.job);
const rowsLoaded = () => waitFor(() => expect(rows().length).toBeGreaterThan(0));
const cards = () => [...document.querySelectorAll("a[data-job]")].map((c) => c.dataset.job);
const cardsLoaded = () => waitFor(() => expect(cards().length).toBeGreaterThan(0));

describe("WebShopJobs as a technician", () => {
  beforeEach(() => loginAsPerson("raju"));

  it("draws the table with the tabs and their counts, the subtitle and no view control", async () => {
    show();
    await rowsLoaded();
    expect(screen.getByRole("heading", { name: "Job cards" })).toBeTruthy();
    expect(screen.getByText(/Meena Service Centre · /)).toBeTruthy();
    const mine = screen.getByRole("button", { name: /^Mine/ });
    expect(mine.getAttribute("aria-pressed")).toBe("true");
    expect(within(mine).getByText("3")).toBeTruthy();
    expect(within(screen.getByRole("button", { name: /^All/ })).getByText("14")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^This week/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Late/ })).toBeNull();
    expect(rows().sort()).toEqual(["135", "138", "141"]);
    expect(screen.queryByRole("group", { name: "Job cards" })).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Sentence" })).toBeNull(); // with a mic there is no text box
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
  });

  it("links every row to its job and hands the list address on", async () => {
    show({ path: "/jobs?tab=all" });
    await rowsLoaded();
    const link = screen.getAllByRole("link", { name: /Patel ji · Alto/ })[0];
    expect(link.getAttribute("href")).toBe("/jobs/136");
  });

  it("changes the tab with ?tab= and writes it back", async () => {
    show();
    await rowsLoaded();
    expect(rows()).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: /^All/ }));
    expect(screen.getByTestId("where").textContent).toBe("/jobs?tab=all");
    await waitFor(() => expect(rows()).toHaveLength(14));
    fireEvent.click(screen.getByRole("button", { name: /^Mine/ }));
    expect(screen.getByTestId("where").textContent).toBe("/jobs");
  });

  it("opens on the tab named in the address", async () => {
    show({ path: "/jobs?tab=all" });
    await waitFor(() => expect(rows()).toHaveLength(14));
    expect(screen.getByRole("button", { name: /^All/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("searches by name, plate or number with ?q=", async () => {
    show();
    await rowsLoaded();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Bolero" } });
    expect(screen.getByTestId("where").textContent).toBe("/jobs?q=Bolero");
    await waitFor(() => expect(rows()).toEqual(["135"]));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(await screen.findByText("No jobs match")).toBeTruthy();
    expect(rows()).toEqual([]);
  });

  it("marks a late job: the server's due label and the Late badge", async () => {
    show({ path: "/jobs?tab=all" });
    await rowsLoaded();
    const row = document.querySelector('tr[data-job="139"]');
    expect(within(row).getByText("Late")).toBeTruthy();
    expect(within(row).getByText("Yesterday")).toBeTruthy();
  });

  it("shows With you: the open jobs of the signed-in technician", async () => {
    show();
    await rowsLoaded();
    const card = screen.getByText("With you").closest("[data-card]");
    expect(
      within(card)
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual(["/jobs/141", "/jobs/138", "/jobs/135"]);
    expect(within(card).getByText(/Assignment is information, not a lock/)).toBeTruthy();
  });

  it("tints the row and shows Earlier visits only while a history answer is open", async () => {
    show({ voice: "history-shop" });
    await rowsLoaded();
    expect(document.querySelector('tr[data-job="141"]').hasAttribute("data-highlight")).toBe(true);
    expect(document.querySelector('tr[data-job="138"]').hasAttribute("data-highlight")).toBe(false);
    expect(screen.getByText("Earlier visits · Swift")).toBeTruthy();
    expect(screen.queryByText("With you")).toBeNull();
  });

  it("has no Earlier visits card and no tinted row without a history answer", async () => {
    show();
    await rowsLoaded();
    expect(document.querySelector("tr[data-highlight]")).toBeNull();
    expect(screen.queryByText(/Earlier visits/)).toBeNull();
  });

  it("speaks Hindi: tabs, columns and the subtitle", async () => {
    show({ lang: "hi" });
    await rowsLoaded();
    expect(screen.getByRole("button", { name: /^मेरे/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^सब/ })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "ताज़ा" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Filter" })).toBeTruthy();
    expect(screen.getByText(/Meena Service Centre · /)).toBeTruthy();
    expect(screen.getByText("आपके पास")).toBeTruthy();
  });
});

describe("WebShopJobs when the jobs fail to load", () => {
  it("draws the failed line and Retry calls refetch", async () => {
    await loginAsPerson("raju");
    world.fail = vi.fn();
    show();
    expect((await screen.findByRole("alert")).textContent).toContain("Could not load this.");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(world.fail).toHaveBeenCalled();
    expect(screen.queryByText("Team today")).toBeNull();
  });
});

describe("WebShopJobs as a manager", () => {
  beforeEach(() => loginAsPerson("meena"));

  it("opens on the board with the Table / Board control and the search", async () => {
    show();
    await cardsLoaded();
    const view = screen.getByRole("group", { name: "Job cards" });
    expect(within(view).getByRole("button", { name: "Board" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByRole("searchbox")).toBeTruthy();
    expect(screen.getByText("7 open · new job by voice, no form")).toBeTruthy();
    const columns = [...document.querySelectorAll("section[data-column]")].map(
      (c) => c.dataset.column,
    );
    expect(columns).toEqual(["new", "in_progress", "waiting_parts", "completed_today"]);
    expect(screen.queryByRole("button", { name: /^Open/ })).toBeNull();
  });

  it("puts each open job in its status column, Late and Repeat badges on the cards", async () => {
    show();
    await cardsLoaded();
    const column = (id) =>
      [...document.querySelector(`section[data-column="${id}"]`).querySelectorAll("a[data-job]")]
        .map((c) => c.dataset.job)
        .sort();
    expect(column("new")).toEqual(["141"]);
    expect(column("in_progress")).toEqual(["135", "136", "140"]);
    expect(column("waiting_parts")).toEqual(["137", "138", "139"]);
    const late = document.querySelector('a[data-job="139"]');
    expect(within(late).getByText("Late")).toBeTruthy();
    expect(late.getAttribute("href")).toBe("/jobs/139");
  });

  it("highlights the job just made and says so, only while the reply is open", async () => {
    show({ voice: "new_job", value: { highlightJobId: 141 } });
    await cardsLoaded();
    const card = document.querySelector('a[data-job="141"]');
    expect(card.hasAttribute("data-made")).toBe(true);
    expect(within(card).getByText("Just made")).toBeTruthy();
    expect(document.querySelectorAll("a[data-made]")).toHaveLength(1);
    cleanup();
    show();
    await cardsLoaded();
    expect(document.querySelector("a[data-made]")).toBeNull();
  });

  it("filters the board with the search", async () => {
    show();
    await cardsLoaded();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Splendor" } });
    expect(cards()).toEqual(["139"]);
  });

  it("switches to the table and back, writing ?view=", async () => {
    show();
    await cardsLoaded();
    fireEvent.click(screen.getByRole("button", { name: "Table" }));
    expect(screen.getByTestId("where").textContent).toBe("/jobs?view=table");
    await waitFor(() => expect(rows()).toHaveLength(7));
    expect(screen.getByRole("button", { name: /^Open/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("searchbox")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Board" }));
    expect(screen.getByTestId("where").textContent).toBe("/jobs?view=board");
    await cardsLoaded();
  });

  it("draws the Late view of the Home tile: the late jobs and the explaining subtitle", async () => {
    show({ path: "/jobs?view=table&filter=late" });
    await rowsLoaded();
    expect(rows().sort()).toEqual(["136", "139"]);
    expect(
      screen.getByText("Late: the due day is before today and the job is not completed"),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Late/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByText("With you")).toBeNull();
    expect(await screen.findByText("Team today")).toBeTruthy();
  });

  it("speaks Hindi: the board columns and the view control", async () => {
    show({ lang: "hi" });
    await cardsLoaded();
    expect(screen.getByText("आज Complete")).toBeTruthy();
    expect(screen.getByText("Parts का wait")).toBeTruthy();
    expect(screen.getByText("7 खुले · नया job बोलकर, कोई form नहीं")).toBeTruthy();
  });
});
