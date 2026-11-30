import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWakeGate, isCancel, isConfirm, listen, matchWake, soundOf } from "./wake.js";

describe("soundOf: a word as its consonants", () => {
  it("brings the spellings of the brand word together", () => {
    for (const word of ["कामकोश", "kaamkosh", "calm cash".replace(" ", ""), "comecosh", "कॉमकैश"])
      expect(soundOf(word), word).toBe("kNkS");
    expect(soundOf("calm")).toBe("kN");
    expect(soundOf("cost")).toBe("kS");
    expect(soundOf("कास्ट")).toBe("kS");
    expect(soundOf("अंकुश")).toBe("NkS");
    expect(soundOf("एकम")).toBe("kN");
    expect(soundOf("है")).toBe("");
  });
});

describe("matchWake: what a recogniser makes of the brand word", () => {
  it("accepts the common mishearings and the brand as one word", () => {
    for (const text of [
      "hey come cash",
      "Hey kam kosh",
      "okay kamkosh",
      "hi calm cosh",
      "kaamkosh",
      "हे काम कोश",
      "ओके कामकोष",
    ])
      expect(matchWake(text), text).not.toBeNull();
    expect(matchWake("hey come cash fan badla 500").rest).toBe("fan badla 500");
    expect(matchWake("come here for cash")).toBeNull();
  });

  it("accepts what Chrome's Hindi model really wrote for a spoken Hey KaamKosh", () => {
    for (const text of [
      "है काम कास्ट",
      "हे कम कास्ट",
      "है काम कोष",
      "है कान कोष",
      "एकम कोष",
      "एकम घोष",
      "एक अंकुश",
      "एकांत कोष",
      "ओ के काम कोश",
    ])
      expect(matchWake(text), text).not.toBeNull();
  });

  it("also takes the Hindi words it is most often mistaken for", () => {
    for (const text of ["है काम कौशल", "हे काम कौशल पंखा 500", "hey kaam kaushal"])
      expect(matchWake(text), text).not.toBeNull();
    expect(matchWake("काम कौशल")).toBeNull(); // the looser ending needs a hey before it
  });

  it("looks through the recogniser's other guesses", () => {
    expect(matchWake(["है कानपुर", "है कान कोष"])).toEqual({ rest: "" });
    expect(matchWake(["एकम कोर्स", "एक अंकुश", "एकम कोष"])).toEqual({ rest: "" });
  });

  it("is not fooled by words that merely sound close", () => {
    for (const text of [
      "है कानपुर",
      "है कामकाज",
      "काम हो गया है",
      "hey there",
      "hey calm",
      "hey come here",
      "Sharma ji ka kaam ho gaya",
      "Sharma ji ka kaam cash me hua",
      "ऐसा काम कैश में हुआ",
      "hey kaamkoshal",
    ])
      expect(matchWake(text), text).toBeNull();
  });

  it("takes a customer called Ankush or Mukesh for a customer, not for the brand", () => {
    for (const text of ["अंकुश जी का काम हो गया", "मुकेश जी के घर गया था", "Ankush ji ka fan badla"])
      expect(matchWake(text), text).toBeNull();
  });
});

describe("matchWake", () => {
  it("hears the phrase in its spellings, Latin and Devanagari", () => {
    for (const text of [
      "Hey KaamKosh",
      "hey kaam kosh",
      "Hey Kamkosh.",
      "okay kaamkosh",
      "OK Kaam Kosh",
      "हे कामकोष",
      "हे काम कोष",
      "हे काम कोश",
      "ओके कामकोष",
    ])
      expect(matchWake(text), text).toEqual({ rest: "" });
  });

  it("takes what is said in the same breath", () => {
    expect(matchWake("Hey KaamKosh, Sharma ji ka fan badla 500 liye")).toEqual({
      rest: "Sharma ji ka fan badla 500 liye",
    });
    expect(matchWake("हे कामकोष शर्मा जी का पंखा बदला 500 लिए")).toEqual({
      rest: "शर्मा जी का पंखा बदला 500 लिए",
    });
    expect(matchWake("um hey kaamkosh. wiring done")?.rest).toBe("wiring done");
    expect(matchWake("एक अंकुश नायर जी के घर गया था 1500 लिए")?.rest).toBe(
      "नायर जी के घर गया था 1500 लिए",
    );
    expect(matchWake("है काम कोष मेहता जी का काम हो गया 300 रुपए मिले")?.rest).toBe(
      "मेहता जी का काम हो गया 300 रुपए मिले",
    );
  });

  it("is not fooled by other words", () => {
    for (const text of ["", "hey there", "Sharma ji ka kaam ho gaya", "hey kaamkoshal"])
      expect(matchWake(text), text).toBeNull();
  });
});

