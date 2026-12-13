// @vitest-environment jsdom
// The phone job body in each state: owed, part paid, paid in full, loss, no bill, no parts, technician, changes.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/api";
import { LanguageProvider } from "@/i18n/index.jsx";
import { ChangesSection } from "./ChangesSection.tsx";
import MobileJobMain from "./MobileJobMain.tsx";

vi.mock("@/speech/speak.js", async (orig) => ({
  ...(await orig<object>()),
  speak: () => ({ done: new Promise<void>(() => {}), stop: vi.fn() }),
  unlockAudio: () => Promise.resolve(true),
}));
afterEach(cleanup);

const OWNER = { money: true, solo: true };
const TECH = { money: false, solo: false };
const view = (node: React.ReactElement, lang = "en") =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LanguageProvider initial={lang}>{node}</LanguageProvider>
    </QueryClientProvider>,
  );

function detail(job: Record<string, unknown> = {}, over: Record<string, unknown> = {}) {
  return {
    job: {
      id: 42,
      number: 42,
      customer: "Patil ji",
      customer_hi: "Patil ji",
      work: { en: "Fitted inverter", hi: "Fitted inverter" },
      status: "completed",
      created_at: "2026-12-08T10:00:00+05:30",
      at: "2026-12-08T10:00:00+05:30",
      confirmed: false,
      total: 10000,
      paid: 0,
      due_amount: 10000,
      cost: 6500,
      profit: 3500,
      payment: "pending",
      ...job,
    },
    timeline: [],
    cost_items: [{ id: 7, description: "Inverter", amount: 6500 }],
    items: [],
    breakdown: [],
    log: [],
    ...over,
  };
}
const main = (d: unknown, viewer = OWNER) => (
  <MobileJobMain detail={d} viewer={viewer} onShare={() => {}} />
);

