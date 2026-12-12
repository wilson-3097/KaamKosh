import assert from "node:assert/strict";
import { test } from "node:test";
import { onPage, REF, SOLO_CTX, TEAM_CTX } from "./fixtures.ts";
import { findAmounts, findCosts, parse } from "./parser.ts";
import { emptyUnderstood, type Intent, type ParseCtx, type Understood } from "./types.ts";

const p = (text: string, ctx: ParseCtx = TEAM_CTX) => parse(text, ctx);
const money = (text: string, ctx: ParseCtx = TEAM_CTX) => {
  const { fields } = p(text, ctx);
  return [fields.amount, fields.amount_kind, fields.payment, fields.status];
};

// ---------------------------------------------------------------- B5: intent and target

test("history, with a vehicle", () => {
  for (const text of [
    "Sharma ji ki Swift mein pehle kya hua tha?",
    "शर्मा जी की Swift में पहले क्या हुआ था?",
  ]) {
    const u = p(text);
    assert.equal(u.intent, "ask_history", text);
    assert.equal(u.target.ref, REF.swift, text);
    assert.equal(u.target.named, true);
    assert.equal(u.target.customer_said, "Sharma ji");
    assert.equal(u.target.vehicle_said, "Swift");
    assert.deepEqual(u.target.alternatives, []);
  }
});

test("history, solo: the customer, no vehicle", () => {
  for (const text of ["Sharma ji ke yahan pehle kya kiya tha?", "शर्मा जी के यहाँ पहले क्या किया था?"]) {
    const u = p(text, SOLO_CTX);
    assert.equal(u.intent, "ask_history", text);
    assert.equal(u.target.ref, REF.sharmaSolo, text);
    assert.equal(u.target.vehicle_said, null);
    assert.equal(u.target.place_said, null);
  }
});

test("chandrabindu and anusvara, nukta and no nukta, parse alike", () => {
  const a = p("शर्मा जी के यहाँ पहले क्या किया था?", SOLO_CTX);
  const b = p("शर्मा जी के यहां पहले क्या किया था?", SOLO_CTX);
  assert.deepEqual(a, b);
  assert.deepEqual(
    p("Sharma ji ki Swift, नए brake pad लगा दिए, पंद्रह सौ रुपये, gaadi de di"),
    p("Sharma ji ki Swift, नए brake pad लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी"),
  );
  assert.deepEqual(
    p("शर्मा जी की Swift में पहले क्या हुआ था?"),
    p("  शर्मा   जी की Swift में पहले क्या हुआ था ? "),
  );
});

test("a customer with two vehicles is an alternative, not a choice", () => {
  const u = p("Sharma ji ki gaadi ka kaam ho gaya");
  assert.equal(u.intent, "update_job");
  assert.equal(u.target.ref, null);
  assert.deepEqual(u.target.alternatives, [REF.swift, REF.wagonr]);
  assert.equal(u.target.named, true);
  assert.equal(u.target.customer_said, "Sharma ji");
  assert.equal(u.target.vehicle_said, null);
});

test("a plate finds the vehicle", () => {
  const a = p("1234 wali Swift, kaam chalu");
  assert.equal(a.target.ref, REF.swift);
  assert.equal(a.target.plate_last4, "1234");
  assert.equal(a.target.named, true);
  const b = p("4321 ka kaam ho gaya");
  assert.equal(b.intent, "update_job");
  assert.equal(b.target.ref, REF.wagonr);
  assert.equal(b.target.plate_last4, "4321");
  assert.equal(p("१२३४ wali Swift, kaam chalu").target.ref, REF.swift, "Devanagari digits");
});

test("a job number", () => {
  const a = p("job 139, chain set order kar diya");
  assert.equal(a.intent, "update_job");
  assert.equal(a.target.job_number, 139);
  assert.equal(a.target.named, true);
  assert.equal(a.target.ref, null);
  const b = p("job 999, kaam ho gaya");
  assert.equal(b.target.job_number, 999);
  assert.equal(b.target.named, true);
  assert.equal(p("जॉब 139, काम हो गया").target.job_number, 139);
});

test("on a job page, nothing named is still an update; off it, it is not", () => {
  const on = parse("naye brake pad laga diye", onPage(TEAM_CTX));
  assert.equal(on.intent, "update_job");
  assert.equal(on.target.named, false);
  assert.equal(on.target.ref, null);
  const off = p("naye brake pad laga diye");
  assert.equal(off.intent, "unknown");
});

test("every phrase that opens a job opens it, at the start or the end, and stays out of the complaint", () => {
  for (const opener of ["naya job", "new job", "job banao", "job bana do", "job card banao"])
    for (const text of [
      `${opener}, Verma ji ki Activa, self start nahi ho raha`,
      `Verma ji ki Activa, self start nahi ho raha, ${opener}`,
    ]) {
      const r = p(text);
      assert.equal(r.intent, "new_job", text);
      assert.equal(r.fields.complaint, "self start nahi ho raha", text);
    }
  for (const text of [
    "न्यू जॉब, वर्मा जी की Activa, self start नहीं हो रहा",
    "वर्मा जी की Activa, self start नहीं हो रहा, जॉब बनाओ",
    "वर्मा जी की Activa, self start नहीं हो रहा, जॉब बना दो",
  ])
    assert.equal(p(text).intent, "new_job", text);
});

test("intent rows, first match wins", () => {
  const intent = (text: string, ctx: ParseCtx = TEAM_CTX): Intent => p(text, ctx).intent;
  assert.equal(intent("Iyer ji ki i20, brake check kiye, sab theek hai"), "update_job");
  assert.equal(p("Iyer ji ki i20, brake check kiye, sab theek hai").target.ref, REF.i20);
  assert.equal(intent("Sab theek hai."), "confirm_jobs");
  assert.equal(intent("सब ठीक है।"), "confirm_jobs");
  assert.equal(intent("Sharma ji wala theek hai"), "confirm_jobs");
  assert.equal(intent("Naya job, Verma ji ki Activa, self start nahi ho raha"), "new_job");
  assert.equal(intent("नया job, वर्मा जी की Activa, self start नहीं हो रहा"), "new_job");
  assert.equal(intent("Nahi, amount barah sau hai."), "correct");
  assert.equal(intent("नहीं, amount बारह सौ है।"), "correct");
  assert.equal(intent("galat, 1200"), "correct");
  assert.equal(intent("Kitne job parts ke wait mein hain?"), "ask_count");
  assert.equal(intent("कितने job parts के wait में हैं?"), "ask_count");
  assert.equal(intent("kitna paisa baaki hai?"), "ask_count");
  assert.equal(intent("Aaj kya hua?"), "ask_today");
  assert.equal(intent("आज क्या हुआ?"), "ask_today");
  assert.equal(intent("Hata do."), "undo");
  assert.equal(intent("हटा दो।"), "undo");
  assert.equal(intent("history"), "ask_history");
  assert.equal(intent("pichhli baar Sharma ji ki Swift mein kya hua"), "ask_history");
});

test("count types, tried in the order of 4.4", () => {
  const count = (text: string) => p(text).count_type;
  assert.equal(count("Kitne job parts ke wait mein hain?"), "waiting_parts");
  assert.equal(count("कितने job parts के wait में हैं?"), "waiting_parts");
  assert.equal(count("kitne job OK ke liye baaki hain"), "awaiting_ok");
  assert.equal(count("kitne job confirm hone hain"), "awaiting_ok");
  assert.equal(count("kitne job late hain"), "overdue");
  assert.equal(count("kitne job overdue hain"), "overdue");
  assert.equal(count("kitna paisa baaki hai?"), "payment_pending");
  assert.equal(count("कितना पैसा बाकी है?"), "payment_pending");
  assert.equal(count("kitne job open hain"), "open");
  assert.equal(
    count("kitne job baaki hain"),
    "open",
    "kitne with baaki is open; only kitna is payment",
  );
  assert.equal(
    count("kitne job parts ke wait mein late hain"),
    "waiting_parts",
    "the first pair that fits wins",
  );
});

test("a question word with no count pair is unknown, for reply 39", () => {
  assert.equal(p("kahan hai gaadi?").intent, "unknown");
  assert.equal(p("kitne job hain?").intent, "unknown");
  assert.equal(p("Sharma ji kab aayenge?").intent, "unknown");
});

test("payment pending with no name is a count; with a name it is an update", () => {
  assert.equal(p("paise baaki hain").intent, "ask_count");
  assert.equal(p("paise baaki hain").count_type, "payment_pending");
  assert.equal(p("kiska baaki hai").count_type, "payment_pending");
  assert.equal(p("Sharma ji ki Swift, paise baaki hain").intent, "update_job");
});

test("a new customer, solo", () => {
  const a = p("Reddy ji ke ghar naya switch lagaya, do sau rupaye liye", SOLO_CTX);
  assert.equal(a.intent, "update_job");
  assert.equal(a.target.ref, null);
  assert.equal(a.target.named, true);
  assert.equal(a.target.customer_said, "Reddy ji");
  assert.equal(a.target.vehicle_said, null);
  assert.deepEqual(a.target.alternatives, []);
  assert.equal(a.fields.work_done, "naya switch lagaya");
});

test("a new customer in a shop: the next words are the vehicle", () => {
  const a = p("Reddy ji ki Baleno, kaam ho gaya");
  assert.equal(a.intent, "update_job");
  assert.equal(a.target.ref, null);
  assert.equal(a.target.named, true);
  assert.equal(a.target.customer_said, "Reddy ji");
  assert.equal(a.target.vehicle_said, "Baleno");
  assert.equal(a.fields.status, "completed");
  const wagon = p("Reddy ji ki Wagon R, kaam ho gaya");
  assert.equal(wagon.target.vehicle_said, "Wagon R");
  assert.equal(wagon.target.ref, null, "a new customer is not Sharma ji's WagonR");
  assert.equal(
    p("Reddy ji ki Baleno kaam ho gaya").target.vehicle_said,
    "Baleno",
    "stops at a known word",
  );
  // Devanagari new names are written in Latin letters for new records
  const d = p("रेड्डी जी की Baleno, काम हो गया");
  assert.equal(d.target.customer_said, "Reddi ji");
  assert.equal(d.target.vehicle_said, "Baleno");
});