describe("isCancel", () => {
  it("hears a short hata do, undo or nahi", () => {
    for (const text of ["hata do", "Undo", "nahi", "नहीं", "हटा दो", "cancel that"])
      expect(isCancel(text), text).toBe(true);
  });
  it("ignores a whole sentence", () => {
    expect(isCancel("Sharma ji ka fan nahi chal raha tha, 500 liye")).toBe(false);
    expect(isCancel("")).toBe(false);
  });
});

describe("isConfirm", () => {
  it("hears a short haan, save or theek hai, as the recogniser writes them", () => {
    for (const text of [
      "haan",
      "Haan.",
      "हाँ",
      "हां",
      "जी हाँ",
      "save",
      "सेव करो",
      "theek hai",
      "ठीक है",
      "sahi hai",
      "OK",
      "ओके",
      "yes save it",
    ])
      expect(isConfirm(text), text).toBe(true);
  });
  it("a no in the same breath wins", () => {
    for (const text of ["nahi theek nahi hai", "theek nahi hai", "ठीक नहीं है", "haan cancel"]) {
      expect(isConfirm(text), text).toBe(false);
      expect(isCancel(text), text).toBe(true);
    }
  });
  it("a negated yes is not a yes", () => {
    for (const text of [
      "save mat karo",
      "don't save",
      "don’t save",
      "not ok",
      "सेव मत करो",
      "ठीक ना",
    ])
      expect(isConfirm(text), text).toBe(false);
  });
  it("ignores a whole sentence and other words", () => {
    expect(isConfirm("haan Sharma ji ka fan theek kiya")).toBe(false);
    expect(isConfirm("Sharma ji")).toBe(false);
    expect(isConfirm("")).toBe(false);
  });
});

describe("createWakeGate", () => {
  it("fires once, then waits for rearm and the cooldown", () => {
    let t = 0;
    const gate = createWakeGate({ cooldownMs: 1000, now: () => t });
    expect(gate.accept("hey kaamkosh")).toEqual({ rest: "" });
    expect(gate.accept("hey kaamkosh")).toBeNull(); // same result again
    gate.rearm();
    t = 500;
    expect(gate.accept("hey kaamkosh")).toBeNull(); // inside the cooldown
    t = 1500;
    expect(gate.accept("hey kaamkosh")).toEqual({ rest: "" });
  });
});

/** A browser recognition that can be fed results. A part is [text or [alternatives], isFinal]. */
function fakeRecognition({ silentStart = false } = {}) {
  const made = [];
  class Fake {
    constructor() {
      made.push(this);
    }
    start() {
      if (!silentStart) this.onstart?.();
    }
    abort() {
      this.aborted = true;
    }
    say(parts) {
      this.onresult?.({
        results: parts.map(([said, isFinal]) =>
          Object.assign(
            [].concat(said).map((transcript) => ({ transcript })),
            { isFinal },
          ),
        ),
      });
    }
  }
  return { Fake, made };
}

