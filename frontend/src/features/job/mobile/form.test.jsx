// @vitest-environment jsdom
// The job page as a form (en-gap-job-form), the field edit sheet (en-gap-edit-sheet) and the
// bill sheet (en-gap-bill): behaviour with the mock API and fixtures.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import BillSheet from "@/features/bill/mobile/BillSheet.jsx";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { changeValue } from "../changeLog.js";
import { BillCard, ChangesCard } from "./JobFormParts.jsx";
import MobileShopJob from "./MobileShopJob.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));

// The delete/assign calls (docs/architecture/api-job-edit.md) may land after these tests: spy on them either way.
function spyApi(name) {
  if (!(name in api)) api[name] = () => Promise.reject(new Error(`${name} is not in the seam yet`));
  return vi.spyOn(api, name);
}

async function as(who) {
  const { token: _token, ...me } = await loginAs(who);
  world.me = me;
}

beforeEach(() => {
  freshWorld();
  setMockDelay(0);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// The job page opens with its rows closed: open every one.
function openRows() {
  for (const button of document.querySelectorAll(
    '[data-part="job-rows"] button[aria-expanded="false"]',
  ))
    fireEvent.click(button);
}

/** Wait for the job page, then open its rows. */
async function openPage() {
  await screen.findByRole("button", { name: /^With/ });
  openRows();
}

function wrap(children, { voice, lang = "en", path = "/jobs/126" } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle" value={voice}>
            <Routes>
              <Route path="/jobs/:id" element={children} />
              <Route path="/jobs" element={<p>JOBS PAGE</p>} />
            </Routes>
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

const T = (key, _vars) => {
  const words = {
    "status.in_progress": "In Progress",
    "status.completed": "Completed",
    "pay.received": "Received",
  };
  return words[key] ?? key;
};

function detail(over = {}) {
  return {
    job: {
      id: 9,
      total: 2800,
      paid: 500,
      advance: 500,
      due_amount: 2300,
      discount: 200,
      amount_kind: "total",
      estimate: null,
      ...over.job,
    },
    items: [
      { id: 1, description: "Suspension bush set", amount: 1900 },
      { id: 2, description: "Labour", amount: 1100 },
    ],
    items_total: 3000,
    timeline: [{ id: 77, text: { en: "do sau kam kar do", hi: "do sau kam kar do" } }],
    log: [
      {
        id: 1,
        update_id: 77,
        field: "amount",
        before: "3000",
        after: "2800",
        by: "Meena",
        by_hi: "मीना",
        at: "2020-01-01T10:30:00.000Z",
      },
      {
        id: 2,
        update_id: null,
        field: "status",
        before: "in_progress",
        after: "completed",
        by: "Salim",
        by_hi: "सलीम",
        at: "2020-01-01T09:00:00.000Z",
      },
    ],
    ...over.detail,
  };
}

function inLang(node) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <LanguageProvider initial="en">{node}</LanguageProvider>
    </QueryClientProvider>
  );
}

describe("BillCard", () => {
  const rowsOf = (container) =>
    [...container.querySelectorAll("[data-row]")].map((row) => [
      row.getAttribute("data-row"),
      row.textContent,
    ]);

  it("always draws Task | Charged | Cost with a Total, the profit right after it, then discount, advance and balance", () => {
    const { container } = render(inLang(<BillCard detail={detail()} />));
    expect(rowsOf(container)).toEqual([
      ["bd-head", "TaskChargedCost"],
      ["bd-task", "Suspension bush set₹1,900–"],
      ["bd-task", "Labour₹1,100–"],
      ["bd-total", "Total₹2,800–"],
      ["profit", "ProfitNo cost said₹2,800"],
      ["discount", "Discount− ₹200"],
      ["advance", "Advance Received− ₹500"],
      ["balance", "Balance Due₹2,300"],
    ]);
  });

  it("draws the table for a job with one amount and no parts cost: one row, cost dashed", () => {
    const one = detail({
      job: {
        discount: null,
        advance: 0,
        paid: 0,
        due_amount: 650,
        total: 650,
        work: { en: "geyser thermostat", hi: "geyser thermostat" },
      },
      detail: { items: [], items_total: 0 },
    });
    const { container } = render(inLang(<BillCard detail={one} />));
    const rows = rowsOf(container);
    expect(rows[1]).toEqual(["bd-task", "geyser thermostat₹650–"]);
    expect(rows[2]).toEqual(["bd-total", "Total₹650–"]);
    expect(container.querySelectorAll('[data-row="profit"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-part="breakdown"]')).toHaveLength(1);
  });

  it("says Profit in green on one line under the Total when a cost is known", () => {
    const withCost = detail({
      job: { discount: null, cost: 800, profit: 2000 },
      detail: {
        breakdown: [
          { task: "bush set", charged: 1900, cost: 500 },
          { task: "Labour", charged: 900, cost: 300 },
        ],
      },
    });
    const { container } = render(inLang(<BillCard detail={withCost} />));
    const profit = container.querySelector('[data-row="profit"]');
    expect(profit.textContent).toBe("Profit₹2,000");
    expect(profit.getAttribute("style")).toContain("rgb(21, 128, 61)");
    expect(rowsOf(container).find(([kind]) => kind === "bd-total")[1]).toBe("Total₹2,800₹800");
  });

  it("says Loss in red, without a minus, when the cost is above the charge", () => {
    const loss = detail({
      job: { discount: null, total: 500, cost: 700, profit: -200 },
      detail: { items: [], breakdown: [{ task: "fan", charged: 500, cost: 700 }] },
    });
    const { container } = render(inLang(<BillCard detail={loss} />));
    const profit = container.querySelector('[data-row="profit"]');
    expect(profit.textContent).toBe("Loss₹200");
    expect(profit.getAttribute("style")).toContain("var(--danger-text)");
  });

  it("says an estimate is not added, and still draws the table for a job with no amount", () => {
    const estimate = detail({
      job: {
        total: 0,
        paid: 0,
        advance: 0,
        due_amount: 0,
        discount: null,
        amount_kind: "estimate",
        estimate: { amount: 1500 },
      },
      detail: { items: [], items_total: 0 },
    });
    const { container } = render(inLang(<BillCard detail={estimate} />));
    expect(screen.getByText("Estimate ₹1,500 · not added")).toBeTruthy();
    expect(container.querySelector('[data-row="bd-total"]').textContent).toBe("Total––");
    expect(container.querySelector('[data-row="profit"]')).toBeNull();
  });
});

describe("ChangesCard", () => {
  it("lists who changed what, before to after, with the sentence it was said in", () => {
    const { container } = render(inLang(<ChangesCard detail={detail()} />));
    const rows = container.querySelectorAll("[data-change]");
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain("Meena · Amount ₹3,000 → ₹2,800");
    expect(rows[0].textContent).toContain("“do sau kam kar do”");
    expect(rows[1].textContent).toContain("Salim · Status In Progress → Completed");
    expect(rows[1].textContent).toContain("Jan 1");
  });

  it("draws nothing without a log; a new value has no arrow", () => {
    const none = render(inLang(<ChangesCard detail={detail({ detail: { log: [] } })} />));
    expect(none.container.querySelector('[data-part="changes"]')).toBeNull();
    expect(changeValue(T, "en", "amount", null)).toBeNull();
    expect(changeValue(T, "en", "amount", "450")).toBe("₹450");
  });

  it("words every column as the job page does: no column name, id or timestamp reaches the list", () => {
    const row = (id, field, before, after) => ({
      id,
      update_id: null,
      field,
      before,
      after,
      by: "Meena",
      by_hi: "मीना",
      at: "2020-01-01T10:30:00.000Z",
    });
    const log = [
      row(1, "diagnosis", null, "tyre mein hawa kam"),
      row(2, "due_date", "2020-01-02", "2020-01-05"),
      row(3, "assigned_to", "4", "6"),
      row(4, "deleted_at", null, "2020-01-01T10:29:00.000Z"),
      row(5, "internal_flag", null, "1"),
    ];
    const { container } = render(inLang(<ChangesCard detail={detail({ detail: { log } })} />));
    const rows = [...container.querySelectorAll("[data-change]")].map((el) => el.textContent);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain("Meena · Finding tyre mein hawa kam");
    expect(rows[1]).toContain("Meena · Due Jan 2 → Jan 5");
    expect(rows[2]).toContain("Meena · With");
    expect(rows[3]).toContain("Meena · Removed");
    const text = container.textContent;
    for (const raw of ["diagnosis", "due_date", "assigned_to", "deleted_at", "T10:29", "internal"])
      expect(text).not.toContain(raw);
  });
});

describe("MobileShopJob as a form", () => {
  it("shows the manager the bill, and Send bill, no Remove on a confirmed job; the technician none of them", async () => {
    await as("meena");
    const first = wrap(<MobileShopJob />, { path: "/jobs/126" });
    expect(await screen.findByRole("button", { name: "Send Bill" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Delete Job" })).toBeNull();
    expect(screen.getByText("Bill")).toBeTruthy();
    expect(document.querySelectorAll('[data-part="breakdown"]')).toHaveLength(1);
    first.unmount();
    cleanup();
    await as("raju");
    wrap(<MobileShopJob />, { path: "/jobs/126" });
    await screen.findByText("Updates");
    expect(screen.queryByRole("button", { name: "Send Bill" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete Job" })).toBeNull();
  });

  it("opens the bill sheet from Send bill", async () => {
    await as("meena");
    wrap(<MobileShopJob />, { path: "/jobs/126" });
    fireEvent.click(await screen.findByRole("button", { name: "Send Bill" }));
    expect(await screen.findByRole("heading", { name: "Send Bill" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bill" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("Delete job asks first, then removes through the API with Undo and goes back to Jobs", async () => {
    await as("meena");
    const present = vi.fn();
    const remove = spyApi("removeJob").mockResolvedValue({
      intent: "remove_job",
      receipt: { status: "done" },
      card: { kind: "done", can_undo: true },
    });
    wrap(<MobileShopJob />, { path: "/jobs/139", voice: { present } });
    fireEvent.click(await screen.findByRole("button", { name: "Delete Job" }));
    expect(screen.getByText("Delete this job? You can undo it.")).toBeTruthy();
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Delete Job" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete Job" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, Delete" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(remove).toHaveBeenCalledWith(139);
    expect(await screen.findByText("JOBS PAGE")).toBeTruthy();
  });

  it("a refused delete stays on the page", async () => {
    await as("meena");
    const present = vi.fn();
    spyApi("removeJob").mockResolvedValue({
      refused: { code: "not_allowed", text: { en: "No.", hi: "x" } },
      card: { kind: "refused" },
    });
    wrap(<MobileShopJob />, { path: "/jobs/139", voice: { present } });
    fireEvent.click(await screen.findByRole("button", { name: "Delete Job" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, Delete" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(screen.queryByText("JOBS PAGE")).toBeNull();
  });

  it("the manager edits Finding, Work, Amount, Payment and Parts cost in place; the technician cannot", async () => {
    await as("meena");
    const edit = vi.spyOn(api, "editJob").mockResolvedValue({ card: { kind: "saved" } });
    const first = wrap(<MobileShopJob />, { path: "/jobs/139" });
    await screen.findByRole("button", { name: "Delete Job" });
    openRows();
    for (const label of ["Finding", "Work", "Amount", "Payment", "Parts Cost"])
      expect(screen.getByRole("button", { name: `Change ${label}` })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Change Parts Cost" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Parts Cost" }), {
      target: { value: "250" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(edit).toHaveBeenCalledWith(139, { field: "parts_cost", value: 250 }),
    );
    first.unmount();
    cleanup();
    await as("raju");
    wrap(<MobileShopJob />, { path: "/jobs/126" });
    await screen.findByText("Updates");
    openRows();
    expect(
      screen.queryByRole("button", { name: /^Change (Finding|Work|Amount|Payment|Parts Cost)/ }),
    ).toBeNull();
    expect(document.querySelector('[data-part="bill"]')).toBeNull();
  });

  it("a finished job that waits for the manager's approval wears the To approve badge", async () => {
    await as("meena");
    const waiting = (await api.summary()).to_confirm[0];
    wrap(<MobileShopJob />, { path: `/jobs/${waiting.id}` });
    expect(await screen.findByText("To Approve")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Awaiting OK/);
  });

  describe("Assign", () => {
    const TECHS = [
      { id: 3, name: "Raju", name_hi: "राजू", open: 4 },
      { id: 4, name: "Salim", name_hi: "सलीम", open: 0 },
    ];
    // Job 141 is new and given to Raju in the mock; `free` shows it with nobody.
    const openJob = async ({ free = false } = {}) => {
      const real = await api.job(141);
      if (free) {
        const job = { ...real.job, assignee: null, assignee_hi: null };
        vi.spyOn(api, "job").mockResolvedValue({ ...real, job });
      }
      return real.job;
    };

    it("lists the technicians, saves the pick, and presents the reply with Undo", async () => {
      await as("meena");
      const job = await openJob({ free: true });
      spyApi("teamTechnicians").mockResolvedValue(TECHS);
      const assign = spyApi("assignJob").mockResolvedValue({
        card: { kind: "done", can_undo: true },
      });
      const present = vi.fn();
      wrap(<MobileShopJob />, { path: `/jobs/${job.id}`, voice: { present } });
      await openPage();
      fireEvent.click(screen.getByRole("button", { name: "Assign" }));
      expect(await screen.findByText("Give This Job to")).toBeTruthy();
      expect(await screen.findByText("4 open")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: /Raju/ }));
      await waitFor(() => expect(assign).toHaveBeenCalledWith(job.id, 3));
      await waitFor(() => expect(present).toHaveBeenCalled());
      expect(screen.queryByText("Give This Job to")).toBeNull();
    });

    it("a job that has someone can be given to another or taken back", async () => {
      await as("meena");
      const job = await openJob();
      spyApi("teamTechnicians").mockResolvedValue(TECHS);
      const assign = spyApi("assignJob").mockResolvedValue({
        card: { kind: "done", can_undo: true },
      });
      wrap(<MobileShopJob />, { path: `/jobs/${job.id}`, voice: { present: vi.fn() } });
      await openPage();
      expect(screen.getByText(job.assignee)).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Assign" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Give to Someone Else" }));
      fireEvent.click(await screen.findByRole("button", { name: "Nobody" }));
      await waitFor(() => expect(assign).toHaveBeenCalledWith(job.id, null));
    });

    it("shows the server's refusal inside the sheet", async () => {
      await as("meena");
      const job = await openJob({ free: true });
      spyApi("teamTechnicians").mockResolvedValue(TECHS);
      spyApi("assignJob").mockResolvedValue({
        refused: { code: "completed", text: { en: "It is finished.", hi: "x" } },
      });
      const present = vi.fn();
      wrap(<MobileShopJob />, { path: `/jobs/${job.id}`, voice: { present } });
      await openPage();
      fireEvent.click(screen.getByRole("button", { name: "Assign" }));
      fireEvent.click(await screen.findByRole("button", { name: /Salim/ }));
      expect(await screen.findByText("It is finished.")).toBeTruthy();
      expect(present).not.toHaveBeenCalled();
    });

    it("a finished job has no Assign, and a technician has none either", async () => {
      await as("meena");
      wrap(<MobileShopJob />, { path: "/jobs/126" });
      await screen.findByRole("button", { name: "Send Bill" });
      openRows();
      expect(screen.queryByRole("button", { name: "Assign" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Give to Someone Else" })).toBeNull();
    });
  });

  it("the complaint pencil edits through the sheet, and a refusal shows the server's text", async () => {
    await as("meena");
    const present = vi.fn();
    const edit = vi.spyOn(api, "editJob").mockResolvedValue({
      refused: { code: "job_locked", text: { en: "Only Meena can change this job now.", hi: "x" } },
    });
    wrap(<MobileShopJob />, { path: "/jobs/139", voice: { present } });
    await openPage();
    fireEvent.click(screen.getByRole("button", { name: "Change Complaint" }));
    const box = await screen.findByRole("textbox", { name: "Complaint" });
    fireEvent.change(box, { target: { value: "Brake noise" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(edit).toHaveBeenCalledWith(139, { field: "complaint", value: "Brake noise" }),
    );
    expect(await screen.findByText("Only Meena can change this job now.")).toBeTruthy();
    expect(present).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Change Complaint" })).toBeTruthy();
  });
});

describe("BillSheet", () => {
  const bill = (over = {}) => ({
    kind: "bill",
    text: { en: "Hello Sharma ji\nTotal: ₹2,100", hi: "नमस्ते" },
    phone: "9876543210",
    wa_url: "https://wa.me/919876543210?text=x",
    upi_url: null,
    due: 2100,
    ...over,
  });

  it("draws the server's text and opens wa_url from WhatsApp", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    vi.spyOn(api, "bill").mockResolvedValue(bill());
    wrap(<BillSheet open jobId={137} onClose={() => {}} />);
    expect(await screen.findByText(/Total: ₹2,100/)).toBeTruthy();
    expect(
      screen.getByText("Written by the server. Nothing is sent until you tap WhatsApp."),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "WhatsApp" }));
    expect(open).toHaveBeenCalledWith(
      "https://wa.me/919876543210?text=x",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("switches to the reminder, and copies the text", async () => {
    const spy = vi
      .spyOn(api, "bill")
      .mockImplementation(async (_id, kind) =>
        bill({ kind, text: { en: kind === "remind" ? "A gentle reminder" : "Your bill" } }),
      );
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    wrap(<BillSheet open jobId={137} onClose={() => {}} />);
    await screen.findByText("Your bill");
    fireEvent.click(screen.getByRole("button", { name: "Reminder" }));
    await screen.findByText("A gentle reminder");
    expect(spy).toHaveBeenLastCalledWith(137, "remind", { lang: "en" });
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("A gentle reminder"));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeTruthy();
  });

  it("opens on Reminder when asked, and disables WhatsApp with the reason when there is no phone", async () => {
    vi.spyOn(api, "bill").mockResolvedValue(bill({ kind: "remind", phone: null, wa_url: null }));
    wrap(<BillSheet open kind="remind" jobId={137} onClose={() => {}} />);
    await screen.findByText(/Total: ₹2,100/);
    expect(screen.getByRole("button", { name: "Reminder" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByRole("button", { name: "WhatsApp" }).disabled).toBe(true);
    expect(screen.getByText(/Add the customer's phone number/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy" }).disabled).toBe(false);
  });

  it("draws nothing while closed", () => {
    const { container } = wrap(<BillSheet open={false} jobId={137} onClose={() => {}} />);
    expect(container.querySelector('[data-part="sheet"]')).toBeNull();
  });
});
