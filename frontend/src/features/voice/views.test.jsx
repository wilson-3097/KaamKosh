// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ voice: null, wide: false, team: false, markPaid: null }));
vi.mock("@/features/voice/VoiceProvider.jsx", () => ({ useVoice: () => env.voice }));
vi.mock("@/layouts/useIsWide.js", () => ({ useIsWide: () => env.wide }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ me: { shop: { kind: env.team ? "team" : "solo" } } }),
}));
vi.mock("@/api", () => ({ api: { markPaid: (id) => env.markPaid(id) } }));

import { LanguageProvider } from "@/i18n/index.jsx";
import * as fx from "./fixtures.js";
import { messageLook } from "./MessageView.jsx";
import { ReplySurface, surfaceKind } from "./ReplySurface.jsx";
import VoiceDock from "./VoiceDock.jsx";

function fakeVoice(over = {}) {
  return {
    phase: "idle",
    inputMode: "voice",
    micAvailable: true,
    micBlocked: false,
    secondsLeft: 18,
    levels: Array(38).fill(0.5),
    heard: null,
    response: null,
    localError: null,
    speaking: false,
    highlightJobId: null,
    context: { screen: "jobs", jobId: null },
    setContext: vi.fn(),
    startListening: vi.fn(),
    stopListening: vi.fn(),
    cancel: vi.fn(),
    allowMic: vi.fn(),
    openTyping: vi.fn(),
    closeTyping: vi.fn(),
    submitText: vi.fn(),
    choose: vi.fn(),
    undo: vi.fn(),
    retry: vi.fn(),
    present: vi.fn(),
    dismiss: vi.fn(),
    stopSpeaking: vi.fn(),
    ...over,
  };
}

function Where() {
  return <div data-testid="where">{useLocation().pathname}</div>;
}

function show(lang, node, voice = {}, { team = false, wide = false } = {}) {
  env.voice = fakeVoice(voice);
  env.team = team;
  env.wide = wide;
  render(
    <MemoryRouter initialEntries={["/jobs"]}>
      <LanguageProvider initial={lang}>
        <div className="relative">{node}</div>
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </LanguageProvider>
    </MemoryRouter>,
  );
  return env.voice;
}