test("a new name needs the start of the sentence and an honorific before ki, ka or ke", () => {
  assert.equal(p("brake ka kaam ho gaya", SOLO_CTX).target.customer_said, null);
  assert.equal(p("gaadi ka kaam ho gaya").target.customer_said, null);
  assert.equal(p("aaj Reddy ji ki Baleno, kaam ho gaya").target.customer_said, null);
});

test("no status word, amount, need word, finding word or known name: unknown", () => {
  // by 4.4's rows in order: row 11. A known limit of the no-key path; the pipeline answers reply 19
  assert.equal(p("Reddy ji ki Baleno, oil badla").intent, "unknown");
  assert.equal(p("Sharma ji ki Swift, oil badla").intent, "update_job", "a known name, row 10");
});

test("a place narrows the customer", () => {
  for (const text of [
    "Sector 12 wale Sharma ji ke ghar pankha lagaya",
    "sector 12 wale शर्मा जी के घर pankha lagaya",
  ]) {
    const u = p(text, SOLO_CTX);
    assert.equal(u.intent, "update_job", text);
    assert.equal(u.target.ref, REF.sharmaSolo, text);
    assert.equal(u.target.place_said, text.startsWith("S") ? "Sector 12" : "sector 12");
    assert.equal(u.fields.work_done, "pankha lagaya");
  }
});

test("entries with a name found by its spoken form, and a vehicle alone", () => {
  assert.equal(p("स्विफ्ट mein brake pad laga diye").target.ref, REF.swift, "a spoken vehicle form");
  const bolero = p("Bolero ka kaam ho gaya");
  assert.equal(bolero.target.ref, REF.bolero);
  assert.equal(bolero.target.customer_said, null);
  assert.equal(bolero.target.vehicle_said, "Bolero");
  // a vehicle two customers share would be an alternative
  const swift = TEAM_CTX.entries[0];
  assert.ok(swift);
  const shared: ParseCtx = {
    ...TEAM_CTX,
    entries: [
      ...TEAM_CTX.entries,
      {
        ...swift,
        ref: "v11",
        customer: "Gupta ji",
        customer_spoken: "गुप्ता जी",
        plate_last4: "1111",
      },
    ],
  };
  assert.deepEqual(parse("Swift ka kaam ho gaya", shared).target.alternatives, [REF.swift, "v11"]);
});

test("more than three fit: the three most recently active", () => {
  const swift = TEAM_CTX.entries[0];
  assert.ok(swift);
  const many = ["v21", "v22", "v23", "v24"].map((ref, i) => ({
    ...swift,
    ref,
    plate_last4: `90${i}0`,
  }));
  const ctx: ParseCtx = { ...TEAM_CTX, entries: many };
  const u = parse("Swift ka kaam ho gaya", ctx);
  assert.equal(u.target.ref, null);
  assert.deepEqual(u.target.alternatives, ["v21", "v22", "v23"]);
});

test("nothing understood: unknown, and no throw", () => {
  for (const text of ["hello", "", "   ", "???", "…", "\n\t"]) {
    assert.deepEqual(p(text), emptyUnderstood("unknown"), JSON.stringify(text));
  }
});

test("empty context, odd input", () => {
  const ctx: ParseCtx = {
    shopKind: "solo",
    onJobPage: false,
    entries: [],
    members: [],
    jobNumbers: [],
  };
  assert.equal(parse("Sharma ji ke ghar MCB lagaya, do sau rupaye liye", ctx).intent, "update_job");
  assert.equal(parse("x".repeat(5000), ctx).intent, "unknown");
});

// ---------------------------------------------------------------- B6: amount, kind, payment, status

const IM_WORK =
  "Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye.";
const IM_WORK_D = "शर्मा जी के घर MCB बार-बार trip हो रहा था, नया MCB लगाया, साढ़े चार सौ रुपये लिए।";
const RAJU_FIND =
  "Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.";
const RAJU_FIND_D = "शर्मा जी की Swift, आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।";
const RAJU_WORK = "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.";
const RAJU_WORK_D = "शर्मा जी की Swift, नए brake pad लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी।";

test("amount, kind, payment, status of the sample lines, both scripts", () => {
  for (const t of [IM_WORK, IM_WORK_D])
    assert.deepEqual(money(t, SOLO_CTX), [450, "charged", "received", null], t);
  for (const t of [RAJU_FIND, RAJU_FIND_D])
    assert.deepEqual(money(t), [1500, "estimate", null, null], t);
  for (const t of [RAJU_WORK, RAJU_WORK_D])
    assert.deepEqual(money(t), [1500, "charged", null, "completed"], t);
});

test("an amount: a number with a money word, in any spelling of money", () => {
  assert.deepEqual(money("1500 rupaye liye"), [1500, "charged", "received", null]);
  assert.deepEqual(money("paune do sau rupaye"), [175, "charged", null, null]);
  assert.deepEqual(money("Sharma ji ne paanch sau rupaye de diye"), [
    500,
    "charged",
    "received",
    null,
  ]);
  assert.deepEqual(money("1,500 rupaye"), [1500, "charged", null, null]);
  assert.deepEqual(money("₹1,500 liye"), [1500, "charged", "received", null]);
  assert.deepEqual(money("1500/- mile"), [1500, "charged", "received", null]);
  assert.deepEqual(money("Rs 1500"), [1500, "charged", null, null]);
  assert.deepEqual(money("Rs.450 mile"), [450, "charged", "received", null]);
  assert.deepEqual(money("₹1,500 लिए"), [1500, "charged", "received", null]);
  assert.deepEqual(money("१,५०० रुपये"), [1500, "charged", null, null]);
  assert.deepEqual(money("1500 rs"), [1500, "charged", null, null]);
});

test("two amounts: the first, with the payment of its own clause", () => {
  assert.deepEqual(money("kul 2500 rupaye, 1000 baaki"), [2500, "total", null, null]);
  assert.deepEqual(findAmounts("kul 2500 rupaye, 1000 baaki", TEAM_CTX), [2500, 1000]);
  // a part payment is a bill of 700 with 500 paid (parse().paid_now), no longer "the first amount"
  assert.deepEqual(money("Sharma ji ki Swift, 500 liye, 200 baaki"), [700, "charged", null, null]);
  assert.deepEqual(findAmounts("Sharma ji ki Swift, 500 liye, 200 baaki", TEAM_CTX), [500, 200]);
});

test("a number with no money word beside a number with one: only the money one", () => {
  const text = "Joshi ji ki Pulsar 150 ki chain tight ki, do sau rupaye liye";
  assert.deepEqual(money(text), [200, "charged", "received", null]);
  assert.deepEqual(findAmounts(text, TEAM_CTX), [200]);
  assert.deepEqual(money("Gupta ji ke liye naya switch lagaya, do sau rupaye", SOLO_CTX), [
    200,
    "charged",
    null,
    null,
  ]);
});

test("a bare number: 50 or more, not a plate, a job number, after a label or after sector", () => {
  assert.deepEqual(money("Sharma ji ki Swift, tyre badla 300"), [300, "charged", null, null]);
  assert.deepEqual(money("Sharma ji ki Swift, tyre badla pandrah sau"), [
    1500,
    "charged",
    null,
    null,
  ]);
  assert.deepEqual(money("Sharma ji ki Swift, 2 tyre badle"), [null, null, null, null]);
  assert.deepEqual(money("Sharma ji ki Swift, tyre badla 49"), [null, null, null, null]);
  assert.deepEqual(money("Sharma ji ki Swift, tyre badla 50"), [50, "charged", null, null]);
  assert.deepEqual(money("1234 wali Swift, kaam chalu"), [null, null, null, "in_progress"]);
  assert.deepEqual(money("Sector 12 wale Sharma ji ke ghar pankha lagaya", SOLO_CTX), [
    null,
    null,
    null,
    null,
  ]);
  assert.deepEqual(findAmounts("Sector 120 wale Sharma ji ke ghar pankha lagaya", SOLO_CTX), []);
  assert.deepEqual(findAmounts("Joshi ji ki Pulsar 150 ki chain tight ki", TEAM_CTX), []);
  assert.deepEqual(findAmounts("job 139, chain set order kar diya", TEAM_CTX), []);
  assert.deepEqual(findAmounts("Sharma ji ke saath", TEAM_CTX), []);
  // four digits are a plate only when the shop has that plate, or the sentence is a new job
  assert.deepEqual(findAmounts("Sharma ji ki Swift, tyre badla 4567", TEAM_CTX), [4567]);
  assert.deepEqual(findAmounts("Sharma ji ki Swift, tyre badla 4321", TEAM_CTX), []);
  const nj = p("Naya job, Reddy ji ki Baleno 4567, self start nahi ho raha");
  assert.equal(nj.target.plate_last4, "4567");
  assert.equal(nj.fields.amount, null);
});

test("amount kind: estimate, total, charged", () => {
  assert.equal(
    p("Sharma ji ki Swift, battery chahiye, 3000 rupaye").fields.amount_kind,
    "estimate",
    "a need and no work done",
  );
  assert.equal(
    p("Sharma ji ki Swift, tyre badla, battery chahiye, 3000 rupaye").fields.amount_kind,
    "charged",
    "work was done",
  );
  assert.equal(p("Sharma ji ki Swift, bill 3000 rupaye").fields.amount_kind, "total");
  assert.equal(p("Sharma ji ki Swift, total 3000").fields.amount_kind, "total");
  assert.equal(p("Sharma ji ki Swift, 3000 rupaye").fields.amount_kind, "charged");
  assert.equal(p("Sharma ji ki Swift, 3000 ka kharch").fields.amount_kind, "estimate");
  assert.equal(p("Sharma ji ki Swift, कुल 3,000 रुपये").fields.amount_kind, "total");
  assert.equal(p("Sharma ji ki Swift, tyre badla").fields.amount_kind, null, "no amount, no kind");
});

test("in a correction any number is the amount", () => {
  const u = p("Nahi, amount barah sau hai.");
  assert.equal(u.intent, "correct");
  assert.equal(u.fields.amount, 1200);
  assert.deepEqual(u.correct, { field: "amount", value: 1200 });
  assert.equal(u.fields.work_done, null);
  assert.equal(p("नहीं, amount बारह सौ है।").fields.amount, 1200);
  assert.equal(p("galat 80").fields.amount, 80, "not held to the bare-number minimum");
  // a number word that is part of an Undo phrase is not a value: "do" in "hata do"
  assert.equal(p("Nahi, hata do").intent, "unknown");
});