describe("listen", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("listens in Hindi, a sentence at a time, and keeps the alternatives", () => {
    const { Fake, made } = fakeRecognition();
    listen({ mode: "wake", Recognition: Fake, onWake: vi.fn() });
    expect(made[0]).toMatchObject({
      lang: "hi-IN",
      continuous: false,
      interimResults: true,
      maxAlternatives: 5,
    });
  });

  it("wake: a phrase with words after it fires once with them, after the browser says final", () => {
    const { Fake, made } = fakeRecognition();
    const onWake = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onWake });
    made[0].say([["hey kaamkosh sharma ji fan 500", false]]);
    expect(onWake).not.toHaveBeenCalled();
    made[0].say([["hey kaamkosh sharma ji fan 500 liye", true]]);
    vi.advanceTimersByTime(10);
    expect(onWake).not.toHaveBeenCalled(); // it waits for a quiet stretch
    made[0].say([["hey kaamkosh sharma ji fan 500 liye", true]]); // a repeat is ignored
    vi.advanceTimersByTime(5000);
    expect(onWake).toHaveBeenCalledTimes(1);
    expect(onWake).toHaveBeenCalledWith("sharma ji fan 500 liye");
    expect(made[0].aborted).toBe(true);
  });

  it("wake: the phrase can be in the recogniser's second guess, and the rest is read from that guess", () => {
    const { Fake, made } = fakeRecognition();
    const onWake = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onWake });
    made[0].say([[["है कानपुर नायर जी के घर", "है कान कोष नायर जी के घर"], true]]);
    vi.advanceTimersByTime(2600);
    expect(onWake).toHaveBeenCalledWith("नायर जी के घर");
  });

  it("wake: the phrase alone waits for a pause, then fires with nothing after it", () => {
    const { Fake, made } = fakeRecognition();
    const onWake = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onWake });
    made[0].say([["hey kaamkosh", false]]);
    vi.advanceTimersByTime(500);
    expect(onWake).not.toHaveBeenCalled();
    vi.advanceTimersByTime(800);
    expect(onWake).toHaveBeenCalledWith("");
  });

  it("wake: a pause in the middle of the sentence does not end it; words after the pause are added", () => {
    const { Fake, made } = fakeRecognition();
    const onWake = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onWake });
    made[0].say([["hey kaamkosh pankha theek kiya 500 lage", true]]);
    made[0].onend(); // the browser ends the session at the pause
    vi.advanceTimersByTime(1500);
    expect(made).toHaveLength(2);
    made[1].say([["par main hazaar loonga", true]]);
    made[1].onend();
    vi.advanceTimersByTime(2000);
    expect(onWake).not.toHaveBeenCalled();
    vi.advanceTimersByTime(700);
    expect(onWake).toHaveBeenCalledWith("pankha theek kiya 500 lage par main hazaar loonga");
  });

  it("wake: talk without the phrase fires nothing", () => {
    const { Fake, made } = fakeRecognition();
    const onWake = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onWake });
    made[0].say([["Sharma ji ka kaam ho gaya", true]]);
    vi.advanceTimersByTime(5000);
    expect(onWake).not.toHaveBeenCalled();
  });

  it("shows what it heard, word by word", () => {
    const { Fake, made } = fakeRecognition();
    const onHeard = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onWake: vi.fn(), onHeard });
    made[0].say([["है", false]]);
    made[0].say([["है काम", false]]);
    expect(onHeard.mock.calls.map(([text]) => text)).toEqual(["है", "है काम"]);
  });

  it("starts again at once when the browser ends the session, and stops for good on stop()", () => {
    const { Fake, made } = fakeRecognition();
    const handle = listen({ mode: "wake", Recognition: Fake, onWake: vi.fn() });
    made[0].say([["kuch bhi", true]]);
    made[0].onend();
    vi.advanceTimersByTime(100);
    expect(made).toHaveLength(2);
    handle.stop();
    made[1].onend();
    vi.advanceTimersByTime(1000);
    expect(made).toHaveLength(2);
  });

  it("gives the browser a second after a network or microphone error", () => {
    const { Fake, made } = fakeRecognition();
    listen({ mode: "wake", Recognition: Fake, onWake: vi.fn() });
    made[0].say([["kuch bhi", true]]);
    made[0].onerror({ error: "network" });
    made[0].onend();
    vi.advanceTimersByTime(500);
    expect(made).toHaveLength(1);
    vi.advanceTimersByTime(600);
    expect(made).toHaveLength(2);
  });

  it("gives up when sessions keep dying at once", () => {
    const { Fake, made } = fakeRecognition();
    const onError = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onError, onWake: vi.fn() });
    for (let i = 0; i < 8 && !onError.mock.calls.length; i += 1) {
      made.at(-1).onend();
      vi.advanceTimersByTime(60);
    }
    expect(onError).toHaveBeenCalledWith("failed");
  });

  it("a noisy room is not a failure: sessions that heard something may end as often as they like", () => {
    const { Fake, made } = fakeRecognition();
    const onError = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onError, onWake: vi.fn() });
    for (let i = 0; i < 12; i += 1) {
      made.at(-1).say([["bol raha hai", true]]);
      made.at(-1).onend();
      vi.advanceTimersByTime(60);
    }
    expect(onError).not.toHaveBeenCalled();
    expect(made).toHaveLength(13);
  });

  it("begins again when a session never starts", () => {
    const { Fake, made } = fakeRecognition({ silentStart: true });
    listen({ mode: "wake", Recognition: Fake, onWake: vi.fn() });
    vi.advanceTimersByTime(5100);
    expect(made[0].aborted).toBe(true);
    vi.advanceTimersByTime(100);
    expect(made).toHaveLength(2);
  });

  it("cancel: a spoken hata do fires once; a sentence does not", () => {
    const { Fake, made } = fakeRecognition();
    const onCancel = vi.fn();
    listen({ mode: "cancel", Recognition: Fake, onCancel });
    made[0].say([["Sharma ji ka fan nahi chal raha tha aur 500 liye", false]]);
    expect(onCancel).not.toHaveBeenCalled();
    made[0].say([["hata do", false]]);
    made[0].say([["hata do", true]]);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("cancel: a spoken haan confirms once, and only when the browser says the words are final", () => {
    const { Fake, made } = fakeRecognition();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    listen({ mode: "cancel", Recognition: Fake, onCancel, onConfirm });
    made[0].say([["haan", false]]);
    expect(onConfirm).not.toHaveBeenCalled();
    made[0].say([["haan", true]]);
    made[0].say([["haan", true]]); // a repeat is ignored
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    expect(made[0].aborted).toBe(true);
  });

  it("cancel: theek, then nahi hai: the first word alone does not save, and the no wins", () => {
    const { Fake, made } = fakeRecognition();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    listen({ mode: "cancel", Recognition: Fake, onCancel, onConfirm });
    made[0].say([["theek", false]]);
    expect(onConfirm).not.toHaveBeenCalled();
    made[0].say([["theek nahi hai", true]]);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("cancel: a no in any of the recogniser's guesses beats a yes in another", () => {
    const { Fake, made } = fakeRecognition();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    listen({ mode: "cancel", Recognition: Fake, onCancel, onConfirm });
    made[0].say([[["haan", "nahin"], true]]);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("cancel: a change said during the read-back (nahi, 1600) is an edit, not a no, and waits for the final words", () => {
    for (const said of ["nahi, 1600", "nahi barah sau", "parts 300", "amount 1700 kar do"]) {
      const { Fake, made } = fakeRecognition();
      const onCancel = vi.fn();
      const onEdit = vi.fn();
      listen({ mode: "cancel", Recognition: Fake, onCancel, onEdit });
      made[0].say([["nahi", false]]);
      expect(onCancel).not.toHaveBeenCalled();
      made[0].say([[said, true]]);
      expect(onEdit).toHaveBeenCalledWith(said);
      expect(onCancel).not.toHaveBeenCalled();
    }
  });

  it("cancel: a plain nahi said alone still cancels", () => {
    const { Fake, made } = fakeRecognition();
    const onCancel = vi.fn();
    const onEdit = vi.fn();
    listen({ mode: "cancel", Recognition: Fake, onCancel, onEdit });
    made[0].say([["nahi", true]]);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("wake: a haan is not a wake phrase and confirms nothing", () => {
    const { Fake, made } = fakeRecognition();
    const onConfirm = vi.fn();
    const onWake = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onWake, onConfirm });
    made[0].say([["haan", true]]);
    vi.advanceTimersByTime(5000);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onWake).not.toHaveBeenCalled();
  });

  it("a refused microphone is reported once", () => {
    const { Fake, made } = fakeRecognition();
    const onError = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onError, onWake: vi.fn() });
    made[0].onerror({ error: "not-allowed" });
    expect(onError).toHaveBeenCalledWith("denied");
    made[0].onend?.();
    vi.advanceTimersByTime(1000);
    expect(made).toHaveLength(1);
  });

  it("without recognition it reports failed", () => {
    const onError = vi.fn();
    listen({ mode: "wake", Recognition: null, onError, onWake: vi.fn() });
    expect(onError).toHaveBeenCalledWith("failed");
  });
});
