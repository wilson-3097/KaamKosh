import assert from "node:assert/strict";
import { test } from "node:test";
import { nameKey, nearNames, normDeva, sameLoose, sameStrict, toLatin } from "./names.ts";

test("nameKey drops honorifics, spaces and case", () => {
  for (const s of ["Sharma ji", "sharma", "SHARMA JI "]) assert.equal(nameKey(s), "sharma");
  assert.equal(nameKey("Khan sahab"), "khan");
  assert.equal(nameKey("Wagon R"), "vagonr");
  assert.equal(nameKey("WagonR"), "vagonr");
  assert.equal(nameKey("Singh bhai"), "singh");
  assert.equal(nameKey("Phool"), "fool"); // ph -> f
});

test("nameKey drops the Devanagari honorifics too", () => {
  assert.equal(nameKey("खान साहब"), "khan");
  assert.equal(nameKey("राजू भाई"), "raju");
});

test("toLatin reads Devanagari names", () => {
  assert.equal(toLatin("शर्मा"), "sharma");
  assert.equal(toLatin("राजू"), "raju");
  assert.equal(toLatin("खान"), "khan");
  assert.equal(toLatin("शर्मा जी"), "sharma ji");
  assert.equal(toLatin("नया"), "naya");
  assert.equal(toLatin("जॉब"), "job");
});

test("toLatin leaves Latin alone but lowercases it", () => {
  assert.equal(toLatin("Sharma Ji"), "sharma ji");
});

test("sameStrict: equal keys, or equal spoken forms", () => {
  assert.equal(sameStrict("शर्मा जी", { name: "Sharma ji", spoken: "शर्मा जी" }), true);
  assert.equal(sameStrict("वर्मा जी", { name: "Verma ji", spoken: "वर्मा जी" }), true);
  assert.equal(sameStrict("Sharma", { name: "Sharma ji", spoken: null }), true);
  assert.equal(sameStrict("Sharm", { name: "Sharma ji", spoken: null }), false);
  assert.equal(sameStrict("Verma", { name: "Sharma ji", spoken: "शर्मा जी" }), false);
  assert.equal(sameStrict("Sharm", { name: "Sharma ji", spoken: "शर्मा जी" }), false);
});

test("sameStrict: spoken form compares after normDeva", () => {
  assert.equal(sameStrict("ज़रूर", { name: "Zarur", spoken: "जरूर" }), true);
});

test("normDeva drops the nukta and folds chandrabindu into anusvara", () => {
  assert.equal(normDeva("ज़रूर"), normDeva("जरूर"));
  assert.equal(normDeva("हूँ"), normDeva("हूं"));
  assert.equal(normDeva("हूँ"), "हूं");
  assert.equal(normDeva("ड़"), "ड"); // precomposed ड़ (U+095C) also loses its nukta
});

test("normDeva turns danda and punctuation into single spaces", () => {
  assert.equal(normDeva("हटा दो।"), "हटा दो");
  assert.equal(normDeva("  क्या,  हुआ?  "), "क्या हुआ");
  assert.equal(normDeva("a-b"), "a b");
});

test("normDeva composes (NFC)", () => {
  assert.equal(normDeva("क़"), normDeva("क़"));
});

test("sameLoose: vowels dropped, one letter off from four letters up", () => {
  assert.equal(sameLoose("Sharma", "Shrma"), true);
  assert.equal(sameLoose("Sharma", "Sharmaa"), true);
  assert.equal(sameLoose("Sharma", "Verma"), false);
  assert.equal(sameLoose("Das", "Dan"), false);
  assert.equal(sameLoose("Rao", "Rai"), true); // both are "r": the rule as written
});

test("sameLoose: one letter off needs a key of four letters", () => {
  // "kmr" vs "kmz": three letters, one off: false. "kmrn" vs "kmrz": four letters: true
  assert.equal(sameLoose("Kamar", "Kamaz"), false);
  assert.equal(sameLoose("Kamran", "Kamraz"), true);
});

