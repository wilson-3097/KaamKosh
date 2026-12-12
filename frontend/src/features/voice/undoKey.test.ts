import { afterEach, describe, expect, it, vi } from "vitest";
import { clearUndo, newestUndoId, noteAnswer, UNDO_DEPTH, undoDepth } from "@/lib/undoStack.ts";
import { undoShortcut } from "./undoKey.ts";

const press = (init: KeyboardEventInit, on: EventTarget = document.body) => {
  const event = new KeyboardEvent("keydown", {
    key: "z",
    bubbles: true,
    cancelable: true,
    ...init,
  });
  on.dispatchEvent(event);
  return event;
};
const saved = { card: { kind: "done", can_undo: true } };

function setup(busy = false) {
  const run = { busy, undo: vi.fn(), nothing: vi.fn() };
  const handler = (e: KeyboardEvent) => undoShortcut(e, run);
  document.addEventListener("keydown", handler);
  return { run, off: () => document.removeEventListener("keydown", handler) };
}

afterEach(() => {
  clearUndo();
  document.body.innerHTML = "";
});

describe("undo shortcut", () => {
  it("undoes on Ctrl+Z and on Cmd+Z", () => {
    noteAnswer("editJob", saved);
    const { run, off } = setup();
    expect(press({ ctrlKey: true }).defaultPrevented).toBe(true);
    press({ metaKey: true });
    expect(run.undo).toHaveBeenCalledTimes(2);
    off();
  });

  it("leaves a text field to the browser", () => {
    noteAnswer("editJob", saved);
    document.body.innerHTML = "<input id=a><textarea id=b></textarea>";
    const { run, off } = setup();
    for (const id of ["a", "b"]) {
      const event = press({ ctrlKey: true }, document.getElementById(id) as Element);
      expect(event.defaultPrevented).toBe(false);
    }
    expect(run.undo).not.toHaveBeenCalled();
    off();
  });

  it("ignores Shift, Alt and plain Z", () => {
    noteAnswer("editJob", saved);
    const { run, off } = setup();
    press({ ctrlKey: true, shiftKey: true });
    press({ ctrlKey: true, altKey: true });
    press({});
    expect(run.undo).not.toHaveBeenCalled();
    off();
  });

  it("says nothing to undo when the stack is empty, and waits while busy", () => {
    const { run, off } = setup();
    press({ ctrlKey: true });
    expect(run.nothing).toHaveBeenCalledOnce();
    expect(run.undo).not.toHaveBeenCalled();
    off();
    noteAnswer("editJob", saved);
    const busy = setup(true);
    press({ ctrlKey: true });
    expect(busy.run.undo).not.toHaveBeenCalled();
    busy.off();
  });
});

describe("undo flag", () => {
  it("is set by a save that can be undone and cleared by a finished undo", () => {
    noteAnswer("say", saved);
    expect(undoDepth()).toBe(1);
    noteAnswer("undo", { card: { kind: "error" }, refused: { code: "undo_refused" } });
    expect(undoDepth()).toBe(1);
    noteAnswer("undo", saved);
    expect(undoDepth()).toBe(0);
    noteAnswer("say", saved);
    noteAnswer("say", { intent: "undo", card: { kind: "done", can_undo: false } }); // the spoken command
    expect(undoDepth()).toBe(0);
  });

  it("ignores a read-back not saved yet and answers that cannot be undone", () => {
    noteAnswer("say", { ...saved, held: { id: 1 } });
    noteAnswer("say", { card: { kind: "done", can_undo: false } });
    expect(undoDepth()).toBe(0);
    noteAnswer("commitHeld", { outcome: "saved", response: saved });
    expect(undoDepth()).toBe(1);
  });
});

describe("undo stack", () => {
  const undone = { intent: "undo", card: { kind: "done", can_undo: false } };

  it("counts up to 5 saves and forgets the oldest", () => {
    for (let i = 0; i < 7; i++) noteAnswer("say", saved, `c${i}`);
    expect(undoDepth()).toBe(UNDO_DEPTH);
    expect(newestUndoId()).toBe("c6");
  });

  it("an undo takes the newest off, one at a time", () => {
    noteAnswer("say", saved, "a");
    noteAnswer("say", saved, "b");
    noteAnswer("undo", undone, "u1");
    expect([undoDepth(), newestUndoId()]).toEqual([1, "a"]);
    noteAnswer("undo", undone, "u2");
    expect(undoDepth()).toBe(0);
  });

  it("a targeted undo takes that save off and keeps the others", () => {
    noteAnswer("say", saved, "a");
    noteAnswer("say", saved, "b");
    noteAnswer("undo", undone, "u1", "a");
    expect([undoDepth(), newestUndoId()]).toEqual([1, "b"]);
  });

  it("a refusal keeps the stack, nothing to undo empties it", () => {
    noteAnswer("say", saved, "a");
    noteAnswer("undo", { intent: "undo", refused: { code: "undo_refused" } }, "u1");
    expect(undoDepth()).toBe(1);
    noteAnswer("undo", { intent: "undo", card: { kind: "error" } }, "u2");
    expect(undoDepth()).toBe(0);
  });
});