test("payment words count after an amount, or beside paise, paisa, payment", () => {
  assert.deepEqual(money("Sharma ji ki Swift, paise baaki hain"), [null, null, "pending", null]);
  assert.deepEqual(money("Sharma ji ki Swift, paise mile"), [null, null, "received", null]);
  assert.deepEqual(money("Sharma ji ki Swift, payment mil gaya"), [null, null, "received", null]);
  assert.deepEqual(money("paise nahi mile"), [null, null, null, null]);
  assert.deepEqual(
    money("Sharma ji ki Swift, paise nahi mile"),
    [null, null, "pending", null],
    "money not received is pending",
  );
  assert.deepEqual(money("Sharma ji ki Swift 800 rupaye, paisa nahi mila"), [
    800,
    "charged",
    "pending",
    null,
  ]);
  assert.deepEqual(money("parts nahi mile", onPage(TEAM_CTX)), [null, null, null, null]);
  assert.deepEqual(
    money("Sharma ji ki Swift, mile"),
    [null, null, null, null],
    "no amount, no paise: not a payment",
  );
  assert.deepEqual(
    money("1000 udhaar"),
    [1000, "charged", "pending", null],
    "udhaar is no money word, so 1000 is a bare number",
  );
  assert.deepEqual(
    money("Sharma ji ke liye 500 rupaye, ho gaya"),
    [500, "charged", null, null],
    "liye after ke",
  );
  assert.deepEqual(
    money("Sharma ji ki Swift, 700 rupaye nahi liye"),
    [700, "charged", "pending", null],
    "700 not taken is 700 pending",
  );
  assert.deepEqual(money("Sharma ji ki Swift, 700 rupaye le liye"), [
    700,
    "charged",
    "received",
    null,
  ]);
  assert.deepEqual(money("Sharma ji ki Swift, 700 rupaye baaki"), [
    700,
    "charged",
    "pending",
    null,
  ]);
  assert.equal(
    p("Sharma ji ki Swift, 700 rupaye, 300 mile").fields.payment,
    null,
    "the first amount's clause decides",
  );
  assert.equal(
    p("Sharma ji ki Swift, 700 rupaye, paise baaki hain").fields.payment,
    "pending",
    "paise names the payment clause",
  );
  assert.equal(p("Sharma ji ki Swift, 700 rupaye, paise baaki hain").fields.work_done, null);
});

test("status words", () => {
  assert.deepEqual(money("job 139, chain set order kar diya"), [null, null, null, "waiting_parts"]);
  assert.equal(p("Sharma ji ki Swift, parts ka wait").fields.status, "waiting_parts");
  assert.equal(p("Sharma ji ki Swift, kaam chal raha hai").fields.status, "in_progress");
  assert.equal(p("Sharma ji ki Swift, kaam ho gaya").fields.status, "completed");
  assert.equal(p("Sharma ji ki Swift, काम हो गया").fields.status, "completed");
  assert.equal(p("Sharma ji ki Swift, theek kar diya").fields.status, "completed");
  assert.equal(
    p("Sharma ji ki Swift, mangwaya, kaam ho gaya").fields.status,
    "completed",
    "the last status said wins",
  );
});

test("de di is completed only straight after gaadi or the vehicle's label", () => {
  assert.equal(p("gaadi de di").fields.status, "completed");
  assert.equal(p("गाड़ी दे दी").fields.status, "completed");
  assert.equal(p("Swift de di").fields.status, "completed");
  assert.equal(p("Sharma ji ki Swift de diya").fields.status, "completed");
  assert.equal(p("customer ko bill de di").fields.status, null);
  assert.equal(p("ग्राहक को बिल दे दी").fields.status, null);
  assert.equal(
    p("Reddy ji ki Baleno de di").fields.status,
    "completed",
    "a new vehicle's label too",
  );
});

test("a negated status", () => {
  assert.deepEqual(money("kaam complete nahi hua", onPage(TEAM_CTX)), [
    null,
    null,
    null,
    "in_progress",
  ]);
  assert.deepEqual(money("काम complete नहीं हुआ", onPage(TEAM_CTX)), [
    null,
    null,
    null,
    "in_progress",
  ]);
  assert.equal(
    p("Sharma ji ki Swift, kaam chalu nahi hua").fields.status,
    null,
    "only a completed word flips",
  );
  assert.equal(p("Sharma ji ki Swift, order nahi kiya").fields.status, null);
  assert.equal(p("Sharma ji ki Swift, order kar diya nahi").fields.status, null);
});

// ---------------------------------------------------------------- B7: text fields

const text = (t: string, ctx: ParseCtx = TEAM_CTX) => {
  const { fields } = p(t, ctx);
  return [fields.diagnosis, fields.work_done, fields.needs];
};

test("text fields of the sample lines, cut from the speaker's own words", () => {
  assert.deepEqual(text(IM_WORK, SOLO_CTX), [
    "MCB baar baar trip ho raha tha",
    "naya MCB lagaya",
    null,
  ]);
  assert.deepEqual(text(IM_WORK_D, SOLO_CTX), [
    "MCB बार-बार trip हो रहा था",
    "नया MCB लगाया",
    null,
  ]);
  assert.deepEqual(text(RAJU_FIND), [
    "aage ke brake pad ghis gaye hain",
    null,
    "naye lagane padenge",
  ]);
  assert.deepEqual(text(RAJU_FIND_D), ["आगे के brake pad घिस गए हैं", null, "नए लगाने पड़ेंगे"]);
  assert.deepEqual(text(RAJU_WORK), [null, "naye brake pad laga diye", null]);
  assert.deepEqual(text(RAJU_WORK_D), [null, "नए brake pad लगा दिए", null]);
});

test("speech with no commas is one clause; the status phrase stays when words remain", () => {
  const u = p("Sharma ji ki Swift naye brake pad laga diye pandrah sau rupaye gaadi de di");
  assert.equal(u.fields.diagnosis, null);
  assert.equal(u.fields.needs, null);
  assert.ok(u.fields.work_done?.includes("naye brake pad laga diye"));
  assert.equal(u.fields.amount, 1500);
  assert.equal(u.fields.status, "completed");
  assert.equal(u.target.ref, REF.swift);
});

test("clauses that carry no text", () => {
  assert.deepEqual(text("1500 rupaye liye"), [null, null, null]);
  assert.deepEqual(text("Sharma ji ki Swift, gaadi de di"), [null, null, null]);
  assert.deepEqual(text("Sharma ji ki Swift, paise baaki hain"), [null, null, null]);
  assert.deepEqual(text("Sharma ji ne paanch sau rupaye de diye"), [null, null, null]);
  assert.deepEqual(text("4321 ka kaam ho gaya"), [null, null, null]);
  assert.deepEqual(text("Sharma ji ki gaadi ka kaam ho gaya"), [null, null, null]);
  assert.deepEqual(text("1234 wali Swift, kaam chalu"), [null, null, null]);
});

test("a finding, a work, a need", () => {
  assert.deepEqual(text("job 139, chain set order kar diya"), [
    null,
    "chain set order kar diya",
    null,
  ]);
  assert.deepEqual(text("Sharma ji ki Swift, battery chahiye"), [null, null, "battery chahiye"]);
  assert.deepEqual(text("Sharma ji ki Swift, tyre badla, brake theek kiya"), [
    null,
    "tyre badla, brake theek kiya",
    null,
  ]);
  assert.deepEqual(text("Sharma ji ki Swift, brake kharab hai, tyre badla"), [
    "brake kharab hai",
    "tyre badla",
    null,
  ]);
  assert.deepEqual(text("Sharma ji ki Swift, brake pad ghis gaye, clutch toota"), [
    "brake pad ghis gaye, clutch toota",
    null,
    null,
  ]);
});

test("the stored text keeps the speaker's spacing rules: one space, hyphens kept", () => {
  assert.equal(
    p("Sharma ji ki Swift ,  naye brake   pad laga diye  ").fields.work_done,
    "naye brake pad laga diye",
  );
  assert.equal(
    p("Sharma ji ki Swift, naye brake-pad laga diye").fields.work_done,
    "naye brake-pad laga diye",
  );
});

test("a new job: the rest is the complaint", () => {
  for (const t of [
    "Naya job, Verma ji ki Activa, self start nahi ho raha",
    "नया job, वर्मा जी की Activa, self start नहीं हो रहा",
  ]) {
    const u = p(t);
    assert.equal(u.intent, "new_job");
    assert.equal(u.target.ref, REF.activa);
    assert.equal(
      u.fields.complaint,
      t.includes("नहीं") ? "self start नहीं हो रहा" : "self start nahi ho raha",
    );
    assert.equal(u.fields.diagnosis, null);
    assert.equal(u.fields.work_done, null);
    assert.equal(u.fields.needs, null);
  }
});

test("a new job with an assignee and a due day (P1 item 1 phrases are cut out of the text)", () => {
  for (const [t, complaint] of [
    [
      "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai.",
      "self start nahi ho raha",
    ],
    [
      "नया job, वर्मा जी की Activa, self start नहीं हो रहा, राजू को दो, कल तक देनी है।",
      "self start नहीं हो रहा",
    ],
  ] as const) {
    const u = p(t);
    assert.equal(u.intent, "new_job", t);
    assert.equal(u.fields.complaint, complaint, t);
    assert.equal(u.fields.due, "tomorrow", t);
    assert.equal(u.fields.assignee_said, "Raju", t);
    assert.equal(u.fields.amount, null, "the 2 of 'ko do' is not an amount");
  }
  assert.equal(
    p("Naya job, Verma ji ki Activa, self start nahi ho raha, aaj tak").fields.due,
    "today",
  );
  assert.equal(
    p("Naya job, Verma ji ki Activa, aaj self start nahi ho raha").fields.due,
    null,
    "aaj needs tak or deni hai",
  );
  assert.equal(p("Naya job, Verma ji ki Activa, brake, shaam tak deni hai").fields.due, "today");
  assert.equal(
    p("Naya job, Verma ji ki Activa, brake, parson tak dena hai").fields.due,
    "day_after",
  );
  assert.equal(
    p("Naya job, Verma ji ki Activa, brake, Zoya ko do").fields.assignee_said,
    null,
    "an unknown member",
  );
});

// ---------------------------------------------------------------- B7: the sample lines whole

function want(
  intent: Intent,
  target: Partial<Understood["target"]>,
  fields: Partial<Understood["fields"]> = {},
  rest: Partial<Pick<Understood, "correct" | "count_type">> = {},
): Understood {
  const e = emptyUnderstood(intent);
  return { ...e, target: { ...e.target, ...target }, fields: { ...e.fields, ...fields }, ...rest };
}

