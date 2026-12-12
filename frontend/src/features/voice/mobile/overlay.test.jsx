// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const world = vi.hoisted(() => ({ team: true }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({
    status: "in",
    me: {
      user: { id: 3, name: "Raju" },
      shop: { kind: world.team ? "team" : "solo" },
    },
  }),
}));

import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { FIXTURE_NOW, FIXTURES } from "@/features/voice/fixtures.js";
import { replyLook } from "@/features/voice/replyLook.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import { isMissLook } from "./missLook.ts";
import RepliesGallery from "./RepliesGallery.jsx";
import VoiceOverlay from "./VoiceOverlay.jsx";

afterEach(() => {
  cleanup();
  world.team = true;
});

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname}</output>;
}

function tree(name, value, lang) {
  return (
    <LanguageProvider initial={lang}>
      <MemoryRouter initialEntries={["/jobs"]}>
        <StaticVoice name={name} value={value}>
          <Routes>
            <Route
              path="*"
              element={
                <>
                  <VoiceOverlay />
                  <Where />
                </>
              }
            />
          </Routes>
        </StaticVoice>
      </MemoryRouter>
    </LanguageProvider>
  );
}

// `detail`: Details was tapped on the small note, so a save or a short message is drawn here in full.
function show(name, { value = {}, lang = "en", team = true, detail = false } = {}) {
  world.team = team;
  return render(tree(name, detail ? { detailOpen: true, ...value } : value, lang));
}

const button = (name) => screen.getByRole("button", { name });
// Radix listens for outside presses from the next tick on.
const tick = () => act(() => new Promise((resolve) => setTimeout(resolve, 5)));
// A press on the scrim is a pointer down followed by the click (Radix defers it to the click).
async function tapScrim() {
  await tick();
  const el = document.querySelector('[data-part="scrim"]');
  fireEvent.pointerDown(el, { button: 0 });
  fireEvent.click(el);
}

describe("hands-free turns on the phone", () => {
  it("a wake-word turn is the dark voice screen, never the hands-free card", () => {
    const view = show("listening18", { value: { handsTurn: true, handsVia: "wake" } });
    view.rerender(tree("listening18", { handsTurn: true, handsVia: "wake" }, "en")); // the overlay has marked the page
    expect(document.querySelector("[data-voice-flow]")).not.toBeNull();
    expect(document.querySelector(".hfm")).toBeNull();
  });

  it("after the wake phrase and before the mic opens, the screen is already up", () => {
    const view = show("idle", { value: {} });
    view.rerender(tree("idle", { handsTurn: true, handsVia: "wake" }, "en"));
    expect(document.querySelector('[data-voice-flow][data-stage="listening"]')).not.toBeNull();
    expect(screen.getAllByText("Yes, I am listening").length).toBeGreaterThan(0);
  });

  it("a question (tap or hands-free) is drawn in the same dark screen, not the light sheet", () => {
    show("which_job", { value: {} });
    expect(document.querySelector('[data-voice-flow][data-stage="reply"]')).not.toBeNull();
  });
});

