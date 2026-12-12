// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import { CostParts, HeardLine, JobSteps, newestSpoken } from "./index.ts";

const m = vi.hoisted(() => ({
  mutate: vi.fn(),
  speak: vi.fn(),
  canSpeak: vi.fn(() => true),
  unlock: vi.fn(() => Promise.resolve(true)),
}));
vi.mock("@/data/mutations.js", () => ({
  didChange: (r: { receipt?: { saved?: boolean } }) => r?.receipt?.saved === true,
  useAddCost: () => ({ mutate: m.mutate, isPending: false }),
}));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ me: { mode: { speech: "none" } } }),
}));
vi.mock("@/speech/capabilities.js", () => ({ pickEngine: () => null }));
vi.mock("@/speech/speak.js", () => ({
  speak: m.speak,
  canSpeak: m.canSpeak,
  unlockAudio: m.unlock,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const show = (ui: ReactNode) => render(<LanguageProvider initial="en">{ui}</LanguageProvider>);
const items = [
  { id: 1, description: "Fuse", amount: 80 },
  { id: 2, description: "Belt", amount: 200 },
];

describe("CostParts", () => {
  it("lists rows, total and profit in green", () => {
    show(<CostParts jobId={7} costItems={items} total={1000} />);
    expect(screen.getByText("Fuse")).toBeTruthy();
    expect(screen.getByText("Total cost")).toBeTruthy();
    expect(screen.getByText("₹280", { selector: "span" })).toBeTruthy();
    expect(screen.getByText("Profit ₹720").style.color).toBe("var(--ok, #0a7a48)");
  });
  it("shows a loss", () => {
    show(<CostParts jobId={7} costItems={items} total={100} />);
    expect(screen.getByText("Loss ₹180")).toBeTruthy();
  });
  it("adds a typed part and rejects junk", () => {
    show(<CostParts jobId={7} costItems={[]} total={0} />);
    const box = screen.getByLabelText(/Capacitor, 150/);
    fireEvent.change(box, { target: { value: "Capacitor 2 x 150" } });
    fireEvent.submit(box.closest("form") as HTMLFormElement);
    expect(m.mutate).toHaveBeenCalledWith(
      { jobId: 7, description: "Capacitor 2 x 150", amount: 300 },
      expect.anything(),
    );
    fireEvent.change(box, { target: { value: "junk" } });
    fireEvent.submit(box.closest("form") as HTMLFormElement);
    expect(m.mutate).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert")).toBeTruthy();
  });
  it("keeps the text and says so when the cost was not saved; clears it when it was", () => {
    show(<CostParts jobId={7} costItems={[]} total={0} />);
    const box = screen.getByLabelText(/Capacitor, 150/) as HTMLInputElement;
    const submit = () => fireEvent.submit(box.closest("form") as HTMLFormElement);
    fireEvent.change(box, { target: { value: "Capacitor 150" } });
    submit();
    const opts = m.mutate.mock.calls[0][1];
    act(() => opts.onSuccess({ receipt: { saved: false } }));
    expect(box.value).toBe("Capacitor 150");
    expect(screen.getByRole("alert").textContent).toBe("Try again.");
    act(() => opts.onError());
    expect(screen.getByRole("alert").textContent).toBe("Try again.");
    fireEvent.change(box, { target: { value: "Capacitor 160" } });
    expect(screen.queryByRole("alert")).toBeNull();
    submit();
    act(() => m.mutate.mock.calls[1][1].onSuccess({ receipt: { saved: true } }));
    expect(box.value).toBe("");
  });
  it("shows no money to a technician", () => {
    const { container } = show(<CostParts jobId={7} costItems={items} total={1000} technician />);
    expect(container.textContent).toBe("");
  });
});

describe("HeardLine", () => {
  const line = (id: number, at: string, source: string | null, lang: "hi" | null = "hi") => ({
    id,
    at,
    source,
    lang,
    transcript: `said ${id}`,
  });
  it("takes the newest spoken update, skipping typed", () => {
    const tl = [
      line(1, "2026-12-01T10:00:00Z", "voice"),
      line(2, "2026-12-02T10:00:00Z", "voice"),
      line(3, "2026-12-03T10:00:00Z", "typed"),
    ];
    expect(newestSpoken(tl)?.id).toBe(2);
    expect(newestSpoken([line(3, "2026-12-03T10:00:00Z", "typed")])).toBeNull();
  });
  it("plays, and opens See full with the language", () => {
    m.speak.mockReturnValueOnce({ done: new Promise(() => {}), stop: vi.fn() });
    show(
      <HeardLine
        timeline={[line(1, "2026-12-01T10:00:00Z", "voice")]}
        fields={[{ label: "Customer", value: "Sharma" }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Play what you said" }));
    expect(m.speak).toHaveBeenCalledWith("said 1", "hi", { anyVoice: true });
    fireEvent.click(screen.getByRole("button", { name: "See full" }));
    expect(screen.getByText("Sharma")).toBeTruthy();
    expect(screen.getByText(/Heard · /)).toBeTruthy();
  });
  it("shows a stop button while playing, and stops on a second press", async () => {
    const stop = vi.fn();
    let end: () => void = () => {};
    m.speak.mockReturnValueOnce({ done: new Promise<void>((r) => (end = r)), stop });
    show(<HeardLine timeline={[line(1, "2026-12-01T10:00:00Z", "voice")]} fields={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Play what you said" }));
    fireEvent.click(await screen.findByRole("button", { name: "Stop playing" }));
    expect(stop).toHaveBeenCalled();
    await act(async () => end());
    expect(screen.getByRole("button", { name: "Play what you said" })).toBeTruthy();
  });
  it("unlocks the sound inside the click, marks the button as a speech control and plays once", async () => {
    let end: () => void = () => {};
    m.speak.mockReturnValueOnce({ done: new Promise<void>((r) => (end = r)), stop: vi.fn() });
    show(<HeardLine timeline={[line(1, "2026-12-01T10:00:00Z", "voice")]} fields={[]} />);
    const play = screen.getByRole("button", { name: "Play what you said" });
    expect(play.hasAttribute("data-speech-control")).toBe(true);
    fireEvent.click(play);
    expect(m.unlock).toHaveBeenCalledTimes(1);
    expect(m.speak).toHaveBeenCalledTimes(1);
    await act(async () => end());
  });
  it("Stop does not start the line again (press and click on the stop button)", async () => {
    const stop = vi.fn();
    let end: (v: { status: string }) => void = () => {};
    m.speak.mockReturnValueOnce({ done: new Promise((r) => (end = r)), stop });
    show(<HeardLine timeline={[line(1, "2026-12-01T10:00:00Z", "voice")]} fields={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Play what you said" }));
    const stopButton = await screen.findByRole("button", { name: "Stop playing" });
    // The provider's tap-stops-the-voice listener skips speech controls; here only the click arrives.
    fireEvent.pointerDown(stopButton);
    fireEvent.click(stopButton);
    await act(async () => end({ status: "stopped" }));
    expect(stop).toHaveBeenCalledTimes(1);
    expect(m.speak).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Play what you said" })).toBeTruthy();
  });
  it("says it could not play when the browser refuses, and a press tries again", async () => {
    m.speak.mockReturnValueOnce({
      done: Promise.reject(new Error("speech: not-allowed")),
      stop: vi.fn(),
    });
    show(<HeardLine timeline={[line(1, "2026-12-01T10:00:00Z", "voice")]} fields={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Play what you said" }));
    const failed = await screen.findByRole("button", { name: "Could not play on this device" });
    m.speak.mockReturnValueOnce({ done: new Promise(() => {}), stop: vi.fn() });
    fireEvent.click(failed);
    expect(await screen.findByRole("button", { name: "Stop playing" })).toBeTruthy();
  });
  it("disables the play button with a clear label when the device cannot speak", () => {
    m.canSpeak.mockReturnValueOnce(false);
    show(<HeardLine timeline={[line(1, "2026-12-01T10:00:00Z", "voice")]} fields={[]} />);
    const play = screen.getByRole("button", { name: "This device cannot play voice" });
    expect((play as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Play what you said" })).toBeNull();
  });
  it("has no language label when lang is null", () => {
    show(<HeardLine timeline={[line(1, "2026-12-01T10:00:00Z", "voice", null)]} fields={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "See full" }));
    expect(screen.queryByText(/Heard · /)).toBeNull();
  });
});

describe("JobSteps", () => {
  it("colours done, now, todo", () => {
    show(<JobSteps loggedOn="Mon 7 Dec" status="completed" total={500} paid={200} />);
    const states = screen.getAllByRole("listitem").map((li) => li.getAttribute("data-state"));
    expect(states).toEqual(["done", "done", "done", "now"]);
    expect(screen.getByText("₹200 so far")).toBeTruthy();
  });
});