const SAMPLE_LINES: [string, string, ParseCtx, Understood][] = [
  [
    "Imran history",
    "Sharma ji ke yahan pehle kya kiya tha?",
    SOLO_CTX,
    want("ask_history", { named: true, ref: "c1", customer_said: "Sharma ji" }),
  ],
  [
    "Imran history (Devanagari)",
    "शर्मा जी के यहाँ पहले क्या किया था?",
    SOLO_CTX,
    want("ask_history", { named: true, ref: "c1", customer_said: "Sharma ji" }),
  ],
  [
    "Imran work",
    IM_WORK,
    SOLO_CTX,
    want(
      "update_job",
      { named: true, ref: "c1", customer_said: "Sharma ji" },
      {
        diagnosis: "MCB baar baar trip ho raha tha",
        work_done: "naya MCB lagaya",
        amount: 450,
        amount_kind: "charged",
        payment: "received",
      },
    ),
  ],
  [
    "Imran work (Devanagari)",
    IM_WORK_D,
    SOLO_CTX,
    want(
      "update_job",
      { named: true, ref: "c1", customer_said: "Sharma ji" },
      {
        diagnosis: "MCB बार-बार trip हो रहा था",
        work_done: "नया MCB लगाया",
        amount: 450,
        amount_kind: "charged",
        payment: "received",
      },
    ),
  ],
  [
    "Raju history",
    "Sharma ji ki Swift mein pehle kya hua tha?",
    TEAM_CTX,
    want("ask_history", {
      named: true,
      ref: "v1",
      customer_said: "Sharma ji",
      vehicle_said: "Swift",
    }),
  ],
  [
    "Raju history (Devanagari)",
    "शर्मा जी की Swift में पहले क्या हुआ था?",
    TEAM_CTX,
    want("ask_history", {
      named: true,
      ref: "v1",
      customer_said: "Sharma ji",
      vehicle_said: "Swift",
    }),
  ],
  [
    "Raju finding",
    RAJU_FIND,
    TEAM_CTX,
    want(
      "update_job",
      { named: true, ref: "v1", customer_said: "Sharma ji", vehicle_said: "Swift" },
      {
        diagnosis: "aage ke brake pad ghis gaye hain",
        needs: "naye lagane padenge",
        amount: 1500,
        amount_kind: "estimate",
      },
    ),
  ],
  [
    "Raju finding (Devanagari)",
    RAJU_FIND_D,
    TEAM_CTX,
    want(
      "update_job",
      { named: true, ref: "v1", customer_said: "Sharma ji", vehicle_said: "Swift" },
      {
        diagnosis: "आगे के brake pad घिस गए हैं",
        needs: "नए लगाने पड़ेंगे",
        amount: 1500,
        amount_kind: "estimate",
      },
    ),
  ],
  [
    "Raju work",
    RAJU_WORK,
    TEAM_CTX,
    want(
      "update_job",
      { named: true, ref: "v1", customer_said: "Sharma ji", vehicle_said: "Swift" },
      {
        work_done: "naye brake pad laga diye",
        amount: 1500,
        amount_kind: "charged",
        status: "completed",
      },
    ),
  ],
  [
    "Raju work (Devanagari)",
    RAJU_WORK_D,
    TEAM_CTX,
    want(
      "update_job",
      { named: true, ref: "v1", customer_said: "Sharma ji", vehicle_said: "Swift" },
      {
        work_done: "नए brake pad लगा दिए",
        amount: 1500,
        amount_kind: "charged",
        status: "completed",
      },
    ),
  ],
  ["Hata do", "Hata do.", TEAM_CTX, want("undo", {})],
  ["Hata do (Devanagari)", "हटा दो।", TEAM_CTX, want("undo", {})],
  [
    "Naya job",
    "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai.",
    TEAM_CTX,
    want(
      "new_job",
      { named: true, ref: "v10", customer_said: "Verma ji", vehicle_said: "Activa" },
      { complaint: "self start nahi ho raha", due: "tomorrow", assignee_said: "Raju" },
    ),
  ],
  [
    "Nahi, amount barah sau hai",
    "Nahi, amount barah sau hai.",
    TEAM_CTX,
    want(
      "correct",
      {},
      { amount: 1200, amount_kind: "charged" },
      { correct: { field: "amount", value: 1200 } },
    ),
  ],
  [
    "Nahi, amount barah sau hai (Devanagari)",
    "नहीं, amount बारह सौ है।",
    TEAM_CTX,
    want(
      "correct",
      {},
      { amount: 1200, amount_kind: "charged" },
      { correct: { field: "amount", value: 1200 } },
    ),
  ],
  [
    "Kitne job parts ke wait mein hain",
    "Kitne job parts ke wait mein hain?",
    TEAM_CTX,
    want("ask_count", {}, {}, { count_type: "waiting_parts" }),
  ],
  [
    "Kitne job parts ke wait mein hain (Devanagari)",
    "कितने job parts के wait में हैं?",
    TEAM_CTX,
    want("ask_count", {}, {}, { count_type: "waiting_parts" }),
  ],
  ["Sab theek hai", "Sab theek hai.", TEAM_CTX, want("confirm_jobs", {})],
  ["Sab theek hai (Devanagari)", "सब ठीक है।", TEAM_CTX, want("confirm_jobs", {})],
];

test("sample lines: the full Understood equals a fixture written by hand", () => {
  for (const [name, line, ctx, expected] of SAMPLE_LINES) {
    assert.deepEqual(parse(line, ctx), expected, name);
  }
});

test("parse does not change its context", () => {
  const before = structuredClone(TEAM_CTX);
  parse(RAJU_WORK, TEAM_CTX);
  parse(RAJU_FIND_D, TEAM_CTX);
  assert.deepEqual(TEAM_CTX, before);
});

// ---------------------------------------------------------------- P1 item 10: parts cost

test("a parts cost leaves the price and the text alone, in both scripts", () => {
  const cost = (text: string, ctx: ParseCtx = SOLO_CTX) => {
    const u = p(text, ctx);
    const f = u.fields;
    return [u.intent, f.amount, f.amount_kind, f.payment, f.parts_cost, f.work_done];
  };
  assert.deepEqual(cost("Naya MCB lagaya, MCB 180 ka aaya, saadhe char sau liye"), [
    "update_job",
    450,
    "charged",
    "received",
    180,
    "Naya MCB lagaya",
  ]);
  assert.deepEqual(cost("naya MCB lagaya MCB 180 ka aaya saadhe char sau liye"), [
    "update_job",
    450,
    "charged",
    "received",
    180,
    "naya MCB lagaya MCB",
  ]);
  assert.deepEqual(cost("नया MCB लगाया, MCB 180 का आया, साढ़े चार सौ लिए"), [
    "update_job",
    450,
    "charged",
    "received",
    180,
    "नया MCB लगाया",
  ]);
  // said alone, after saamaan, with rupaye between, with a total
  assert.deepEqual(cost("saamaan 300 ka laga"), ["update_job", null, null, null, 300, null]);
  assert.deepEqual(cost("सामान 300 का लगा"), ["update_job", null, null, null, 300, null]);
  assert.deepEqual(cost("MCB 180 rupaye ka aaya"), ["update_job", null, null, null, 180, null]);
  assert.deepEqual(cost("battery 3200 ki aayi, 4500 ka kharcha", TEAM_CTX).slice(1, 6), [
    4500,
    "estimate",
    null,
    3200,
    null,
  ]);
  // work said with no comma before the cost is never lost
  assert.deepEqual(cost("MCB badla 180 ka aaya").slice(4), [180, "MCB badla"]);
  // "kharcha" alone stays an estimate; a correction never carries a cost
  assert.equal(p("chain set ka kharcha 1800").fields.parts_cost, null);
  assert.equal(p("nahi, amount 2500 hai").fields.parts_cost, null);
  assert.deepEqual(
    findAmounts("Naya MCB lagaya, MCB 180 ka aaya, saadhe char sau liye", SOLO_CTX),
    [450],
  );
});

// ---------------------------------------------------------------- 28 Nov review: what a shopkeeper really says

test("R1 #3: estimate, andaza and its Devanagari are estimate words, and 'ka estimate' is not left in the text", () => {
  for (const text of [
    "Sharma ji ki Swift, clutch plate ghis gayi hai, 4500 ka estimate",
    "Sharma ji ki Swift, clutch plate ghis gayi hai, estimate 4500",
    "Sharma ji ki Swift, clutch plate ghis gayi hai, 4500 ka andaza",
    "Sharma ji ki Swift, clutch plate ghis gayi hai, एस्टीमेट 4500",
  ]) {
    const u = p(text);
    assert.deepEqual([u.fields.amount, u.fields.amount_kind], [4500, "estimate"], text);
  }
  const u = p("Sharma ji ki Swift, clutch plate ghis gayi hai, 4500 ka estimate");
  assert.equal(u.fields.diagnosis, "clutch plate ghis gayi hai");
  assert.equal(u.fields.work_done, null, "the estimate words leave the text with the amount");
});

test("R1 #4, #9, R5 B1: the amounts a shopkeeper says in other ways are read right", () => {
  const cases: [string, number][] = [
    ["Sharma ji ki Swift, service ki, 1.5 hazaar liye", 1500],
    ["Sharma ji ki Swift, service ki, 1,25,000 ka bill", 125000],
    ["Sharma ji ki Swift, service ki, teen sau aur pachaas liye", 350],
    ["Sharma ji ki Swift, service ki, 1500rs liye", 1500],
    ["Sharma ji ki Swift, service ki, 2k liye", 2000],
    ["Sharma ji ki Swift, service ki, ek lakh liye", 100000],
    ["Sharma ji ki Swift, service ki, pandra sau liye", 1500],
    ["Sharma ji ki Swift, service ki, dhaai sau liye", 250],
    ["Sharma ji ki Swift, service ki, unees sau liye", 1900],
    ["Sharma ji ki Swift, service ki, sawa do hazaar liye", 2250],
  ];
  for (const [text, want] of cases) {
    const u = p(text);
    assert.equal(u.fields.amount, want, text);
    assert.equal(u.fields.work_done, "service ki", `${text}: the number's words leave the text`);
  }
});

