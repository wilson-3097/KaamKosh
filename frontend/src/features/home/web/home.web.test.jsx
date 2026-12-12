// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import TeamTodayCard from "@/features/team/web/TeamTodayCard.jsx";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import WebHome from "./WebHome.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));
const bill = vi.hoisted(() => ({ calls: [] }));
vi.mock("@/features/bill/web/BillDialog.jsx", () => ({
  default: (props) => {
    bill.calls.push(props);
    return null;
  },
}));

beforeEach(async () => {
  // Reduced motion: the count-ups show their final figure at once.
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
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
        <MemoryRouter initialEntries={["/home"]}>
          <StaticVoice name="idle" value={voice}>
            {ui}
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

const awaitingRows = async () => {
  await screen.findByText("Finished jobs to approve");
  return [...document.querySelectorAll("tr[data-job]")];
};
const requestRows = async () => {
  await waitFor(() => expect(document.querySelector("[data-request]")).toBeTruthy());
  return [...document.querySelectorAll("[data-request]")];
};
const net = () => Object.assign(new Error("x"), { code: "network" });

describe("WebHome", () => {
  it("draws the title, the brief with the greeting, four figures and their links", async () => {
    show(<WebHome />);
    const brief = await api.brief();
    expect(
      await screen.findByRole("heading", { name: /^Good (morning|afternoon|evening), Meena$/ }),
    ).toBeTruthy();
    const strip = await waitFor(() => {
      const found = document.querySelector("[data-part=brief]");
      expect(found?.textContent).toContain(brief.line.en);
      return found;
    });
    expect(strip.textContent).toMatch(/^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d+\. /);
    for (const label of ["Done today", "Billed today", "Pending", "To approve"]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.queryByText("Waiting for parts")).toBeNull();
    const pending = screen.getByRole("link", { name: /^Pending/ });
    expect(pending.getAttribute("href")).toBe("/jobs?payment=due&sort=due_high");
    expect(pending.textContent).toContain(money(brief.pending_total));
    expect(screen.getByRole("button", { name: "All job cards" })).toBeTruthy();
    expect(screen.getByLabelText("Voice")).toBeTruthy();
  });

  it("lists the jobs that wait for an OK, newest number first, all ticked", async () => {
    show(<WebHome />);
    const summary = await api.summary();
    const rows = await awaitingRows();
    expect(rows).toHaveLength(summary.to_confirm.length);
    const numbers = rows.map((row) => Number(within(row).getAllByRole("cell")[1].textContent));
    expect(numbers).toEqual([...numbers].sort((a, b) => b - a));
    for (const box of screen.getAllByRole("checkbox", { name: "Select" })) {
      expect(box.checked).toBe(true);
    }
    expect(screen.getByRole("button", { name: `Confirm all ${rows.length}` })).toBeTruthy();
  });

  it("Confirm on a row confirms that job and shows the answer", async () => {
    const present = vi.fn();
    show(<WebHome />, { voice: { present } });
    const rows = await awaitingRows();
    const id = Number(rows[0].getAttribute("data-job"));
    const spy = vi.spyOn(api, "confirmJob");
    fireEvent.click(within(rows[0]).getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith(id);
  });

  it("Confirm all with every box ticked confirms everything", async () => {
    const present = vi.fn();
    show(<WebHome />, { voice: { present } });
    const rows = await awaitingRows();
    const all = vi.spyOn(api, "confirmAll");
    fireEvent.click(screen.getByRole("button", { name: `Confirm all ${rows.length}` }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(all).toHaveBeenCalledTimes(1);
  });

  it("a cleared box lowers the count and Confirm all confirms only the ticked jobs", async () => {
    const present = vi.fn();
    show(<WebHome />, { voice: { present } });
    const rows = await awaitingRows();
    expect(rows.length).toBeGreaterThan(1);
    const [first, ...rest] = rows;
    fireEvent.click(within(first).getByRole("checkbox"));
    const button = screen.getByRole("button", { name: `Confirm all ${rest.length}` });
    const all = vi.spyOn(api, "confirmAll");
    const one = vi.spyOn(api, "confirmJob");
    fireEvent.click(button);
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    expect(all).not.toHaveBeenCalled();
    expect(one.mock.calls.map(([id]) => id)).toEqual(
      rest.map((row) => Number(row.getAttribute("data-job"))),
    );
  });

  it("Confirm all is disabled when no box is ticked", async () => {
    show(<WebHome />);
    const rows = await awaitingRows();
    for (const row of rows) fireEvent.click(within(row).getByRole("checkbox"));
    expect(screen.getByRole("button", { name: "Confirm all 0" }).disabled).toBe(true);
  });

  it("every button waits while a confirm is on its way, then a failure is said", async () => {
    show(<WebHome />);
    const rows = await awaitingRows();
    let fail;
    vi.spyOn(api, "confirmAll").mockImplementation(
      () =>
        new Promise((_, reject) => {
          fail = () => reject(net());
        }),
    );
    fireEvent.click(screen.getByRole("button", { name: `Confirm all ${rows.length}` }));
    await waitFor(() =>
      expect(within(rows[0]).getByRole("button", { name: "Confirm" }).disabled).toBe(true),
    );
    for (const box of screen.getAllByRole("checkbox")) expect(box.disabled).toBe(true);
    fail();
    expect((await screen.findByRole("alert")).textContent).toContain("No network");
    expect(within(rows[0]).getByRole("button", { name: "Confirm" }).disabled).toBe(false);
  });

  it("OK on a cost request approves it", async () => {
    const present = vi.fn();
    show(<WebHome />, { voice: { present } });
    const [row] = await requestRows();
    const spy = vi.spyOn(api, "decide");
    fireEvent.click(within(row).getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith(Number(row.getAttribute("data-request")), {
      decision: "yes",
      reason: undefined,
    });
  });

  it("No opens the reason menu on its first reason; Escape closes it and gives focus back", async () => {
    show(<WebHome />);
    const [row] = await requestRows();
    const no = within(row).getByRole("button", { name: "Send back" });
    fireEvent.click(no);
    const menu = await screen.findByRole("menu", { name: "Why not?" });
    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Customer said no",
      "Amount is wrong",
      "Not needed",
    ]);
    expect(within(menu).getByText("The work does not stop either way.")).toBeTruthy();
    expect(no.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0], { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(document.activeElement).toBe(no);
    expect(no.getAttribute("aria-expanded")).toBe("false");
  });

  it("a press outside closes the reason menu, and No toggles it", async () => {
    show(<WebHome />);
    const [row] = await requestRows();
    const no = within(row).getByRole("button", { name: "Send back" });
    fireEvent.click(no);
    await screen.findByRole("menu");
    fireEvent.pointerDown(document.body);
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    fireEvent.click(no);
    await screen.findByRole("menu");
    fireEvent.click(no);
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("a reason sends the request back with that reason", async () => {
    const present = vi.fn();
    show(<WebHome />, { voice: { present } });
    const [row] = await requestRows();
    const id = Number(row.getAttribute("data-request"));
    const spy = vi.spyOn(api, "decide");
    fireEvent.click(within(row).getByRole("button", { name: "Send back" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Amount is wrong" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith(id, { decision: "no", reason: "wrong_amount" });
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("a failed cost decision is said under its row", async () => {
    show(<WebHome />);
    const [row] = await requestRows();
    vi.spyOn(api, "decide").mockRejectedValue(net());
    fireEvent.click(within(row).getByRole("button", { name: "Approve" }));
    expect((await screen.findByRole("alert")).textContent).toContain("No network");
  });

  it("pending money: the server's total, most owed first, Remind per row, Export of these rows", async () => {
    show(<WebHome />);
    const brief = await api.brief();
    const list = await api.jobs({ payment: "due", sort: "due_high" });
    const card = (await screen.findByText(`Pending money · ${money(brief.pending_total)}`)).closest(
      "[data-card]",
    );
    await waitFor(() =>
      expect(card.querySelectorAll("[data-owed]")).toHaveLength(list.jobs.length),
    );
    expect(
      [...card.querySelectorAll("[data-owed]")].map((row) => Number(row.getAttribute("data-owed"))),
    ).toEqual(list.groups.flatMap((group) => group.ids));
    expect(within(card).getAllByRole("button", { name: "Remind" })).toHaveLength(list.jobs.length);
    expect(within(card).getByRole("button", { name: `Export these ${list.shown}` })).toBeTruthy();
  });

  it("Remind opens the bill dialog for that job in remind mode", async () => {
    show(<WebHome />);
    const row = await waitFor(() => {
      const found = document.querySelector("[data-owed]");
      expect(found).toBeTruthy();
      return found;
    });
    fireEvent.click(within(row).getByRole("button", { name: "Remind" }));
    expect(bill.calls.at(-1)).toMatchObject({
      open: true,
      jobId: Number(row.getAttribute("data-owed")),
      kind: "remind",
    });
  });

  it("Export sends the filters of the list on screen", async () => {
    show(<WebHome />);
    const spy = vi
      .spyOn(api, "exportJobs")
      .mockResolvedValue({ filename: "jobs.csv", blob: new Blob(["x"]) });
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    fireEvent.click(await screen.findByRole("button", { name: /^Export these/ }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ payment: "due", sort: "due_high" }));
  });

  it("speaks Hindi as the Hindi artboard words it", async () => {
    show(<WebHome />, { lang: "hi" });
    expect(await screen.findByText("मंज़ूरी के लिए पूरे हुए काम", { selector: "span" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^सभी \d+ confirm करें$/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "सारे job card" })).toBeTruthy();
    expect(screen.getByText("आज की team")).toBeTruthy();
    expect((await screen.findAllByRole("button", { name: "याद दिलाएँ" })).length).toBeGreaterThan(0);
  });

  it("says nothing is waiting for an OK when no job is, with no OK all", async () => {
    const real = await api.summary();
    vi.spyOn(api, "summary").mockResolvedValue({
      ...real,
      to_confirm: [],
      counts: { ...real.counts, to_confirm: 0 },
    });
    show(<WebHome />);
    expect(await screen.findByText("No finished jobs are waiting for your approval.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Confirm all/ })).toBeNull();
  });

  it("every button waits while a cost decision is on its way", async () => {
    show(<WebHome />);
    const [row] = await requestRows();
    vi.spyOn(api, "decide").mockReturnValue(new Promise(() => {}));
    fireEvent.click(within(row).getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(within(row).getByRole("button", { name: "Send back" }).disabled).toBe(true),
    );
    for (const button of screen.getAllByRole("button", { name: /^(Send back|Approve)$/ })) {
      expect(button.disabled).toBe(true);
    }
    for (const box of screen.getAllByRole("checkbox")) expect(box.disabled).toBe(true);
  });

  it("picking a reason does not drop the keyboard focus on the page", async () => {
    show(<WebHome />);
    const [row] = await requestRows();
    fireEvent.click(within(row).getByRole("button", { name: "Send back" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Not needed" }));
    await waitFor(() =>
      expect(within(row).getByRole("button", { name: "Send back" }).disabled).toBe(false),
    );
    expect(document.activeElement).not.toBe(document.body);
  });

  it("shows a still block, not the empty line, while the cost requests load", async () => {
    vi.spyOn(api, "job").mockReturnValue(new Promise(() => {}));
    show(<WebHome />);
    const title = await screen.findByText("Cost requests");
    const card = title.closest("[data-card]");
    await waitFor(() => expect(within(card).getByRole("status")).toBeTruthy());
    expect(screen.queryByText("No cost request is waiting.")).toBeNull();
  });

  it("says so, with Retry, when the cost requests cannot be loaded", async () => {
    vi.spyOn(api, "job").mockRejectedValue(net());
    show(<WebHome />);
    const title = await screen.findByText("Cost requests");
    const card = title.closest("[data-card]");
    expect(await within(card).findByText("Could not load this.")).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Retry" })).toBeTruthy();
    expect(screen.queryByText("No cost request is waiting.")).toBeNull();
  });

  it("words the reasons in Hindi", async () => {
    show(<WebHome />, { lang: "hi" });
    const [row] = await requestRows();
    fireEvent.click(within(row).getByRole("button", { name: "वापस भेजें" }));
    const menu = await screen.findByRole("menu");
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((i) => i.textContent),
    ).toEqual(["Customer ने मना किया", "Amount ग़लत है", "ज़रूरत नहीं"]);
  });

  it("says so, with Retry, when the numbers cannot be loaded", async () => {
    vi.spyOn(api, "summary").mockRejectedValue(net());
    show(<WebHome />);
    const alert = await screen.findAllByRole("alert");
    expect(alert[0].textContent).toContain("Can't reach the server. Check your connection.");
    vi.restoreAllMocks();
    fireEvent.click(within(alert[0]).getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Finished jobs to approve")).toBeTruthy();
  });
});

describe("TeamTodayCard", () => {
  it("has a row for each technician with open and done counts", async () => {
    show(<TeamTodayCard />);
    const summary = await api.summary();
    expect(await screen.findByText("Team today")).toBeTruthy();
    const rows = await waitFor(() => {
      const found = [...document.querySelectorAll("[data-technician]")];
      expect(found).toHaveLength(summary.by_technician.length);
      return found;
    });
    summary.by_technician.forEach((person, at) => {
      expect(rows[at].textContent).toContain(person.name);
      expect(rows[at].textContent).toContain(`${person.open} open`);
      expect(rows[at].textContent).toContain(`${person.done_today} done today`);
    });
  });
});
