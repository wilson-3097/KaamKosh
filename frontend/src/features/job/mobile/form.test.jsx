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
import { BillCard, ChangesCard, logValue } from "./JobFormParts.jsx";
import MobileShopJob from "./MobileShopJob.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));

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
    "status.in_progress": "In progress",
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
  it("draws items, subtotal, discount, total, advance and the balance due", () => {
    const { container } = render(inLang(<BillCard detail={detail()} />));
    const rows = [...container.querySelectorAll("[data-row]")].map((row) => [
      row.getAttribute("data-row"),
      row.textContent,
    ]);
    expect(rows).toEqual([
      ["item", "Suspension bush set₹1,900"],
      ["item", "Labour₹1,100"],
      ["subtotal", "Subtotal₹3,000"],
      ["discount", "Discount− ₹200"],
      ["total", "Total₹2,800"],
      ["advance", "Advance received− ₹500"],
      ["balance", "Balance due₹2,300"],
    ]);
    expect(screen.getByText("2 items")).toBeTruthy();
  });

  it("draws no discount the API did not work out, and no balance once paid", () => {
    const paid = detail({ job: { discount: null, paid: 2800, advance: 0, due_amount: 0 } });
    const { container } = render(inLang(<BillCard detail={paid} />));
    const kinds = [...container.querySelectorAll("[data-row]")].map((r) =>
      r.getAttribute("data-row"),
    );
    expect(kinds).toEqual(["item", "item", "total", "received"]);
  });

  it("says an estimate is not added, and draws nothing for an empty job", () => {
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
    const first = render(inLang(<BillCard detail={estimate} />));
    expect(screen.getByText("Estimate ₹1,500 · not added")).toBeTruthy();
    first.unmount();
    const empty = render(
      inLang(
        <BillCard detail={detail({ job: { total: 0, discount: null }, detail: { items: [] } })} />,
      ),
    );
    expect(empty.container.querySelector('[data-part="bill"]')).toBeNull();
  });
});

describe("ChangesCard", () => {
  it("lists who changed what, before to after, with the sentence it was said in", () => {
    const { container } = render(inLang(<ChangesCard detail={detail()} />));
    const rows = container.querySelectorAll("[data-change]");
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain("Meena · Amount ₹3,000 → ₹2,800");
    expect(rows[0].textContent).toContain("“do sau kam kar do”");
    expect(rows[1].textContent).toContain("Salim · Status In progress → Completed");
    expect(rows[1].textContent).toContain("Jan 1");
  });

  it("draws nothing without a log; a new value has no arrow", () => {
    const none = render(inLang(<ChangesCard detail={detail({ detail: { log: [] } })} />));
    expect(none.container.querySelector('[data-part="changes"]')).toBeNull();
    expect(logValue(T, "amount", null)).toBeNull();
    expect(logValue(T, "amount", "450")).toBe("₹450");
  });
});

describe("MobileShopJob as a form", () => {
  it("shows the manager the bill, and Send bill, no Remove on a confirmed job; the technician none of them", async () => {
    await as("meena");
    const first = wrap(<MobileShopJob />, { path: "/jobs/126" });
    expect(await screen.findByRole("button", { name: "Send bill" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Remove job" })).toBeNull();
    expect(screen.getByText("Bill")).toBeTruthy();
    first.unmount();
    cleanup();
    await as("raju");
    wrap(<MobileShopJob />, { path: "/jobs/126" });
    await screen.findByText("Updates");
    expect(screen.queryByRole("button", { name: "Send bill" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove job" })).toBeNull();
  });

  it("opens the bill sheet from Send bill", async () => {
    await as("meena");
    wrap(<MobileShopJob />, { path: "/jobs/126" });
    fireEvent.click(await screen.findByRole("button", { name: "Send bill" }));
    expect(await screen.findByRole("heading", { name: "Send bill" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bill" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("Remove job sends the sentence said on the job page and presents the answer", async () => {
    await as("meena");
    const present = vi.fn();
    const say = vi.spyOn(api, "say").mockResolvedValue({
      intent: "remove_job",
      receipt: { status: "done" },
      card: { kind: "done", can_undo: true },
    });
    wrap(<MobileShopJob />, { path: "/jobs/139", voice: { present } });
    fireEvent.click(await screen.findByRole("button", { name: "Remove job" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(say).toHaveBeenCalledWith(
      expect.objectContaining({ screen: "job", job_id: 139, text: "yeh job hata do" }),
    );
    expect(await screen.findByText("JOBS PAGE")).toBeTruthy();
  });

  it("the complaint pencil edits through the sheet, and a refusal shows the server's text", async () => {
    await as("meena");
    const present = vi.fn();
    const edit = vi.spyOn(api, "editJob").mockResolvedValue({
      refused: { code: "job_locked", text: { en: "Only Meena can change this job now.", hi: "x" } },
    });
    wrap(<MobileShopJob />, { path: "/jobs/139", voice: { present } });
    fireEvent.click(await screen.findByRole("button", { name: "Change Complaint" }));
    const box = await screen.findByRole("textbox", { name: "Complaint" });
    fireEvent.change(box, { target: { value: "Brake noise" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(edit).toHaveBeenCalledWith(139, { field: "complaint", value: "Brake noise" }),
    );
    expect(await screen.findByText("Only Meena can change this job now.")).toBeTruthy();
    expect(present).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Change complaint" })).toBeTruthy();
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