describe("MobileJobMain", () => {
  it("owed: still due figure, actions, split bar, parts rows, read-outs", () => {
    view(main(detail()));
    expect(screen.getByText("Still due")).toBeTruthy();
    expect(screen.getAllByText("₹10,000").length).toBeGreaterThan(0);
    for (const name of ["Got payment", "Share"])
      expect(screen.getByRole("button", { name })).toBeTruthy();
    expect(screen.getByText("Where the money goes")).toBeTruthy();
    expect(document.body.textContent).toMatch(/Parts ₹6,500/);
    expect(document.body.textContent).toMatch(/Profit ₹3,500/);
    expect(screen.getAllByText("Inverter").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Read out Where the money goes" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Read out Work and parts" })).toBeTruthy();
  });

  it("part paid: paid bar with paid of bill", () => {
    view(main(detail({ paid: 4000, due_amount: 6000, payment: "partial" })));
    expect(screen.getByTestId("pay-fill")).toBeTruthy();
    expect(screen.getByText("Paid ₹4,000")).toBeTruthy();
    expect(screen.getByText("Bill ₹10,000")).toBeTruthy();
    expect(screen.getAllByText("₹6,000").length).toBeGreaterThan(0);
  });

  it("Got payment with nothing paid marks the whole bill received in one tap", async () => {
    const set = vi.spyOn(api, "setReceived").mockResolvedValue({} as never);
    view(main(detail()));
    fireEvent.click(screen.getByRole("button", { name: "Got payment" }));
    await waitFor(() => expect(set).toHaveBeenCalledWith(42, 10000));
    set.mockRestore();
  });

  it("Got payment on a part-paid job asks the amount, pre-filled with what is still due", async () => {
    const set = vi.spyOn(api, "setReceived").mockResolvedValue({} as never);
    view(main(detail({ paid: 4000, due_amount: 6000, payment: "partial" })));
    fireEvent.click(screen.getByRole("button", { name: "Got payment" }));
    expect(set).not.toHaveBeenCalled();
    const ask = within(document.querySelector('[data-part="pay-ask"]') as HTMLElement);
    const input = ask.getByLabelText("Amount received (₹)") as HTMLInputElement;
    expect(input.value).toBe("6000");
    fireEvent.change(input, { target: { value: "2000" } });
    fireEvent.click(ask.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(set).toHaveBeenCalledWith(42, 6000));
    set.mockRestore();
  });

  it("paid in full: a done state, not zero, and no Got payment", () => {
    view(main(detail({ paid: 10000, due_amount: 0, payment: "received" })));
    expect(screen.getByText("Paid in full")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Got payment" })).toBeNull();
  });

  it("profit: one Profit line, no Loss or Break-even", () => {
    view(main(detail({ cost: 6500, profit: 3500 })));
    expect(document.body.textContent).toMatch(/Profit ₹3,500/);
    expect(screen.queryByText(/Loss|Break-even/)).toBeNull();
  });

  it("loss: one danger Loss line, no split bar", () => {
    view(main(detail({ cost: 12000, profit: -2000 })));
    const alert = screen.getByRole("status");
    expect(alert.textContent).toContain("Loss ₹2,000");
    expect(screen.queryByText(/Profit/)).toBeNull();
  });

  it("break-even: one neutral line", () => {
    view(main(detail({ cost: 10000, profit: 0 })));
    expect(screen.getByText("Break-even")).toBeTruthy();
    expect(screen.queryByText(/Profit|Loss/)).toBeNull();
  });

  it("no cost known: no profit or loss line, the not-enough hint", () => {
    view(main(detail({ cost: 0, profit: null }, { cost_items: [] })));
    expect(screen.getByText("Not enough to show")).toBeTruthy();
    expect(screen.queryByText(/Profit|Loss|Break-even/)).toBeNull();
  });

  it("a technician never sees profit or loss", () => {
    view(main(detail({ cost: 12000, profit: -2000 }), TECH));
    expect(screen.queryByText(/Profit|Loss|Break-even/)).toBeNull();
  });

  it("no bill: muted No bill yet, a say prompt, no PayBar, no actions", () => {
    view(main(detail({ total: 0, due_amount: 0, cost: 0, profit: null }, { cost_items: [] })));
    expect(screen.getByText("No bill yet")).toBeTruthy();
    expect(screen.getByText("Say the bill")).toBeTruthy();
    expect(screen.queryByTestId("pay-fill")).toBeNull();
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
    expect(screen.getByText("Not enough to show")).toBeTruthy();
    expect(screen.getByText(/No parts added/)).toBeTruthy();
  });

  it("no parts: split hidden, hints with phrases to say", () => {
    view(main(detail({ cost: 0, profit: null }, { cost_items: [] })));
    expect(screen.getByText("Not enough to show")).toBeTruthy();
    expect(screen.getByText("bill 4500, parts 2000")).toBeTruthy();
    expect(screen.getByText(/No parts added/)).toBeTruthy();
    expect(screen.getByText("parts 500")).toBeTruthy();
    expect(screen.queryByText(/Profit/)).toBeNull();
  });

  it("technician sees no money at all", () => {
    view(main(detail(), TECH));
    expect(screen.queryByText("Still due")).toBeNull();
    expect(screen.queryByText("Where the money goes")).toBeNull();
    expect(screen.queryByText("Work and parts")).toBeNull();
    expect(screen.queryByText(/₹/)).toBeNull();
    expect(screen.getByText("Fitted inverter")).toBeTruthy();
  });

  it("Bill PDF and Delete are visible actions on the page, not in a menu", () => {
    const pdf = vi.fn();
    const del = vi.fn();
    view(<MobileJobMain detail={detail()} viewer={OWNER} onPdf={pdf} onDelete={del} />);
    fireEvent.click(screen.getByRole("button", { name: "Bill PDF" }));
    expect(screen.getByRole("button", { name: "Hold to delete job" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete now" }));
    expect(pdf).toHaveBeenCalledOnce();
    expect(del).toHaveBeenCalledOnce();
  });

  it("offers to send the bill PDF only where the phone can share a file", () => {
    const send = vi.fn();
    const { unmount } = view(
      <MobileJobMain detail={detail()} viewer={OWNER} onPdf={() => {}} onSendPdf={send} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Send bill PDF on WhatsApp" }));
    expect(send).toHaveBeenCalledOnce();
    unmount();
    view(<MobileJobMain detail={detail()} viewer={OWNER} onPdf={() => {}} />);
    expect(screen.queryByRole("button", { name: "Send bill PDF on WhatsApp" })).toBeNull();
  });

  it("no bill: no Bill PDF", () => {
    view(
      <MobileJobMain
        detail={detail({ total: 0, due_amount: 0, cost: 0, profit: null })}
        viewer={OWNER}
        onPdf={() => {}}
      />,
    );
    expect(screen.queryByRole("button", { name: "Bill PDF" })).toBeNull();
  });

  it("the old blocks live in cards: Timeline and Details with Finding, Work done, Amount, Payment", () => {
    view(main(detail()));
    expect(screen.getByRole("region", { name: "Timeline" })).toBeTruthy();
    const details = within(screen.getByRole("region", { name: "Details" }));
    for (const label of ["Finding", "Work done", "Amount", "Payment"])
      expect(details.getByText(label)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Read out Details" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Read out Timeline" })).toBeTruthy();
  });

  it("a technician's Details has no Amount or Payment", () => {
    view(main(detail(), TECH));
    const details = within(screen.getByRole("region", { name: "Details" }));
    expect(details.queryByText("Amount")).toBeNull();
    expect(details.queryByText("Payment")).toBeNull();
  });

  it("keeps the job id for the voice context", () => {
    const { container } = view(main(detail()));
    expect(container.querySelector('[data-selected-job="42"]')).toBeTruthy();
  });

  it("speaks Hindi", () => {
    view(main(detail()), "hi");
    expect(screen.getByText("अभी बाकी")).toBeTruthy();
  });
});

describe("ChangesSection", () => {
  const row = (id: number) => ({
    id,
    update_id: null,
    field: "amount",
    before: String(id),
    after: String(id + 1),
    by: "Meena",
    by_hi: "Meena",
    at: `2026-12-0${id}T10:00:00+05:30`,
  });
  it("one change: no show all", () => {
    view(<ChangesSection detail={detail({}, { log: [row(1)] })} />);
    expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
  });
  it("five changes: latest three, then all", () => {
    const { container } = view(
      <ChangesSection detail={detail({}, { log: [1, 2, 3, 4, 5].map(row) })} />,
    );
    expect(container.querySelectorAll("[data-change]").length).toBe(3);
    fireEvent.click(screen.getByRole("button", { name: "Show all 5" }));
    expect(container.querySelectorAll("[data-change]").length).toBe(5);
    expect(screen.getByRole("button", { name: "Show fewer" })).toBeTruthy();
  });
  it("no changes: nothing drawn", () => {
    const { container } = view(<ChangesSection detail={detail()} />);
    expect(container.textContent).toBe("");
  });
});
