import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const flag = vi.hoisted(() => ({ web: true }));
vi.mock("@/layouts/useIsWide.js", async (original) => ({
  ...(await original()),
  useIsWide: () => flag.web,
}));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({
    status: "in",
    me: { user: { id: 3, name: "Raju" }, shop: { kind: "team" } },
  }),
}));

import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { FIXTURE_NOW, FIXTURES } from "@/features/voice/fixtures.js";
import { replyLook } from "@/features/voice/replyLook.js";
import { useReplyActions, useReplyLook } from "@/features/voice/shared.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import { focusComposer } from "./composerFocus.js";
import { barsOf, ListeningBlock } from "./ListeningBlock.jsx";
import MicPermissionDialog from "./MicPermissionDialog.jsx";
import PanelBody from "./PanelBody.jsx";
import VoicePanel from "./VoicePanel.jsx";

// The cards the modal draws, on their own (the panel itself shows none).
function Body({ kind = "reply" }) {
  const look = useReplyLook("web");
  const { onAction, onRow, onChip } = useReplyActions(look, { focusComposer: () => {} });
  return <PanelBody kind={kind} look={look} onAction={onAction} onRow={onRow} onChip={onChip} />;
}

function Where() {
  const place = useLocation();
  return <output data-testid="where">{place.pathname}</output>;
}

const tree = (ui, { name = "idle", value, lang = "en" } = {}) => (
  <LanguageProvider initial={lang}>
    <MemoryRouter initialEntries={["/jobs"]}>
      <StaticVoice name={name} value={value}>
        {ui}
        <Where />
      </StaticVoice>
    </MemoryRouter>
  </LanguageProvider>
);

const show = (ui, options) => render(tree(ui, options));

const panel = () => screen.getByRole("region", { name: /voice|आवाज़/i });
const panel_hidden = () => screen.getByRole("region", { hidden: true, name: /voice|आवाज़/i });
const card = () => document.querySelector("[data-reply]");
const press = (target, init) => fireEvent.keyDown(target, init);

afterEach(cleanup);
beforeEach(() => {
  flag.web = true;
  vi.useRealTimers();
});

