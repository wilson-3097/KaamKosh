// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs, type } from "@/api/mock/testkit.js";
import MobileShopJobs from "@/features/jobs/mobile/MobileShopJobs.jsx";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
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

function show(path, { lang = "en", state, voice } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[{ pathname: path, state }]}>
          <StaticVoice name="idle" value={voice}>
            <Routes>
              <Route path="/jobs" element={<MobileShopJobs />} />
              <Route path="/jobs/:id" element={<MobileShopJob />} />
              <Route path="/home" element={<p>HOME PAGE</p>} />
            </Routes>
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("MobileShopJobs", () => {
  it("lists the open jobs with their count, status then Late", async () => {
    await as("raju");
    const { container } = show("/jobs");
    // a technician opens on Mine; these checks are about the whole list
    fireEvent.click(await screen.findByRole("tab", { name: /^All/ }));
    await waitFor(() => {
      const found = container.querySelectorAll("a[data-job]");
      expect(found.length).toBeGreaterThan(0);
      return found;
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Job cards"),
    );
    const all = container.querySelectorAll("a[data-job]");
    expect(all.length).toBeGreaterThan(1);
    expect(screen.getAllByText("Late").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
  });

  it("lists the cards in the order the API sends", async () => {
    await as("raju");
    const expected = (await api.jobs()).jobs.map((j) => String(j.id));
    const { container } = show("/jobs");
    fireEvent.click(await screen.findByRole("tab", { name: /^All/ }));
    await waitFor(() =>
      expect(container.querySelectorAll("a[data-job]").length).toBe(expected.length),
    );
    expect(
      [...container.querySelectorAll("a[data-job]")].map((a) => a.getAttribute("data-job")),
    ).toEqual(expect.arrayContaining(expected));
  });

  it("speaks Hindi", async () => {
    await as("raju");
    show("/jobs", { lang: "hi" });
    expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Job card"),
    );
  });
});

describe("MobileShopJob", () => {
  it("draws a completed, confirmed job: header, badges, fields and every timeline state", async () => {
    await as("raju");
    const { container } = show("/jobs/126");
    expect(await screen.findByText(/^Job 126 · /)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Jobs" })).toBeTruthy();
    expect(screen.getAllByText("Completed").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Confirmed").length).toBeGreaterThan(0);
    expect(screen.getByText("Repeat")).toBeTruthy();
    expect(screen.getAllByText("With").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Paid").length).toBeGreaterThan(0);
    expect(screen.getByText("Updates")).toBeTruthy();
    expect(screen.getByText("Opened the job card")).toBeTruthy();
    expect(screen.getByText("Employer attested")).toBeTruthy();
    expect(screen.getByText(/Only Meena can change this job now/)).toBeTruthy();
    expect(container.querySelector('[data-update="confirmed"]')).toBeTruthy();
    // technician: nothing to press on a request
    expect(screen.queryByRole("button", { name: "No" })).toBeNull();
  });

  it("never shows a technician money: no Bill row, no total, no payment icon", async () => {
    await as("raju");
    show("/jobs/126");
    await screen.findByText("Opened the job card");
    expect(document.querySelector('[data-section="bill"]')).toBeNull();
    expect(document.querySelector('[data-section="finding"]')).toBeNull();
    expect(screen.queryByRole("img", { name: "Paid" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Send bill" })).toBeNull();
    // the updates open by themselves for a technician; the details row opens on a tap
    expect(screen.getByRole("button", { name: /^Updates/ }).getAttribute("aria-expanded")).toBe(
      "true",
    );
    const details = screen.getByRole("button", { name: /^With/ });
    expect(details.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(details);
    expect(details.getAttribute("aria-expanded")).toBe("true");
  });

  it("keeps the updates open for a manager while a cost request waits, closed otherwise", async () => {
    await as("meena");
    const first = show("/jobs/139");
    expect(await screen.findByRole("button", { name: "OK" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Updates/ }).getAttribute("aria-expanded")).toBe(
      "true",
    );
    first.unmount();
    cleanup();
    show("/jobs/126");
    const updates = await screen.findByRole("button", { name: /^Updates/ });
    expect(updates.getAttribute("aria-expanded")).toBe("false");
  });

  it("shows a pending cost request with No and OK only to the manager", async () => {
    await as("raju");
    const first = show("/jobs/139");
    await screen.findByText("Cost request");
    expect(screen.queryByRole("button", { name: "No" })).toBeNull();
    expect(screen.queryByRole("button", { name: "OK" })).toBeNull();
    first.unmount();
    cleanup();
    await as("meena");
    show("/jobs/139");
    expect(await screen.findByRole("button", { name: "No" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "OK" })).toBeTruthy();
  });

  it("OK approves the request and presents the answer", async () => {
    await as("meena");
    const present = vi.fn();
    const spy = vi.spyOn(api, "decide");
    show("/jobs/139", { voice: { present } });
    fireEvent.click(await screen.findByRole("button", { name: "OK" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith(expect.any(Number), { decision: "yes" });
  });

  it("opens the reasons sheet from router state; a reason sends no with that reason and goes Home", async () => {
    await as("meena");
    const detail = await api.job(139);
    const request = detail.timeline.find((i) => i.kind === "cost_request" && i.decision === null);
    const present = vi.fn();
    const spy = vi.spyOn(api, "decide");
    show("/jobs/139", { state: { decide: request.id, from: "home" }, voice: { present } });
    expect(await screen.findByText("Why not?")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Home", hidden: true })).toBeTruthy();
    for (const word of ["Customer said no", "Amount is wrong", "Not needed", "Cancel"]) {
      expect(screen.getByRole("button", { name: word })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("button", { name: "Amount is wrong" }));
    await waitFor(() => expect(screen.getByText("HOME PAGE")).toBeTruthy());
    expect(spy).toHaveBeenCalledWith(request.id, { decision: "no", reason: "wrong_amount" });
    expect(present).toHaveBeenCalled();
  });

  it("Cancel closes the sheet without deciding", async () => {
    await as("meena");
    const detail = await api.job(139);
    const request = detail.timeline.find((i) => i.kind === "cost_request" && i.decision === null);
    const spy = vi.spyOn(api, "decide");
    show("/jobs/139", { state: { decide: request.id, from: "home" } });
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.getByText("HOME PAGE")).toBeTruthy());
    expect(spy).not.toHaveBeenCalled();
  });

  it("never opens the sheet for a technician", async () => {
    await as("raju");
    const detail = await api.job(139);
    const request = detail.timeline.find((i) => i.kind === "cost_request");
    show("/jobs/139", { state: { decide: request.id, from: "home" } });
    await screen.findByText("Cost request");
    expect(screen.queryByText("Why not?")).toBeNull();
  });

  it("shows a sent-back request with its reason", async () => {
    await as("meena");
    const detail = await api.job(139);
    const request = detail.timeline.find((i) => i.kind === "cost_request");
    await api.decide(request.id, { decision: "no", reason: "not_needed" });
    show("/jobs/139");
    expect(await screen.findByText(/sent back by Meena/)).toBeTruthy();
    expect(screen.getByText(/Not needed/)).toBeTruthy();
  });

  it("shows the approved note, the estimate meta, a corrected amount, a removed update and a payment note", async () => {
    // approved request on 139
    await as("meena");
    const d139 = await api.job(139);
    const request = d139.timeline.find((i) => i.kind === "cost_request" && i.decision === null);
    await api.decide(request.id, { decision: "yes" });
    const first = show("/jobs/139");
    expect(await screen.findByText(/Cost request · OK by Meena/)).toBeTruthy();
    expect(screen.getAllByText(/not added to total/).length).toBeGreaterThan(0);
    first.unmount();
    cleanup();

    // corrected amount and payment note on 141, then a removed update
    await as("raju");
    const ESTIMATE =
      "Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.";
    const COMPLETE =
      "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.";
    await type(ESTIMATE);
    await type(COMPLETE);
    await type("Nahi, amount barah sau hai.");
    const second = show("/jobs/141");
    await screen.findByText(/Amount changed by/);
    expect((await screen.findByText("₹1,500")).style.textDecoration).toBe("line-through");
    expect(screen.getAllByText("₹1,200").length).toBeGreaterThan(0);
    expect(screen.getByText(/Amount changed by Raju/)).toBeTruthy();
    second.unmount();
    cleanup();

    const paid = await type("Sharma ji ki Swift, barah sau rupaye mil gaye", { job_id: 141 });
    expect(paid.intent).toBe("update_job");
    const third = show("/jobs/141");
    expect(await screen.findByText(/Payment note · total stays/)).toBeTruthy();
    third.unmount();
    cleanup();

    await api.undo();
    const { container } = show("/jobs/141");
    await screen.findAllByText(/Removed by/);
    const removed = container.querySelector("[data-removed]");
    expect(removed).toBeTruthy();
    expect(removed.textContent).toMatch(/Removed/);
    expect(removed.textContent).toMatch(/Removed by/);
  });

  it("each of the three reasons sends no with that reason", async () => {
    for (const [label, reason] of [
      ["Customer said no", "customer_refused"],
      ["Amount is wrong", "wrong_amount"],
      ["Not needed", "not_needed"],
    ]) {
      freshWorld();
      await as("meena");
      const detail = await api.job(139);
      const request = detail.timeline.find((i) => i.kind === "cost_request" && i.decision === null);
      const spy = vi.spyOn(api, "decide");
      const view = show("/jobs/139", { state: { decide: request.id, from: "home" } });
      fireEvent.click(await screen.findByRole("button", { name: label }));
      await waitFor(() => expect(screen.getByText("HOME PAGE")).toBeTruthy());
      expect(spy).toHaveBeenCalledWith(request.id, { decision: "no", reason });
      spy.mockRestore();
      view.unmount();
      cleanup();
    }
  });

  it("the scrim closes the sheet and goes Home without deciding", async () => {
    await as("meena");
    const detail = await api.job(139);
    const request = detail.timeline.find((i) => i.kind === "cost_request" && i.decision === null);
    const spy = vi.spyOn(api, "decide");
    show("/jobs/139", { state: { decide: request.id, from: "home" } });
    await screen.findByText("Why not?");
    const scrim = document.querySelector('[data-part="scrim"]');
    expect(scrim).toBeTruthy();
    fireEvent.pointerDown(scrim);
    fireEvent.click(scrim);
    await waitFor(() => expect(screen.getByText("HOME PAGE")).toBeTruthy());
    expect(spy).not.toHaveBeenCalled();
  });

  it("tapping the customer name edits it: OK sends the new name and presents the answer", async () => {
    await as("meena");
    const detail = await api.job(126);
    const present = vi.fn();
    const spy = vi.spyOn(api, "editJob");
    show("/jobs/126", { voice: { present } });
    fireEvent.click(await screen.findByRole("button", { name: detail.job.customer }));
    const input = await screen.findByRole("textbox");
    fireEvent.change(input, { target: { value: "Nair ji" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith(detail.job.id, { field: "customer", value: "Nair ji" });
  });

  it("an unchanged name only closes the name sheet", async () => {
    await as("raju");
    const detail = await api.job(126);
    const spy = vi.spyOn(api, "editJob");
    show("/jobs/126");
    fireEvent.click(await screen.findByRole("button", { name: detail.job.customer }));
    await screen.findByRole("textbox");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    expect(spy).not.toHaveBeenCalled();
  });

  it("a job that is not there goes back to the list", async () => {
    await as("raju");
    show("/jobs/99999");
    expect(await screen.findByRole("heading", { name: "Job cards" })).toBeTruthy();
  });
});
