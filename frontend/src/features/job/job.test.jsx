// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import JobPage from "./JobPage.jsx";

const session = vi.hoisted(() => ({ me: null }));
const voice = vi.hoisted(() => ({ highlightJobId: null, present: null }));

vi.mock("@/layouts/useIsWide.js", () => ({ useIsWide: () => false }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: session.me, logout: async () => {} }),
}));
// The voice loop and its dock are another builder's: the dock is drawn as a named box.
vi.mock("@/features/voice/VoiceProvider.jsx", () => ({ useVoice: () => voice }));
vi.mock("@/features/voice/VoiceDock.jsx", async () => {
  const { createElement } = await import("react");
  return {
    default: ({ screen: name, jobId }) =>
      createElement("div", { "data-testid": "dock", "data-screen": name, "data-job": jobId ?? "" }),
  };
});

const ESTIMATE_HI = "शर्मा जी की स्विफ्ट, आगे के ब्रेक पैड घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।";
const DONE_HI = "शर्मा जी की स्विफ्ट, नए ब्रेक पैड लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी।";
const sayOn141 = (text) => api.say({ screen: "job", source: "typed", job_id: 141, text });

let client;

/** Sign in as `who`, let `before` change the world, then open the job page. */
async function open(who, id, { lang = "hi", before } = {}) {
  session.me = await loginAs(who);
  if (before) await before();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[`/jobs/${id}`]}>
          <Routes>
            <Route path="/jobs" element={<div>the list</div>} />
            <Route path="/jobs/:id" element={<JobPage />} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: CANVAS_NOW });
  setMockDelay(0);
  freshWorld();
  // The real present() shows the reply and reads the data again.
  voice.present = vi.fn(() => client.invalidateQueries());
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("JobPage, shop", () => {
  it("shows a job as seeded (C7) in Hindi", async () => {
    await open("raju", 141);
    expect(await screen.findByText("जॉब 141")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "शर्मा जी" })).toBeTruthy();
    expect(screen.getByText("स्विफ्ट · 1234")).toBeTruthy();
    expect(screen.getByText("नया")).toBeTruthy();
    expect(screen.getByText("राजू · कल")).toBeTruthy();
    expect(screen.getByText("ब्रेक से आवाज़ आ रही है")).toBeTruthy();
    expect(screen.getByRole("link", { name: "वापस" }).getAttribute("href")).toBe("/jobs");
    const dock = screen.getByTestId("dock");
    expect(dock.dataset.screen).toBe("job");
    expect(dock.dataset.job).toBe("141");
    expect(document.querySelector("[data-update]")).toBeNull();
  });

  it("shows it in English", async () => {
    await open("raju", 141, { lang: "en" });
    expect(await screen.findByText("Job 141")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Sharma ji" })).toBeTruthy();
    expect(screen.getByText("Swift · 1234")).toBeTruthy();
    expect(screen.getByText("New")).toBeTruthy();
    expect(screen.getByText("Raju · Tomorrow")).toBeTruthy();
    expect(screen.getByText("Noise from the brakes")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back" })).toBeTruthy();
  });

  it("keeps a removed update, struck through (C3)", async () => {
    await open("raju", 141, {
      before: async () => {
        await sayOn141(ESTIMATE_HI);
        await sayOn141(DONE_HI);
        await api.undo();
      },
    });
    expect(await screen.findByText("हटाया")).toBeTruthy();
    expect(screen.getByText(DONE_HI).tagName).toBe("S");
    expect(screen.getByText(ESTIMATE_HI).tagName).toBe("DIV");
    expect(screen.getByText("₹1,500")).toBeTruthy();
    expect(screen.getByText("खर्चा")).toBeTruthy();
    expect(screen.getByText("काम चालू")).toBeTruthy();
    expect(screen.getAllByText("राजू · 4:00").length).toBe(2);
  });

  it("keeps the old amount, struck through, after a correction (G6)", async () => {
    const before = async () => {
      await sayOn141(ESTIMATE_HI);
      await sayOn141(DONE_HI);
      await api.editJob(141, { field: "amount", value: "1200" });
    };
    await open("raju", 141, { before });
    expect(await screen.findByText("₹1,200")).toBeTruthy();
    expect(screen.getByText("राजू ने बदला")).toBeTruthy();
    const struck = screen.getAllByText("₹1,500").filter((node) => node.tagName === "S");
    expect(struck.length).toBe(1);
    expect(screen.getByText("पूरा")).toBeTruthy();
    cleanup();
    await open("raju", 141, { lang: "en" });
    expect(await screen.findByText("Changed by Raju")).toBeTruthy();
    expect(screen.getByText("Done")).toBeTruthy();
    expect(screen.getByText("Estimate")).toBeTruthy();
  });

  it("shows who confirmed a job and when (H3)", async () => {
    await open("meena", 133, { before: () => api.confirmJob(133) });
    expect(await screen.findByText("जॉब 133")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "दुबे जी" })).toBeTruthy();
    expect(screen.getByText("पक्का")).toBeTruthy();
    expect(screen.getByText("मीना · 4:00")).toBeTruthy();
    expect(screen.getByText("₹2,200")).toBeTruthy();
    cleanup();
    await open("meena", 133, { lang: "en" });
    expect(await screen.findByText("Confirmed")).toBeTruthy();
    expect(screen.getByText("Meena · 4:00")).toBeTruthy();
  });
});