describe("one sheet across the loop", () => {
  it("keeps the same full-screen dialog from listening through understanding to the read-back", () => {
    const view = show("listening18");
    const dialog = screen.getByRole("dialog");
    for (const name of ["thinking", "held", "held-saving"]) {
      view.rerender(tree(name, {}, "en"));
      expect(screen.getByRole("dialog")).toBe(dialog);
    }
  });

  it("an answer stays on the same dark screen, with its rows and history", () => {
    const view = show("thinking");
    view.rerender(tree("history-shop", {}, "en"));
    expect(screen.getAllByText("Sharma ji · Swift").length).toBeGreaterThan(0);
    expect(document.querySelector('[data-voice-flow][data-rich="true"]')).not.toBeNull();
  });

  it("closes onto the page after a save (the Undo pill is the dock's); other replies stay", () => {
    const view = show("thinking");
    expect(screen.getByRole("dialog")).toBeTruthy();
    for (const name of ["saved-shop"]) {
      view.rerender(tree("idle", {}, "en"));
      view.rerender(tree(name, {}, "en"));
      expect(screen.queryByRole("dialog"), name).toBeNull();
      expect(document.querySelector('[data-part="scrim"]'), name).toBeNull();
    }
  });

  it('"I did not catch that" is the voice screen, with Speak again and Cancel, no typing', () => {
    show("not_heard");
    expect(screen.getByRole("dialog", { name: "I did not catch that" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Type instead" })).toBeNull();
    expect(button("Speak again")).toBeTruthy();
    expect(button("Cancel")).toBeTruthy();
  });

  it("opens again as the full view of a short reply once Details is asked for", () => {
    const view = show("saved-shop");
    expect(screen.queryByRole("dialog")).toBeNull();
    view.rerender(tree("saved-shop", { detailOpen: true }, "en"));
    expect(screen.getByRole("dialog", { name: "Saved" })).toBeTruthy();
    // The read-back is the full-screen view whatever Details says.
    view.rerender(tree("held", { detailOpen: true }, "en"));
    expect(screen.getByRole("dialog", { name: "Check and save" })).toBeTruthy();
  });

  it("draws nothing at rest", () => {
    show("idle");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is named by its title and focus lands inside, then returns", async () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const view = show("idle");
    view.rerender(tree("listening18", {}, "en"));
    const dialog = screen.getByRole("dialog", { name: "Listening" });
    expect(dialog.contains(document.activeElement)).toBe(true);
    view.rerender(tree("idle", {}, "en"));
    await waitFor(() => expect(document.activeElement).toBe(opener));
    opener.remove();
  });

  it("returns to the dock's Speak button when the opener is gone (Send, then a short reply)", async () => {
    const speak = document.createElement("button");
    speak.setAttribute("data-dock-primary", "");
    const send = document.createElement("button");
    document.body.append(speak, send);
    send.focus();
    const view = show("idle");
    view.rerender(tree("thinking", {}, "en"));
    screen.getByRole("dialog");
    send.remove();
    view.rerender(tree("saved-shop", {}, "en"));
    await waitFor(() => expect(document.activeElement).toBe(speak));
    speak.remove();
  });
});

describe("mic explainer", () => {
  it("Allow mic asks, Type instead closes and opens the text box, scrim does nothing", async () => {
    const voice = { allowMic: vi.fn(), dismiss: vi.fn(), typeInstead: vi.fn() };
    show("permission", { value: voice });
    expect(screen.getByText("KaamKosh needs your mic")).toBeTruthy();
    expect(screen.getByText("Your browser will ask next.")).toBeTruthy();
    await tapScrim();
    expect(voice.dismiss).not.toHaveBeenCalled();
    fireEvent.click(button("Allow mic"));
    expect(voice.allowMic).toHaveBeenCalledTimes(1);
    fireEvent.click(button("Type instead"));
    expect(voice.typeInstead).toHaveBeenCalledTimes(1);
  });

  it("speaks Hindi", () => {
    show("permission", { lang: "hi" });
    expect(screen.getByText("KaamKosh को आपका mic चाहिए")).toBeTruthy();
    expect(button("Mic चालू करें")).toBeTruthy();
  });
});

describe("listening", () => {
  it("shows the timer, the hint, the examples and the hands-free explanation", () => {
    show("listening18");
    expect(screen.getByText("0:18")).toBeTruthy();
    expect(document.querySelector('[data-part="hint"]').textContent).toBeTruthy();
    expect(screen.getByRole("button", { name: "Got 1500" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Stop recording" })).toBeTruthy();
  });

  it("the stop button sends; Close and Escape throw the turn away and never send", () => {
    const voice = { stopListening: vi.fn(), dismiss: vi.fn(), cancel: vi.fn() };
    show("listening18", { value: voice });
    fireEvent.click(button("Stop recording"));
    expect(voice.stopListening).toHaveBeenCalledTimes(1);
    fireEvent.click(button("Close"));
    expect(voice.cancel).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(voice.cancel).toHaveBeenCalledTimes(2);
    expect(voice.stopListening).toHaveBeenCalledTimes(1);
    expect(voice.dismiss).not.toHaveBeenCalled();
  });

  it("Cancel throws the recording away; there is no Type button", () => {
    const voice = { cancel: vi.fn(), openTyping: vi.fn() };
    show("listening18", { value: voice });
    expect(screen.queryByRole("button", { name: "Type" })).toBeNull();
    fireEvent.click(button("Cancel"));
    expect(voice.cancel).toHaveBeenCalledTimes(1);
    expect(voice.openTyping).not.toHaveBeenCalled();
  });

  it("names the close button Close in English and बंद करें in Hindi", () => {
    show("listening18");
    expect(button("Close")).toBeTruthy();
    cleanup();
    show("listening18", { lang: "hi" });
    expect(button("बंद करें")).toBeTruthy();
  });

  it("has no close button while understanding; the mic explainer has no scrim name", () => {
    show("thinking");
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
    cleanup();
    show("permission");
    expect(document.querySelector('[data-part="scrim"]').hasAttribute("aria-label")).toBe(false);
  });

  it("animations are the stylesheet's, so reduced motion switches them off", () => {
    show("listening18");
    expect(document.querySelector(".kkp-bars")).not.toBeNull();
    expect(document.querySelectorAll(".kkp-ring").length).toBe(3);
    cleanup();
    show("thinking");
    expect(document.querySelector(".kkp-spin")).not.toBeNull();
    cleanup();
    show("permission");
    expect(document.querySelector('[data-part="sheet"]').classList.contains("kk-sheet-up")).toBe(
      true,
    );
  });
});

describe("thinking", () => {
  it("shows Understanding with what was heard dimmed, and cannot be closed", () => {
    const voice = { dismiss: vi.fn(), stopListening: vi.fn() };
    show("thinking", { value: voice });
    expect(screen.getByRole("dialog", { name: "Understanding" })).toBeTruthy();
    const words = document.querySelector('[data-part="words"]');
    expect(words.textContent).toMatch(/pandrah sau ka kharcha hai/);
    expect(words.querySelector(".kkp-w")).not.toBeNull();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(voice.dismiss).not.toHaveBeenCalled();
    expect(voice.stopListening).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("has no words for a recording that was not transcribed yet", () => {
    show("thinking", { value: { heard: null } });
    expect(document.querySelector('[data-part="words"]').textContent).toBe("");
  });
});

describe("every reply", () => {
  const lookOf = (name, lang) => {
    const item = FIXTURES[name];
    return replyLook({
      response: item.response,
      localError: item.localError,
      waitMinutes: item.waitMinutes,
      lang,
      team: item.team,
      platform: "phone",
      keptRecording: item.keptRecording,
      meName: item.meName,
      now: FIXTURE_NOW,
    });
  };

  for (const lang of ["en", "hi"]) {
    // Questions are the dark reply screen's (see the question test above); the rest is its scrolling body.
    // "I did not catch that" and the like are the miss screen's (Type instead, Speak again).
    for (const name of Object.keys(FIXTURES).filter(
      (n) => FIXTURES[n].response?.card?.kind !== "question" && !isMissLook(lookOf(n, "en")),
    )) {
      it(`draws ${name} in ${lang} in the sheet: head, line and buttons`, () => {
        const look = lookOf(name, lang);
        show(name, { lang, team: FIXTURES[name].team, detail: true });
        const dialog = screen.getByRole("dialog", { name: look.title });
        expect(within(dialog).getAllByText(look.title).length).toBeGreaterThan(0);
        if (look.line) expect(dialog.textContent).toContain(look.line);
        for (const action of look.actions) {
          expect(within(dialog).getByRole("button", { name: action.label })).toBeTruthy();
        }
        for (const row of look.rows) expect(dialog.textContent).toContain(row.title);
      });
    }
  }

  it("lists all of them in the gallery", () => {
    const { container } = render(
      <LanguageProvider initial="en">
        <RepliesGallery />
      </LanguageProvider>,
    );
    expect(container.querySelectorAll("[data-reply]")).toHaveLength(Object.keys(FIXTURES).length);
  });
});

describe("buttons call the voice loop", () => {
  it("Undo and OK", () => {
    const voice = { undo: vi.fn(), dismiss: vi.fn() };
    show("saved-shop", { value: voice, detail: true });
    fireEvent.click(button("Undo"));
    expect(voice.undo).toHaveBeenCalledTimes(1);
    fireEvent.click(button("OK"));
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
  });

  it("Yes sends the first choice, No dismisses", () => {
    const voice = { choose: vi.fn(), dismiss: vi.fn() };
    show("new_job_q", { value: voice });
    fireEvent.click(button("Yes"));
    expect(voice.choose).toHaveBeenCalledWith(FIXTURES.new_job_q.response.card.choices[0]);
    fireEvent.click(button("No"));
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
  });

  it("Cancel closes, Speak again listens again", () => {
    const voice = { dismiss: vi.fn(), openTyping: vi.fn(), startListening: vi.fn() };
    show("not_heard", { value: voice, detail: true });
    fireEvent.click(button("Cancel"));
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    expect(voice.openTyping).not.toHaveBeenCalled();
    fireEvent.click(button("Speak again"));
    expect(voice.startListening).toHaveBeenCalledTimes(1);
  });

  it("Retry resends", () => {
    const voice = { retry: vi.fn() };
    show("network", { value: voice, detail: true });
    expect(
      screen.getByText("Your recording is kept. Retry sends the same recording again."),
    ).toBeTruthy();
    fireEvent.click(button("Retry"));
    expect(voice.retry).toHaveBeenCalledTimes(1);
  });

  it("Close dismisses an answer, and the full view of a save", () => {
    for (const [name, detail] of [
      ["history-shop", false],
      ["saved-shop", true],
    ]) {
      const voice = { dismiss: vi.fn() };
      show(name, { value: voice, detail });
      fireEvent.click(button("Close"));
      expect(voice.dismiss, name).toHaveBeenCalledTimes(1);
      cleanup();
    }
  });
});

describe("pick rows", () => {
  it("a matching job opens that job", () => {
    const voice = { dismiss: vi.fn() };
    show("matches", { value: voice });
    const row = lookRows("matches")[0];
    fireEvent.click(screen.getByRole("button", { name: new RegExp(row.title) }));
    expect(voice.dismiss).toHaveBeenCalled();
    expect(screen.getByTestId("where").textContent).toBe(`/jobs/${row.jobId}`);
  });

  it("which job chooses", () => {
    const voice = { choose: vi.fn(), dismiss: vi.fn() };
    show("which_job", { value: voice });
    const row = lookRows("which_job")[1];
    fireEvent.click(screen.getByRole("button", { name: new RegExp(row.title) }));
    expect(voice.choose).toHaveBeenCalledWith(row.choice);
    expect(screen.getByTestId("where").textContent).toBe("/jobs");
  });

  function lookRows(name) {
    const item = FIXTURES[name];
    return replyLook({
      response: item.response,
      localError: item.localError,
      lang: "en",
      team: item.team,
      platform: "phone",
      meName: item.meName,
      now: FIXTURE_NOW,
    }).rows;
  }
});

describe("Speaking row", () => {
  it("shows only while speaking and stops on tap", () => {
    const voice = { stopSpeaking: vi.fn() };
    const view = show("saved-shop", { value: { ...voice, speaking: true }, detail: true });
    fireEvent.click(button("Speaking · tap to stop"));
    expect(voice.stopSpeaking).toHaveBeenCalledTimes(1);
    view.rerender(tree("saved-shop", { speaking: false, detailOpen: true }, "en"));
    expect(screen.queryByText("Speaking · tap to stop")).toBeNull();
  });
});

describe("saved facts, in the full view", () => {
  it("a shop save: job, finding, need, estimate with its suffix, status badge", () => {
    show("saved-shop", { detail: true });
    expect(screen.getByText("141 · Sharma ji · Swift")).toBeTruthy();
    expect(screen.getByText("aage ke brake pad ghis gaye hain")).toBeTruthy();
    expect(screen.getByText("naye lagane padenge")).toBeTruthy();
    expect(screen.getByText("· not added to total")).toBeTruthy();
    expect(screen.getByText("In progress")).toBeTruthy();
  });

  it("a solo save: customer, finding, work, amount, Paid badge", () => {
    show("saved-solo", { team: false, detail: true });
    expect(screen.getByText("Customer")).toBeTruthy();
    expect(screen.getAllByText("Sharma ji · Sector 12").length).toBeGreaterThan(0);
    expect(screen.getByText("Paid")).toBeTruthy();
    expect(screen.queryByText("Job")).toBeNull();
  });

  it("a new job draws chips", () => {
    show("new_job", { detail: true });
    expect(screen.getAllByText("Job 142 made").length).toBeGreaterThan(0);
    expect(screen.getByText("New")).toBeTruthy();
  });
});

describe("history sheets", () => {
  it("solo: the heard line, visits and OK", () => {
    show("history-solo", { team: false });
    expect(screen.getByText("“Sharma ji ke yahan pehle kya kiya tha?”")).toBeTruthy();
    expect(screen.getAllByText("Sharma ji · Sector 12").length).toBeGreaterThan(0);
    expect(screen.getByText("pankhe ka regulator badla", { selector: "span" })).toBeTruthy();
    expect(screen.queryByText(/Earlier visits/)).toBeNull();
    expect(button("OK")).toBeTruthy();
  });

  it("shop: Job 141, the latest update, earlier visits", () => {
    show("history-shop");
    expect(screen.getAllByText("Sharma ji · Swift").length).toBeGreaterThan(0);
    expect(screen.getByText("Job 141")).toBeTruthy();
    expect(screen.getByText("Earlier visits · 2")).toBeTruthy();
    expect(screen.getByText("clutch plate badli")).toBeTruthy();
    expect(button("OK")).toBeTruthy();
  });
});

describe("a sentence that is not a reply", () => {
  it("mic_blocked is the dock's banner and opens no sheet", () => {
    show("idle", { value: { phase: "reply", response: null, localError: "mic_blocked" } });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
