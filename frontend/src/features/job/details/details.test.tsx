// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import { EditField } from "./EditField.tsx";
import JobMain from "./JobMain.tsx";
import { jobMoney } from "./jobMoney.ts";
import { PartModal } from "./PartModal.tsx";
import { PayDropdown } from "./PayDropdown.tsx";
import { railSteps } from "./railSteps.ts";
import { Stamp } from "./Stamp.tsx";
import { TimelineCard } from "./Timeline.tsx";

afterEach(cleanup);

const wrap = (node: ReactNode, lang = "en") => {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>{node}</LanguageProvider>
    </QueryClientProvider>,
  );
};
const t = (key: string) => key;

const money = {
  total: 10000,
  paid: 0,
  due_amount: 10000,
  cost: 8000,
  profit: 2000,
  payment: "pending" as const,
};

function detail(over: Record<string, unknown> = {}, timeline: unknown[] = []) {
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
      ...money,
      ...over,
    },
    timeline,
    cost_items: [{ id: 7, description: "Inverter", amount: 6500 }],
    items: [],
    breakdown: [],
    log: [],
  };
}
const update = (over: Record<string, unknown>) => ({
  id: 1,
  kind: "update",
  at: "2026-12-08T11:00:00+05:30",
  text: null,
  transcript: "",
  source: "voice",
  diagnosis: null,
  work_done: null,
  amount: null,
  amount_kind: null,
  payment: null,
  status: null,
  deleted_at: null,
  decision: null,
  ...over,
});

describe("Stamp", () => {
  const stamp = (m: object) => {
    wrap(<Stamp m={jobMoney(m)} />);
    return document.querySelector("[data-stamp]");
  };
  it("says Paid", () => {
    expect(stamp({ ...money, payment: "received", paid: 10000, due_amount: 0 })?.textContent).toBe(
      "Paid",
    );
  });
  it("says Part paid with what is left", () => {
    expect(stamp({ ...money, payment: "partial", paid: 6000, due_amount: 4000 })?.textContent).toBe(
      "Part paid · left ₹4,000",
    );
  });
  it("says Pending with what is due", () => {
    expect(stamp(money)?.textContent).toBe("Pending · ₹10,000 due");
  });
  it("says Loss with the amount lost", () => {
    expect(
      stamp({
        ...money,
        payment: "received",
        paid: 10000,
        due_amount: 0,
        cost: 12000,
        profit: -2000,
      })?.textContent,
    ).toBe("Loss · ₹2,000");
  });
  it("draws nothing before a bill", () => {
    expect(stamp({ ...money, total: 0, due_amount: 0 })).toBeNull();
  });
});

