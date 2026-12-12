import { describe, expect, it } from "vitest";
import { isStopCommand, startsWithStop, stopWordCount } from "./stopCommand.js";

describe("isStopCommand", () => {
  it.each([
    "stop",
    "Stop listening",
    "stop recording",
    "stop it",
    "cancel listening",
    "band karo",
    "Band kar do",
    "bas",
    "bas karo",
    "ruko",
    "ruk jao",
    "mic band",
    "mic band karo",
    "sunna band",
    "sunna band karo",
    "स्टॉप",
    "स्टाप",
    "स्टॉप लिसनिंग",
    "स्टाप लिसनिंग",
    "stop लिसनिंग",
    "बंद करो",
    "बंद कर दो",
    "बस",
    "बस करो",
    "रुको",
    "रुक जाओ",
    "माइक बंद",
    "mic बंद",
    "माइक बंद करो",
    "सुनना बंद",
    "सुनना बंद करो",
  ])("%s is a stop", (text) => {
    expect(isStopCommand(text)).toBe(true);
  });

  it.each([
    "Stop listening.",
    "  STOP!  ",
    "stop, listening",
    "stop listening please",
    "band karo na",
    "बस करो प्लीज़",
    "बंद करो ना",
    "ok stop",
    "okay stop listening",
    "अच्छा बस",
    "ok band karo please",
    "स्टॉप लिसनिंग।",
  ])("%s is a stop with punctuation, filler or case around it", (text) => {
    expect(isStopCommand(text)).toBe(true);
  });

  it.each([
    "",
    "   ",
    "please",
    "bas 500 diye",
    "stop listening, save 500 for Raju",
    "stop 500",
    "bas karo 5",
    "Sharma ji ka pankha badla bas karo",
    "please stop listening to me now",
    "stop the music",
    "हाँ बस",
    "na",
  ])("%j is not a stop", (text) => {
    expect(isStopCommand(text)).toBe(false);
  });

  it("does not throw on odd input", () => {
    expect(isStopCommand(null)).toBe(false);
    expect(isStopCommand(undefined)).toBe(false);
    expect(isStopCommand(42)).toBe(false);
  });
});

describe("startsWithStop", () => {
  it("is true when a stop phrase leads and the sentence goes on", () => {
    expect(startsWithStop("stop listening, save 500 for Raju")).toBe(true);
    expect(startsWithStop("bas karo Sharma ji ka kaam")).toBe(true);
    expect(startsWithStop("स्टॉप लिसनिंग कल का हिसाब")).toBe(true);
    expect(startsWithStop("ok stop it now")).toBe(true);
  });

  it("is false for a bare stop (that is isStopCommand) and for sentences that do not begin with one", () => {
    expect(startsWithStop("stop listening")).toBe(false);
    expect(startsWithStop("save 500 and stop")).toBe(false);
    expect(startsWithStop("")).toBe(false);
    expect(startsWithStop(undefined)).toBe(false);
  });
});

describe("a lone leading bas", () => {
  it("is not a stop prefix (a money sentence), as in the backend", () => {
    expect(startsWithStop("bas 500 diye")).toBe(false);
    expect(startsWithStop("बस 500 दिए")).toBe(false);
    expect(startsWithStop("bas Raju ka kaam")).toBe(false);
    expect(startsWithStop("bas karo 500 diye")).toBe(true);
  });
});

describe("stopWordCount", () => {
  it("counts the words of a whole stop phrase, 0 for anything else", () => {
    expect(stopWordCount("bas")).toBe(1);
    expect(stopWordCount("बस।")).toBe(1);
    expect(stopWordCount("okay stop please")).toBe(1);
    expect(stopWordCount("stop listening")).toBe(2);
    expect(stopWordCount("bas 500 diye")).toBe(0);
  });
});
