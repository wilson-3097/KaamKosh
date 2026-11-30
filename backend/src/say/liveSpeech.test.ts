// Sentences a phone's recogniser really wrote (30 Nov 2026), read as the app reads them with no model.
import assert from "node:assert/strict";
import { test } from "node:test";
import { read } from "../../scripts/accuracy/score.ts";

const money = (s: string) => {
  const u = read(s);
  assert.ok(u);
  return {
    amount: u.fields.amount,
    payment: u.fields.payment,
    cost: u.fields.parts_cost,
    items: u.cost_items?.map((c) => `${c.description} ${c.amount}`),
    work: u.fields.work_done,
  };
};

test("English said into a Hindi recogniser: the cost, the charge and the money in hand", () => {
  for (const s of [
    "I went to Rathaur ji's house, fixed his fan, which cost me 200, and I charged him 400",
    "आई वेंट टू राठौर जी'एस हाउस फिक्स्ड हिस फैन विच कॉस्ट मी 200 एंड आई चार्ज्ड हिम 400",
    "स ई वेंट टू राठौर जी हाउस सिसवन हेडक्वार्टर में 200 ए चार्जड हम 400",
    "राठौर जी जब शोल्ड बे एडिटेड आई सेड टुडे'एस पान आईटी चार्जड में 200 आईटी कॉज्ड में 200 बट ई टुक 400 फ्रॉम हिम रेडी टेकन थे मनी",
  ]) {
    const m = money(s);
    assert.deepEqual([m.amount, m.payment, m.cost], [400, "received", 200], s);
  }
  assert.equal(
    money("I went to Rathaur ji's house, fixed his fan, which cost me 200, and I charged him 400")
      .work,
    "fixed his fan",
  );
});

test("Hindi tasks each with what it cost: the breakdown and a clean work line", () => {
  const m = money(
    "मैं माधुरी के घर गया था आईपैड ठीक करने इसके मुझे 300 रुपया का फोन ठीक किया जिसके मुझे 1000 रुपया लगे आरएस 3000 लिए",
  );
  assert.deepEqual([m.amount, m.payment, m.cost], [3000, "received", 1300]);
  assert.deepEqual(m.items, ["iPad 300", "phone 1000"]);
  const v = money(
    "विल्सन के घर गया था और उसका टीवी ठीक किया जिसके 400 लगे उसका मिक्सचर ठीक किया जिसके 500 रुपए लगे मैंने उसे टोटल 2000 लिए",
  );
  assert.deepEqual([v.amount, v.payment, v.cost], [2000, "received", 900]);
  assert.deepEqual(v.items, ["TV 400", "mixer 500"]);
  assert.equal(v.work, "TV ठीक किया, mixer ठीक किया");
});

test("a charge with money still to come stays pending", () => {
  assert.notEqual(
    money("fixed his fan, it cost me 200, I charged him 400, 200 baaki").payment,
    "received",
  );
});

test("a long Hindi sentence with no commas: tasks, their costs, the findings, the bill and part payment", () => {
  const u = read(
    "माधुरी के घर गया था वहां मैं उनका आईपैड ठीक किया जिसके मुझे 200 लगे आईपैड की स्क्रीन टूटी हुई थी फोन ठीक किया जिसके मुझे 500 लगे फोन का स्पीकर खराब था और मैं उनसे ₹2000 लेने थे जिसमें से मुझे 18 सो रुपए मिल चुके हैं और 200 पेंडिंग है",
  );
  assert.ok(u);
  assert.equal(u.fields.amount, 2000);
  assert.equal(u.paid_now, 1800);
  assert.equal(u.fields.parts_cost, 700);
  assert.deepEqual(
    u.cost_items?.map((c) => `${c.description} ${c.amount}`),
    ["iPad 200", "phone 500"],
  );
  assert.equal(u.fields.work_done, "iPad ठीक किया, phone ठीक किया");
  assert.equal(u.fields.diagnosis, "iPad की स्क्रीन टूटी हुई थी, phone का स्पीकर खराब था");
});
