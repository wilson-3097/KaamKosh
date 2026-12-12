// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({
    status: "in",
    me: { user: { id: 3, name: "Raju" }, shop: { kind: "team" } },
  }),
}));

import { KEYS } from "@/data/keys.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { HELD_RESPONSE } from "@/features/voice/fixtures.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import { heldFields } from "./heldFields.ts";
import VoiceOverlay from "./VoiceOverlay.jsx";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const t = (key, vars) => `${key}${vars ? JSON.stringify(vars) : ""}`;

function tree(name, value = {}, { lang = "en", jobs = null } = {}) {
  const client = new QueryClient();
  if (jobs) client.setQueryData(KEYS.jobs, { jobs });
  return (
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={["/jobs"]}>
          <StaticVoice name={name} value={value}>
            <VoiceOverlay />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
const show = (...args) => render(tree(...args));

const PAYMENT = {
  card: {
    kind: "saved",
    amount: 1000,
    amount_kind: "payment",
    job: { id: 141, number: 141, customer: "Mehta ji", vehicle: "Kitchen wiring" },
    changes: [],
  },
  receipt: { money: { total: 3000, paid: 2500, due_amount: 500, payment: "partial" } },
};
const heldOf = (response, more = {}) => ({
  id: "h",
  line: { en: "Kitchen wiring, paid 1,000 more, total paid 2,500, due 500." },
  response,
  commitAfterMs: 4000,
  msLeft: 2000,
  secondsLeft: 2,
  fraction: 0.5,
  status: "waiting",
  ...more,
});
const flow = () => document.querySelector("[data-voice-flow]");

describe("listening", () => {
  it("opens from the mic, an orb with rings, the words arrive live and the newest is dim", () => {
    show("listening18", { partial: "ek hazaar aur mil" });
    expect(flow().dataset.stage).toBe("listening");
    expect(document.querySelectorAll(".kkp-ring").length).toBe(3);
    expect(document.querySelectorAll(".kkp-bars i").length).toBe(5);
    const words = screen.getByRole("log", { name: "What you said" });
    expect(words.getAttribute("aria-live")).toBe("polite");
    expect(words.textContent?.trim()).toBe("ek hazaar aur mil");
    const spans = [...words.querySelectorAll(".kkp-w")];
    expect(spans.map((s) => s.dataset.live)).toEqual([undefined, undefined, undefined, "true"]);
  });

  it("says what a follow-up listen is for, in the five languages, and stays open", () => {
    const words = {
      correct: ["Listening: say your correction", "सुन रहा है: बदलाव बोलिए"],
      answer: ["Listening: say haan or nahi", "सुन रहा है: हाँ या नहीं बोलिए"],
      again: ["Listening: say it again", "सुन रहा है: फिर से बोलिए"],
    };
    for (const [follow, [en, hi]] of Object.entries(words)) {
      cleanup();
      show("listening18", { follow });
      expect(screen.getAllByText(en).length).toBeGreaterThan(0);
      cleanup();
      show("listening18", { follow }, { lang: "hi" });
      expect(screen.getAllByText(hi).length).toBeGreaterThan(0);
      expect(flow().dataset.stage).toBe("listening");
    }
    for (const lang of ["kn", "bn", "ta"]) {
      cleanup();
      show("listening18", { follow: "correct" }, { lang });
      expect(flow().textContent).toMatch(/[\u0C80-\u0CFF\u0980-\u09FF\u0B80-\u0BFF]/);
    }
  });

  it("shows the language and, on a job page, the job it will go to", () => {
    show(
      "listening18",
      { context: { screen: "job", jobId: 141 }, speechLang: "en" },
      { jobs: [{ id: 141, number: 141, customer: "Mehta ji", vehicle: "Kitchen wiring" }] },
    );
    expect(document.querySelector('[data-part="lang"]').textContent).toBe("English");
    expect(document.querySelector('[data-part="context"]').textContent).toBe(
      "Goes to this job: Job 141 · Mehta ji · Kitchen wiring",
    );
  });

  it("the countdown is a clock with the seconds left, beside Done and Cancel", () => {
    show("listening18", { secondsLeft: 12 });
    expect(document.querySelector('[data-part="clock"]').textContent).toBe("0:12");
    expect(screen.getByRole("button", { name: "Stop recording" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Type" })).toBeNull();
  });

  it("has no context chip off a job page", () => {
    show("listening18");
    expect(document.querySelector('[data-part="context"]')).toBeNull();
  });
});

describe("read-back", () => {
  it("the live region says the held state once, not on every tick of the countdown", () => {
    const at = (secondsLeft) => tree("held", { held: heldOf(PAYMENT, { secondsLeft }) });
    const { rerender } = render(at(4));
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Check and save");
    rerender(at(3));
    expect(screen.getByRole("status")).toBe(status);
    expect(status.textContent).toBe("Check and save");
  });

  it("shows only what a payment on the open job changes, filling in one by one", () => {
    vi.useFakeTimers();
    show("held", {
      held: heldOf(PAYMENT),
      context: { screen: "job", jobId: 141 },
      readback: { state: "playing", reason: null, line: "x", retry: vi.fn() },
    });
    expect(flow().dataset.stage).toBe("readback");
    const list = screen.getByRole("list", { name: "What I understood" });
    const rows = [...list.querySelectorAll("li")];
    expect(rows.map((r) => r.dataset.field)).toEqual(["job", "paidNow", "totalPaid", "due"]);
    expect(rows.map((r) => r.dataset.filled)).toEqual(["false", "false", "false", "false"]);
    expect(within(list).getByText("Locked to this job")).toBeTruthy();
    // The first phrase of the sentence is lit while it is read.
    expect(document.querySelector('[data-part="line"] [data-hot="true"]').textContent).toBe(
      "Kitchen wiring,",
    );
    act(() => vi.advanceTimersByTime(550 * 2));
    expect([...list.querySelectorAll("li")].map((r) => r.dataset.filled)).toEqual([
      "true",
      "true",
      "false",
      "false",
    ]);
    act(() => vi.advanceTimersByTime(550 * 3));
    expect(within(list).getByText("+ ₹1,000")).toBeTruthy();
    expect(within(list).getByText("₹2,500")).toBeTruthy();
    expect(within(list).getByText("₹1,500")).toBeTruthy();
    expect(within(list).getByText("₹500")).toBeTruthy();
  });

  it("confirms once the sentence is read: Save fills with the provider's clock, Edit, Cancel, Save now", () => {
    const voice = { saveHeld: vi.fn(), cancelHeld: vi.fn() };
    show("held", {
      ...voice,
      held: heldOf(
        { ...PAYMENT, heard: { text: "ek hazaar mil gaye", spans: [] } },
        { fraction: 0.25 },
      ),
    });
    expect(flow().dataset.stage).toBe("confirm");
    expect(screen.getByRole("status").textContent).toBe("Check and save");
    const save = screen.getByRole("button", { name: "Save now" });
    expect(save.querySelector("[data-fraction]").dataset.fraction).toBe("0.75");
    // Edit is by voice: it opens the mic, there is no text box.
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(save);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(voice.saveHeld).toHaveBeenCalledTimes(1);
    expect(voice.cancelHeld).toHaveBeenCalledTimes(1);
  });

  it("a read-back that needs a check has no countdown fill and still saves only on a tap", () => {
    show("held", { held: heldOf(PAYMENT, { review: { required: true } }) });
    expect(
      screen.getByRole("button", { name: "Save now" }).querySelector("[data-fraction]").dataset
        .fraction,
    ).toBe("0.00");
  });

  it("shows no field list when the sentence changes nothing it can name", () => {
    show("held", { held: heldOf({ card: { kind: "saved" } }) });
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("with reduced motion everything is there at once and no morph is played", () => {
    vi.stubGlobal("matchMedia", (query) => ({
      matches: query.includes("reduce"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    show("held", { held: heldOf(PAYMENT), context: { screen: "job", jobId: 141 } });
    expect(flow().dataset.open).toBe("true");
    const rows = [
      ...screen.getByRole("list", { name: "What I understood" }).querySelectorAll("li"),
    ];
    expect(rows.every((r) => r.dataset.filled === "true")).toBe(true);
  });

  it("speaks Hindi", () => {
    show("held", { held: heldOf(PAYMENT) }, { lang: "hi" });
    expect(screen.getByRole("status").textContent).toBe("देखिए और Save कीजिए");
    expect(screen.getByRole("list", { name: "जो समझा" })).toBeTruthy();
  });
});

describe("heldFields", () => {
  const opts = { jobContext: false, team: true, lang: "en", t };
  it("outside a job page a charge is the amount and what is still due", () => {
    const rows = heldFields(
      {
        card: { amount: 3000, amount_kind: "charged", job: { number: 7, customer: "Patil ji" } },
        receipt: { money: { paid: 1500, due_amount: 1500 } },
      },
      opts,
    );
    expect(rows.map((r) => r.key)).toEqual(["job", "amount", "due"]);
    expect(rows[2].due).toBe(true);
  });
  it("is empty for a sentence with nothing to show", () => {
    expect(heldFields(null, opts)).toEqual([]);
    expect(heldFields(HELD_RESPONSE, opts).length).toBeGreaterThan(0);
  });
});