describe("JobPage, a cost request", () => {
  it("shows the technician the request and no buttons (I1)", async () => {
    await open("raju", 139);
    expect(await screen.findByText("चेन सेट चाहिए")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "खान साहब" })).toBeTruthy();
    expect(screen.getByText("स्प्लेंडर · 2468")).toBeTruthy();
    expect(screen.getByText("₹1,800")).toBeTruthy();
    expect(screen.getByText("खर्चा")).toBeTruthy();
    expect(screen.getByText("लेट")).toBeTruthy();
    expect(screen.getByText("पार्ट्स का इंतज़ार")).toBeTruthy();
    expect(screen.getByText("दीपक")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "नहीं" })).toBeNull();
    expect(screen.queryByRole("button", { name: "ठीक है" })).toBeNull();
  });

  it("lets the manager say OK (I2)", async () => {
    await open("meena", 139, { lang: "en" });
    expect(await screen.findByText("Needs a chain set")).toBeTruthy();
    expect(screen.getByRole("button", { name: "No" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    await waitFor(() => expect(voice.present).toHaveBeenCalledTimes(1));
    expect(voice.present.mock.calls[0][0].intent).toBe("decide");
    expect(await screen.findByText("Approved")).toBeTruthy();
    expect(screen.getByText("Meena · 4:00")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "OK" })).toBeNull();
  });

  it("asks the manager for one of three reasons on No (I3)", async () => {
    await open("meena", 139);
    fireEvent.click(await screen.findByRole("button", { name: "नहीं" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "क्यों नहीं?" })).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "ग्राहक ने मना किया" })).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "ज़रूरत नहीं" })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "रकम गलत है" }));
    await waitFor(() => expect(voice.present).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText("रकम गलत है")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "नहीं" })).toBeNull();
    const detail = await api.job(139);
    expect(detail.timeline[0].reason).toBe("wrong_amount");
  });

  it("names the three reasons in English", async () => {
    await open("meena", 139, { lang: "en" });
    fireEvent.click(await screen.findByRole("button", { name: "No" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "Why not?" })).toBeTruthy();
    for (const reason of ["Customer refused", "Wrong amount", "Not needed"]) {
      expect(within(sheet).getByRole("button", { name: reason })).toBeTruthy();
    }
  });
});

describe("JobPage, tap a name to type it (G7)", () => {
  it("saves the typed name and hands the answer to the reply surface", async () => {
    await open("raju", 141);
    fireEvent.click(await screen.findByRole("button", { name: "शर्मा जी" }));
    const field = await screen.findByRole("textbox", { name: "ग्राहक" });
    expect(field.value).toBe("शर्मा जी");
    fireEvent.change(field, { target: { value: "वर्मा जी" } });
    fireEvent.click(screen.getByRole("button", { name: "ठीक है" }));
    await waitFor(() => expect(voice.present).toHaveBeenCalledTimes(1));
    expect(voice.present.mock.calls[0][0].card.kind).toBe("saved");
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "ग्राहक" })).toBeNull());
    expect(await screen.findByRole("heading", { name: "वर्मा जी" })).toBeTruthy();
  });

  it("closes without saving when the name is unchanged", async () => {
    const edit = vi.spyOn(api, "editJob");
    await open("raju", 141, { lang: "en" });
    fireEvent.click(await screen.findByRole("button", { name: "Sharma ji" }));
    expect((await screen.findByRole("textbox", { name: "Customer" })).value).toBe("Sharma ji");
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Customer" })).toBeNull());
    expect(edit).not.toHaveBeenCalled();
  });
});

describe("JobPage, solo (B7)", () => {
  const guptaId = async () => {
    await loginAs("imran");
    const { jobs } = await api.jobs();
    return jobs.find((job) => job.customer === "Gupta ji").id;
  };

  it("shows the sentence and the money in Hindi", async () => {
    await open("imran", await guptaId());
    expect(await screen.findByRole("heading", { name: "गुप्ता जी" })).toBeTruthy();
    expect(screen.getByText("दुकान · कल")).toBeTruthy();
    expect(
      screen.getByText("गुप्ता जी की दुकान पर गीज़र का थर्मोस्टैट बदला, साढ़े छह सौ रुपये लिए।"),
    ).toBeTruthy();
    expect(screen.getByText("₹650")).toBeTruthy();
    expect(screen.getByText("मिले")).toBeTruthy();
  });

  it("shows it in English", async () => {
    await open("imran", await guptaId(), { lang: "en" });
    expect(await screen.findByRole("heading", { name: "Gupta ji" })).toBeTruthy();
    expect(screen.getByText("Shop · Yesterday")).toBeTruthy();
    expect(screen.getByText("₹650")).toBeTruthy();
    expect(screen.getByText("Paid")).toBeTruthy();
  });

  it("goes back to the list when the job does not exist", async () => {
    await open("imran", 99999);
    expect(await screen.findByText("the list")).toBeTruthy();
  });
});
