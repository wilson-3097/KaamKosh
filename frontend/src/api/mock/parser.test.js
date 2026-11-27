import { describe, expect, it } from "vitest";
import { seed } from "./db.js";
import { parse, parseAmount } from "./parser.js";

const db = seed(new Date("2026-11-26T06:00:00Z"));
const worldOf = (shopId) => ({
  kind: shopId === 1 ? "solo" : "team",
  customers: db.customers.filter((c) => c.shop_id === shopId),
  vehicles: db.vehicles.filter((v) => v.shop_id === shopId),
  members: db.users.filter((u) => u.shop_id === shopId),
});
const solo = worldOf(1);
const team = worldOf(2);

describe("numbers in words", () => {
  it.each([
    ["saadhe char sau", 450],
    ["pandrah sau", 1500],
    ["barah sau", 1200],
    ["atharah sau", 1800],
    ["saadhe chaar hazaar", 4500],
    ["dedh sau", 150],
    ["dhai hazaar", 2500],
    ["do hazaar paanch sau", 2500],
    ["paune do sau", 175],
    ["पंद्रह सौ", 1500],
    ["साढ़े चार सौ", 450],
    ["बारह सौ", 1200],
    ["बाईस सौ", 2200],
    ["साढ़े चार हज़ार", 4500],
    ["1,500", 1500],
    ["₹1200", 1200],
    ["१५००", 1500],
  ])("%s = %i", (text, value) => {
    expect(parseAmount(text)).toBe(value);
  });

  it("reads nothing from plain words", () => {
    expect(parseAmount("naya MCB lagaya")).toBeNull();
  });
});

describe("names", () => {
  it("finds a known customer in Latin, Devanagari and English", () => {
    for (const text of [
      "Sharma ji ke ghar pankha lagaya, 200 rupaye liye",
      "शर्मा जी के घर पंखा लगाया, 200 रुपये लिए",
      "Fitted a fan at Sharma ji’s house. Took 200 rupees.",
    ]) {
      expect(parse(text, solo).customer?.name).toBe("Sharma ji");
    }
  });

  it("finds the vehicle and prefers the named customer's", () => {
    const p = parse("Sharma ji ki WagonR ka kaam chalu hai", team);
    expect(p.customer.name).toBe("Sharma ji");
    expect(p.vehicle.label).toBe("WagonR");
    expect(parse("शर्मा जी की स्विफ्ट, काम चालू है", team).vehicle.label).toBe("Swift");
  });

  it("makes a pair for a known surname the shop has not seen", () => {
    const p = parse("Khanna ji ke yahan switch badla, 100 rupaye liye", solo);
    expect(p.customer).toBeNull();
    expect(p.customerSaid).toEqual({ name: "Khanna ji", name_hi: "खन्ना जी" });
  });

  it("keeps an unknown name as said, with no made-up Devanagari", () => {
    const p = parse("Fernandes ji ke yahan switch badla, 100 rupaye liye", solo);
    expect(p.customerSaid).toEqual({ name: "Fernandes ji", name_hi: null });
  });
});