const reply = (response) => ({ phase: "reply", response });
const surface = (lang, voice, options) => show(lang, <ReplySurface />, voice, options);
const button = (name) => screen.getByRole("button", { name });
const tap = (name) => fireEvent.click(button(name));
const has = (...words) => {
  for (const word of words) expect(screen.getByText(word)).toBeTruthy();
};
const lacks = (...words) => {
  for (const word of words) expect(screen.queryByText(word)).toBeNull();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(fx.NOW);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("surfaceKind", () => {
  it("maps the loop's state to one surface", () => {
    expect(surfaceKind({ phase: "idle" })).toBeNull();
    expect(surfaceKind({ phase: "idle", localError: "mic_blocked" })).toBeNull();
    expect(surfaceKind({ phase: "permission" })).toBe("permission");
    expect(surfaceKind({ phase: "listening" })).toBe("listening");
    expect(surfaceKind({ phase: "thinking" })).toBe("thinking");
    expect(surfaceKind(reply(fx.savedSolo))).toBe("saved");
    expect(surfaceKind(reply(fx.pending))).toBe("answer");
    expect(surfaceKind(reply(fx.whichJob))).toBe("question");
    expect(surfaceKind(reply(fx.undone))).toBe("message");
    expect(surfaceKind(reply(fx.notUnderstood))).toBe("message");
    expect(surfaceKind({ phase: "reply", localError: "network" })).toBe("message");
    expect(surfaceKind({ phase: "reply", localError: "not_heard" })).toBe("message");
  });

  it("gives each one-line reply its badge and second button", () => {
    expect(messageLook(fx.undone, null)).toEqual({ badge: "undo", second: null });
    expect(messageLook(fx.nothingToUndo, null)).toEqual({ badge: "undo", second: null });
    expect(messageLook(fx.okGiven, null)).toEqual({ badge: "saved", second: "undo" });
    expect(messageLook(fx.noJob, null)).toEqual({ badge: "doubt", second: "speak" });
    expect(messageLook(fx.notUnderstood, null)).toEqual({ badge: "error", second: "speak" });
    expect(messageLook(null, "not_heard")).toEqual({ badge: "error", second: "speak" });
    expect(messageLook(null, "network")).toEqual({ badge: "network", second: "retry" });
    const retry = { ...fx.notUnderstood, card: { kind: "error", retry: true, doubt: false } };
    expect(messageLook(retry, null)).toEqual({ badge: "network", second: "retry" });
  });
});

describe("ListeningView (B2, W7)", () => {
  it.each([
    ["hi", "सुन रहा हूँ…", ["किसका काम", "क्या किया", "कितने पैसे"], "रोकिए"],
    ["en", "Listening…", ["Who", "What", "How much"], "Stop"],
  ])("%s: title, time left, waveform, hints and Stop", (lang, title, hints, stop) => {
    const voice = surface(lang, { phase: "listening" });
    has(title, "0:18", ...hints);
    expect(document.querySelectorAll('[data-part="waveform"] > span')).toHaveLength(38);
    expect(button(stop).className).toContain("h-[64px]");
    expect(button(stop).className).toContain("bg-voice");
    tap(stop);
    expect(voice.stopListening).toHaveBeenCalledTimes(1);
  });

  it("stops and sends when the sheet is closed", () => {
    const voice = surface("en", { phase: "listening" });
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(voice.stopListening).toHaveBeenCalled();
    expect(voice.dismiss).not.toHaveBeenCalled();
  });
});

describe("ThinkingView (B3, W8)", () => {
  it.each([
    ["hi", "समझ रहा हूँ…", "शर्मा जी के घर एमसीबी बार-बार ट्रिप हो रहा था"],
    ["en", "Working it out…", "At Sharma ji’s house the MCB kept tripping."],
  ])("%s: the ring, the title and the sentence heard, with no button", (lang, title, heard) => {
    const voice = surface(lang, { phase: "thinking", heard });
    has(title, heard);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(voice.dismiss).not.toHaveBeenCalled();
    expect(voice.cancel).not.toHaveBeenCalled();
  });
});

describe("MicPermissionView (E4)", () => {
  it.each([
    ["hi", "बोलकर काम लिखने के लिए माइक चालू कीजिए", "माइक चालू करें"],
    ["en", "Allow the mic to log work by speaking", "Allow mic"],
  ])("%s: why, and the Allow button", (lang, why, allow) => {
    const voice = surface(lang, { phase: "permission" });
    has(why);
    expect(document.querySelector('[data-badge="mic"]')).not.toBeNull();
    expect(button(allow).className).toContain("bg-voice");
    tap(allow);
    expect(voice.allowMic).toHaveBeenCalledTimes(1);
  });
});

describe("SavedView", () => {
  it.each([
    ["hi", "सेव हो गया", "शर्मा जी", "नया एमसीबी लगाया", "मिले", "हटाओ", "ठीक है"],
    ["en", "Saved", "Sharma ji", "Fitted a new MCB", "Paid", "Undo", "OK"],
  ])("%s: a solo save (B4)", (lang, title, who, work, mark, undo, ok) => {
    const voice = surface(lang, reply(fx.savedSolo));
    has(title, who, work, "₹450", mark);
    expect(document.querySelector('[data-badge="saved"]')).not.toBeNull();
    expect(screen.getByText("₹450").className).toContain("text-figure");
    lacks("9");
    tap(undo);
    expect(voice.undo).toHaveBeenCalledTimes(1);
    tap(ok);
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["hi", "शर्मा जी · स्विफ्ट", "आगे के ब्रेक पैड घिस गए हैं, नए लगाने पड़ेंगे", "काम चालू", "खर्चा"],
    [
      "en",
      "Sharma ji · Swift",
      "Front brake pads are worn, new ones needed",
      "In progress",
      "Estimate",
    ],
  ])("%s: an estimate on a job card (C2)", (lang, names, line, status, estimate) => {
    surface(lang, reply(fx.savedEstimate), { team: true });
    has(line, "₹1,500", status, estimate);
    expect(screen.getByText(names, { exact: false }).textContent).toBe(`141 ${names}`);
  });

  it.each([
    ["hi", "रकम समझ नहीं आई, दोबारा बोलिए।", "काम चालू"],
    ["en", "Amount not understood. Say it again.", "In progress"],
  ])("%s: the note above the box and no amount (D4)", (lang, note, status) => {
    surface(lang, reply(fx.savedNoAmount), { team: true });
    has(note, status);
    expect(screen.queryByText(/₹/)).toBeNull();
  });

  it.each([
    ["hi", "पूरा"],
    ["en", "Done"],
  ])("%s: a correction strikes the old amount (G5)", (lang, done) => {
    surface(lang, reply(fx.savedCorrection), { team: true });
    has("₹1,200", done);
    expect(screen.getByText("₹1,500").className).toContain("line-through");
  });

  it.each([
    ["hi", "नया जॉब बन गया", "वर्मा जी · एक्टिवा", "सेल्फ स्टार्ट नहीं हो रहा", "राजू · कल", "नया"],
    [
      "en",
      "New job created",
      "Verma ji · Activa",
      "Self start is not working",
      "Raju · Tomorrow",
      "New",
    ],
  ])("%s: a new job card (G1)", (lang, title, names, complaint, meta, mark) => {
    surface(lang, reply(fx.savedNewJob), { team: true });
    has(title, complaint, meta, mark);
    expect(screen.getByText(names, { exact: false }).textContent).toBe(`142 ${names}`);
  });

  it.each([
    ["hi", "मेहता जी", "रसोई में सॉकेट लगाया", "मिले"],
    ["en", "Mehta ji", "Fitted a socket in the kitchen", "Paid"],
  ])("%s: marked paid (H6)", (lang, who, work, mark) => {
    surface(lang, reply(fx.paid));
    has(who, work, "₹400", mark);
  });

  it("shows the speaker button on the phone only while the reply is read out", () => {
    const voice = surface("en", { ...reply(fx.savedSolo), speaking: true });
    tap("Stop the voice");
    expect(voice.stopSpeaking).toHaveBeenCalledTimes(1);
    cleanup();
    surface("en", reply(fx.savedSolo));
    expect(screen.queryByRole("button", { name: "Stop the voice" })).toBeNull();
  });
});

describe("AnswerView", () => {
  it.each([
    ["hi", "शर्मा जी · पिछला काम", "12 नवंबर", "पंखे का रेगुलेटर बदला", "14 अक्टूबर", "मिले", "ठीक है"],
    ["en", "Sharma ji · Past work", "12 Nov", "Replaced the fan regulator", "14 Oct", "Paid", "OK"],
  ])("%s: past work of a customer (B6)", (lang, title, day, work, earlier, mark, ok) => {
    const voice = surface(lang, reply(fx.historySolo));
    has(title, day, work, earlier, "₹300", "₹800");
    expect(screen.getAllByText(mark)).toHaveLength(2);
    expect(document.querySelector('[data-badge="history"]')).not.toBeNull();
    tap(ok);
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["hi", "स्विफ्ट · पिछला काम", "आज · राजू", "3 नवंबर · राजू", "खर्चा", "पूरा"],
    ["en", "Swift · Past work", "Today · Raju", "3 Nov · Raju", "Estimate", "Done"],
  ])("%s: past work of a vehicle, a colleague first (C6)", (lang, title, first, second, a, b) => {
    surface(lang, reply(fx.historyTeam), { team: true });
    has(title, first, second, "₹1,500", "₹4,200", a, b);
  });

  it.each([
    ["hi", "पैसा बाकी · ₹650", "मेहता जी", "कल", "राव जी", "22 नवंबर", "मिले"],
    ["en", "Money pending · ₹650", "Mehta ji", "Yesterday", "Rao ji", "22 Nov", "Paid"],
  ])(
    "%s: money pending, Paid marks a row and shows its reply (H5)",
    async (lang, title, a, day, b, date, paid) => {
      env.markPaid = vi.fn().mockResolvedValue(fx.paid);
      const voice = surface(lang, reply(fx.pending));
      has(title, a, day, b, date, "₹400", "₹250");
      expect(document.querySelector('[data-badge="pending"]')).not.toBeNull();
      const buttons = screen.getAllByRole("button", { name: paid });
      expect(buttons).toHaveLength(2);
      expect(buttons[0].className).toContain("h-[48px]");
      fireEvent.click(buttons[0]);
      expect(env.markPaid).toHaveBeenCalledWith(7);
      await waitFor(() => expect(voice.present).toHaveBeenCalledWith(fx.paid, { show: true }));
    },
  );

  it("a Paid tap that finishes after the surface was closed opens nothing", async () => {
    let finish;
    env.markPaid = vi.fn(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const voice = surface("en", reply(fx.pending));
    fireEvent.click(screen.getAllByRole("button", { name: "Paid" })[0]);
    cleanup();
    finish(fx.paid);
    await waitFor(() => expect(voice.present).toHaveBeenCalledWith(fx.paid, { show: false }));
  });

  it("says so when Paid cannot reach the API", async () => {
    env.markPaid = vi.fn().mockRejectedValue({ code: "network" });
    const voice = surface("en", reply(fx.pending));
    fireEvent.click(screen.getAllByRole("button", { name: "Paid" })[1]);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("No network."));
    expect(voice.present).not.toHaveBeenCalled();
  });

  it.each([
    ["hi", "2 जॉब मिले", "जॉब खोलकर बोलिए।", "राजू · कल", "सलीम · आज", "नया", "काम चालू", "ठीक है"],
    [
      "en",
      "2 jobs match",
      "Open one and say it again.",
      "Raju · Tomorrow",
      "Salim · Today",
      "New",
      "In progress",
      "OK",
    ],
  ])("%s: several jobs fit, a tap opens the job (D1)", (lang, title, line, a, b, m1, m2, ok) => {
    const voice = surface(lang, reply(fx.several), { team: true });
    has(title, line, a, b, m1, m2);
    expect(document.querySelector('[data-badge="doubt"]')).not.toBeNull();
    expect(button(ok).className).toContain("border-ink");
    fireEvent.click(screen.getByText(b).closest("button"));
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("where").textContent).toBe("/jobs/140");
  });
});

