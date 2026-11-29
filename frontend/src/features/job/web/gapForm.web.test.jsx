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
  it("draws the items, the rows of the money and the part paid badge", () => {
    show(<BillCard detail={artboardJob()} />);
    const card = screen.getByText("Items as said; each price can be edited").closest("[data-card]");
    expect(within(card).getByText("Part paid")).toBeTruthy();
    expect(card.textContent).toContain("Suspension bush set₹1,900");
    expect(card.textContent).toContain("Subtotal₹3,000");
    expect(card.textContent).toContain("Discount− ₹200");
    expect(card.textContent).toContain("Total₹2,800");
    expect(card.textContent).toContain("Advance received− ₹500");
    expect(card.textContent).toContain("Balance due₹2,300");
  });

  it("edits one price in place and sends the total it makes", async () => {
    const present = vi.fn();
    const response = { intent: "correct", refused: null, receipt: { saved: true } };
    const edit = vi.spyOn(api, "editJob").mockResolvedValue(response);
    show(<BillCard detail={artboardJob()} />, { voice: { present } });
    fireEvent.click(screen.getAllByRole("button", { name: "Edit price" })[1]);
    const input = screen.getByLabelText("Labour amount");
    expect(input.value).toBe("1100");
    fireEvent.change(input, { target: { value: "900" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(present).toHaveBeenCalledWith(response));
    expect(edit).toHaveBeenCalledWith(134, { field: "amount", value: 2600 });
    expect(screen.queryByLabelText("Labour amount")).toBeNull();
  });

  it("cancels an edit without a call", () => {
    const edit = vi.spyOn(api, "editJob");
    show(<BillCard detail={artboardJob()} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Edit price" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Suspension bush set amount")).toBeNull();
    expect(edit).not.toHaveBeenCalled();
  });

  it("draws the server's words for a refused edit and keeps the box open", async () => {
    vi.spyOn(api, "editJob").mockResolvedValue({
      intent: "correct",
      refused: {
        code: "job_locked",
        text: { en: "This job is closed. Ask the manager.", hi: "x" },
      },
    });
    show(<BillCard detail={artboardJob()} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Edit price" })[0]);
    fireEvent.change(screen.getByLabelText("Suspension bush set amount"), {
      target: { value: "1800" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "This job is closed. Ask the manager.",
    );
    expect(screen.getByLabelText("Suspension bush set amount")).toBeTruthy();
  });

  it("speaks Hindi", () => {
    show(<BillCard detail={artboardJob()} />, { lang: "hi" });
    expect(screen.getByText("आइटम जैसे बोले गए; हर दाम बदला जा सकता है")).toBeTruthy();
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
  it("offers Confirm, Send bill, Remind and Remove to a manager", async () => {
    const present = vi.fn();
    const submitText = vi.fn();
    const confirm = vi.spyOn(api, "confirmJob").mockResolvedValue({ intent: "confirm_jobs" });
    show(<ActionsCard detail={artboardJob()} />, { voice: { present, submitText } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm job" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(confirm).toHaveBeenCalledWith(134);
    fireEvent.click(screen.getByRole("button", { name: "Remove job" }));
    expect(submitText).toHaveBeenCalledWith("is job ko hata do");
    expect(screen.getByRole("button", { name: "Send bill" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remind" })).toBeTruthy();
  });

  it("leaves out Confirm and Remove on a confirmed job, and Remind with nothing due", () => {
    show(
      <ActionsCard
        detail={artboardJob({ confirmed: true, confirm: { state: "confirmed" }, due_amount: 0 })}
      />,
    );
    expect(screen.queryByRole("button", { name: "Confirm job" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove job" })).toBeNull();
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