describe("intents", () => {
  it("update: the MCB sentence in three forms", () => {
    for (const text of [
      "Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye.",
      "शर्मा जी के घर MCB बार-बार trip हो रहा था, नया MCB लगाया, साढ़े चार सौ रुपये लिए।",
      "शर्मा जी के घर एमसीबी बार-बार ट्रिप हो रहा था, नया एमसीबी लगाया, साढ़े चार सौ रुपये लिए।",
      "At Sharma ji’s house the MCB kept tripping. Fitted a new one. Took 450 rupees.",
    ]) {
      const p = parse(text, solo);
      expect(p.intent).toBe("update_job");
      expect(p.amount).toBe(450);
      expect(p.amountKind).toBe("charged");
      expect(p.payment).toBe("received");
      expect(p.work_done).toEqual({ hi: "नया एमसीबी लगाया", en: "Fitted a new MCB" });
      expect(p.diagnosis.en).toBe("The MCB kept tripping");
      expect(p.text.en).toBe(
        "At Sharma ji’s house the MCB kept tripping. Fitted a new one. Took 450 rupees.",
      );
      expect(p.text.hi).toMatch(/^शर्मा जी के घर एमसीबी/);
    }
  });

  it("update: an estimate", () => {
    for (const text of [
      "Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.",
      "शर्मा जी की Swift, आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।",
      "Sharma ji’s Swift: the front brake pads are worn. New ones are needed. It will cost 1,500 rupees.",
    ]) {
      const p = parse(text, team);
      expect(p.intent).toBe("update_job");
      expect(p.vehicle.label).toBe("Swift");
      expect(p.amount).toBe(1500);
      expect(p.amountKind).toBe("estimate");
      expect(p.diagnosis.hi).toBe("आगे के ब्रेक पैड घिस गए हैं");
      expect(p.needs.en).toBe("new ones needed");
      expect(p.costRequest).toBe(false);
      expect(p.status).toBeNull();
    }
  });

  it("update: a completion", () => {
    for (const text of [
      "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.",
      "शर्मा जी की Swift, नए brake pad लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी।",
      "Sharma ji’s Swift: fitted new brake pads, 1,500 rupees, car handed over.",
    ]) {
      const p = parse(text, team);
      expect(p.status).toBe("completed");
      expect(p.amount).toBe(1500);
      expect(p.amountKind).toBe("charged");
      expect(p.work_done.en).toBe("Fitted new brake pads");
      expect(p.payment).toBeNull();
    }
  });

  it("update: status words", () => {
    expect(parse("Joshi ji ki Pulsar, parts ka wait hai", team).status).toBe("waiting_parts");
    expect(parse("Singh ji ki Bolero ka kaam chalu hai", team).status).toBe("in_progress");
    expect(parse("Singh ji ki Bolero ka kaam ho gaya", team).status).toBe("completed");
  });

  it("update: payment pending, two amounts, and an amount that was not understood", () => {
    expect(parse("Rao ji ke yahan tubelight lagayi, 250 rupaye baaki", solo).payment).toBe(
      "pending",
    );
    const two = parse(
      "Bose ji ke yahan pankhe ka capacitor badla, 500 rupaye liye, 600 rupaye",
      solo,
    );
    expect(two.amount).toBe(500);
    expect(two.twoAmounts).toBe(true);
    const unclear = parse("Sharma ji ki Swift, naye brake pad laga diye, kuch rupaye liye", team);
    expect(unclear.amount).toBeNull();
    expect(unclear.amountUnclear).toBe(true);
    expect(unclear.work_done.hi).toBe("नए ब्रेक पैड लगा दिए");
  });

  it("update: a cost request", () => {
    const p = parse("chain set chahiye, atharah sau ka kharcha", team, { onJob: true });
    expect(p.intent).toBe("update_job");
    expect(p.costRequest).toBe(true);
    expect(p.amount).toBe(1800);
    expect(p.needs).toEqual({ hi: "चेन सेट चाहिए", en: "Needs a chain set" });
  });

  it("free text with no known phrase comes back as said on both sides", () => {
    const p = parse("Gupta ji ke yahan teen bulb badle, 150 rupaye liye", solo);
    expect(p.work_done.hi).toBe(p.work_done.en);
    expect(p.work_done.en).toBe("teen bulb badle");
    expect(p.text.hi).toBe(p.text.en);
  });

  it("history", () => {
    expect(parse("Sharma ji ke yahan pehle kya kiya tha?", solo).intent).toBe("ask_history");
    expect(parse("शर्मा जी की Swift में पहले क्या हुआ था?", team).intent).toBe("ask_history");
    expect(parse("What was done earlier for Sharma ji?", solo).intent).toBe("ask_history");
  });

  it("undo, and a bare no", () => {
    expect(parse("Hata do.", solo).intent).toBe("undo");
    expect(parse("हटा दो।", solo).intent).toBe("undo");
    expect(parse("Undo", solo).intent).toBe("undo");
    expect(parse("Nahi", solo).intent).toBe("nahi");
  });

  it("new job, with who gets it and by when", () => {
    for (const text of [
      "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai.",
      "नया job, वर्मा जी की Activa, self start नहीं हो रहा, राजू को दो, कल तक देनी है।",
    ]) {
      const p = parse(text, team);
      expect(p.intent).toBe("new_job");
      expect(p.customer.name).toBe("Verma ji");
      expect(p.vehicle.label).toBe("Activa");
      expect(p.assignee.name).toBe("Raju");
      expect(p.due).toBe(1);
      expect(p.said).toEqual({ hi: "सेल्फ स्टार्ट नहीं हो रहा", en: "Self start is not working" });
    }
  });

  it("correction", () => {
    for (const text of ["Nahi, amount barah sau hai.", "नहीं, amount बारह सौ है।"]) {
      const p = parse(text, team);
      expect(p.intent).toBe("correct");
      expect(p.amount).toBe(1200);
    }
  });

  it("the manager's OK, counts and money pending", () => {
    expect(parse("Sab theek hai.", team).intent).toBe("confirm_jobs");
    expect(parse("सब ठीक है।", team).intent).toBe("confirm_jobs");
    const count = parse("Kitne job parts ke wait mein hain?", team);
    expect(count.intent).toBe("ask_count");
    expect(count.count).toBe("waiting_parts");
    expect(parse("kiska paisa baaki hai", solo).intent).toBe("ask_pending");
    expect(parse("किसका पैसा बाकी है?", solo).intent).toBe("ask_pending");
    expect(parse("Whose money is pending?", solo).intent).toBe("ask_pending");
  });

  it("unknown", () => {
    expect(parse("kuch bhi", solo).intent).toBe("unknown");
    const question = parse("dukaan kab khulegi", solo);
    expect(question.intent).toBe("unknown");
    expect(question.question).toBe(true);
  });

  it("quarter words straight before the multiplier: sava sau, paune sau", () => {
    expect(parseAmount("sava sau")).toBe(125);
    expect(parseAmount("सवा सौ")).toBe(125);
    expect(parseAmount("paune sau")).toBe(75);
    expect(parseAmount("sava hazaar")).toBe(1250);
    // The forms that already worked stay as they were.
    expect(parseAmount("dedh sau")).toBe(150);
    expect(parseAmount("paune do sau")).toBe(175);
    expect(parseAmount("sava do sau")).toBe(225);
    expect(parseAmount("saadhe teen hazaar")).toBe(3500);
    expect(parseAmount("sau")).toBe(100);
    const p = parse("Sharma ji ke yahan pankha lagaya, sava sau rupaye liye", solo);
    expect(p.amount).toBe(125);
  });
});