describe("QuestionView", () => {
  it.each([
    ["hi", "कौन सा जॉब?", "शर्मा जी · वैगनआर"],
    ["en", "Which job?", "Sharma ji · WagonR"],
  ])("%s: which job, a tap is the answer (G2, W13)", (lang, title, names) => {
    const voice = surface(lang, reply(fx.whichJob), { team: true });
    has(title);
    const rows = within(screen.getByRole("dialog")).getAllByRole("button");
    expect(rows).toHaveLength(2);
    expect(rows[1].textContent).toContain(names);
    fireEvent.click(rows[1]);
    expect(voice.choose).toHaveBeenCalledWith(fx.whichJob.card.choices[1]);
  });

  it.each([
    ["hi", "वर्मा जी की एक्टिवा का खुला जॉब नहीं है। नया जॉब बनाऊँ?", "नहीं", "हाँ"],
    ["en", "No open job for Verma ji’s Activa. Start a new one?", "No", "Yes"],
  ])("%s: yes or no (G3)", (lang, question, no, yes) => {
    const voice = surface(lang, reply(fx.makeNew), { team: true });
    has(question);
    expect(button(no).className).toContain("border-ink");
    expect(button(yes).className).toContain("bg-ink");
    tap(yes);
    expect(voice.choose).toHaveBeenCalledWith(fx.makeNew.card.choices[0]);
    tap(no);
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    expect(voice.choose).toHaveBeenCalledTimes(1);
  });
});

