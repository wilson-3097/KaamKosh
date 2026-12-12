// A bill above the parts cost is normal (labour is in it): it saves with no prompt. Only a bill that looks implausible
// beside the cost (8x or more, or under half) is read back with a "please check" line; a small loss just shows as a loss.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";
import { COST_CHECK_ASK, costCheck } from "./moneyGuard.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const;

// [language, sentence, bill, cost]; the figures are the same in every language
const FINE: [string, string, number, number][] = [
  ["en", "Sharma ji's fan fixed, parts 500, charged 1000", 1000, 500],
  ["en", "Sharma ji's fan fixed, wire cost 150, labour 300, took 450", 450, 150],
  ["en", "Sharma ji's TV fixed. The TV cost 100, the router cost 200, and I took 400.", 400, 300],
  ["hl", "Sharma ji ka fan theek kiya, parts 500 lage, 1000 liye", 1000, 500],
  ["hi", "शर्मा जी का पंखा ठीक किया, पार्ट्स 500 लगे, 1000 लिए", 1000, 500],
  ["kn", "ಶರ್ಮಾ ಜಿ ಫ್ಯಾನ್, ಕಾಯಿಲ್ 500 ಖರ್ಚಾಯಿತು, 1000 ತೆಗೆದುಕೊಂಡೆ", 1000, 500],
  ["bn", "শর্মা জির ফ্যান, কয়েল 500 খরচ হলো, 1000 নিয়েছি", 1000, 500],
  ["ta", "ஷர்மா ஜி ஃபேன், காயில் 500 செலவு, 1000 வாங்கினேன்", 1000, 500],
  // a small loss (bill between half the cost and the cost) shows as a loss, no prompt
  ["en", "Sharma ji's fan fixed, parts 500, took 300", 300, 500],
];
const CHECK: [string, string, number, number][] = [
  ["en", "Sharma ji's fan fixed, parts 500, took 20000", 20000, 500],
  ["en", "Sharma ji's fan fixed, parts 5000, took 400", 400, 5000],
  ["hl", "Sharma ji ka fan theek kiya, parts 500 lage, 20000 liye", 20000, 500],
  ["hl", "Sharma ji ka fan theek kiya, parts 5000 lage, 400 liye", 400, 5000],
  ["hi", "शर्मा जी का पंखा ठीक किया, पार्ट्स 5000 लगे, 400 लिए", 400, 5000],
  ["kn", "ಶರ್ಮಾ ಜಿ ಫ್ಯಾನ್, ಕಾಯಿಲ್ 5000 ಖರ್ಚಾಯಿತು, 400 ತೆಗೆದುಕೊಂಡೆ", 400, 5000],
  ["bn", "শর্মা জির ফ্যান, কয়েল 5000 খরচ হলো, 400 নিয়েছি", 400, 5000],
  ["ta", "ஷர்மா ஜி ஃபேன், காயில் 5000 செலவு, 400 வாங்கினேன்", 400, 5000],
  ["kn", "ಶರ್ಮಾ ಜಿ ಫ್ಯಾನ್, ಕಾಯಿಲ್ 500 ಖರ್ಚಾಯಿತು, 20000 ತೆಗೆದುಕೊಂಡೆ", 20000, 500],
  ["bn", "শর্মা জির ফ্যান, কয়েল 500 খরচ হলো, 20000 নিয়েছি", 20000, 500],
  ["ta", "ஷர்மா ஜி ஃபேன், காயில் 500 செலவு, 20000 வாங்கினேன்", 20000, 500],
];

test("costCheck: the limits", () => {
  assert.equal(costCheck(1000, 500), null);
  assert.equal(costCheck(500, 500), null);
  assert.equal(costCheck(250, 500), null); // exactly half: not below it
  assert.ok(costCheck(249, 500));
  assert.equal(costCheck(3999, 500), null); // under 8x
  assert.ok(costCheck(4000, 500)); // 8x and 3500 more
  assert.equal(costCheck(800, 100), null); // 8x but under ₹1,000 more: small money
  assert.equal(costCheck(5000, 0), null); // no cost said
});

for (const [lang, text, bill, cost] of FINE) {
  test(`no prompt (${lang}): bill ${bill}, cost ${cost}`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...IMRAN);
    const said = await kit.say(t, { text, hold: "true" });
    assert.equal(said.receipt?.status, "held", text);
    assert.equal(said.card?.kind, "saved", text);
    assert.equal(said.card?.kind === "saved" ? said.card.job.total : 0, bill, text);
    assert.equal(said.card?.kind === "saved" ? said.card.job.cost : 0, cost, text);
    assert.deepEqual(
      said.receipt?.warnings.filter((w) => w.code === "money_check"),
      [],
      text,
    );
  });
}

for (const [lang, text, bill, cost] of CHECK) {
  test(`soft check (${lang}): bill ${bill}, cost ${cost}`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...IMRAN);
    const said = await kit.say(t, { text, hold: "true" });
    // read back (held), not blocked and not a question; the check line carries both numbers
    assert.equal(said.receipt?.status, "held", text);
    assert.equal(said.card?.kind, "saved", text);
    const w = said.receipt?.warnings.find((x) => x.code === "money_check");
    assert.ok(w, text);
    assert.match(w.text.en, /Please check/);
    assert.ok(
      w.text.en.includes(bill.toLocaleString("en-IN")) &&
        w.text.en.includes(cost.toLocaleString("en-IN")),
    );
    // spoken: the read-back plus only the short ask; the full text (with both figures again) stays on the receipt
    assert.ok(said.reply?.en.endsWith(COST_CHECK_ASK.en), "the short ask ends the read-back");
    assert.ok(!said.reply?.en.includes(w.text.en), "the full check line is not spoken");
    assert.ok(!said.reply?.en.includes("Please check:"), "no restated bill, cost or profit");
    assert.ok(said.reply?.hi.endsWith(COST_CHECK_ASK.hi));
  });
}

test("the short spoken ask exists in all five languages", () => {
  assert.equal(COST_CHECK_ASK.en, "Please check that amount.");
  assert.equal(COST_CHECK_ASK.hi, "रकम एक बार देख लीजिए।");
  for (const l of ["kn", "bn", "ta"] as const) assert.ok(COST_CHECK_ASK[l]?.length, l);
});

test("several costs with a check: the bill and the profit are not restated, each figure is spoken once", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const said = await kit.say(t, {
    text: "Rathi ji ke yahan fan badla, parts 300. MCB lagaya, parts 200. 20000 ka bill.",
    hold: "true",
  });
  const w = said.receipt?.warnings.find((x) => x.code === "money_check");
  assert.ok(w, said.reply?.en);
  const en = said.reply?.en ?? "";
  assert.ok(en.endsWith(COST_CHECK_ASK.en), en);
  assert.ok(!/profit|Charged/.test(en), en);
  assert.equal(en.split("20,000").length - 1, 1, `the bill once: ${en}`);
  assert.ok(w.text.en.includes("profit"), "the receipt keeps the full text");
});
