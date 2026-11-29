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
  await screen.findByText("Awaiting your OK");
  return [...document.querySelectorAll("tr[data-job]")];
};
const requestRows = async () => {
  await waitFor(() => expect(document.querySelector("[data-request]")).toBeTruthy());
  return [...document.querySelectorAll("[data-request]")];
};
const net = () => Object.assign(new Error("x"), { code: "network" });

describe("WebHome", () => {
  it("draws the title, the today line, four tiles and their links", async () => {
    show(<WebHome />);
    const summary = await api.summary();
    expect(await screen.findByRole("heading", { name: "Home" })).toBeTruthy();
    expect(await screen.findByText(summary.today.line.en)).toBeTruthy();
    const link = (name) => screen.getByRole("link", { name: new RegExp(`^${name}`) });
    expect(link("Open").getAttribute("href")).toBe("/jobs?view=table&filter=open");
    expect(link("Late").getAttribute("href")).toBe("/jobs?view=table&filter=late");
    expect(link("Waiting for parts").getAttribute("href")).toBe(
      "/jobs?view=table&filter=waiting_parts",
    );
    expect(link("Open").textContent).toContain(String(summary.counts.open));
    // Awaiting OK is a plain tile: the list below it is the answer.
    expect(screen.queryByRole("link", { name: /^Awaiting OK/ })).toBeNull();
    expect(screen.getByText("Awaiting OK")).toBeTruthy();
    expect(screen.getByRole("link", { name: "All job cards" }).getAttribute("href")).toBe("/jobs");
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
    expect(screen.getByRole("button", { name: `OK all (${rows.length})` })).toBeTruthy();
  });

  it("OK on a row confirms that job and shows the answer", async () => {
    const present = vi.fn();
    show(<WebHome />, { voice: { present } });
    const rows = await awaitingRows();
    const id = Number(rows[0].getAttribute("data-job"));
    const spy = vi.spyOn(api, "confirmJob");
    fireEvent.click(within(rows[0]).getByRole("button", { name: "OK" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith(id);
  });

  it("OK all with every box ticked confirms everything", async () => {
    const present = vi.fn();
    show(<WebHome />, { voice: { present } });
    const rows = await awaitingRows();
    const all = vi.spyOn(api, "confirmAll");
    fireEvent.click(screen.getByRole("button", { name: `OK all (${rows.length})` }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(all).toHaveBeenCalledTimes(1);
  });

  it("a cleared box lowers the count and OK all confirms only the ticked jobs", async () => {
    const present = vi.fn();
    show(<WebHome />, { voice: { present } });
    const rows = await awaitingRows();
    expect(rows.length).toBeGreaterThan(1);
    const [first, ...rest] = rows;
    fireEvent.click(within(first).getByRole("checkbox"));
    const button = screen.getByRole("button", { name: `OK all (${rest.length})` });
    const all = vi.spyOn(api, "confirmAll");
    const one = vi.spyOn(api, "confirmJob");
    fireEvent.click(button);
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    expect(all).not.toHaveBeenCalled();
    expect(one.mock.calls.map(([id]) => id)).toEqual(
      rest.map((row) => Number(row.getAttribute("data-job"))),
    );
  });

  it("OK all is disabled when no box is ticked", async () => {
    show(<WebHome />);
    const rows = await awaitingRows();
    for (const row of rows) fireEvent.click(within(row).getByRole("checkbox"));
    expect(screen.getByRole("button", { name: "OK all (0)" }).disabled).toBe(true);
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
    fireEvent.click(screen.getByRole("button", { name: `OK all (${rows.length})` }));
    await waitFor(() =>
      expect(within(rows[0]).getByRole("button", { name: "OK" }).disabled).toBe(true),
    );
    for (const box of screen.getAllByRole("checkbox")) expect(box.disabled).toBe(true);
    fail();
    expect((await screen.findByRole("alert")).textContent).toContain("No network");
    expect(within(rows[0]).getByRole("button", { name: "OK" }).disabled).toBe(false);
  });

  it("OK on a cost request approves it", async () => {
    const present = vi.fn();
    show(<WebHome />, { voice: { present } });
    const [row] = await requestRows();
    const spy = vi.spyOn(api, "decide");
    fireEvent.click(within(row).getByRole("button", { name: "OK" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith(Number(row.getAttribute("data-request")), {
      decision: "yes",
      reason: undefined,
    });
  });

  it("No opens the reason menu on its first reason; Escape closes it and gives focus back", async () => {
    show(<WebHome />);
    const [row] = await requestRows();
    const no = within(row).getByRole("button", { name: "No" });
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
    const no = within(row).getByRole("button", { name: "No" });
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
    fireEvent.click(within(row).getByRole("button", { name: "No" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Amount is wrong" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith(id, { decision: "no", reason: "wrong_amount" });
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("a failed cost decision is said under its row", async () => {
    show(<WebHome />);
    const [row] = await requestRows();
    vi.spyOn(api, "decide").mockRejectedValue(net());
    fireEvent.click(within(row).getByRole("button", { name: "OK" }));
    expect((await screen.findByRole("alert")).textContent).toContain("No network");
  });

  it("pending money is the jobs marked pending, with their total", async () => {
    show(<WebHome />);
    const { jobs } = await api.jobs();
    const owed = jobs.filter((job) => job.payment === "pending");
    const sum = owed.reduce((all, job) => all + job.total, 0);
    expect(await screen.findByText("Pending money")).toBeTruthy();
    await waitFor(() =>
      expect(document.querySelectorAll("[data-pending]")).toHaveLength(owed.length),
    );
    if (owed.length === 0) {
      expect(await screen.findByText("No job has money pending.")).toBeTruthy();
      expect(screen.queryByText(money(0))).toBeNull();
    } else {
      expect(screen.getByText(money(sum))).toBeTruthy();
    }
  });

  it("lists each pending job as number, customer and vehicle, amount", async () => {
    const real = await api.jobs();
    const [a, b] = real.jobs;
    const owed = [
      { ...a, payment: "pending", total: 2800, at: "2026-11-26T10:00:00Z" },
      { ...b, payment: "pending", total: 3100, at: "2026-11-27T10:00:00Z" },
    ];
    vi.spyOn(api, "jobs").mockResolvedValue({
      jobs: [...owed, { ...real.jobs[2], payment: "received" }],
    });
    show(<WebHome />);
    await waitFor(() => expect(document.querySelectorAll("[data-pending]")).toHaveLength(2));
    const rows = [...document.querySelectorAll("[data-pending]")];
    expect(rows.map((row) => row.getAttribute("data-pending"))).toEqual([
      String(b.id),
      String(a.id),
    ]);
    expect(rows[0].textContent).toContain(`${b.number}`);
    expect(rows[0].textContent).toContain("₹3,100");
    expect(screen.getByText("₹5,900")).toBeTruthy();
    expect(screen.getByText("· 2 jobs")).toBeTruthy();
  });

  it("speaks Hindi as the Hindi artboard words it", async () => {
    show(<WebHome />, { lang: "hi" });
    expect(await screen.findByText("आपका OK बाक़ी", { selector: "span" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^सब OK \(/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: "सारे job card" })).toBeTruthy();
    expect(screen.getByText("आज की team")).toBeTruthy();
    expect(screen.getByText("पैसा बाक़ी")).toBeTruthy();
  });

  it("says nothing is waiting for an OK when no job is, with no OK all", async () => {
    const real = await api.summary();
    vi.spyOn(api, "summary").mockResolvedValue({
      ...real,
      to_confirm: [],
      counts: { ...real.counts, to_confirm: 0 },
    });
    show(<WebHome />);
    expect(await screen.findByText("Nothing is waiting for your OK.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^OK all/ })).toBeNull();
  });

  it("every button waits while a cost decision is on its way", async () => {
    show(<WebHome />);
    const [row] = await requestRows();
    vi.spyOn(api, "decide").mockReturnValue(new Promise(() => {}));
    fireEvent.click(within(row).getByRole("button", { name: "OK" }));
    await waitFor(() =>
      expect(within(row).getByRole("button", { name: "No" }).disabled).toBe(true),
    );
    for (const button of screen.getAllByRole("button", { name: /^(No|OK)$/ })) {
      expect(button.disabled).toBe(true);
    }
    for (const box of screen.getAllByRole("checkbox")) expect(box.disabled).toBe(true);
  });

  it("picking a reason does not drop the keyboard focus on the page", async () => {
    show(<WebHome />);
    const [row] = await requestRows();
    fireEvent.click(within(row).getByRole("button", { name: "No" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Not needed" }));
    await waitFor(() =>
      expect(within(row).getByRole("button", { name: "No" }).disabled).toBe(false),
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
    fireEvent.click(within(row).getByRole("button", { name: "नहीं" }));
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
    expect(alert[0].textContent).toContain("Could not load this.");
    vi.restoreAllMocks();
    fireEvent.click(within(alert[0]).getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Awaiting your OK")).toBeTruthy();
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