test("empty strings never throw and never match", () => {
  assert.equal(normDeva(""), "");
  assert.equal(toLatin(""), "");
  assert.equal(nameKey(""), "");
  assert.equal(sameStrict("", { name: "", spoken: "" }), false);
  assert.equal(sameStrict("", { name: "Sharma ji", spoken: null }), false);
  assert.equal(sameStrict("ji", { name: "ji", spoken: null }), false);
  assert.equal(sameLoose("", ""), false);
  assert.equal(sameLoose("Sharma", ""), false);
  assert.equal(sameLoose("aeiou", "aeiou"), false);
});

test("sameLoose: a one-consonant skeleton is no match ('aur' is not 'Rao ji')", () => {
  assert.equal(sameLoose("aur", "Rao ji"), false);
  assert.equal(sameLoose("ek", "Ali"), false);
  assert.equal(sameLoose("Rao", "Rai"), true);
  assert.equal(sameLoose("Sharma", "Sharmaa"), true);
});

test("sameLoose: one consonant off also needs the vowels to agree (Madhuri is not Mishra)", () => {
  assert.equal(sameLoose("Madhuri", "Mishra"), false);
  assert.equal(sameLoose("Kamran", "Kamraz"), true);
});

test("sameStrict: a name in Devanagari is the same customer typed in Latin, either way round (30 Nov)", () => {
  const latin = (name: string) => ({ name, spoken: null });
  for (const [said, name] of [
    ["राठी जी", "Rathi ji"],
    ["वर्मा जी", "Verma ji"],
    ["शर्मा जी", "Sharma ji"],
    ["इकबाल जी", "Iqbal ji"],
    ["मेहता जी", "Mehta ji"],
    ["सिंह जी", "Singh ji"],
    ["राठौड़ जी", "Rathod ji"],
  ] as const)
    assert.equal(sameStrict(said, latin(name)), true, `${said} / ${name}`);
  // the stored record kept the script: a Latin spelling of it finds it
  assert.equal(sameStrict("Verma ji", { name: "Varma ji", spoken: "वर्मा जी" }), true);
  assert.equal(sameStrict("Iqbal ji", { name: "Ikabal ji", spoken: "इकबाल जी" }), true);
  assert.equal(sameStrict("Mehta", { name: "Mehata", spoken: "मेहता" }), true);
  // different names stay apart
  for (const [said, name] of [
    ["राठी जी", "Rathod ji"],
    ["राठौड़ जी", "Rathi ji"],
    ["शर्मा जी", "Verma ji"],
    ["वर्मा जी", "Sharma ji"],
    ["सिन्हा जी", "Singh ji"],
    ["सिंह जी", "Sinha ji"],
    ["राणा जी", "Rane ji"],
    ["मोहिते जी", "Mehta ji"],
  ] as const)
    assert.equal(sameStrict(said, latin(name)), false, `${said} / ${name}`);
  assert.equal(sameStrict("Rathod ji", { name: "Rathi ji", spoken: "राठी जी" }), false);
  assert.equal(sameStrict("Sinha", { name: "Singh", spoken: "सिंह" }), false);
});

test("near names: true near-misses ask, clearly different names do not", () => {
  assert.deepEqual(nearNames("Shalma", ["Sharma", "Jain"]), ["Sharma"]);
  assert.deepEqual(nearNames("Mehtaa", ["Mehta"]), ["Mehta"]);
  assert.deepEqual(nearNames("Rana", ["Rane"]), ["Rane"]);
  // Singh and Jain share a coarse sound, but their first letters differ: a new customer, not "Did you mean Jain ji?"
  assert.deepEqual(nearNames("सिंह", ["Jain", "Sharma"]), []);
  assert.deepEqual(nearNames("Singh", ["Jain"]), []);
});
