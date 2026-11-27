import assert from "node:assert/strict";
import { test } from "node:test";
import { fastRule } from "./fastRules.ts";

test("undo: the whole sentence is an Undo phrase", () => {
  for (const t of [
    "Hata do.",
    "hata do",
    "हटा दो।",
    "Undo",
    "cancel",
    "hata dijiye",
    "हटाओ",
    "हटा दीजिए",
    "  HATA  DO  ",
  ]) {
    assert.deepEqual(fastRule(t), { kind: "undo" }, t);
  }
});

test("nahi alone: undo if recent (the pipeline decides)", () => {
  for (const t of ["nahi", "Nahi.", "नहीं", "नही", "galat hai", "गलत है", "nhi"]) {
    assert.deepEqual(fastRule(t), { kind: "undo_if_recent" }, t);
  }
});

test("a sentence that carries a value, or more than the phrase, is not a fast rule", () => {
  assert.equal(fastRule("Nahi, amount barah sau hai"), null);
  assert.equal(fastRule("नहीं, amount बारह सौ है"), null);
  assert.equal(fastRule("hata do Sharma ji ka"), null);
  assert.equal(fastRule("Sharma ji ka hata do"), null);
  assert.equal(fastRule("nahi nahi"), null);
});

test("history that names nothing", () => {
  for (const t of [
    "pehle kya hua tha?",
    "pehle kya kiya tha?",
    "history",
    "पहले क्या हुआ था?",
    "पहले क्या किया था?",
    "pichhli kya hua tha",
    "Pehle kya hua tha",
    "history kya hai",
  ]) {
    assert.deepEqual(fastRule(t), { kind: "history_unnamed" }, t);
  }
});

test("history that names something is left to the parser", () => {
  assert.equal(fastRule("Sharma ji ki Swift mein pehle kya hua tha?"), null);
  assert.equal(fastRule("शर्मा जी की Swift में पहले क्या हुआ था?"), null);
  assert.equal(fastRule("1234 wali Swift mein pehle kya hua tha"), null);
});

test("allowed words alone are not a history question: it needs the history cue", () => {
  assert.equal(fastRule("kya hua?"), null);
  assert.equal(fastRule("kya hua tha"), null);
  assert.equal(fastRule("hai"), null);
  assert.equal(fastRule("pehle"), null, "pehle without a question word");
  assert.equal(fastRule("ke ghar"), null);
});

test("empty and unrelated sentences", () => {
  for (const t of ["", "   ", "???", "Sharma ji ki Swift, gaadi de di", "hello"])
    assert.equal(fastRule(t), null, t);
});
