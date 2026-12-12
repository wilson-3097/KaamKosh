// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMock = vi.hoisted(() => ({
  say: vi.fn(),
  undo: vi.fn(),
  commitHeld: vi.fn(),
  cancelHeld: vi.fn(),
}));
const session = vi.hoisted(() => ({
  status: "in",
  me: { mode: { speech: "none" }, user: { id: 3, name: "Imran" }, shop: { kind: "solo" } },
  setMode() {},
  logout() {},
}));
vi.mock("@/api", () => ({ api: apiMock }));
vi.mock("@/session/index.jsx", () => ({ useSession: () => session }));

import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { FIXTURE_NOW, FIXTURES, GAP_FIXTURES } from "@/features/voice/fixtures.js";
import { replyLook } from "@/features/voice/replyLook.js";
import { phoneSurface } from "@/features/voice/surface.js";
import { useVoice, VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import MicButton from "./MicButton.tsx";
import { isMissLook } from "./missLook.ts";
import VoiceDock from "./VoiceDock.jsx";
import VoiceOverlay from "./VoiceOverlay.jsx";

const HELD = {
  mode: { speech: "none" },
  intent: "update_job",
  reply: { en: "Sharma ji: fan badla, ₹500." },
  card: { kind: "saved", job: { id: 7, customer: "Sharma ji" }, can_undo: false },
  receipt: { status: "held", saved: false },
  heard: { text: "sharma ji ka fan badla paanch sau liye", spans: [] },
  held: { id: "h1", line: { en: "Sharma ji: fan badla, ₹500." }, commit_after_ms: 5000 },
};
const SAVED = {
  mode: { speech: "none" },
  intent: "update_job",
  reply: { en: "Sharma ji: fan badla, ₹500. Saved." },
  card: { kind: "saved", job: { id: 7, customer: "Sharma ji" }, can_undo: true },
  receipt: { status: "saved", saved: true },
  heard: null,
  held: null,
};
const REMOVED = {
  mode: { speech: "none" },
  intent: "undo",
  reply: { en: "Removed the last change on Sharma ji." },
  card: { kind: "done", can_undo: false },
  receipt: { status: "done", saved: false },
};
const QUESTION = {
  mode: { speech: "none" },
  intent: "update_job",
  reply: { en: "Make a new job for Gupta ji?" },
  card: {
    kind: "question",
    form: "yes_no",
    choices: [{ title: "Gupta ji", text: "gupta ji ka fan", create: true }],
  },
  receipt: { status: "needs_input", ok: null, saved: false },
};

// The voice screen's keyboard button, stood in for: it asks the loop for the text box.
function TypeOpener() {
  const { openTyping } = useVoice();
  return (
    <button type="button" onClick={openTyping}>
      Type
    </button>
  );
}

const button = (name) => screen.getByRole("button", { name });
const noteOf = (kind) => document.querySelector(`[data-voice-note="${kind}"]`);

/** What the user complained of: a scrim over the page, a modal layer, taps that go nowhere. */
function expectNothingBlocked() {
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.querySelector('[data-part="scrim"]')).toBeNull();
  expect(document.body.style.pointerEvents).not.toBe("none");
  // The mic is in reach: found by role, so it is not hidden behind a modal layer either.
  expect(button("Speak")).toBeTruthy();
}

afterEach(cleanup);