test("R5 B2: a bare number that is a job's number, said first, is the job and not an amount", () => {
  const u = p("141 Salim ko de do");
  assert.equal(u.fields.amount, null);
  assert.equal(u.target.job_number, 141);
  assert.equal(u.fields.assignee_said, "Salim");
  // with a money word it is money
  const paid = p("141 rupaye liye");
  assert.equal(paid.fields.amount, 141);
  assert.equal(paid.target.job_number, null);
  // not a job's number: an amount, as before
  assert.equal(p("141000 ka bill Sharma ji ki Swift").fields.amount, 141000);
  assert.equal(p("Sharma ji ki Swift, service ki, 141").fields.amount, 141, "not said first");
});

test("R1 #5: 'mil gaye', 'total' and 'advance' are money words", () => {
  const got = p("Sharma ji ki Swift, 800 mil gaye");
  assert.deepEqual(
    [got.fields.amount, got.fields.payment, got.fields.work_done],
    [800, "received", null],
  );
  const adv = p("Sharma ji ki Swift, 500 advance mile");
  assert.deepEqual(
    [adv.fields.amount, adv.fields.payment, adv.fields.work_done],
    [500, "received", null],
  );
  // the first amount is the total: it is not lost behind the money words of the later ones
  const all = p("Sharma ji ki Swift, kaam ho gaya, 1200 total, 800 mil gaye, 400 baaki");
  assert.deepEqual(
    [all.fields.amount, all.fields.amount_kind, all.fields.status],
    [1200, "total", "completed"],
  );
  assert.deepEqual(
    findAmounts("kaam ho gaya, 1200 total, 800 mil gaye, 400 baaki", TEAM_CTX),
    [1200, 800, 400],
  );
});

test("R5 H3: 'khule' counts the open jobs, as 'open' does", () => {
  for (const text of ["Kitne job khule hain?", "Kitne jobs khule hain", "कितने जॉब खुले हैं?"]) {
    const u = p(text);
    assert.equal(u.intent, "ask_count", text);
    assert.equal(u.count_type, "open", text);
  }
});

// A real model run on 28 Nov: this sentence was saved with "₹60 charged", because "saath" (with) is also sixty.
test("'saath hi' and 'ke saath' are 'with', and no amount is read from them", () => {
  for (const text of [
    "Sharma ji ki Swift ka kaam ho gaya, saath hi sab OK kar do",
    "Sharma ji ki Swift ka kaam ho gaya, saath hi gaadi de di",
    "Sharma ji ki Swift, iske saath filter bhi badla",
  ]) {
    const u = p(text);
    assert.equal(u.fields.amount, null, text);
    assert.equal(u.fields.amount_kind, null, text);
  }
  assert.equal(p("Sharma ji ki Swift, naye brake pad laga diye, saath rupaye").fields.amount, 60);
});

test("R5 M1, M4: 'jee' is an honorific and 'parso tak' is the day after tomorrow", () => {
  const u = p("Sharma jee ki Swift, service ho gayi");
  assert.equal(u.target.ref, REF.swift);
  assert.ok(!/jee/.test(u.fields.work_done ?? ""), String(u.fields.work_done));
  const due = p("Sharma ji ki Swift, parso tak ready");
  assert.equal(due.fields.due, "day_after");
  assert.equal(due.fields.work_done, "ready");
});

test("R1 #5, R5: '1200 nahi 1500' is a correction to 1500", () => {
  for (const text of ["1200 nahi 1500", "1200 nahi, 1500 kar do", "बारह सौ नहीं पंद्रह सौ"]) {
    const u = p(text);
    assert.equal(u.intent, "correct", text);
    assert.deepEqual(
      u.correct,
      { field: "amount", value: text.startsWith("बारह") ? 1500 : 1500 },
      text,
    );
  }
  // a nahi that is not between two numbers is not one
  assert.equal(p("Sharma ji ki Swift, brake nahi lag rahe, 500 liye").intent, "update_job");
});

test("a phone number is never an amount, and neither is a number too large to store", () => {
  for (const s of [
    "Verma ji ka phone number 9876543210 hai",
    "Sharma ji ka number 98765 43210 hai",
    "+91 98765 43210 pe call karna",
    "mobile 919876543210",
    "phone 09876543210",
    "Khan sahab ka bill 1250000000 rupaye",
  ])
    assert.deepEqual(findAmounts(s, TEAM_CTX), [], s);
  assert.deepEqual(findAmounts("1500 rupaye liye, number 9876543210", TEAM_CTX), [1500]);
  assert.deepEqual(findAmounts("1,50,000 ka kaam", TEAM_CTX), [150000]);
  assert.deepEqual(findAmounts("999999999 rupaye", TEAM_CTX), [999999999]);
});

test("a number plate is never an amount", () => {
  assert.deepEqual(findAmounts("DL 3C AB 1234 wali gaadi ka brake theek kiya", TEAM_CTX), []);
  assert.deepEqual(findAmounts("MH12 AB 4521 ka service kiya, 800 liye", TEAM_CTX), [800]);
  // two capitals and four digits that are no plate stay money
  assert.deepEqual(findAmounts("AC 2 ton ka 1500 laga", TEAM_CTX), [1500]);
});

test("'kal shaam tak' is tomorrow evening, 'shaam tak' today", () => {
  assert.equal(parse("Sharma ji ki Swift kal shaam tak deni hai", TEAM_CTX).fields.due, "tomorrow");
  assert.equal(parse("Sharma ji ki Swift shaam tak deni hai", TEAM_CTX).fields.due, "today");
  assert.equal(parse("Sharma ji ki Swift kal tak", TEAM_CTX).fields.due, "tomorrow");
});

test("assigning a job or giving it a due day is a schedule, never work", () => {
  const page = parse("yeh job Raju ko do", onPage(TEAM_CTX));
  assert.deepEqual(
    [page.intent, page.fields.assignee_said, page.fields.work_done],
    ["schedule", "Raju", null],
  );
  const named = parse("Sharma ji ki Swift Raju ko de do", TEAM_CTX);
  assert.deepEqual(
    [named.intent, named.target.ref, named.fields.assignee_said],
    ["schedule", REF.swift, "Raju"],
  );
  const due = parse("Sharma ji ki Swift kal shaam tak deni hai", TEAM_CTX);
  assert.deepEqual(
    [due.intent, due.fields.due, due.fields.work_done],
    ["schedule", "tomorrow", null],
  );
  // work said with an assignee stays an update, and the assignee's words are not work
  const mixed = parse("Sharma ji ki Swift, brake pad lagaye, 1500, Raju ko de do", TEAM_CTX);
  assert.deepEqual(
    [mixed.intent, mixed.fields.work_done, mixed.fields.amount, mixed.fields.assignee_said],
    ["update_job", "brake pad lagaye", 1500, "Raju"],
  );
});

test("removing a job and changing a place, phone or plate are commands, never work", () => {
  for (const [text, ctx] of [
    ["Sharma ji ki Swift wala job galti se bana, hata do", TEAM_CTX],
    ["yeh job galti se bana hai, hata do", onPage(TEAM_CTX)],
    ["yeh job delete kar do", onPage(TEAM_CTX)],
  ] as const)
    assert.equal(parse(text, ctx).intent, "remove_job", text);
  for (const [text, field] of [
    ["Sharma ji ki jagah Sector 9 hai", "place"],
    ["Sharma ji ka phone number 9876543210 hai", "phone"],
    ["Sharma ji ki Swift ka number DL 3C AB 1234 hai", "plate"],
  ] as const) {
    const u = parse(text, TEAM_CTX);
    assert.deepEqual(
      [u.intent, u.edit, u.fields.work_done, u.fields.amount],
      ["edit_field", field, null, null],
      text,
    );
  }
  // look-alike work stays work
  assert.equal(parse("purana part hata diya, naya lagaya", onPage(TEAM_CTX)).intent, "update_job");
  assert.equal(parse("switch board sahi jagah lagaya", onPage(TEAM_CTX)).intent, "update_job");
});

test("a manager's 'manzoor' and 'nahi' with a reason answer a cost request, never a charge", () => {
  const yes = parse("Khan sahab ka 1800 manzoor hai, kar do", TEAM_CTX);
  assert.deepEqual(
    [yes.intent, yes.decision, yes.target.ref, yes.fields.amount],
    ["decide", { value: "approved", reason: null }, REF.splendor, 1800],
  );
  const no = parse("nahi, customer ne mana kar diya", onPage(TEAM_CTX));
  assert.deepEqual(
    [no.intent, no.decision],
    ["decide", { value: "sent_back", reason: "customer_refused" }],
  );
  assert.deepEqual(parse("nahi, amount galat hai", onPage(TEAM_CTX)).decision, {
    value: "sent_back",
    reason: "wrong_amount",
  });
  assert.deepEqual(parse("nahi, zaroorat nahi hai", onPage(TEAM_CTX)).decision, {
    value: "sent_back",
    reason: "not_needed",
  });
  // "manzoor nahi" is not an approval
  assert.deepEqual(parse("manzoor nahi hai", onPage(TEAM_CTX)).decision, {
    value: "sent_back",
    reason: null,
  });
});

// ---------------------------------------------------------------- Phase 1a review: a command never costs a real sentence

test("a plate needs its series letters, and a word that is also a state code needs a cue", () => {
  // "ka", "or", "up" are words; "ka 25000" and "ka 20 ft 1200" are work and money, not plates
  assert.deepEqual(findAmounts("Sharma ji ki Swift engine ka 25000 laga", TEAM_CTX), [25000]);
  assert.deepEqual(findAmounts("pipe ka 20 ft 1200 laga", TEAM_CTX), [1200]);
  assert.deepEqual(findAmounts("AC ka 2 ton 1500 laga", TEAM_CTX), [1500]);
  assert.deepEqual(
    findAmounts("Sharma ji ki Swift, clutch plate ka 12000 laga", TEAM_CTX),
    [12000],
  );
  // a parts cost said after "ka 10 mtr" is still a cost, as before
  assert.deepEqual(findCosts("motor ka 12 volt wala 1800 ka aaya", TEAM_CTX), [1800]);
  assert.deepEqual(findCosts("copper wire ka 10 mtr 1500 ka aaya", TEAM_CTX), [1500]);
  // a real plate is still never money: capitals, run together, or a number word beside it
  assert.deepEqual(findAmounts("KA 05 MN 1234 ki gaadi, brake theek kiya, 1200", TEAM_CTX), [1200]);
  assert.deepEqual(findAmounts("ka05mn1234 ka brake, 700", TEAM_CTX), [700]);
  assert.deepEqual(findAmounts("gaadi number ka 05 mn 1234 hai, brake kiya, 700", TEAM_CTX), [700]);
  assert.deepEqual(findAmounts("HR 26 DK 9999 ka clutch, 3500 lagega", TEAM_CTX), [3500]);
  assert.deepEqual(findAmounts("dl 3c ab 1234 ka service, 900 liye", TEAM_CTX), [900]);
  assert.deepEqual(findAmounts("DL 3C 1234 ka service, 900 liye", TEAM_CTX), [900]);
});