describe("the mic dialog", () => {
  it("is drawn only while the loop asks for permission", () => {
    show(<MicPermissionDialog />);
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
    show(<MicPermissionDialog />, { name: "permission" });
    const dialog = screen.getByRole("dialog", { name: "KaamKosh needs your mic" });
    expect(within(dialog).getByText(/Your browser will ask next/)).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Type instead" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Allow mic" })).toBeTruthy();
  });

  it("Allow mic opens the mic", () => {
    const voice = { allowMic: vi.fn(), dismiss: vi.fn() };
    show(<MicPermissionDialog />, { name: "permission", value: voice });
    fireEvent.click(screen.getByRole("button", { name: "Allow mic" }));
    expect(voice.allowMic).toHaveBeenCalledTimes(1);
    expect(voice.dismiss).not.toHaveBeenCalled();
  });

  it("Type instead closes it and puts the keyboard in the panel's text box", () => {
    vi.useFakeTimers();
    const voice = { dismiss: vi.fn(), typeInstead: vi.fn() };
    const view = show(
      <>
        <VoicePanel />
        <MicPermissionDialog />
      </>,
      { name: "permission", value: voice },
    );
    fireEvent.click(screen.getByRole("button", { name: "Type instead" }));
    expect(voice.typeInstead).toHaveBeenCalledTimes(1);
    // The loop moves on: the dialog goes, then the keyboard goes to the text box.
    view.rerender(
      tree(
        <>
          <VoicePanel />
          <MicPermissionDialog />
        </>,
        { name: "idle", value: voice },
      ),
    );
    act(() => {
      vi.runAllTimers();
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Sentence" }));
  });

  it("Escape is Type instead", () => {
    const voice = { dismiss: vi.fn(), typeInstead: vi.fn(), allowMic: vi.fn() };
    show(<MicPermissionDialog />, { name: "permission", value: voice });
    press(screen.getByRole("dialog"), { key: "Escape" });
    expect(voice.typeInstead).toHaveBeenCalledTimes(1);
    expect(voice.allowMic).not.toHaveBeenCalled();
  });

  it("keeps focus inside while it is open", () => {
    show(
      <>
        <button type="button">outside</button>
        <MicPermissionDialog />
      </>,
      { name: "permission" },
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog.contains(document.activeElement)).toBe(true);
    const outside = screen.getByRole("button", { name: "outside", hidden: true });
    expect(outside.closest('[aria-hidden="true"],[inert]')).not.toBeNull();
    expect(screen.queryByRole("button", { name: "outside" })).toBeNull();
  });

  it("speaks Hindi", () => {
    show(<MicPermissionDialog />, { name: "permission", lang: "hi" });
    expect(screen.getByRole("dialog", { name: "KaamKosh को आपका mic चाहिए" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "लिखें" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mic चालू करें" })).toBeTruthy();
  });
});

describe("the listening block", () => {
  const LEVELS = Array.from({ length: 38 }, (_, at) => (at < 10 ? 0.9 : at % 2 ? 0.5 : 0));

  it("draws the last 28 of the levels as bars", () => {
    const bars = barsOf(LEVELS, false);
    expect(bars).toHaveLength(28);
    // Level 0.5 is 6 + 15 px and lit; level 0 is the 6px rest bar, unlit.
    expect(bars[0]).toEqual({ height: 6, lit: false });
    expect(bars[1]).toEqual({ height: 21, lit: true });
    expect(barsOf([1], false)[27]).toEqual({ height: 36, lit: true });
    expect(barsOf([1], false)[0]).toEqual({ height: 6, lit: false });
    // A level just under the threshold stays unlit.
    expect(barsOf([0.05], false)[27]).toEqual({ height: 6, lit: false });
  });

  it("draws the artboard's heights when motion is reduced", () => {
    const bars = barsOf(LEVELS, true);
    expect(bars).toHaveLength(28);
    expect(bars.slice(0, 3).map((bar) => bar.height)).toEqual([8, 14, 22]);
    expect(bars.filter((bar) => bar.lit)).toHaveLength(22);
    expect(bars[27]).toEqual({ height: 6, lit: false });
  });

  it("shows the timer, the cap line and Stop", () => {
    const stop = vi.fn();
    const { container } = show(<ListeningBlock levels={LEVELS} secondsLeft={18} onStop={stop} />);
    expect(screen.getByText("Listening")).toBeTruthy();
    expect(screen.getByText("0:18")).toBeTruthy();
    expect(screen.getByText("18 s left · stops by itself at 30 s")).toBeTruthy();
    expect(screen.getByText("Space").tagName).toBe("KBD");
    expect(
      container.querySelectorAll('[data-part="listening"] span[style*="width: 4px"]'),
    ).toHaveLength(28);
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("fills the track by the seconds that are gone", () => {
    const track = (seconds) => {
      cleanup();
      const { container } = show(
        <ListeningBlock levels={[]} secondsLeft={seconds} onStop={() => {}} />,
      );
      return container.querySelector(".kk-progress").style.width;
    };
    expect(track(18)).toBe("60%");
    expect(track(30)).toBe("100%");
    expect(track(0)).toBe("0%");
    expect(track(40)).toBe("100%");
  });

  it("opens in the modal, not the panel: Stop calls the loop, the panel stays idle", () => {
    const voice = { stopListening: vi.fn() };
    show(<VoicePanel />, { name: "listening18", value: voice });
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("0:18")).toBeTruthy();
    expect(panel_hidden().querySelector('[data-part="listening"]')).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: /stop/i }));
    expect(voice.stopListening).toHaveBeenCalledTimes(1);
  });

  it("speaks Hindi", () => {
    show(<Body kind="listening" />, { name: "listening18", lang: "hi" });
    expect(screen.getByText("सुन रहा है")).toBeTruthy();
    expect(screen.getByText("18 सेकंड बाकी · 30 पर अपने-आप रुकेगा")).toBeTruthy();
    expect(screen.getByRole("button", { name: "रोकें" })).toBeTruthy();
  });
});

describe("the heard card", () => {
  it("echoes the sentence while saving, and nothing else", () => {
    show(<Body kind="thinking" />, {
      name: "thinking",
      value: { heard: "Sharma ji ki Swift, 1500 liye" },
    });
    expect(screen.getByText("Heard")).toBeTruthy();
    expect(screen.getByText("“Sharma ji ki Swift, 1500 liye”")).toBeTruthy();
    expect(screen.getByText("Saving…")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText("speak")).toBeNull();
  });

  it("draws only the saving line for a recording", () => {
    show(<Body kind="thinking" />, { name: "thinking", value: { heard: null } });
    expect(screen.queryByText("Heard")).toBeNull();
    expect(screen.getByText("Saving…")).toBeTruthy();
  });

  it("speaks Hindi", () => {
    show(<Body kind="thinking" />, {
      name: "thinking",
      value: { heard: "Sharma ji की Swift" },
      lang: "hi",
    });
    expect(screen.getByText("सुना")).toBeTruthy();
    expect(screen.getByText("Save हो रहा है…")).toBeTruthy();
  });
});

describe("the reply card", () => {
  const names = Object.keys(FIXTURES);

  for (const lang of ["en", "hi"]) {
    it(`draws every reply id in ${lang}: chip tone, title, line, facts, buttons, rows`, () => {
      for (const name of names) {
        cleanup();
        const item = FIXTURES[name];
        const look = replyLook({
          response: item.response,
          localError: item.localError,
          waitMinutes: item.waitMinutes,
          lang,
          team: item.team,
          micUsable: true,
          platform: "web",
          screen: "jobs",
          keptRecording: item.keptRecording,
          meName: item.meName,
          now: FIXTURE_NOW,
        });
        expect(look, name).not.toBeNull();
        show(<Body />, { name, lang });
        const box = card();
        expect(box?.getAttribute("data-reply"), name).toBe(look.id);
        expect(box.querySelector("[data-tone]").getAttribute("data-tone"), name).toBe(look.tone);
        expect(box.querySelector("#voice-surface-title").textContent, name).toBe(look.title);
        expect(box.querySelector("p").textContent, name).toBe(look.line);
        const scope = within(box);
        for (const fact of look.facts) {
          expect(scope.getByText(fact.label), name).toBeTruthy();
          const shown = fact.suffix ? `${fact.value} ${fact.suffix}` : fact.value;
          expect(scope.getByText(shown), name).toBeTruthy();
        }
        const buttons = [...box.querySelectorAll("[data-action]")];
        expect(
          buttons.map((button) => button.textContent),
          name,
        ).toEqual(look.actions.map((action) => action.label));
        expect(
          buttons.filter((button) => button.getAttribute("data-primary") === "true"),
          name,
        ).toHaveLength(look.actions.length ? 1 : 0);
        for (const row of look.rows) expect(scope.getByText(row.title), name).toBeTruthy();
      }
    });
  }

  it("has no button for a closed job on the job page", () => {
    show(<Body />, {
      name: "job_closed-page",
      value: { context: { screen: "job", jobId: 37 } },
    });
    expect(card().getAttribute("data-reply")).toBe("job_closed");
    expect(card().querySelectorAll("button")).toHaveLength(0);
  });

  it("calls the loop for Undo, OK, Yes, No, Type, Speak and Retry", () => {
    const voice = {
      undo: vi.fn(),
      dismiss: vi.fn(),
      choose: vi.fn(),
      startListening: vi.fn(),
      retry: vi.fn(),
    };
    show(<Body />, { name: "saved-shop", value: voice });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(voice.undo).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    cleanup();
    voice.dismiss.mockClear();
    show(<Body />, { name: "new_job_q", value: voice });
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(voice.choose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "No" }));
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    cleanup();
    voice.dismiss.mockClear();
    show(<Body />, { name: "not_understood", value: voice });
    fireEvent.click(within(card()).getByRole("button", { name: "Speak" }));
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    expect(voice.startListening).toHaveBeenCalledTimes(1);
    cleanup();
    voice.dismiss.mockClear();
    show(<Body />, { name: "not_understood", value: voice });
    fireEvent.click(screen.getByRole("button", { name: "Type" }));
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    cleanup();
    show(<Body />, { name: "network", value: voice });
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(voice.retry).toHaveBeenCalledTimes(1);
  });

  it("opens the job a history answer is about", () => {
    const voice = { dismiss: vi.fn() };
    show(<Body />, { name: "history-shop", value: voice });
    fireEvent.click(screen.getByRole("button", { name: /^Open job \d+/ }));
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("where").textContent).toMatch(/^\/jobs\/\d+$/);
    // The question as heard is above the head.
    expect(card().textContent).toMatch(/Sharma ji/);
  });

  it("opens a job from a pick row, or sends the choice of a question", () => {
    const voice = { dismiss: vi.fn(), choose: vi.fn() };
    show(<Body />, { name: "matches", value: voice });
    const rows = card().querySelectorAll("button");
    expect(rows.length).toBeGreaterThan(1);
    fireEvent.click(rows[0]);
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("where").textContent).toMatch(/^\/jobs\/\d+$/);
    cleanup();
    show(<Body />, { name: "which_job", value: voice });
    fireEvent.click(card().querySelectorAll("button")[0]);
    expect(voice.choose).toHaveBeenCalledTimes(1);
  });

  it("moves the keyboard to the primary button of a new reply", () => {
    show(<Body />, { name: "saved-shop" });
    expect(document.activeElement?.textContent).toBe("OK");
    expect(document.activeElement?.getAttribute("data-primary")).toBe("true");
  });

  it("leaves the keyboard alone while the person is typing", () => {
    const both = (
      <>
        <VoicePanel modal={false} />
        <Body />
      </>
    );
    const view = show(both, { name: "idle" });
    act(() => {
      focusComposer();
    });
    const box = screen.getByRole("textbox", { name: "Sentence" });
    box.focus();
    view.rerender(tree(both, { name: "saved-shop" }));
    expect(card()).not.toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Sentence" }));
  });

  it("keeps the mic row and the hints under the modal", () => {
    show(<VoicePanel />, { name: "saved-shop" });
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(
      within(panel_hidden()).getByRole("button", { name: "Speak", hidden: true }),
    ).toBeTruthy();
    expect(within(panel_hidden()).getByText("Ctrl Z")).toBeTruthy();
  });

  it("the round mic hero starts listening, same as Speak did", () => {
    const voice = { startListening: vi.fn() };
    show(<VoicePanel />, { value: voice });
    fireEvent.click(within(panel()).getByRole("button", { name: "Speak" }));
    expect(voice.startListening).toHaveBeenCalledTimes(1);
  });

  it("Escape dismisses the reply", () => {
    const voice = { dismiss: vi.fn() };
    show(<VoicePanel />, { name: "saved-shop", value: voice });
    press(document.body, { key: "Escape" });
    expect(voice.dismiss).toHaveBeenCalledTimes(1);
  });
});