describe("MessageView", () => {
  it.each([
    ["hi", "शर्मा जी: अपडेट हटा दिया।", "ठीक है"],
    ["en", "Removed the last change on Sharma ji.", "OK"],
  ])("%s: the undo is done (B5)", (lang, line, ok) => {
    const voice = surface(lang, reply(fx.undone));
    has(line);
    expect(document.querySelector('[data-badge="undo"]')).not.toBeNull();
    expect(within(screen.getByRole("dialog")).getAllByRole("button")).toHaveLength(1);
    expect(button(ok).className).toContain("bg-ink");
    tap(ok);
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["hi", "हटाने को कुछ नहीं है।"],
    ["en", "Nothing to remove."],
  ])("%s: nothing to undo (D6)", (lang, line) => {
    surface(lang, reply(fx.nothingToUndo));
    has(line);
    expect(document.querySelector('[data-badge="undo"]')).not.toBeNull();
    expect(within(screen.getByRole("dialog")).getAllByRole("button")).toHaveLength(1);
  });

  it.each([
    ["hi", "2 जॉब पक्के हो गए।", "हटाओ", "ठीक है"],
    ["en", "2 jobs confirmed.", "Undo", "OK"],
  ])("%s: the OK is given, with Undo (H2)", (lang, line, undo, ok) => {
    const voice = surface(lang, reply(fx.okGiven), { team: true });
    has(line);
    expect(document.querySelector('[data-badge="saved"]')).not.toBeNull();
    expect(button(ok).className).toContain("bg-ink");
    tap(undo);
    expect(voice.undo).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["hi", "इस नाम का खुला जॉब नहीं मिला।", "ठीक है", "बोलिए"],
    ["en", "No open job by that name.", "OK", "Speak"],
  ])("%s: a doubt is amber, with OK and Speak (D2)", (lang, line, ok, speak) => {
    const voice = surface(lang, reply(fx.noJob), { team: true });
    has(line);
    expect(document.querySelector('[data-badge="doubt"]')).not.toBeNull();
    expect(button(ok).className).toContain("border-ink");
    expect(button(speak).className).toContain("bg-voice");
    tap(speak);
    expect(voice.startListening).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["hi", "समझ नहीं आया, दोबारा बोलिए।", "बोलिए"],
    ["en", "Not understood. Nothing was saved.", "Speak"],
  ])("%s: not understood is red (E1, W10)", (lang, line, speak) => {
    surface(lang, reply(fx.notUnderstood));
    has(line, speak);
    expect(document.querySelector('[data-badge="error"]')).not.toBeNull();
  });

  it("leaves Speak out where there is no mic", () => {
    surface("en", { ...reply(fx.notUnderstood), micAvailable: false, inputMode: "text" });
    expect(screen.queryByRole("button", { name: "Speak" })).toBeNull();
    expect(button("OK").className).toContain("bg-ink");
  });

  it.each([
    ["hi", "आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए।", "बोलिए"],
    ["en", "Nothing heard. Hold the phone closer.", "Speak"],
  ])("%s: nothing heard (E2)", (lang, line, speak) => {
    surface(lang, { phase: "reply", localError: "not_heard" });
    has(line, speak);
    expect(document.querySelector('[data-badge="error"]')).not.toBeNull();
  });

  it.each([
    ["hi", "नेटवर्क नहीं है।", "ठीक है", "दोबारा"],
    ["en", "No network.", "OK", "Retry"],
  ])("%s: no network, with Retry (E3)", (lang, line, ok, retry) => {
    const voice = surface(lang, { phase: "reply", localError: "network" });
    has(line);
    expect(document.querySelector('[data-badge="network"]')).not.toBeNull();
    expect(button(ok).className).toContain("border-ink");
    expect(button(retry).className).toContain("bg-ink");
    tap(retry);
    expect(voice.retry).toHaveBeenCalledTimes(1);
  });
});

