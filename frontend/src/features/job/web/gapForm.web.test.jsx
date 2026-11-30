// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import BillDialog from "@/features/bill/web/BillDialog.jsx";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import ActionsCard from "./ActionsCard.jsx";
import BillCard from "./BillCard.jsx";
import { billModel, parsePrice, totalAfterEdit } from "./billModel.js";
import ChangesCard from "./ChangesCard.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));

/** Job 134 of the artboard: two items, a discount of 200, an advance of 500, completed. */
function artboardJob(over = {}) {
  return {
    job: {
      id: 134,
      number: 134,
      customer: "Reddy ji",
      customer_hi: "Reddy ji",
      status: "completed",
      confirmed: false,
      total: 2800,
      paid: 500,
      advance: 500,
      due_amount: 2300,
      payment: "partial",
      payment_state: "partial",
      discount: 200,
      confirm: { state: "awaiting" },
      ...over,
    },
    items: [
      { id: 1, description: "Suspension bush set", amount: 1900, minutes: null },
      { id: 2, description: "Labour", amount: 1100, minutes: null },
    ],
    items_total: 3000,
    timeline: [{ id: 9, transcript: "do sau kam kar do" }],
    log: [
      {
        id: 1,
        update_id: 9,
        field: "amount",
        before: "3000",
        after: "2800",
        by: "Meena",
        by_hi: "Meena",
        at: "2026-10-01T11:00:00+05:30",
      },
      {
        id: 2,
        update_id: null,
        field: "status",
        before: "in_progress",
        after: "completed",
        by: "Salim",
        by_hi: "Salim",
        at: "2026-10-01T14:40:00+05:30",
      },
    ],
  };
}