describe("the phone's voice loop: one sentence from the mic to the saved note", () => {
  beforeEach(() => {
    for (const call of Object.values(apiMock)) call.mockReset();
    // What the server answers to Save now, Cancel and Undo.
    apiMock.commitHeld.mockResolvedValue({
      status: "committed",
      outcome: "saved",
      response: SAVED,
    });
    apiMock.cancelHeld.mockResolvedValue({
      status: "cancelled",
      outcome: "cancelled",
      response: null,
    });
    apiMock.undo.mockResolvedValue(REMOVED);
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    // A dock that leaves ends the loop one tick later: let that happen in this test, not in the next one.
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  const ahead = (ms) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });

  /** The phone column's voice parts with the real loop: the sheet, and the dock with the note above its mic. */
  function mount() {
    const mics = [];
    const recognition = {
      start(opts) {
        let resolve;
        const result = new Promise((done) => {
          resolve = done;
        });
        const mic = { opts, resolve, result, stop: vi.fn(() => result), cancel: vi.fn() };
        mics.push(mic);
        return mic;
      },
    };
    const speech = {
      speak: vi.fn(),
      stopSpeaking: vi.fn(),
      isSpeaking: () => false,
      onSpeakingChange: () => () => {},
    };
    const caps = {
      pickEngine: () => "recognition",
      micPermission: async () => "granted",
      hasRecognition: () => false,
    };
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LanguageProvider initial="en">
          <MemoryRouter initialEntries={["/jobs"]}>
            <VoiceProvider engines={{ recognition }} capabilities={caps} speech={speech}>
              <VoiceOverlay />
              <VoiceDock screen="jobs" />
              <MicButton />
              <TypeOpener />
            </VoiceProvider>
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>,
    );
    return mics;
  }

  /** Type a sentence and send it (a tap on the mic is drawn by the HandsFreeModal now). The returned function is the server's answer. */
  async function say(_mics) {
    let answer;
    apiMock.say.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    fireEvent.click(button("Type"));
    // The voice screen's own box (the dock's sits under it).
    await act(async () => {});
    const view = within(document.querySelector("[data-voice-flow]"));
    fireEvent.change(view.getByRole("textbox", { name: "Type one sentence" }), {
      target: { value: "sharma ji ka fan badla paanch sau liye" },
    });
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "Send" }));
    });
    return async (response) => {
      await act(async () => {
        answer(response);
      });
    };
  }

  /** A sentence that the server reads back: the note with the countdown is on show. */
  async function readBack(mics) {
    const answer = await say(mics);
    await answer(HELD);
  }

  /** The read-back answered with Save now: the saved note is on show. */
  async function saved(mics) {
    await readBack(mics);
    fireEvent.click(button("Save now"));
    await ahead(0);
  }

  it("the read-back carries on in the same full-screen view as the Saving", async () => {
    const answer = await say(mount());
    const dialog = screen.getByRole("dialog");
    await answer(HELD);
    expect(screen.getByRole("dialog")).toBe(dialog);
    expect(noteOf("held").querySelector('[data-part="line"]').textContent).toBe(
      "Sharma ji: fan badla, ₹500.",
    );
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("Save now saves at once, and the saved note takes the read-back's place", async () => {
    await saved(mount());
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
    expect(noteOf("held")).toBeNull();
    // The tick shows for a moment, then the page and the saved note.
    expect(document.querySelector('[data-voice-flow][data-stage="saved"]')).not.toBeNull();
    await ahead(900);
    expect(document.querySelector("[data-voice-flow]")).toBeNull();
    const card = within(noteOf("reply"));
    expect(within(card.getByRole("status")).getByText("Saved")).toBeTruthy();
    expect(card.getByText("Sharma ji: fan badla, ₹500. Saved.")).toBeTruthy();
    expect(card.getByRole("button", { name: "Undo" })).toBeTruthy();
    expectNothingBlocked();
    // The countdown it answered does not save a second time.
    await ahead(12000);
    expect(apiMock.commitHeld).toHaveBeenCalledTimes(1);
  });

  it("Cancel drops the sentence: the cancel is sent, nothing is saved", async () => {
    await readBack(mount());
    fireEvent.click(button("Cancel"));
    await ahead(0);
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
    const card = within(noteOf("reply"));
    expect(card.getByText("Cancelled")).toBeTruthy();
    expect(card.getByText("Cancelled. Nothing saved.")).toBeTruthy();
    expectNothingBlocked();
    await ahead(12000);
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("the countdown redraws the note without replacing the button under the finger", async () => {
    await readBack(mount());
    const save = button("Save now");
    await ahead(1200);
    expect(button("Save now")).toBe(save);
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
    fireEvent.click(save);
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
  });

  it("Undo on the saved note takes the save back", async () => {
    await saved(mount());
    fireEvent.click(within(noteOf("reply")).getByRole("button", { name: "Undo" }));
    await ahead(0);
    expect(apiMock.undo).toHaveBeenCalledTimes(1);
    const card = within(noteOf("reply"));
    expect(card.getByText("Removed")).toBeTruthy();
    expect(card.getByText("Removed the last change on Sharma ji.")).toBeTruthy();
    expect(card.queryByRole("button", { name: "Undo" })).toBeNull();
    expectNothingBlocked();
  });

  it("the saved note clears itself after 6 s and the dock rests", async () => {
    await saved(mount());
    await ahead(5600);
    expect(noteOf("reply")).not.toBeNull();
    await ahead(600);
    expect(noteOf("reply")).toBeNull();
    expectNothingBlocked();
  });

  it("Details opens the full sheet and stops the clock; OK closes it", async () => {
    await saved(mount());
    fireEvent.click(button("Details"));
    const sheet = screen.getByRole("dialog", { name: "Saved" });
    expect(within(sheet).getByText("Sharma ji: fan badla, ₹500. Saved.")).toBeTruthy();
    expect(noteOf("reply")).toBeNull();
    await ahead(30000);
    expect(screen.getByRole("dialog", { name: "Saved" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "OK" }));
    await ahead(0);
    expect(noteOf("reply")).toBeNull();
    expectNothingBlocked();
  });

  it("the x closes the saved note at once", async () => {
    await saved(mount());
    fireEvent.click(button("Close"));
    expect(noteOf("reply")).toBeNull();
    expectNothingBlocked();
  });

  it("a question still opens the sheet", async () => {
    const answer = await say(mount());
    await answer(QUESTION);
    const sheet = within(screen.getByRole("dialog", { name: "New job?" }));
    expect(sheet.getByRole("button", { name: "Yes" })).toBeTruthy();
    expect(sheet.getByRole("button", { name: "No" })).toBeTruthy();
    expect(document.querySelector("[data-voice-note]")).toBeNull();
  });

  it("a tap on the note that closes the text box still lands on its button", async () => {
    await saved(mount());
    fireEvent.click(button("Type"));
    const box = screen
      .getAllByRole("textbox", { name: "Type one sentence" })
      .find((b) => !b.closest("[data-voice-flow]"));
    const undo = button("Undo");
    // The finger goes from the empty box to Undo: the text box gives way to the resting dock under the note.
    fireEvent.blur(box, { relatedTarget: undo });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(button("Undo")).toBe(undo);
    fireEvent.click(undo);
    expect(apiMock.undo).toHaveBeenCalledTimes(1);
  });
});

describe("every short reply as the note", () => {
  const ALL = { ...FIXTURES, ...GAP_FIXTURES };
  const lookOf = (name, lang) => {
    const item = ALL[name];
    return replyLook({
      response: item.response,
      localError: item.localError,
      waitMinutes: item.waitMinutes,
      waitSeconds: item.waitSeconds ?? null,
      ending: item.ending ?? null,
      lang,
      team: item.team,
      platform: "phone",
      keptRecording: item.keptRecording,
      meName: item.meName,
      now: FIXTURE_NOW,
    });
  };
  // "I did not catch that" (a reply that offers Type or Speak again) is the voice screen's, not a note.
  const NOTES = Object.keys(ALL).filter(
    (name) =>
      phoneSurface({ phase: "reply", ...ALL[name] }) === "note" && !isMissLook(lookOf(name, "en")),
  );
  function show(name, lang) {
    render(
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={["/jobs"]}>
          <StaticVoice name={name}>
            <VoiceOverlay />
            <VoiceDock />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>,
    );
  }

  it("covers the saves, the refusals, the errors and the endings of a read-back", () => {
    expect(NOTES).toEqual(
      expect.arrayContaining(["saved-shop", "two_amounts", "removed", "held-cancelled"]),
    );
    for (const name of ["history-shop", "matches", "which_job", "new_job_q"])
      expect(NOTES).not.toContain(name);
  });

  for (const lang of ["en", "hi"]) {
    it.each(NOTES)(`draws %s in ${lang}: title, whole sentence, its buttons but OK`, (name) => {
      const look = lookOf(name, lang);
      show(name, lang);
      expect(screen.queryByRole("dialog")).toBeNull();
      const note = noteOf("reply");
      const card = within(note);
      expect(note.getAttribute("data-reply")).toBe(look.id);
      const words = within(card.getByRole("status"));
      expect(words.getByText(look.title)).toBeTruthy();
      if (look.line) {
        const line = words.getByText(look.line);
        expect([line.style.whiteSpace, line.style.textOverflow]).toEqual(["", ""]);
      }
      if (look.quietNote) expect(words.getByText(look.quietNote)).toBeTruthy();
      if (look.payBadge) expect(words.getByText(look.payBadge.label)).toBeTruthy();
      const wanted = look.actions.filter((action) => action.id !== "ok");
      for (const action of wanted)
        expect(card.getByRole("button", { name: action.label })).toBeTruthy();
      // Its own buttons, then Details and the x: OK has no button, the x and the clock close it.
      // The heard line is a button too (the quick fix), drawn in its own style.
      const buttons = card
        .getAllByRole("button")
        .filter((each) => !each.matches('[data-part="heard-edit"]'));
      expect(buttons).toHaveLength(wanted.length + 2);
      for (const each of buttons) expect(each.style.height).toBe("40px");
    });
  }

  it("Undo comes first, under where Cancel was, and is not stretched towards Save now", () => {
    show("saved-shop", "en");
    const [first] = within(noteOf("reply")).getAllByRole("button");
    expect(first.textContent).toBe("Undo");
    expect(first.style.flex).toBe("");
  });
});
