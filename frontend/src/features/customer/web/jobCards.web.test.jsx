// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import WebCustomer from "./WebCustomer.jsx";

const world = vi.hoisted(() => ({ me: null, saved: [] }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));
vi.mock("@/lib/download.js", () => ({ saveBlob: (...args) => world.saved.push(args) }));

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  world.saved = [];
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  URL.createObjectURL = vi.fn(() => "blob:bill");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

function show(path) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial="en">
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle">
            <Routes>
              <Route path="/customers/:id" element={<WebCustomer />} />
            </Routes>
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

/** The mock's job with a bill of 3000, 1000 paid and parts of 700, as read by the page. */
async function openJob(patch = {}) {
  const page = await api.customer(1);
  const id = page.jobs[0].id;
  const real = await api.job(id);
  const job = {
    ...real.job,
    total: 3000,
    paid: 1000,
    due_amount: 2000,
    cost: 700,
    profit: 2300,
    payment: "partial",
    ...patch,
  };
  vi.spyOn(api, "job").mockResolvedValue({ ...real, job });
  show(`/customers/1?job=${id}`);
  await screen.findByRole("region", { name: "Money" });
  return id;
}

describe("the selected job's cards", () => {
  it("draws Still due, Money with the result, Work and parts, where the money goes, Changes; no old rail", async () => {
    await openJob();
    const hero = screen.getByRole("region", { name: "Still due" });
    expect(hero.textContent).toContain("₹2,000");
    expect(hero.textContent).toContain("of ₹3,000");
    const money = screen.getByRole("region", { name: "Money" });
    expect(money.textContent).toContain("Profit ₹2,300");
    expect(money.textContent).toContain("₹700");
    expect(screen.getByRole("region", { name: "Work and parts" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Where the money goes" }).textContent).toContain(
      "Collected33%",
    );
    expect(screen.getByRole("region", { name: "Changes" })).toBeTruthy();
    expect(document.querySelector(".jd-rail")).toBeNull();
    // the voice panel is the one in the right column, under it the Changes card
    const side = document.querySelector(".wa-side");
    expect(side.querySelector("[data-part=changes]")).toBeTruthy();
  });

  it("says Loss and Break-even, and asks for parts when there are none", async () => {
    await openJob({ cost: 3500, profit: -500 });
    expect(screen.getByRole("region", { name: "Money" }).textContent).toContain("Loss ₹500");
    cleanup();
    await openJob({ cost: 3000, profit: 0 });
    expect(screen.getByRole("region", { name: "Money" }).textContent).toContain("Break-even");
    cleanup();
    vi.restoreAllMocks();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    await openJob({ cost: 0, profit: null });
    expect(screen.getByRole("region", { name: "Money" }).textContent).toContain("Add parts to see");
  });

  it("shows Paid and received in full on a paid job, and Got payment says Nothing due", async () => {
    await openJob({ paid: 3000, due_amount: 0, payment: "received" });
    const hero = screen.getByRole("region", { name: "Status" });
    expect(hero.textContent).toContain("Paid");
    expect(hero.textContent).toContain("₹3,000 received in full");
    fireEvent.click(screen.getByRole("button", { name: "Got payment" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Nothing due")).toBeTruthy();
    fireEvent.keyDown(document.activeElement, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("a technician sees no money, parts, profit or loss", async () => {
    world.me = { ...world.me, user: { ...world.me.user, role: "technician" } };
    const page = await api.customer(1);
    show(`/customers/1?job=${page.jobs[0].id}`);
    await screen.findByRole("region", { name: "Work and parts" });
    expect(screen.queryByRole("region", { name: "Money" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Where the money goes" })).toBeNull();
    expect(document.querySelector(".wa-main").textContent).not.toMatch(/Profit|Loss|₹/);
  });
});

describe("Got payment", () => {
  it("opens prefilled with the amount due, saves through the payment API, and shows the tick", async () => {
    const id = await openJob();
    const set = vi.spyOn(api, "setReceived").mockResolvedValue({ receipt: { saved: true } });
    fireEvent.click(screen.getByRole("button", { name: "Got payment" }));
    const dialog = await screen.findByRole("dialog");
    const input = within(dialog).getByLabelText("Amount received (₹)");
    expect(input.value).toBe("2000");
    fireEvent.change(input, { target: { value: "500" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(set).toHaveBeenCalledWith(id, 1500));
    expect(await screen.findByText("₹500 noted")).toBeTruthy();
    expect(screen.getByText("₹1,500 still to go.")).toBeTruthy();
  });

  it("counts the payment once when the server remembers it, and never flashes Nothing due", async () => {
    const id = await openJob();
    const first = await api.job(id);
    let state = {};
    api.job.mockImplementation(async () => ({ ...first, job: { ...first.job, ...state } }));
    vi.spyOn(api, "setReceived").mockImplementation(async (_id, received) => {
      state = { paid: received, due_amount: 3000 - received, payment: "partial" };
      return { receipt: { saved: true } };
    });
    fireEvent.click(screen.getByRole("button", { name: "Got payment" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Amount received (₹)"), {
      target: { value: "500" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(screen.queryByText("Nothing due")).toBeNull();
    expect(await screen.findByText("₹500 noted")).toBeTruthy();
    expect(screen.getByText("₹1,500 still to go.")).toBeTruthy();
    expect(screen.queryByText("Nothing due")).toBeNull();
  });

  it("keeps the form, not Nothing due, when the save fails", async () => {
    await openJob();
    vi.spyOn(api, "setReceived").mockRejectedValue(new Error("x"));
    fireEvent.click(screen.getByRole("button", { name: "Got payment" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Save" }).disabled).toBe(false),
    );
    expect(screen.queryByText("Nothing due")).toBeNull();
  });

  it("refuses a bad amount without calling the API", async () => {
    await openJob();
    const set = vi.spyOn(api, "setReceived");
    fireEvent.click(screen.getByRole("button", { name: "Got payment" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Amount received (₹)"), {
      target: { value: "abc" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(dialog).findByRole("alert")).toBeTruthy();
    expect(set).not.toHaveBeenCalled();
  });
});

describe("Remind, Read out, Add and Edit", () => {
  it("Remind rotates the witty lines, then offers the reminder with a tick", async () => {
    await openJob();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(screen.getByRole("button", { name: /^Remind / }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Finding the politest words…")).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900);
    });
    expect(within(dialog).getByText("Adding a smiley so it sounds friendly…")).toBeTruthy();
    // each step re-renders before the next timer is set, so the clock moves one step at a time
    for (let i = 0; i < 4; i++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(900);
      });
    }
    expect(await within(dialog).findByText("Reminder ready")).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Copy" })).toBeTruthy();
  });

  it("Remind shows an error with Retry, not the success tick, when the message fails", async () => {
    await openJob();
    vi.spyOn(api, "bill").mockRejectedValue(new Error("x"));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(screen.getByRole("button", { name: /^Remind / }));
    const dialog = await screen.findByRole("dialog");
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(900);
      });
    }
    expect(within(dialog).getByText("Could not save. Try again.")).toBeTruthy();
    expect(within(dialog).queryByText("Reminder ready")).toBeNull();
    expect(within(dialog).getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("Read out starts the speech, animates, and Stop ends it", async () => {
    await openJob();
    const speech = await import("@/speech/speak.js");
    const stop = vi.fn();
    const spoken = vi.spyOn(speech, "speak").mockReturnValue({ done: new Promise(() => {}), stop });
    vi.spyOn(speech, "unlockAudio").mockResolvedValue(undefined);
    fireEvent.click(screen.getByRole("button", { name: "Read out this job" }));
    const dialog = await screen.findByRole("dialog");
    expect(spoken).toHaveBeenCalled();
    expect(spoken.mock.calls[0][0]).toContain("₹2,000 still due");
    expect(dialog.querySelectorAll(".wa-bars i")).toHaveLength(5);
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop" }));
    expect(stop).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("Add opens the part form and saves the part", async () => {
    const id = await openJob();
    const add = vi.spyOn(api, "addCost").mockResolvedValue({ receipt: { saved: true } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    const dialog = await screen.findByRole("dialog");
    const [name, cost] = within(dialog).getAllByRole("textbox");
    fireEvent.change(name, { target: { value: "Fuse" } });
    fireEvent.change(cost, { target: { value: "90" } });
    fireEvent.click(within(dialog).getByRole("button", { name: /^Add$/ }));
    await waitFor(() => expect(add).toHaveBeenCalledWith(id, { description: "Fuse", amount: 90 }));
  });

  it("a pencil on a bill line answers with how to change it", async () => {
    await openJob();
    const work = screen.getByRole("region", { name: "Work and parts" });
    fireEvent.click(within(work).getAllByRole("button", { name: /^Edit / })[0]);
    expect(await screen.findByText(/To change the bill, say/)).toBeTruthy();
  });
});

describe("Bill PDF", () => {
  it("shows progress, then a preview with Download that saves bill-<customer>-<job>.pdf, and no cost", async () => {
    await openJob();
    fireEvent.click(screen.getByRole("button", { name: "Bill PDF" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Dusting off the letterhead…")).toBeTruthy();
    await within(dialog).findByRole("region", { name: "Bill preview" }, { timeout: 6000 });
    expect(dialog.querySelector("iframe, object, embed")).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Download" }));
    expect(world.saved).toHaveLength(1);
    const [filename, blob] = world.saved[0];
    expect(filename).toMatch(/^bill-sharma-ji-\d+\.pdf$/);
    const text = await new Promise((done) => {
      const r = new FileReader();
      r.onload = () => done(String(r.result));
      r.readAsBinaryString(blob);
    });
    expect(text).toContain("Rs 3,000");
    expect(text).not.toMatch(/2,300|profit|\b700\b/i);
  }, 12000);

  it("previews each page as an image (no embedded PDF) and Download still saves the PDF", async () => {
    const noop = new Proxy({}, { get: () => () => ({ width: 5 }), set: () => true });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(noop);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/jpeg;base64,/9j/4AAQ",
    );
    await openJob();
    fireEvent.click(screen.getByRole("button", { name: "Bill PDF" }));
    const dialog = await screen.findByRole("dialog");
    const img = await within(dialog).findByRole(
      "img",
      { name: /Bill preview 1\/1/ },
      { timeout: 6000 },
    );
    expect(img.getAttribute("src")).toBe("blob:bill");
    expect(dialog.querySelector("iframe, object, embed")).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Download" }));
    const [filename, blob] = world.saved[0];
    expect(filename).toMatch(/\.pdf$/);
    expect(await blob.slice(0, 5).text()).toBe("%PDF-");
  }, 12000);
});