// The edit/delete/assign calls (docs/architecture/api-job-edit.md) may land after these tests: spy on them either way.
function spyApi(name) {
  if (!(name in api)) api[name] = () => Promise.reject(new Error(`${name} is not in the seam yet`));
  return vi.spyOn(api, name);
}

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("meena");
  world.me = me;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function show(ui, { lang = "en", voice } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter>
          <StaticVoice name="idle" value={voice}>
            {ui}
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("billModel", () => {
  it("reads the form's money rows from the job", () => {
    const model = billModel(artboardJob());
    expect(model).toMatchObject({
      discount: 200,
      subtotal: 3000,
      total: 2800,
      advance: 500,
      received: 0,
      due: 2300,
      state: "partial",
    });
  });

  it("draws no discount or subtotal when the API sent none", () => {
    const model = billModel(artboardJob({ discount: null }));
    expect(model.discount).toBeNull();
    expect(model.subtotal).toBeNull();
  });

  it("parses whole rupees only and keeps the total inside the API's range", () => {
    expect(parsePrice("1100")).toBe(1100);
    expect(parsePrice("0")).toBeNull();
    expect(parsePrice("12.5")).toBeNull();
    expect(parsePrice("")).toBeNull();
    const model = billModel(artboardJob());
    expect(totalAfterEdit(model, model.items[1], 900)).toBe(2600);
    expect(totalAfterEdit({ total: 500 }, { amount: 500 }, 0)).toBeNull();
  });
});

describe("BillCard", () => {
  it("draws the breakdown, the Profit line, the rows of the money and the part paid badge", () => {
    show(<BillCard detail={artboardJob()} />);
    const card = screen
      .getByText("Each task with what it was charged and what it cost")
      .closest("[data-card]");
    expect(within(card).getByText("Part paid")).toBeTruthy();
    expect(card.textContent).toContain("Suspension bush set₹1,900–");
    expect(card.textContent).toContain("Total₹2,800–");
    expect(card.textContent).toContain("Profit ₹2,800");
    expect(card.textContent).toContain("No cost said");
    expect(card.textContent).toContain("Subtotal₹3,000");
    expect(card.textContent).toContain("Discount− ₹200");
    expect(card.textContent).toContain("Advance received− ₹500");
    expect(card.textContent).toContain("Balance due₹2,300");
    // one table of tasks, not two
    expect(card.querySelectorAll('[data-part="breakdown"]')).toHaveLength(1);
  });

  it("speaks Hindi", () => {
    show(<BillCard detail={artboardJob()} />, { lang: "hi" });
    expect(screen.getByText("हर काम का दाम और लागत")).toBeTruthy();
    expect(screen.getByText("छूट")).toBeTruthy();
  });
});

describe("ChangesCard", () => {
  it("draws who changed what, before and after, and the sentence as said", () => {
    show(<ChangesCard detail={artboardJob()} />);
    const card = screen.getByText("Who changed what, before and after").closest("[data-card]");
    const rows = within(card).getAllByRole("row");
    expect(rows[1].textContent).toContain("Meena");
    expect(rows[1].textContent).toContain("Amount₹3,000₹2,800“do sau kam kar do”");
    expect(rows[2].textContent).toContain("StatusIn progressCompleted—");
  });

  it("is not drawn for a job with no changes", () => {
    const { container } = show(<ChangesCard detail={{ ...artboardJob(), log: [] }} />);
    expect(container.textContent).toBe("");
  });
});

describe("ActionsCard", () => {
  it("offers Confirm, Send bill, Remind and Delete job to a manager", async () => {
    const present = vi.fn();
    const confirm = vi.spyOn(api, "confirmJob").mockResolvedValue({ intent: "confirm_jobs" });
    spyApi("teamTechnicians").mockResolvedValue([]);
    show(<ActionsCard detail={artboardJob()} />, { voice: { present } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm job" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(confirm).toHaveBeenCalledWith(134);
    expect(screen.getByRole("button", { name: "Delete job" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Send bill" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remind" })).toBeTruthy();
  });

  it("deletes the job after a confirm, and shows the reply with its Undo", async () => {
    const present = vi.fn();
    const response = {
      intent: "remove_job",
      refused: null,
      card: { kind: "done", can_undo: true },
    };
    const remove = spyApi("removeJob").mockResolvedValue(response);
    spyApi("teamTechnicians").mockResolvedValue([]);
    show(<ActionsCard detail={artboardJob()} />, { voice: { present } });
    fireEvent.click(screen.getByRole("button", { name: "Delete job" }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete job" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(present).toHaveBeenCalledWith(response));
    expect(remove).toHaveBeenCalledWith(134);
  });

  it("draws the server's words when the delete is refused", async () => {
    spyApi("removeJob").mockResolvedValue({
      refused: { code: "not_allowed", text: { en: "Only the manager can remove it.", hi: "x" } },
    });
    spyApi("teamTechnicians").mockResolvedValue([]);
    show(<ActionsCard detail={artboardJob()} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete job" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Only the manager can remove it.");
  });

  it("assigns, re-assigns and unassigns an open job from the technicians' picker", async () => {
    const present = vi.fn();
    spyApi("teamTechnicians").mockResolvedValue([
      { id: 3, name: "Raju", name_hi: "राजू", open: 4 },
      { id: 4, name: "Salim", name_hi: "सलीम", open: 1 },
    ]);
    const assign = spyApi("assignJob").mockResolvedValue({ intent: "other" });
    show(<ActionsCard detail={artboardJob({ status: "in_progress", assignee: "Raju" })} />, {
      voice: { present },
    });
    expect(screen.getByText("Assigned to Raju")).toBeTruthy();
    const picker = await screen.findByLabelText("Assign to");
    await screen.findByRole("option", { name: "Salim (1 open)" });
    expect(picker.value).toBe("3");
    expect(screen.getAllByRole("button", { name: "Save" })[0].disabled).toBe(true);
    fireEvent.change(picker, { target: { value: "4" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[0]);
    await waitFor(() => expect(assign).toHaveBeenCalledWith(134, 4));
    fireEvent.change(picker, { target: { value: "" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[0]);
    await waitFor(() => expect(assign).toHaveBeenLastCalledWith(134, null));
  });

  it("offers no Assign on a completed job", () => {
    spyApi("teamTechnicians").mockResolvedValue([]);
    show(<ActionsCard detail={artboardJob()} />);
    expect(screen.queryByLabelText("Assign to")).toBeNull();
  });

  it("leaves out Confirm and Delete on a confirmed job, and Remind with nothing due", () => {
    show(
      <ActionsCard
        detail={artboardJob({ confirmed: true, confirm: { state: "confirmed" }, due_amount: 0 })}
      />,
    );
    expect(screen.queryByRole("button", { name: "Confirm job" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete job" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remind" })).toBeNull();
    expect(screen.getByRole("button", { name: "Send bill" })).toBeTruthy();
  });

  it("is not drawn for a technician", async () => {
    const { token: _token, ...me } = await loginAs("raju");
    world.me = me;
    const { container } = show(<ActionsCard detail={artboardJob()} />);
    expect(container.textContent).toBe("");
  });
});

describe("BillDialog", () => {
  const message = (over = {}) => ({
    kind: "bill",
    text: { en: "Total: ₹2,800\nDue: ₹2,300", hi: "कुल: ₹2,800" },
    phone: "9876543210",
    wa_url: "https://wa.me/919876543210?text=x",
    upi_url: null,
    due: 2300,
    ...over,
  });

  it("shows the server's text with Copy and Open WhatsApp", async () => {
    const bill = vi.spyOn(api, "bill").mockResolvedValue(message());
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const write = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: write },
      configurable: true,
    });
    show(<BillDialog open onClose={() => {}} jobId={134} kind="bill" />);
    expect((await screen.findByText(/Total: ₹2,800/)).textContent).toBe(
      "Total: ₹2,800\nDue: ₹2,300",
    );
    expect(bill).toHaveBeenCalledWith(134, "bill", { lang: undefined });
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(write).toHaveBeenCalledWith("Total: ₹2,800\nDue: ₹2,300"));
    fireEvent.click(screen.getByRole("button", { name: "Open WhatsApp" }));
    expect(open).toHaveBeenCalledWith(
      "https://wa.me/919876543210?text=x",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("keeps Copy and hints at the phone when the customer has none", async () => {
    vi.spyOn(api, "bill").mockResolvedValue(message({ phone: null, wa_url: null }));
    show(<BillDialog open onClose={() => {}} jobId={134} />);
    await screen.findByText(/Total: ₹2,800/);
    expect(screen.queryByRole("button", { name: "Open WhatsApp" })).toBeNull();
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
    expect(screen.getByText(/no phone number/)).toBeTruthy();
  });

  it("switches to the reminder and asks for the Hindi text on a Hindi screen", async () => {
    const bill = vi
      .spyOn(api, "bill")
      .mockImplementation(async (_id, kind) =>
        message({ kind, text: { en: `en ${kind}`, hi: `hi ${kind}` } }),
      );
    show(<BillDialog open onClose={() => {}} jobId={134} kind="bill" />, { lang: "hi" });
    expect(await screen.findByText("hi bill")).toBeTruthy();
    expect(bill).toHaveBeenCalledWith(134, "bill", { lang: "hi" });
    fireEvent.click(screen.getByRole("button", { name: "याद दिलाना" }));
    expect(await screen.findByText("hi remind")).toBeTruthy();
  });

  it("reads nothing while it is closed", () => {
    const bill = vi.spyOn(api, "bill");
    show(<BillDialog open={false} onClose={() => {}} jobId={134} />);
    expect(bill).not.toHaveBeenCalled();
  });
});