describe("the web pop-up (W7 to W13)", () => {
  it("is a card with no scrim and no speaker button, and Escape dismisses it", () => {
    const voice = surface("en", { ...reply(fx.savedSolo), speaking: true }, { wide: true });
    expect(document.querySelector('[data-part="popup"]')).not.toBeNull();
    expect(document.querySelector('[data-part="scrim"]')).toBeNull();
    expect(screen.queryByRole("button", { name: "Stop the voice" })).toBeNull();
    has("Saved", "₹450");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
  });
});

function Dock({ voice }) {
  env.voice = voice;
  return (
    <LanguageProvider initial="en">
      <div className="relative">
        <input aria-label="elsewhere" />
        <VoiceDock />
      </div>
    </LanguageProvider>
  );
}

describe("the web pop-up and the keyboard", () => {
  it("moves focus to the reply's main button, then back to the text box", () => {
    env.wide = true;
    const idle = fakeVoice();
    const view = render(<Dock voice={idle} />);
    screen.getByRole("textbox", { name: "Type here…" }).focus();
    view.rerender(<Dock voice={{ ...idle, phase: "thinking", heard: "hello" }} />);
    expect(document.activeElement).toBe(screen.getByRole("dialog"));
    view.rerender(<Dock voice={{ ...idle, phase: "reply", localError: "network" }} />);
    expect(document.activeElement).toBe(button("Retry"));
    view.rerender(<Dock voice={idle} />);
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Type here…" }));
  });

  it("leaves the keyboard alone while the user types in another box", () => {
    env.wide = true;
    const idle = fakeVoice();
    const view = render(<Dock voice={idle} />);
    const other = screen.getByRole("textbox", { name: "elsewhere" });
    other.focus();
    view.rerender(<Dock voice={{ ...idle, ...reply(fx.savedSolo) }} />);
    expect(document.activeElement).toBe(other);
  });

  it("tells the provider while a dock is on screen", () => {
    const detach = vi.fn();
    const voice = show("en", <VoiceDock />, { attachDock: vi.fn(() => detach) });
    expect(voice.attachDock).toHaveBeenCalledTimes(1);
    cleanup();
    expect(detach).toHaveBeenCalledTimes(1);
  });
});