test("a sentence with work or money is never a plate or place change", () => {
  const work = parse("Sharma ji ki Swift, clutch plate ka 12000 laga", TEAM_CTX);
  assert.equal(work.intent, "update_job");
  assert.equal(work.fields.amount, 12000);
  // "instead of" and "found out" are work words, not a place
  for (const [text, ctx] of [
    ["Sharma ji ki Swift mein purani battery ki jagah nayi battery dali", TEAM_CTX],
    ["short ka pata lagaya, wire badli", onPage(TEAM_CTX)],
    ["nal ki jagah naya nal lagaya, 600 liye", onPage(TEAM_CTX)],
    ["meter ki jagah shift kiya", onPage(TEAM_CTX)],
    ["leak ka pata chala, pipe badla", onPage(TEAM_CTX)],
    ["पुरानी बैटरी की जगह नई बैटरी डाली", onPage(TEAM_CTX)],
  ] as const) {
    const u = parse(text, ctx);
    assert.equal(u.intent, "update_job", text);
    assert.ok(u.fields.work_done, text);
  }
  // a said place is still a place change
  for (const [text, ctx] of [
    ["Sharma ji ki jagah Sector 9 hai", TEAM_CTX],
    ["Sharma ji ka address Sector 9 hai", TEAM_CTX],
    ["jagah Sector 9 hai", onPage(TEAM_CTX)],
    ["शर्मा जी की जगह सेक्टर 9 है", TEAM_CTX],
  ] as const)
    assert.deepEqual(
      [parse(text, ctx).intent, parse(text, ctx).edit],
      ["edit_field", "place"],
      text,
    );
});

test("a negation anywhere beside 'manzoor' is a refusal, never an approval", () => {
  for (const text of [
    "nahi manzoor hai",
    "na manzoor",
    "Khan sahab ka 3000 nahi manzoor",
    "नहीं मंज़ूर है",
    "namanzoor",
    "नामंज़ूर",
    "manzoor nahi hai",
    "manzoor mat karo",
    "reject kar do",
  ]) {
    const d = parse(text, onPage(TEAM_CTX)).decision;
    assert.notEqual(d?.value, "approved", text);
    assert.equal(d?.value, "sent_back", text);
  }
  assert.equal(parse("manzoor hai", onPage(TEAM_CTX)).decision?.value, "approved");
  // a refusal said after the name
  assert.deepEqual(
    parse("Khan sahab ki Splendor, nahi, customer ne mana kar diya", TEAM_CTX).decision,
    { value: "sent_back", reason: "customer_refused" },
  );
});

test("a decision or command that also says work, money or a payment is the update it always was", () => {
  const approveAndWork = parse(
    "Khan sahab ki Splendor, customer ne estimate approve kar diya, clutch plate badal di, 1800 liye",
    TEAM_CTX,
  );
  assert.equal(approveAndWork.intent, "update_job");
  assert.equal(approveAndWork.fields.amount, 1800);
  assert.equal(approveAndWork.fields.payment, "received");
  assert.ok(approveAndWork.fields.work_done);
  const cancelAndMoney = parse(
    "Sharma ji ki Swift, customer ne job cancel kar diya, checking ke 200 liye",
    TEAM_CTX,
  );
  assert.equal(cancelAndMoney.intent, "update_job");
  assert.equal(cancelAndMoney.fields.amount, 200);
  // a status or a second amount is also more than a decision
  assert.equal(
    parse("Khan sahab ki Splendor ka kaam ho gaya, manzoor hai", TEAM_CTX).intent,
    "update_job",
  );
  assert.equal(parse("1800 manzoor, 500 liye", TEAM_CTX).intent, "update_job");
  // the bare forms are still decisions and commands
  for (const text of [
    "Khan sahab ka 1800 manzoor hai, kar do",
    "Khan sahab ka 15000 manzoor hai",
    "manzoor hai",
    "Khan sahab ki Splendor manzoor, kaam shuru karo",
  ])
    assert.equal(parse(text, TEAM_CTX).intent, "decide", text);
  for (const text of [
    "Sharma ji ki Swift wala job galti se bana, hata do",
    "yeh job galti se bana hai, hata do",
    "yeh job delete kar do",
  ])
    assert.equal(parse(text, onPage(TEAM_CTX)).intent, "remove_job", text);
});

test("grouped digits are one phone number only when a phone word or a plus sign says so", () => {
  assert.deepEqual(findAmounts("Sharma ji ka number 98765 43210 hai", TEAM_CTX), []);
  assert.deepEqual(findAmounts("Verma ji ka mobile 98 76 54 32 10", TEAM_CTX), []);
  assert.deepEqual(findAmounts("+91 98765 43210 pe call karna", TEAM_CTX), []);
  // numbers side by side that merely add up to ten digits stay money
  assert.deepEqual(findAmounts("65000 12000", onPage(TEAM_CTX)), [65000, 12000]);
  assert.deepEqual(findAmounts("9000 1500 50", onPage(TEAM_CTX)), [9000, 1500, 50]);
  // one long number is never money, with or without a word
  assert.deepEqual(findAmounts("Verma ji ka 9876543210", TEAM_CTX), []);
});

test("'dedo' and 'dijiye' give a job to someone, as 'do' does", () => {
  for (const text of ["yeh job Raju ko dedo", "yeh job Raju ko dijiye", "यह जॉब राजू को दीजिए"]) {
    const u = parse(text, onPage(TEAM_CTX));
    assert.deepEqual(
      [u.intent, u.fields.assignee_said, u.fields.work_done],
      ["schedule", "Raju", null],
      text,
    );
  }
});

test("everyday work sentences are never read as a command", () => {
  // each said on the Jobs screen of a team shop, and on a job page: work, money, status: always an update
  for (const text of [
    "Sharma ji ki Swift, brake pad badle, 1500 liye",
    "Khan sahab ki Splendor, clutch plate badalni padegi, 3000 lagenge",
    "Sharma ji ki Swift engine ka 25000 laga",
    "Sharma ji ki Swift mein purani battery ki jagah nayi battery dali",
    "Sharma ji ki Swift, leak ka pata chala, pipe badla, 600 liye",
    "Khan sahab ki Splendor, customer ne estimate approve kar diya, clutch plate badal di, 1800 liye",
    "Sharma ji ki Swift, customer ne job cancel kar diya, checking ke 200 liye",
    "Sharma ji ki Swift ka kaam ho gaya, manzoor hai",
    "Sharma ji ki Swift, loan manzoor ho gaya, 5000 liye",
    "Sharma ji ki Swift, number plate lagayi, 300 liye",
    "Sharma ji ki Swift, phone ka charger lagaya, 250 liye",
    "Sharma ji ki Swift, purana part hata diya, naya lagaya, 900 liye",
    "Sharma ji ki Swift, Raju ne brake check kiya, 200 liye",
    "शर्मा जी की Swift, ब्रेक पैड बदले, 1500 लिए",
  ]) {
    const u = parse(text, TEAM_CTX);
    assert.equal(u.intent, "update_job", text);
    const f = u.fields;
    assert.ok(
      [f.work_done, f.diagnosis, f.needs, f.amount, f.parts_cost, f.status].some((v) => v !== null),
      text,
    );
  }
});

test("'kitna aaya' and a known customer's 'kitna baaki' are money questions for the chat, not counts", () => {
  for (const ctx of [SOLO_CTX, TEAM_CTX])
    assert.equal(parse("total kitna aaya", ctx).intent, "unknown");
  assert.equal(parse("Gupta ji ka kitna baaki hai?", SOLO_CTX).intent, "unknown");
  assert.equal(parse("kitne job baaki hain", SOLO_CTX).intent, "ask_count");
});

// ---------------------------------------------------------------- Phase 2: reading India

test("English number words beside a unit are money: fifteen hundred, two thousand five hundred", () => {
  assert.equal(
    p("Gupta ji ki scooter, chain badli, fifteen hundred", SOLO_CTX).fields.amount,
    1500,
  );
  assert.equal(
    p("Verma ji ka AC gas bhari, two thousand five hundred", SOLO_CTX).fields.amount,
    2500,
  );
  // a lone English word is not money
  assert.equal(p("Gupta ji ka kaam one more visit", SOLO_CTX).fields.amount, null);
});

test("a change of mind inside one sentence: the last value wins, and the wrong one stays out of the work", () => {
  const a = p("Gupta ji ka kaam 1200, matlab 1500", SOLO_CTX);
  assert.equal(a.fields.amount, 1500);
  assert.equal(a.intent, "update_job");
  assert.equal(a.fields.work_done, null);
  const b = p("1200 nahi nahi 1500 liye Gupta ji se", SOLO_CTX);
  assert.equal(b.fields.amount, 1500);
  assert.equal(b.fields.work_done, null);
  assert.equal(p("Gupta ji ka kaam 1200 sorry 1500", SOLO_CTX).fields.amount, 1500);
});

test("how it was paid is not work: GPay, PhonePe, cash; 'bheje' is received", () => {
  for (const text of [
    "Raj ji ka kaam ₹1,500/- GPay se mile",
    "Rs. 1200 cash liye Gupta ji se",
    "Gupta ji ne PhonePe se 900 bheje",
  ]) {
    const u = p(text, SOLO_CTX);
    assert.equal(u.fields.payment, "received", text);
    assert.equal(u.fields.work_done, null, text);
  }
});

test("places said aloud stay out of the work text and become the place", () => {
  const a = p("Sector 12 wale Gupta ji ka kaam, 800 liye", SOLO_CTX);
  assert.equal(a.target.place_said, "Sector 12");
  assert.equal(a.fields.work_done, null);
  const b = p("Gupta ji, Block C Rohini, tap badla, 300", SOLO_CTX);
  assert.equal(b.target.place_said, "Block C Rohini");
  assert.equal(b.fields.work_done, "tap badla");
  assert.equal(
    p("Mandir ke paas wale Seth ji ka kaam 600 liye", SOLO_CTX).target.place_said,
    "Mandir ke paas",
  );
});

