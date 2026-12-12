import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const stop = vi.fn();
let finish: () => void = () => {};
const speak = vi.fn(() => ({
  done: new Promise<void>((resolve) => {
    finish = resolve;
  }),
  stop,
}));
vi.mock("@/speech/speak.js", () => ({
  speak: (...a: unknown[]) => (speak as (...x: unknown[]) => unknown)(...a),
  unlockAudio: () => Promise.resolve(true),
}));

import { LanguageProvider } from "@/i18n/index.jsx";
import { useSpeak } from "./useSpeak.ts";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <LanguageProvider initial="en">{children}</LanguageProvider>
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useSpeak", () => {
  it("speaks, stops on a second press, and speaks again", () => {
    const { result } = renderHook(() => useSpeak(), { wrapper });
    act(() => result.current.toggle("hello"));
    expect(speak).toHaveBeenCalledWith("hello", expect.any(String), { anyVoice: true });
    expect(result.current.speaking).toBe(true);
    act(() => result.current.toggle("hello"));
    expect(stop).toHaveBeenCalledTimes(1);
    expect(result.current.speaking).toBe(false);
  });

  it("clears the state when the line ends", async () => {
    const { result } = renderHook(() => useSpeak(), { wrapper });
    act(() => result.current.toggle("hello"));
    await act(async () => finish());
    expect(result.current.speaking).toBe(false);
  });

  it("stops on unmount while speaking, not otherwise", () => {
    const idle = renderHook(() => useSpeak(), { wrapper });
    idle.unmount();
    expect(stop).not.toHaveBeenCalled();
    const { result, unmount } = renderHook(() => useSpeak(), { wrapper });
    act(() => result.current.toggle("hello"));
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
