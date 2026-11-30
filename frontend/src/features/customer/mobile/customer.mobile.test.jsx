// @vitest-environment jsdom
// The phone's customer page on the mock world, with the customer page answer fed by hand.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { istDay } from "@/lib/format.js";
import MobileCustomer from "./MobileCustomer.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}

function show(path = "/customers/1", { lang = "en", voice } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle" value={voice}>
            <Routes>
              <Route path="/customers/:id" element={<MobileCustomer />} />
              <Route path="/jobs" element={<p>the jobs list</p>} />
            </Routes>
            <Where />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

/** The mock's customer page with a place, no phone, a change row and one visit still ahead. */
async function feed(over = {}) {
  const real = await api.customer(1);
  const tomorrow = istDay(new Date(Date.now() + 86400000));
  const [first, ...rest] = real.jobs;
  const ahead = {
    ...first,
    status: "new",
    due: tomorrow,
    visit_time: "10:00",
    labels: { ...first.labels, due: { en: "Tomorrow", hi: "कल" } },
  };
  const page = {
    ...real,
    customer: { ...real.customer, place: "Sector 14", place_hi: "सेक्टर 14", phone: null },
    jobs: [ahead, ...rest],
    latest: {
      ...real.latest,
      log: [
        {
          field: "customer",
          before: "Sector 12",
          after: "Sector 14",
          by: "Imran",
          at: new Date().toISOString(),
        },
      ],
    },
    ...over,
  };
  vi.spyOn(api, "customer").mockResolvedValue(page);
  return page;
}

describe("MobileCustomer", () => {
  it("draws the name, Place and Phone with pencils, the note, the stats and the dock hint", async () => {
    await feed();
    show();
    expect(await screen.findByRole("heading", { level: 1, name: "Sharma ji" })).toBeTruthy();
    expect(screen.getByText("Sector 14")).toBeTruthy();
    expect(screen.getByText("Not saved")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Change Place" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Change Phone" })).toBeTruthy();
    expect(screen.getByText(/^Place changed: Sector 12 to Sector 14, by voice, /)).toBeTruthy();
    for (const label of ["Jobs", "Billed", "Due"])
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    expect(screen.getByText("Speak about Sharma ji, no name needed")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Merge" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remind" })).toBeTruthy();
  });

  it("a job row opens that job's own page, and nothing is open beside the list", async () => {
    await feed();
    show();
    await screen.findByRole("heading", { level: 1, name: "Sharma ji" });
    const rows = [...document.querySelectorAll('a[href^="/jobs/"]')];
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => /^\/jobs\/\d+$/.test(row.getAttribute("href")))).toBe(true);
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(document.querySelector('[data-part="breakdown"]')).toBeNull();
  });

  it("draws Coming up with the visit chip for a job due ahead", async () => {
    await feed();
    show();
    await screen.findByText("Coming up");
    expect(screen.getByText("Visit 10:00")).toBeTruthy();
    expect(screen.getByText(/^Tomorrow, /)).toBeTruthy();
  });

  it("leaves Coming up and the note out when there is nothing to say", async () => {
    const page = await feed();
    vi.spyOn(api, "customer").mockResolvedValue({
      ...page,
      jobs: page.jobs.map((job) => ({ ...job, due: null, visit_time: null })),
      latest: { ...page.latest, log: [] },
    });
    show();
    await screen.findByText("Sector 14");
    expect(screen.queryByText("Coming up")).toBeNull();
    expect(screen.queryByText(/by voice/)).toBeNull();
  });

  it("saves a new place through the sheet and hands the answer to the reply", async () => {
    await feed();
    const present = vi.fn();
    const edit = vi.spyOn(api, "editContact");
    show("/customers/1", { voice: { present } });
    fireEvent.click(await screen.findByRole("button", { name: "Change Place" }));
    const sheet = await screen.findByRole("dialog");
    fireEvent.change(within(sheet).getByRole("textbox"), { target: { value: "Rohini" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "OK" }));
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    expect(edit).toHaveBeenCalledWith(expect.any(Number), { field: "place", value: "Rohini" });
  });

  it("sends a missing customer to the jobs list", async () => {
    show("/customers/9999");
    expect(await screen.findByText("the jobs list")).toBeTruthy();
  });

  it("sends a technician to the jobs list when the API answers not_allowed", async () => {
    vi.spyOn(api, "customer").mockRejectedValue({ code: "not_allowed" });
    show();
    expect(await screen.findByText("the jobs list")).toBeTruthy();
  });

  it("draws the words in Hindi", async () => {
    await feed();
    show("/customers/1", { lang: "hi" });
    expect(await screen.findByText("जगह")).toBeTruthy();
    expect(screen.getByText("सेव नहीं")).toBeTruthy();
    expect(screen.getByRole("button", { name: "जोड़ें" })).toBeTruthy();
  });
});
