// Names said in Kannada, Bengali and Tamil letters: matched by sound against the Latin names the shop stores.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SOLO_CTX, TEAM_CTX } from "./fixtures.ts";
import { forms, indicScript, latinName, nameKey, sameStrict, sound, toLatin } from "./names.ts";

const STORED = [...TEAM_CTX.entries, ...SOLO_CTX.entries].flatMap((e) =>
  [e.customer, e.vehicle].filter((x): x is string => x !== null),
);
const unique = [...new Set(STORED)];

/** [said, the stored name it must find]: spellings a speaker or a speech recogniser writes. */
const CASES: [string, string][] = [
  // Kannada
  ["ಶರ್ಮಾ ಜಿ", "Sharma ji"],
  ["ಶರ್ಮಾ ಜಿಗೆ", "Sharma ji"],
  ["ಶರ್ಮಾಗೆ", "Sharma ji"],
  ["ಶರ್ಮ ಅವರ", "Sharma ji"],
  ["ಖಾನ್ ಸಾಬ್", "Khan sahab"],
  ["ಅಯ್ಯರ್", "Iyer ji"],
  ["ಜೋಶಿ", "Joshi ji"],
  ["ಪಟೇಲ್", "Patel ji"],
  ["ಸಿಂಗ್", "Singh ji"],
  ["ದುಬೆ", "Dubey ji"],
  ["ಥಾಮಸ್", "Thomas ji"],
  ["ವರ್ಮಾ", "Verma ji"],
  ["ಗುಪ್ತಾ", "Gupta ji"],
  ["ನಾಯರ್", "Nair ji"],
  ["ರಾವ್", "Rao ji"],
  ["ಸ್ವಿಫ್ಟ್", "Swift"],
  ["ವ್ಯಾಗನ್ ಆರ್", "WagonR"],
  ["ಸ್ಪ್ಲೆಂಡರ್", "Splendor"],
  ["ಆಕ್ಟಿವಾ", "Activa"],
  // Bengali
  ["শর্মা জি", "Sharma ji"],
  ["শর্মা জির", "Sharma ji"],
  ["শর্মাজি", "Sharma ji"],
  ["খান সাহেব", "Khan sahab"],
  ["আইয়ার", "Iyer ji"],
  ["যোশী", "Joshi ji"],
  ["প্যাটেল", "Patel ji"],
  ["সিং", "Singh ji"],
  ["দুবে", "Dubey ji"],
  ["নায়ার", "Nair ji"],
  ["রাও", "Rao ji"],
  ["সুইফট", "Swift"],
  ["ওয়াগন আর", "WagonR"],
  ["অ্যাক্টিভা", "Activa"],
  // Tamil (one letter for k/g, t/d, p/b, and for s/sh/ch/j)
  ["ஷர்மா ஜி", "Sharma ji"],
  ["ஷர்மா ஜியின்", "Sharma ji"],
  ["சர்மா", "Sharma ji"],
  ["கான் சாஹிப்", "Khan sahab"],
  ["ஐயர்", "Iyer ji"],
  ["ஜோஷி", "Joshi ji"],
  ["படேல்", "Patel ji"],
  ["சிங்", "Singh ji"],
  ["துபே", "Dubey ji"],
  ["குப்தா", "Gupta ji"],
  ["நாயர்", "Nair ji"],
  ["ஸ்விஃப்ட்", "Swift"],
  ["வேகன் ஆர்", "WagonR"],
  ["ஆக்டிவா", "Activa"],
];

test("a name in Kannada, Bengali or Tamil letters finds the stored name, and only that one", () => {
  for (const [said, want] of CASES) {
    const found = unique.filter((n) => sameStrict(said, { name: n, spoken: null }));
    assert.deepEqual(found, [want], `${said}`);
  }
});

test("no two stored names share a sound, so one said name is never two", () => {
  const seen = new Map<string, string>();
  for (const n of unique) {
    const s = sound(n);
    assert.equal(seen.get(s), undefined, `${n} and ${seen.get(s)} sound alike (${s})`);
    seen.set(s, n);
  }
});

test("a name that is not in the shop matches nothing", () => {
  for (const said of ["ಕೃಷ್ಣಮೂರ್ತಿ", "রবীন্দ্রনাথ", "முருகேசன்", "ಹೆಗ್ಡೆ", "চৌধুরী", "செல்வம்"])
    assert.deepEqual(
      unique.filter((n) => sameStrict(said, { name: n, spoken: null })),
      [],
      said,
    );
});

test("Devanagari and Latin names are read exactly as before", () => {
  assert.equal(nameKey("शर्मा जी"), "sharma");
  assert.equal(nameKey("Sharma ji"), "sharma");
  assert.equal(nameKey("Wagon R"), "vagonr");
  assert.equal(toLatin("रेड्डी जी"), "reddi ji");
  assert.equal(indicScript("Sharma ji"), null);
  assert.equal(indicScript("शर्मा जी"), null);
  assert.ok(sameStrict("शर्मा जी", { name: "Sharma ji", spoken: null }));
  assert.ok(!sameStrict("Anna", { name: "Verma ji", spoken: null }));
  // a Latin customer named Anna keeps its name: only words in an Indian script lose "anna" as an honorific
  assert.equal(nameKey("Anna ji"), "anna");
});

test("a case ending comes off the last word only", () => {
  assert.deepEqual(forms("শর্মা জির"), ["শর্মা জির", "শর্মা জি"]);
  assert.deepEqual(forms("ಶರ್ಮಾಗೆ"), ["ಶರ್ಮಾಗೆ", "ಶರ್ಮಾ"]);
  assert.deepEqual(forms("Sharma ji"), ["Sharma ji"]);
});

test("a new customer said in Kannada, Bengali or Tamil letters is stored in Latin letters", () => {
  assert.equal(latinName("ರೆಡ್ಡಿ ಜಿ"), "Reddi ji");
  assert.equal(latinName("রেড্ডি জি"), "Reddi ji");
  assert.equal(latinName("Reddi ji"), "Reddi ji");
  // and said again later, it is found again by its own sound
  for (const said of ["ರೆಡ್ಡಿ ಜಿ", "রেড্ডি জি", "ரெட்டி ஜி"])
    assert.ok(sameStrict(said, { name: latinName("ರೆಡ್ಡಿ ಜಿ"), spoken: null }), said);
});
