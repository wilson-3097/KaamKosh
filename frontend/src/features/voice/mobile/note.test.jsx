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

// Stands in for the mic: sends one sentence the way a finished recording does (the voice screen has no text box).
function TypeOpener() {
  const { submitText } = useVoice();
  return (
    <button type="button" onClick={() => submitText("sharma ji ka fan badla paanch sau liye")}>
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
    await act(async () => {
      fireEvent.click(button("Type"));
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
    // No light note: only the slim pill with Undo stays.
    expect(noteOf("reply")).toBeNull();
    const toast = within(noteOf("saved"));
    expect(toast.getByText("Saved")).toBeTruthy();
    expect(toast.getByRole("button", { name: "Undo" })).toBeTruthy();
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
    // A refusal or an ending is the dark screen's, never a light note.
    expect(noteOf("reply")).toBeNull();
    expect(document.querySelector('[data-voice-flow][data-stage="reply"]')).not.toBeNull();
    expect(screen.getByText("Cancelled. Nothing saved.")).toBeTruthy();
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

  it("Undo on the pill takes the save back", async () => {
    await saved(mount());
    await ahead(900);
    fireEvent.click(within(noteOf("saved")).getByRole("button", { name: "Undo" }));
    await ahead(0);
    expect(apiMock.undo).toHaveBeenCalledTimes(1);
    expect(noteOf("saved")).toBeNull();
  });

  it("the pill stays 30 s, past the screen's own clearing, and then goes", async () => {
    await saved(mount());
    await ahead(900);
    await ahead(20000);
    expect(noteOf("saved")).not.toBeNull();
    await ahead(10500);
    expect(noteOf("saved")).toBeNull();
    expectNothingBlocked();
  });

  it("the next turn takes the pill away", async () => {
    await saved(mount());
    await ahead(900);
    expect(noteOf("saved")).not.toBeNull();
    await say(null);
    expect(noteOf("saved")).toBeNull();
  });

  it("a question is the dark reply screen", async () => {
    const answer = await say(mount());
    await answer(QUESTION);
    const sheet = within(screen.getByRole("dialog", { name: "New job?" }));
    expect(document.querySelector('[data-voice-flow][data-stage="reply"]')).not.toBeNull();
    expect(sheet.getByRole("button", { name: "Yes" })).toBeTruthy();
    expect(sheet.getByRole("button", { name: "No" })).toBeTruthy();
    expect(document.querySelector("[data-voice-note]")).toBeNull();
  });
});

describe("no short reply is a light note any more", () => {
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
    it.each(NOTES)(
      `draws %s in ${lang}: the dark screen, or the Undo pill after a save`,
      (name) => {
        const look = lookOf(name, lang);
        show(name, lang);
        expect(noteOf("reply")).toBeNull();
        const saved = ALL[name].response?.card?.kind === "saved";
        if (saved && look.actions.some((action) => action.id === "undo")) {
          expect(within(noteOf("saved")).getByRole("button", { name: /Undo|हटाएँ/ })).toBeTruthy();
        } else {
          expect(noteOf("saved")).toBeNull();
          if (!saved) expect(screen.getByRole("dialog")).toBeTruthy();
        }
      },
    );
  }
});
