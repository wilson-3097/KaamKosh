// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import WebSoloJob from "@/features/job/web/WebSoloJob.jsx";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { istDay } from "@/lib/format.js";
import WebCustomer from "./WebCustomer.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(cleanup);

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}

async function showOpen(path, options) {
  const page = await api.customer(1);
  return show(`${path}?job=${page.jobs[0].id}`, options);
}

function show(path, { lang = "en", voice } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle" value={voice}>
            <Routes>
              <Route path="/customers/:id" element={<WebCustomer />} />
              <Route path="/jobs/:id" element={<WebSoloJob />} />
              <Route path="/jobs" element={<p>the jobs list</p>} />
            </Routes>
            <Where />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("WebCustomer", () => {
  it("counts Still due by payment, so paid jobs owe nothing even when stats.pending is above zero", async () => {
    const real = await api.customer(1);
    vi.spyOn(api, "customer").mockResolvedValue({
      ...real,
      jobs: real.jobs.map((job) => ({ ...job, payment: "received", due_amount: 400 })),
      stats: { ...real.stats, pending: 1200 },
    });
    show("/customers/1");
    const due = (await screen.findByText("Still due")).parentElement;
    expect(due.textContent).toContain("₹0");
    vi.restoreAllMocks();
  });

  it("selects a job when its row is clicked anywhere", async () => {
    show("/customers/1");
    const rows = await waitFor(() => {
      const found = document.querySelectorAll("tr[data-job]");
      expect(found.length).toBeGreaterThan(1);
      return found;
    });
    const id = rows[1].getAttribute("data-job");
    fireEvent.click(within(rows[1]).getAllByRole("cell")[1]);
    await waitFor(() => expect(screen.getByTestId("where").textContent).toContain(`?job=${id}`));
  });

  it("draws the head, the selected job, the totals and the panel context", async () => {
    await showOpen("/customers/1");
    expect(await screen.findByRole("heading", { level: 1, name: "Sharma ji" })).toBeTruthy();
    expect(screen.getByText(/^Customer since /)).toBeTruthy();
    expect(
      screen
        .getAllByRole("link", { name: "Jobs" })
        .some((link) => link.getAttribute("href") === "/jobs"),
    ).toBe(true);
    expect(screen.getByRole("button", { name: "Merge customer" })).toBeTruthy();
    expect(screen.getByText("Selected job")).toBeTruthy();
    expect(screen.getByText("As said")).toBeTruthy();
    expect(screen.getByText("Details")).toBeTruthy();
    expect(screen.getByText("· no name needed")).toBeTruthy();
    expect(screen.getByText("Jobs here")).toBeTruthy();
  });

  it("draws the five field cards with pencils and Not said for a missing one", async () => {
    await showOpen("/customers/1");
    await screen.findByText("Selected job");
    for (const label of ["Finding", "Work done", "Amount", "Payment", "Parts cost"]) {
      expect(screen.getByRole("button", { name: `Edit ${label}` })).toBeTruthy();
    }
    expect(screen.getAllByText("Not said").length).toBeGreaterThan(0);
  });

  it("selects the newest job, or the one in ?job=, and a row of the table selects another", async () => {
    const page = await api.customer(1);
    expect(page.jobs.length).toBeGreaterThan(1);
    const [first, second] = page.jobs;
    show(`/customers/1?job=${second.id}`);
    await screen.findByText("Selected job");
    await waitFor(() =>
      expect(document.querySelector("[data-selected-job]")?.getAttribute("data-selected-job")).toBe(
        String(second.id),
      ),
    );
    const table = screen.getByRole("table", { name: "Jobs here" });
    const firstRow = table.querySelector(`tr[data-job="${first.id}"] a`);
    fireEvent.click(firstRow);
    expect(screen.getByTestId("where").textContent).toBe(`/customers/1?job=${first.id}`);
    await waitFor(() =>
      expect(document.querySelector("[data-selected-job]")?.getAttribute("data-selected-job")).toBe(
        String(first.id),
      ),
    );
  });

  it("edits the amount in place with Save and Cancel and hands the answer to the panel", async () => {
    const present = vi.fn();
    await showOpen("/customers/1", { voice: { present } });
    fireEvent.click(await screen.findByRole("button", { name: "Edit Amount" }));
    const field = screen.getByRole("textbox", { name: "Amount" });
    fireEvent.change(field, { target: { value: "777" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    expect(present.mock.calls[0][0].intent).toBe("correct");
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Amount" })).toBeNull());
  });

  it("closes the amount editor on Cancel and rejects an empty amount", async () => {
    await showOpen("/customers/1");
    fireEvent.click(await screen.findByRole("button", { name: "Edit Amount" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Amount" }), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("textbox", { name: "Amount" })).toBeNull();
  });

  it("merges into another customer after a confirm step", async () => {
    show("/customers/1");
    fireEvent.click(await screen.findByRole("button", { name: "Merge customer" }));
    const dialog = await screen.findByRole("dialog");
    const choice = await waitFor(() => {
      const found = within(dialog)
        .getAllByRole("button")
        .find((button) => /jobs?$/.test(button.textContent ?? ""));
      expect(found).toBeTruthy();
      return found;
    });
    fireEvent.click(choice);
    expect(within(dialog).getByText(/Merge Sharma ji into /)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Merge" }));
    await waitFor(() =>
      expect(screen.getByTestId("where").textContent).toMatch(/^\/customers\/(?!1$)\d+$/),
    );
  });

  it("shows the refusal line in the merge dialog", async () => {
    vi.spyOn(api, "mergeCustomer").mockRejectedValue({ code: "not_found" });
    show("/customers/1");
    fireEvent.click(await screen.findByRole("button", { name: "Merge customer" }));
    const dialog = await screen.findByRole("dialog");
    const choice = await waitFor(() => {
      const found = within(dialog)
        .getAllByRole("button")
        .find((button) => /jobs?$/.test(button.textContent ?? ""));
      expect(found).toBeTruthy();
      return found;
    });
    fireEvent.click(choice);
    fireEvent.click(within(dialog).getByRole("button", { name: "Merge" }));
    const alert = await within(dialog).findByRole("alert");
    expect(alert.textContent).toContain("Please try again.");
    vi.restoreAllMocks();
  });

  it("puts the keyboard in the pane's own sentence box for the pencils the API cannot edit", async () => {
    for (const label of ["Finding", "Work done", "Payment", "Parts cost"]) {
      // The pane stays open and the keyboard goes to its own box.
      await showOpen("/customers/1");
      fireEvent.click(await screen.findByRole("button", { name: `Edit ${label}` }));
      await waitFor(() =>
        expect(document.activeElement?.getAttribute("aria-label")).toBe(
          "Say or type: whose job, what you did, how much",
        ),
      );
      expect(screen.getByRole("complementary", { name: "Selected job" })).toBeTruthy();
      document.activeElement.blur();
      cleanup();
    }
  });

  it("draws a failed line with Retry when the selected job cannot be read", async () => {
    const page = await api.customer(1);
    const second = page.jobs[1];
    vi.spyOn(api, "job").mockRejectedValue({ code: "network" });
    show(`/customers/1?job=${second.id}`);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Could not load this.");
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeTruthy();
    vi.restoreAllMocks();
  });

  it("drops the ?job when the selected job is not found", async () => {
    const page = await api.customer(1);
    const second = page.jobs[1];
    vi.spyOn(api, "job").mockRejectedValue({ code: "not_found" });
    show(`/customers/1?job=${second.id}`);
    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe("/customers/1"));
    expect(screen.queryByText("Selected job")).toBeNull();
    vi.restoreAllMocks();
  });

  it("draws a failed line with Retry in the merge dialog when customers cannot load", async () => {
    show("/customers/1");
    const open = await screen.findByRole("button", { name: "Merge customer" });
    vi.spyOn(api, "jobs").mockRejectedValue({ code: "network" });
    fireEvent.click(open);
    const dialog = await screen.findByRole("dialog");
    const alert = await within(dialog).findByRole("alert");
    expect(alert.textContent).toContain("Could not load this.");
    expect(within(dialog).getByRole("button", { name: "Retry" })).toBeTruthy();
    expect(within(dialog).queryByText("No other customers.")).toBeNull();
    vi.restoreAllMocks();
  });

  it("returns focus to the Amount pencil after the editor closes", async () => {
    await showOpen("/customers/1");
    fireEvent.click(await screen.findByRole("button", { name: "Edit Amount" }));
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Amount" }), { key: "Escape" });
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Edit Amount" })),
    );
  });

  it("sends an unknown customer to /jobs", async () => {
    show("/customers/9999");
    expect(await screen.findByText("the jobs list")).toBeTruthy();
  });

  it("draws the Hindi words", async () => {
    const realCustomer = api.customer.bind(api);
    vi.spyOn(api, "customer").mockImplementation(async (id) => {
      const page = await realCustomer(id);
      const [first, ...rest] = page.latest.timeline;
      const diagnosis_t = { hi: "गैस लीक मिली", en: "Found a gas leak" };
      const timeline = [{ ...first, diagnosis: diagnosis_t.en, diagnosis_t }, ...rest];
      return { ...page, latest: { ...page.latest, timeline } };
    });
    await showOpen("/customers/1", { lang: "hi" });
    expect(await screen.findByText("चुना हुआ job")).toBeTruthy();
    expect(screen.getByText("यहाँ के job")).toBeTruthy();
    expect(screen.getByRole("button", { name: "बदलें Amount" })).toBeTruthy();
    // The selected job's diagnosis reads the hi half of diagnosis_t.
    expect(await screen.findByText("गैस लीक मिली")).toBeTruthy();
    expect(
      within(document.querySelector("[data-selected-job]")).queryByText("Found a gas leak"),
    ).toBeNull();
    vi.restoreAllMocks();
  });
});

describe("WebCustomer gap additions", () => {
  it("draws Details with Place and Phone, Coming up with the visit chip and the Actions pair", async () => {
    const real = await api.customer(1);
    const tomorrow = istDay(new Date(Date.now() + 86400000));
    const [first, ...rest] = real.jobs;
    vi.spyOn(api, "customer").mockResolvedValue({
      ...real,
      customer: { ...real.customer, place: "Sector 14", phone: null },
      jobs: [
        {
          ...first,
          status: "new",
          due: tomorrow,
          visit_time: "10:00",
          labels: { ...first.labels, due: { en: "Tomorrow", hi: "कल" } },
        },
        ...rest,
      ],
    });
    show("/customers/1");
    expect(await screen.findByText("Details")).toBeTruthy();
    expect(screen.getByText("Sector 14")).toBeTruthy();
    expect(screen.getByText("Not saved")).toBeTruthy();
    expect(screen.getByText("Coming up")).toBeTruthy();
    expect(screen.getAllByText("Visit 10:00").length).toBeGreaterThan(0);
    expect(screen.getByRole("columnheader", { name: "Work, as said" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remind" })).toBeTruthy();
    vi.restoreAllMocks();
  });

  it("saves a phone number from the pencil and hands the answer to the panel", async () => {
    const present = vi.fn();
    const edit = vi.spyOn(api, "editContact");
    show("/customers/1", { voice: { present } });
    fireEvent.click(await screen.findByRole("button", { name: "Change Phone" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Phone" }), {
      target: { value: "98765 43210" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    expect(edit).toHaveBeenCalledWith(expect.any(Number), { field: "phone", value: "9876543210" });
    vi.restoreAllMocks();
  });
});

describe("WebSoloJob", () => {
  it("shows the Selected job card alone for a job with no customer", async () => {
    const { jobs } = await api.jobs();
    const real = await api.job(jobs[0].id);
    vi.spyOn(api, "job").mockResolvedValue({
      ...real,
      job: { ...real.job, customer_id: null, customer: null },
    });
    show(`/jobs/${jobs[0].id}`);
    expect(await screen.findByText("Selected job")).toBeTruthy();
    expect(
      screen
        .getAllByRole("link", { name: "Jobs" })
        .some((link) => link.getAttribute("href") === "/jobs"),
    ).toBe(true);
    expect(screen.getByTestId("where").textContent).toBe(`/jobs/${jobs[0].id}`);
    vi.restoreAllMocks();
  });

  it("redirects a job with a customer to the customer page", async () => {
    const { jobs } = await api.jobs();
    const job = jobs.find((item) => item.customer_id);
    show(`/jobs/${job.id}`);
    await waitFor(() =>
      expect(screen.getByTestId("where").textContent).toBe(
        `/customers/${job.customer_id}?job=${job.id}`,
      ),
    );
  });
});