describe("PayDropdown", () => {
  function mount(onChange = vi.fn(), value: "pending" | "part" | "paid" = "pending") {
    wrap(
      <>
        <span id="lab">Payment</span>
        <PayDropdown value={value} onChange={onChange} labelId="lab" />
      </>,
    );
    return onChange;
  }
  it("opens with the arrow keys, moves, and picks with Enter", () => {
    const onChange = mount();
    const box = screen.getByRole("combobox");
    expect(box.getAttribute("aria-expanded")).toBe("false");
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(box.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Pending",
      "Part paid",
      "Paid",
    ]);
    fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("paid");
    expect(box.getAttribute("aria-expanded")).toBe("false");
  });
  it("closes on Escape without choosing, and End and Home jump", () => {
    const onChange = mount();
    const box = screen.getByRole("combobox");
    fireEvent.keyDown(box, { key: " " });
    fireEvent.keyDown(box, { key: "End" });
    expect(box.getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option")[2].id);
    fireEvent.keyDown(box, { key: "Home" });
    expect(box.getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option")[0].id);
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
  it("marks the current option selected and picks by click", () => {
    const onChange = mount(vi.fn(), "part");
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.getByRole("option", { name: "Part paid" }).getAttribute("aria-selected")).toBe(
      "true",
    );
    fireEvent.click(screen.getByRole("option", { name: "Pending" }));
    expect(onChange).toHaveBeenCalledWith("pending");
  });
});

describe("PartModal", () => {
  it("adds a part, and keeps the dialog for the next one with Add another", () => {
    const onSubmit = vi.fn();
    const onClose = vi.fn();
    wrap(<PartModal open onClose={onClose} onSubmit={onSubmit} />);
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Item name"), { target: { value: "Wire" } });
    fireEvent.change(within(dialog).getByLabelText("Cost (₹)"), { target: { value: "1,500" } });
    fireEvent.click(within(dialog).getByLabelText("Add another"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
    expect(onSubmit).toHaveBeenCalledWith({ description: "Wire", amount: 1500 });
    expect(onClose).not.toHaveBeenCalled();
    expect((within(dialog).getByLabelText("Item name") as HTMLInputElement).value).toBe("");
  });
  it("closes after Add when Add another is off, and on Cancel", () => {
    const onClose = vi.fn();
    wrap(<PartModal open onClose={onClose} onSubmit={vi.fn()} />);
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Item name"), { target: { value: "Switch" } });
    fireEvent.change(within(dialog).getByLabelText("Cost (₹)"), { target: { value: "90" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
  it("refuses an empty name or a bad cost with a line, and sends nothing", () => {
    const onSubmit = vi.fn();
    wrap(<PartModal open onClose={vi.fn()} onSubmit={onSubmit} />);
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Cost (₹)"), { target: { value: "0" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
    expect(within(dialog).getAllByRole("alert")).toHaveLength(2);
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it("edits: filled in, button reads Save, no Add another", () => {
    const onSubmit = vi.fn();
    wrap(
      <PartModal
        open
        onClose={vi.fn()}
        edit={{ description: "Battery", amount: 1500 }}
        onSubmit={onSubmit}
      />,
    );
    const dialog = screen.getByRole("dialog");
    expect((within(dialog).getByLabelText("Item name") as HTMLInputElement).value).toBe("Battery");
    expect(within(dialog).queryByLabelText("Add another")).toBeNull();
    fireEvent.change(within(dialog).getByLabelText("Cost (₹)"), { target: { value: "1800" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith({ description: "Battery", amount: 1800 });
  });
});

describe("EditField", () => {
  const field = (onSave = vi.fn()) => {
    wrap(
      <EditField label="Finding" display="Dead battery" initial="Dead battery" onSave={onSave} />,
    );
    return onSave;
  };
  it("opens with the pencil, Enter saves the new text", () => {
    const onSave = field();
    fireEvent.click(screen.getByRole("button", { name: "Edit Finding" }));
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "Fuse blown" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSave).toHaveBeenCalledWith("Fuse blown");
    expect(screen.queryByRole("textbox")).toBeNull();
  });
  it("clicking the grey value, or Enter on it, opens the box; Esc cancels", () => {
    const onSave = field();
    fireEvent.click(screen.getByText("Dead battery"));
    expect(screen.getByRole("textbox")).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.keyDown(screen.getByRole("button", { name: "Dead battery" }), { key: "Enter" });
    expect(screen.getByRole("textbox")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });
  it("Esc and Cancel close without a call; an unchanged text is no call either", () => {
    const onSave = field();
    fireEvent.click(screen.getByRole("button", { name: "Edit Finding" }));
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edit Finding" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit Finding" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).not.toHaveBeenCalled();
  });
  it("selects the text on open, leaving the box saves a change, and a saved field flashes", () => {
    const onSave = field();
    fireEvent.click(screen.getByRole("button", { name: "Edit Finding" }));
    const box = screen.getByRole("textbox") as HTMLInputElement;
    expect([box.selectionStart, box.selectionEnd]).toEqual([0, "Dead battery".length]);
    fireEvent.change(box, { target: { value: "Fuse blown" } });
    fireEvent.blur(box);
    return waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("Fuse blown");
      expect(document.querySelector(".ev.saved .jd-tick")).toBeTruthy();
    });
  });
  it("Amount has the rupee prefix and a numeric keyboard; a promise disables the box while saving", async () => {
    let done: () => void = () => undefined;
    const onSave = vi.fn(() => new Promise<void>((r) => (done = r)));
    wrap(
      <EditField label="Amount" display="₹100" initial="100" inputMode="numeric" onSave={onSave} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit Amount" }));
    const box = screen.getByRole("textbox") as HTMLInputElement;
    expect(box.inputMode).toBe("numeric");
    expect(document.querySelector(".ev .pre")?.textContent).toBe("₹");
    fireEvent.change(box, { target: { value: "250" } });
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(box.disabled).toBe(true));
    done();
    await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
  });
  it("refuses an empty text with a line", () => {
    const onSave = field();
    fireEvent.click(screen.getByRole("button", { name: "Edit Finding" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe("the common timeline", () => {
  const viewer = { money: true, solo: false };
  const d = detail({ status: "in_progress" }, [
    update({
      id: 1,
      amount: 8000,
      amount_kind: "cost",
      text: { en: "Parts cost 8000 rupees", hi: "x" },
    }),
    update({
      id: 2,
      at: "2026-12-08T12:00:00+05:30",
      work_done: "fitted",
      text: { en: "Fitted the inverter", hi: "x" },
    }),
    update({ id: 3, at: "2026-12-08T13:00:00+05:30", amount: 10000, amount_kind: "charged" }),
    update({
      id: 4,
      deleted_at: "2026-12-08T14:00:00+05:30",
      text: { en: "removed one", hi: "x" },
    }),
  ]);
  it("merges steps and updates oldest first, drops removed ones and ends on the next step", () => {
    const steps = railSteps(d, { t, lang: "en", viewer });
    expect(steps.map((s) => s.id)).toEqual(["logged", "u1", "u2", "u3", "next"]);
    expect(steps.map((s) => s.state)).toEqual(["dn", "dn", "dn", "dn", "up"]);
    expect(steps[4].title).toBe("jd.rail.nextFinish");
  });
  it("a solo worker has no team statuses; a technician has no money", () => {
    const solo = railSteps(detail({}, []), { t, lang: "en", viewer: { money: true, solo: true } });
    expect(solo.map((s) => s.title)).toContain("jd.rail.waiting");
    expect(solo.map((s) => s.title)).not.toContain("jd.rail.nextFinish");
    const tech = railSteps(d, { t, lang: "en", viewer: { money: false, solo: false } });
    expect(tech.map((s) => s.title)).not.toContain("jd.rail.cost");
    expect(tech.map((s) => s.title)).not.toContain("jd.rail.bill");
    expect(tech.every((s) => !/₹/.test(s.sub))).toBe(true);
  });
  it("the phone card shows the latest step and opens in place to the rail", () => {
    const steps = railSteps(d, {
      t: (k) => ({ "jd.rail.logged": "Job logged", "jd.rail.bill": "Bill made" })[k] ?? k,
      lang: "en",
      viewer,
    });
    wrap(<TimelineCard steps={steps} now={new Date("2026-12-08T15:00:00+05:30")} />);
    const head = screen.getByRole("button", { name: /Timeline/ });
    expect(head.textContent).toContain("Bill made");
    expect(head.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelector('[data-part="timeline"]')).toBeNull();
    fireEvent.click(head);
    expect(head.getAttribute("aria-expanded")).toBe("true");
    expect(document.querySelectorAll('[data-part="timeline"] li')).toHaveLength(steps.length);
  });
});

describe("JobMain", () => {
  const d = detail({ status: "completed" }, [
    update({
      id: 1,
      text: { en: "Fitted the inverter", hi: "x" },
      transcript: "inverter laga diya",
    }),
  ]);
  it("draws hero, split, bill, My cost, Finding, Amount and Payment for the owner", () => {
    wrap(
      <JobMain
        detail={d}
        viewer={{ money: true, solo: true }}
        now={new Date("2026-12-08T15:00:00+05:30")}
      />,
    );
    expect(document.querySelector('[data-part="split"]')).toBeTruthy();
    expect(screen.getByText("Still due")).toBeTruthy();
    expect(document.querySelector('[data-part="my-cost"]')).toBeTruthy();
    expect(screen.getByText("Finding")).toBeTruthy();
    expect(screen.getByText("Amount")).toBeTruthy();
    expect(screen.getByRole("combobox")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add part" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Change Inverter" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Inverter" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Patil ji · fitted inverter",
    );
  });
  it("shows a technician no money: no tiles, stamp, bill, cost, amount or payment", () => {
    wrap(<JobMain detail={d} viewer={{ money: false, solo: false }} />);
    for (const q of ['[data-part="split"]', '[data-part="bill"]', '[data-part="my-cost"]'])
      expect(document.querySelector(q)).toBeNull();
    expect(screen.queryByText("Amount")).toBeNull();
    expect(screen.queryByText("Payment")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByText("Finding")).toBeTruthy();
    expect(screen.getByText("Work done")).toBeTruthy();
  });
  describe("the one profit line", () => {
    const line = (over: Record<string, unknown>, viewer = { money: true, solo: true }) => {
      const d2 = detail({ status: "completed", ...over });
      if (over.cost === 0) d2.cost_items = []; // no cost said and no parts either
      wrap(<JobMain detail={d2} viewer={viewer} />);
      return document.querySelector('[data-part="pnl"]');
    };
    it("says Profit in the success tone when the bill is above the cost", () => {
      const el = line({});
      expect(el?.textContent).toBe("Profit ₹2,000");
      expect(el?.getAttribute("data-tone")).toBe("success");
    });
    it("says Loss in the danger tone when the cost is above the bill", () => {
      const el = line({ cost: 12000, profit: -2000 });
      expect(el?.textContent).toBe("Loss ₹2,000");
      expect(el?.getAttribute("data-tone")).toBe("danger");
      expect(document.body.textContent).not.toContain("Profit");
    });
    it("says Break-even in the neutral tone when they are equal", () => {
      const el = line({ cost: 10000, profit: 0 });
      expect(el?.textContent).toBe("Break-even");
      expect(el?.getAttribute("data-tone")).toBe("neutral");
    });
    it("says nothing when no cost is known", () => {
      const el = line({ cost: 0, profit: null }, { money: true, solo: true });
      expect(el).toBeNull();
    });
    it("is never drawn for a technician", () => {
      expect(line({}, { money: false, solo: false })).toBeNull();
      expect(document.body.textContent).not.toMatch(/Profit|Loss|Break-even/);
    });
  });
  it("on a phone the timeline is one collapsed card, not the rail", () => {
    wrap(<JobMain detail={d} viewer={{ money: true, solo: true }} variant="phone" />);
    expect(document.querySelector('[data-part="timeline-card"]')).toBeTruthy();
    expect(document.querySelector('[data-part="timeline"]')).toBeNull();
  });
  it("on the web the rail is open beside the work area", () => {
    wrap(<JobMain detail={d} viewer={{ money: true, solo: true }} />);
    expect(document.querySelector('[data-part="timeline"]')).toBeTruthy();
    expect(document.querySelector('[data-part="timeline-card"]')).toBeNull();
  });
});