test("waiting for a part, singular", () => {
  assert.equal(p("Sharma ji ka part ka wait hai", SOLO_CTX).fields.status, "waiting_parts");
});

test("'advance 300' after a priced task is money received, never the bill", () => {
  const u = p("Michael ke ghar TV repair 1000, fan 500, advance 300", SOLO_CTX);
  assert.equal(u.fields.amount, 1500);
  assert.equal(u.paid_now, 300);
  assert.deepEqual(
    u.items?.map((i) => i.amount),
    [1000, 500],
  );
  assert.equal(p("fan 500, advance 300 Gupta ji", SOLO_CTX).fields.amount, 500);
  assert.equal(p("500 advance mila Gupta ji", SOLO_CTX).fields.payment, "received");
});

test("'500 aur diye' is 500 more received, not a new bill", () => {
  for (const text of ["Gupta ji ne 500 aur diye", "Gupta ji ने 500 और दिए"]) {
    const u = p(text, SOLO_CTX);
    assert.equal(u.fields.payment, "received", text);
    assert.equal(u.fields.amount, 500, text);
  }
});

test("review fixes: English compounds, a swap only between amounts, places and pay modes keep the work", () => {
  const amt = (t: string) => p(t, SOLO_CTX).fields.amount;
  assert.equal(amt("Gupta ji ka kaam twenty five hundred"), 2500);
  assert.equal(amt("Gupta ji ka kaam twenty five rupees"), 25);
  assert.equal(amt("Gupta ji ka kaam seven fifty rupees"), 750);
  assert.equal(amt("Gupta ji ka kaam one thousand five hundred twenty five rupees"), 1525);
  assert.equal(amt("Gupta ji ka kaam one thousand two hundred and fifty rupees"), 1250);
  assert.equal(amt("Gupta ji ka kaam 500, ruko 3 din"), 500);
  assert.equal(amt("800 sorry 2 baje aaunga"), 800);
  assert.equal(amt("Sharma ji ke 2 matlab 3 tyre badle, 800"), 800);
  assert.equal(p("Gupta ji ka Sector 9 brake badla 500", SOLO_CTX).fields.work_done, "brake badla");
  assert.equal(
    p("cash counter theek kiya, 500 liye", SOLO_CTX).fields.work_done,
    "cash counter theek kiya",
  );
  assert.equal(p("Gupta ji ne 300 diye", SOLO_CTX).fields.payment, "received");
});

test("'diye' alone is work ('laga diye'); with a payer ('ne') it is money received", () => {
  assert.equal(p("Gupta ji ka brake laga diye 500", SOLO_CTX).fields.payment, null);
  assert.equal(p("Gupta ji ne 300 diye", SOLO_CTX).fields.payment, "received");
});

test("Phase 2: plates and colours stay out of the work, a model is one word, 'kal' goes by tense", () => {
  const a = p("kaali Activa DL 3C AB 1234 ka kaam, brake lagaya, 400", TEAM_CTX);
  assert.equal(a.fields.work_done, "brake lagaya");
  assert.equal(a.target.plate_last4, "1234");
  assert.equal(p("Gupta ji ki Swift brake pad badle", TEAM_CTX).target.vehicle_said, "Swift");
  assert.equal(p("kal aayenge Gupta ji, gaadi laenge", SOLO_CTX).fields.due, "tomorrow");
  assert.equal(p("Gupta ji kal aaye the, 500 liye", SOLO_CTX).fields.due, null);
});

// ---------------------------------------------------------------- Phase 4: wrong-data cases found by probing

test("a short plate ('DL 4521') is never money, and the amount said after it is kept", () => {
  const u = p("Sharma ji ki Swift DL 4521 ka brake pad badla 800", TEAM_CTX);
  assert.equal(u.fields.amount, 800);
  assert.equal(p("Sharma ji ki Swift DL 4521 ka brake pad badla", TEAM_CTX).fields.amount, null);
});

test("'kaam kal complete karenge' and 'ho jayega' are said of tomorrow: due set, nothing completed", () => {
  for (const said of [
    "Sharma ji ki Swift ka kaam kal complete karenge",
    "Sharma ji ki Swift ka kaam kal tak complete ho jayega",
  ]) {
    const u = p(said, TEAM_CTX);
    assert.equal(u.fields.status, null, said);
    assert.equal(u.fields.due, "tomorrow", said);
  }
  assert.equal(
    p("Sharma ji ki Swift ka kaam complete ho gaya", TEAM_CTX).fields.status,
    "completed",
  );
});

// ---------------------------------------------------------------- Phase 3 review: wrong data and missing phrases

test("a Roman spelling of a Hindi number is read, and an unknown word is never a hundred", () => {
  assert.equal(p("Gupta ji ka kaam unnaas sau", SOLO_CTX).fields.amount, 4900);
  assert.equal(p("Gupta ji ka kaam tirasi rupaye", SOLO_CTX).fields.amount, 83);
});

test("digits that make no phone number, said beside the word number, are never a bill", () => {
  const u = p("Sharma ji ka number 98765 4321 hai", TEAM_CTX);
  assert.equal(u.fields.amount, null);
  assert.notEqual(u.intent, "edit_field");
});

test("a place said with other words saves the work too; its value stops before mein, par, side", () => {
  assert.notEqual(
    p("Sharma ji ka address Rohini hai, brake pad badle", TEAM_CTX).intent,
    "edit_field",
  );
  const u = p("Sharma ji ki jagah Rohini mein hai", TEAM_CTX);
  assert.equal(u.intent, "edit_field");
  assert.equal(u.edit_value, "Rohini");
});

test("'mera kaam' inside a completion is no list request; more ways to ask for one and to remove a job work", () => {
  assert.notEqual(p("Sharma ji ki Swift ka mera kaam ho gaya", TEAM_CTX).intent, "ask_mine");
  assert.equal(p("what are my jobs today", TEAM_CTX).intent, "ask_mine");
  assert.equal(p("mere kaam", TEAM_CTX).intent, "ask_mine");
  assert.equal(p("Sharma ji ki Swift ka is job ko hata do", TEAM_CTX).intent, "remove_job");
  assert.equal(p("Sharma ji ki Swift remove this job", TEAM_CTX).intent, "remove_job");
});

test("after the 29 Nov review: units, spellings, a change of mind beside a rupee word, and money not yet paid", () => {
  const amount = (t: string) => findAmounts(t, TEAM_CTX);
  assert.deepEqual(
    amount("Sharma ji ki Swift 15000 km service, 3200"),
    [3200],
    "an odometer reading is no bill",
  );
  assert.deepEqual(amount("paanch hundred rupaye"), [500]);
  assert.deepEqual(amount("2 thousand rupees"), [2000]);
  assert.deepEqual(amount("dus hazaar"), [10000]);
  assert.deepEqual(amount("savaa sau rupaye"), [125]);
  assert.deepEqual(amount("adhai hazaar rupaye"), [2500]);
  assert.deepEqual(amount("pach so rupaye"), [500]);
  assert.deepEqual(amount("Sharma ji ka kaam 1200 rupaye, matlab 1500"), [1500]);
  assert.deepEqual(money("Sharma ji ki Swift ka kaam 1500 rupaye, paise denge"), [
    1500,
    "charged",
    "pending",
    null,
  ]);
});

test("a bill said with no money word, then a payment or what is due, is a part payment", () => {
  const u = (t: string) => p(t, TEAM_CTX);
  const a = u("Sharma ji ki Swift ka 800 ka kaam hua, 500 mile");
  assert.deepEqual([a.fields.amount, a.paid_now, a.fields.status], [800, 500, "completed"]);
  const b = u("Sharma ji ki Swift kul 2000, 500 baaki");
  assert.deepEqual([b.fields.amount, b.fields.amount_kind, b.paid_now], [2000, "total", 1500]);
  const c = u("Sharma ji ki Swift ka 800 ka kaam hua, 300 pending");
  assert.deepEqual([c.fields.amount, c.paid_now], [800, 500]);
  assert.equal(u("Singh ji ki Bolero ka quotation 5000").fields.amount_kind, "estimate");
  assert.equal(u("Sharma ji ki Swift ki delivery kar di").fields.status, "completed");
});

test("Kannada, Bengali and Tamil: digits, number words, rupee words, received, due and done", () => {
  const f = (t: string) => p(t, TEAM_CTX).fields;
  for (const [text, amount, payment, status] of [
    ["ಬ್ರೇಕ್ ಪ್ಯಾಡ್ ಬದಲಾಯಿಸಿದೆ ಐನೂರು ರೂಪಾಯಿ ಬಂತು", 500, "received", null],
    ["ಕೆಲಸ ಮುಗಿದಿದೆ ಎರಡು ಸಾವಿರ ರೂಪಾಯಿ", 2000, null, "completed"],
    ["ব্রেক প্যাড বদলেছি পাঁচশো টাকা পেয়েছি", 500, "received", null],
    ["ব্রেক ৮০০ টাকা বাকি", 800, "pending", null],
    ["வேலை முடிந்தது இரண்டு ஆயிரம் ரூபாய்", 2000, null, "completed"],
    ["பிரேக் ௮௦௦ ரூபாய் பாக்கி", 800, "pending", null],
  ] as const) {
    const x = f(text);
    assert.deepEqual([x.amount, x.payment, x.status], [amount, payment, status], text);
  }
});

test('a measure or a bare "do" is never money (review 29 Nov)', () => {
  assert.equal(p("60 kg ka motor badla 4000 rupaye").fields.amount, 4000);
  assert.equal(p("100 ft wire daala, 1200 rupaye").fields.amount, 1200);
  assert.notEqual(p("nahi, Salim ko do").fields.amount, 2);
});

test("an advance said before its number, with no bill, is a payment, never work (29 Nov)", () => {
  const u = p("Sharma ji ki Swift, advance 300 liya");
  assert.deepEqual(
    [u.fields.amount, u.fields.payment, u.fields.work_done],
    [300, "received", null],
  );
});

test("a discount is the amount beside its own words, not a bill across a comma (29 Nov)", () => {
  for (const text of [
    "Sharma ji ki Swift, bill 3000, discount 500",
    "Sharma ji ki Swift, bill 3000 tha, discount 500 kiya",
  ]) {
    const u = p(text);
    assert.equal(u.discount, 500, text);
    assert.equal(u.fields.amount, null, text);
  }
});

