import assert from "node:assert/strict";
import { test } from "node:test";
import { costName, padiCost } from "./costName.ts";

test("the part a spoken cost was for", () => {
  assert.equal(
    costName("Bhatia ji ke yahan MCB 32A lagaya, MCB 32A 400 ka, bill 900", 400),
    "MCB 32A",
  );
  assert.equal(
    costName("Malhotra ji ka LED bulb lagaya, bulb ka kharcha 150, 300 liye", 150),
    "bulb",
  );
  assert.equal(costName("copper wire ₹1,900 ka aaya", 1900), "copper wire");
});
test("no name when none was said", () => {
  assert.equal(costName("Oberoi ji ke yahan pankha badla, parts 700, bill 1500", 700), "");
  assert.equal(costName("saamaan 400 ka aaya", 400), "");
  assert.equal(costName("kuch nahi", 400), "");
});
test("what a thing cost, said with padna", () => {
  assert.equal(
    padiCost("kal Gulati ji ke ghar pe MCB badli. MCB 150 ki padi. mere labour ke 100 hue."),
    150,
  );
  assert.equal(padiCost("कल Wilson के घर पे MCB बदली। MCB ₹150 की पड़ी। मेरे labour के ₹100 हुए।"), 150);
  assert.equal(
    costName("कल Wilson के घर पे MCB बदली। MCB ₹150 की पड़ी। मेरे labour के ₹100 हुए।", 150),
    "MCB",
  );
  assert.equal(padiCost("Sharma ji ka pankha badla, 500 lage"), null);
});