describe("Waveform and reduced motion", () => {
  const bars = () =>
    [...document.querySelectorAll('[data-part="waveform"] > span')].map((bar) => bar.style.height);

  it("follows the levels, and stays still under prefers-reduced-motion", () => {
    const before = window.matchMedia;
    try {
      window.matchMedia = undefined;
      surface("en", { phase: "listening", levels: Array(38).fill(1) });
      expect(new Set(bars())).toEqual(new Set(["56px"]));
      cleanup();
      window.matchMedia = (query) => ({ matches: query.includes("prefers-reduced-motion") });
      surface("en", { phase: "listening", levels: Array(38).fill(1) });
      expect(bars().slice(0, 3)).toEqual(["20px", "27px", "15px"]);
    } finally {
      window.matchMedia = before;
    }
  });
});

describe("VoiceDock on the phone", () => {
  it.each([
    ["hi", "लिखिए", "बोलिए"],
    ["en", "Type", "Speak"],
  ])("%s: the Type and Speak pills (B1)", (lang, type, speak) => {
    const voice = show(lang, <VoiceDock screen="job" jobId="141" />);
    expect(voice.setContext).toHaveBeenCalledWith({ screen: "job", jobId: 141 });
    tap(type);
    expect(voice.openTyping).toHaveBeenCalledTimes(1);
    tap(speak);
    expect(voice.startListening).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    ["hi", "यहाँ लिखिए…", "भेजो"],
    ["en", "Type here…", "Send"],
  ])("%s: the text box takes the place of both pills (F1, F2)", (lang, hint, send) => {
    const voice = show(lang, <VoiceDock />, { inputMode: "text" });
    const box = screen.getByRole("textbox", { name: hint });
    expect(document.activeElement).toBe(box);
    expect(screen.queryAllByRole("button")).toHaveLength(1);
    fireEvent.change(box, { target: { value: " Sharma ji 450 " } });
    fireEvent.blur(box);
    expect(voice.closeTyping).not.toHaveBeenCalled();
    tap(send);
    expect(voice.submitText).toHaveBeenCalledWith("Sharma ji 450");
    expect(box.value).toBe("");
    fireEvent.blur(box);
    expect(voice.closeTyping).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["hi", "माइक यहाँ नहीं चलेगा, लिखिए।"],
    ["en", "No microphone here. Type instead."],
  ])("%s: a blocked mic shows the note above the text box (E5)", (lang, note) => {
    const voice = show(lang, <VoiceDock />, {
      inputMode: "text",
      micBlocked: true,
      localError: "mic_blocked",
    });
    has(note);
    fireEvent.blur(screen.getByRole("textbox"));
    expect(voice.closeTyping).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the text box alone where there is no mic (E6)", () => {
    show("en", <VoiceDock />, { inputMode: "text", micAvailable: false });
    expect(screen.getByRole("textbox", { name: "Type here…" })).toBeTruthy();
    lacks("No microphone here. Type instead.", "Speak", "Type");
  });

  it("opens the sheet over the bar", () => {
    show("hi", <VoiceDock />, { phase: "listening" });
    has("सुन रहा हूँ…", "रोकिए");
    expect(document.querySelector('[data-part="scrim"]')).not.toBeNull();
  });
});

describe("VoiceDock on the web", () => {
  it.each([
    ["hi", "यहाँ लिखिए…", "भेजो", "बोलिए"],
    ["en", "Type here…", "Send", "Speak"],
  ])("%s: the text row with Send and Speak (W6)", (lang, hint, send, speak) => {
    const voice = show(lang, <VoiceDock />, {}, { wide: true });
    const box = screen.getByRole("textbox", { name: hint });
    fireEvent.change(box, { target: { value: "Sharma ji 450" } });
    tap(send);
    expect(voice.submitText).toHaveBeenCalledWith("Sharma ji 450");
    tap(speak);
    expect(voice.startListening).toHaveBeenCalledTimes(1);
  });

  it("has no Speak pill without a mic (W4)", () => {
    show("en", <VoiceDock />, { micAvailable: false, inputMode: "text" }, { wide: true });
    expect(screen.getByRole("textbox", { name: "Type here…" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Speak" })).toBeNull();
  });

  it("puts the pop-up in the text row's place (W7)", () => {
    show("en", <VoiceDock />, { phase: "listening" }, { wide: true });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(document.querySelector('[data-part="popup"]')).not.toBeNull();
    has("Listening…", "Stop");
  });
});