test("a part payment said with 'mila', or with 'baaki' before its number, is a split (29 Nov)", () => {
  for (const text of [
    "Sharma ji ki Swift, 500 mila, 200 baaki",
    "Sharma ji ki Swift, 500 mile, baaki 200",
    "Sharma ji ki Swift, baaki 200, 500 mile",
  ]) {
    const u = p(text);
    assert.deepEqual([u.fields.amount, u.paid_now], [700, 500], text);
  }
});

test("remaining payment on an open job is paid_now, not a new bill", () => {
  for (const text of [
    "Rathi ji ne bache 1500 bhi de diye MCB ke",
    "राठी जी ने बचे 1500 भी दे दिए एमसीबी के",
  ]) {
    const u = p(text, onPage(TEAM_CTX));
    assert.equal(u.intent, "update_job", text);
    assert.deepEqual([u.fields.amount, u.paid_now, u.fields.payment], [null, 1500, null], text);
  }
});

test("a hundreds word of Kannada, Bengali or Tamil joins the tens after it (29 Nov)", () => {
  for (const text of [
    "Sharma ji ki Swift, ಇನ್ನೂರು ಐವತ್ತು ರೂಪಾಯಿ",
    "Sharma ji ki Swift, ಎರಡು ನೂರ ಐವತ್ತು ರೂಪಾಯಿ",
    "Sharma ji ki Swift, দুইশো পঞ্চাশ টাকা",
    "Sharma ji ki Swift, இருநூறு ஐம்பது ரூபாய்",
  ])
    assert.equal(p(text).fields.amount, 250, text);
  assert.equal(p("Sharma ji ki Swift, পাঁচশো টাকা").fields.amount, 500);
});

test("a bill, an advance said after its number, and the due make a split (29 Nov, real run)", () => {
  for (const text of [
    "Sharma ji ki Swift, 1500 rupaye, 500 advance liya tha, baaki 1000",
    "Sharma ji ki Swift, 1500 total, 500 advance mila, 1000 baaki",
  ]) {
    const u = p(text);
    assert.deepEqual([u.fields.amount, u.paid_now], [1500, 500], text);
  }
});

test("work with an advance and no bill is money received, never a charge (29 Nov, real run)", () => {
  const u = p("Verma ji ke yahan fan ka capacitor badla, advance 300 liya", SOLO_CTX);
  assert.deepEqual([u.fields.amount, u.paid_now], [null, 300]);
});

test("real run 29 Nov: 'UPI se aaya' is money received, '1000 abhi diye' is a part payment, a job named between 'ko' and 'do' is assigned", () => {
  const upi = p("Sharma ji ki Swift, fridge theek ki, saadhe teen sau, UPI se aaya");
  assert.deepEqual([upi.fields.amount, upi.fields.payment], [350, "received"]);
  const part = p("Sharma ji ki Swift, motor laga diya, 2500, 1000 abhi diye baaki baad mein");
  assert.deepEqual([part.fields.amount, part.paid_now], [2500, 1000]);
  const give = p("Raju ko Sharma ji ki Swift do");
  assert.equal(give.fields.assignee_said, "Raju");
  assert.equal(p("Raju ko 500 do").fields.assignee_said, null);
});

test("real run 29 Nov: 'total 9000' after 'service 500' is the amount; 'paid in cash' and 'paid by UPI' are received", () => {
  const u = p(
    "Verma ji ke ghar inverter ki battery 8500 ki aayi, service 500, total 9000",
    SOLO_CTX,
  );
  assert.deepEqual(
    [u.fields.amount, u.fields.amount_kind, u.fields.parts_cost],
    [9000, "total", 8500],
  );
  for (const text of [
    "Replaced the MCB at Gupta ji house, charged 450, paid in cash",
    "Gupta ji, MCB lagaya, 450, paid by UPI",
  ]) {
    const x = p(text, SOLO_CTX);
    assert.deepEqual([x.fields.amount, x.fields.payment], [450, "received"], text);
  }
});

test("'kaun se job late hain' is a question about late jobs, like 'kitne job late hain' (29 Nov)", () => {
  for (const text of ["kaun se job late hain", "kaun sa job late hai", "kitne job late hain"]) {
    const u = p(text);
    assert.deepEqual([u.intent, u.count_type], ["ask_count", "overdue"], text);
  }
});

test("real run 29 Nov: a bill with prices, a total and money received is one ledger, not a sum of everything", () => {
  const a = p("Rao ji ke yahan 3 tubelight lagayi 150 ki ek, total 450, 200 abhi diye", SOLO_CTX);
  assert.deepEqual([a.fields.amount, a.paid_now], [450, 200]);
  const b = p(
    "Mehta ji ke yahan inverter ki battery badli 8500, service 500, UPI se 9000 aaye",
    SOLO_CTX,
  );
  assert.deepEqual([b.fields.amount, b.paid_now], [9000, 9000]);
  const c = p(
    "Joshi ji ke yahan MCB badla 250 mein, wiring check 300 ki, socket 120 ka, kul 670, usme se 500 abhi mile baaki Diwali ke baad denge",
    SOLO_CTX,
  );
  assert.deepEqual([c.fields.amount, c.paid_now], [670, 500]);
});

test("real run 29 Nov: 'amount 1500 kar do' sets the bill, '200 kam kar do' lowers it", () => {
  const set = p("Gupta ji ka amount 1500 kar do", SOLO_CTX);
  assert.deepEqual([set.intent, set.correct], ["correct", { field: "amount", value: 1500 }]);
  assert.equal(p("Gupta ji ka 200 kam kar do", SOLO_CTX).discount, 200);
});

test("real run 29 Nov (live): a pay mode after the received number, 'poora mil gaya', and 'X ka hata do'", () => {
  const a = p("Patel ji ka geyser ka element badla, 1200 total, abhi 1200 UPI se mile", SOLO_CTX);
  assert.deepEqual([a.fields.amount, a.paid_now], [1200, 1200]);
  const b = p("Rao ji 1200 total, 500 UPI se mile", SOLO_CTX);
  assert.deepEqual([b.fields.amount, b.paid_now], [1200, 500]);
  const c = p("Rao ji ka geyser badla 1200, 500 cash mila", SOLO_CTX);
  assert.deepEqual([c.fields.amount, c.paid_now], [1200, 500]);
  const d = p("Sharma ji ka kaam 2500, poora mil gaya", SOLO_CTX);
  assert.deepEqual([d.fields.amount, d.fields.payment], [2500, "received"]);
  const e = p("शर्मा जी 2500, पूरा मिल गया", SOLO_CTX);
  assert.deepEqual([e.fields.amount, e.fields.payment], [2500, "received"]);
  assert.equal(p("Joshi ji ka hata do", SOLO_CTX).intent, "remove_job");
  assert.equal(p("hata do", SOLO_CTX).intent, "undo");
  assert.notEqual(p("Joshi ji ka fan hata do", SOLO_CTX).intent, "remove_job");
});

test("live run 29 Nov: 'kaun se jobs ka paisa baaki hai' lists the unpaid jobs, not the open ones", () => {
  assert.equal(p("kaun se jobs ka paisa baaki hai").count_type, "payment_pending");
  assert.equal(p("kaun se job late hain").count_type, "overdue");
  assert.equal(p("kitne job baaki hain").count_type, "open");
});

test("live run 29 Nov (3): 'abhi 350 diye', 'X ka kaam hata do' and 'X ka kaam undo'", () => {
  const a = p(
    "Bedi ji ka fan 1100 ka lagaya aur regulator 250 ka, 1350 total, abhi 350 diye baaki baad mein",
    SOLO_CTX,
  );
  assert.deepEqual([a.fields.amount, a.paid_now], [1350, 350]);
  const b = p("Rao ji ka kaam 1000, abhi 400 diye", SOLO_CTX);
  assert.deepEqual([b.fields.amount, b.paid_now], [1000, 400]);
  assert.equal(p("Kohli ji ka kaam hata do", SOLO_CTX).intent, "remove_job");
  assert.equal(p("Malhotra sahab ka kaam undo", SOLO_CTX).intent, "undo");
  assert.notEqual(p("Joshi ji ka fan hata do", SOLO_CTX).intent, "remove_job");
});

test("live run 29 Nov (4): 'wiring 2000, baaki 1200' is one bill with a part due, not two priced items", () => {
  const a = p("Tiwari ji ka wiring 2000, baaki 1200 kal denge", SOLO_CTX);
  assert.equal(a.items ?? null, null);
  assert.notEqual(a.fields.amount, 3200);
});

test("Biswa's partial payment: 'unhone mujhe 500 diye, labor ke 300 pending' is a bill of 800, 500 paid", () => {
  const text =
    "कल मैं शर्मा जी के यहाँ गया था, वहाँ MCB बदली, उसके 500 उन्होंने मुझे दिए, लेकिन labor के 300 अभी भी pending हैं";
  const u = parse(text, SOLO_CTX);
  assert.equal(u.target.ref, "c1");
  assert.equal(u.fields.amount, 800);
  assert.equal(u.paid_now, 500);
});

test("a customer named with another customer's vehicle is asked about, not guessed", () => {
  const u = p("Joshi ji ki Activa me nayi battery lagegi, 2500 ka kharcha aayega");
  assert.equal(u.target.ref, null);
  assert.deepEqual(u.target.alternatives, ["v5", "v10"]);
  const own = p("Verma ji ki Activa ki battery 2500");
  assert.equal(own.target.ref, "v10");
  assert.equal(p("Sharma ji ki Swift ka kaam ho gaya").target.ref, "v1");
});

test("'went to Wilson's house' names the customer Wilson, with or without ji", () => {
  const said = (text: string) => p(text).target.customer_said;
  assert.equal(said("So I went to Wilson's house and repaired his monitor 1500"), "Wilson");
  assert.equal(said("Went to Wilson ji's place, fixed the fan, 500"), "Wilson ji");
  assert.equal(said("Fixed the fan, 500"), null);
});

test("a refund is never saved as a charge", () => {
  for (const text of [
    "Sharma ji ko 500 wapas kiye",
    "Sharma ji ka refund 500",
    "शर्मा जी को 500 रिफंड",
  ])
    assert.equal(p(text, SOLO_CTX).intent, "unknown", text);
  assert.equal(p("Sharma ji ka kaam ho gaya, 500 liye", SOLO_CTX).intent, "update_job");
});
