import assert from "node:assert/strict";
import { test } from "node:test";
import { notThis } from "./notThis.ts";

test("two bare amounts after a no-word become the form the rules read", () => {
  for (const said of [
    "sorry not 400 500",
    "no not 400, 500",
    "नॉट 400 इट इज 500",
    "सॉरी नॉट ₹400 ₹500",
  ])
    assert.equal(notThis(said), "nahi nahi 400 nahi 500", said);
});
test("anything else is left alone", () => {
  for (const said of [
    "nahi, parts 300 bill 500",
    "400 500",
    "sorry 500",
    "Sharma ji ka pankha 400 nahi 500 lage",
    "94500",
    "No, it was 1000, not 500.",
    "nahi 400 nahi 500",
  ])
    assert.equal(notThis(said), said, said);
});
