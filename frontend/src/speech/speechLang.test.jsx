import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ me: { mode: { speech: "stt" } } }));
vi.mock("@/session/index.jsx", () => ({ useSession: () => session }));

import {
  readSpeechLang,
  SPEECH_LANGS,
  scriptOf,
  storedSpeechLang,
  useSpeechLang,
  writeSpeechLang,
} from "@/speech/speechLang.js";

describe("the speech language", () => {
  beforeEach(() => {
    localStorage.clear();
    session.me = { mode: { speech: "stt" } };
  });

  it("has the seven languages, each row named in its own script, Hindi by default", () => {
    const { result } = renderHook(() => useSpeechLang());
    expect(SPEECH_LANGS).toEqual(["hi", "en", "kn", "bn", "ta", "mr", "te"]);
    expect(result.current.speechLang).toBe("hi");
    expect(result.current.rows.map((row) => row.name)).toEqual([
      "हिंदी",
      "English",
      "ಕನ್ನಡ",
      "বাংলা",
      "தமிழ்",
      "मराठी",
      "తెలుగు",
    ]);
    expect(storedSpeechLang()).toBeNull();
  });

  it("is stored on the device under kk.speechLang and shared by every reader", () => {
    const a = renderHook(() => useSpeechLang());
    const b = renderHook(() => useSpeechLang());
    act(() => a.result.current.setSpeechLang("ta"));
    expect(localStorage.getItem("kk.speechLang")).toBe('"ta"');
    expect(b.result.current.speechLang).toBe("ta");
    expect(readSpeechLang()).toBe("ta");
  });

  it("ignores a language the server does not know", () => {
    writeSpeechLang("fr");
    expect(readSpeechLang()).toBe("hi");
    localStorage.setItem("kk.speechLang", '"xx"');
    expect(readSpeechLang()).toBe("hi");
  });

  it("is hidden when the server has no speech", () => {
    session.me = { mode: { speech: "none" } };
    const { result } = renderHook(() => useSpeechLang());
    expect(result.current.visible).toBe(false);
  });

  it("reads the language of a sentence from its letters", () => {
    expect(scriptOf("ಶರ್ಮಾ ಜಿ ಐನೂರು")).toBe("kn");
    expect(scriptOf("শর্মা জি দুইশো")).toBe("bn");
    expect(scriptOf("சர்மா ஜி")).toBe("ta");
    expect(scriptOf("వర్మ గారు")).toBe("te");
    expect(scriptOf("शर्मा जी पंद्रह सौ")).toBe("hi");
    expect(scriptOf("sharma ji pandrah sau")).toBeNull();
    expect(scriptOf("")).toBeNull();
  });
});
