// The mock's answers for the gap screens: the same shapes as the live adapter's.

import { beforeEach, describe, expect, it } from "vitest";
import { api, setMockDelay } from "../index.js";
import { setMockNow } from "./index.js";
import { CANVAS_NOW, failure, freshWorld, loginAs, type } from "./testkit.js";

beforeEach(() => {
  freshWorld();
  setMockDelay(0);
});

describe("the jobs list: filters, counts, groups", () => {
  it("every row has labels; the counts are the whole shop's whatever is filtered", async () => {
    await loginAs("meena");
    const all = await api.jobs();
    const some = await api.jobs({ payment: "due" });
    expect(all.jobs[0].labels).toMatchObject({
      total: expect.stringMatching(/^₹/),
      title: { en: expect.any(String) },
    });
    expect(some.counts).toEqual(all.counts);
    expect(some.shown).toBe(some.jobs.length);
    expect(some.jobs.every((j) => j.due_amount > 0)).toBe(true);
  });

  it("status, assignee, customer, amount and repeat narrow the list together (AND)", async () => {
    await loginAs("meena");
    const all = await api.jobs();
    const first = all.jobs.find((j) => j.assignee && j.customer_id);
    const narrowed = await api.jobs({
      status: [first.status],
      assignee: first.assignee,
      customer_id: first.customer_id,
      min_amount: first.total,
      max_amount: first.total,
    });
    expect(narrowed.jobs.map((j) => j.id)).toContain(first.id);
    expect(
      narrowed.jobs.every((j) => j.status === first.status && j.assignee === first.assignee),
    ).toBe(true);
    expect((await api.jobs({ assignee: "none" })).jobs.every((j) => !j.assignee)).toBe(true);
    expect((await api.jobs({ assignee: "me" })).jobs).toHaveLength(0);
  });

  it("days: newest first, grouped, each id once; an amount sort is one flat group", async () => {
    await loginAs("meena");
    const list = await api.jobs();
    const days = list.groups.map((g) => g.day);
    expect(days).toEqual([...days].sort().reverse());
    expect(list.groups.flatMap((g) => g.ids).sort()).toEqual(list.jobs.map((j) => j.id).sort());
    expect(list.flat).toBe(false);
    const flat = await api.jobs({ sort: "amount_high" });
    expect(flat.flat).toBe(true);
    expect(flat.groups).toHaveLength(1);
    expect(flat.groups[0].label).toEqual({ hi: "", en: "" });
    const totals = flat.jobs.map((j) => j.total);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
    const owed = await api.jobs({ payment: "due", sort: "due_high" });
    const dues = owed.jobs.map((j) => j.due_amount);
    expect(dues).toEqual([...dues].sort((a, b) => b - a));
  });

  it("the period reads India days; a range names two", async () => {
    await loginAs("meena");
    const today = await api.jobs({ period: "today" });
    expect(today.jobs.every((j) => j.at.slice(0, 10) >= "2026-11-26")).toBe(true);
    const none = await api.jobs({ from: "2001-01-01", to: "2001-01-02" });
    expect(none.jobs).toHaveLength(0);
    expect(none.groups).toEqual([]);
  });

  it("a search word and a tab combine with the filters", async () => {
    await loginAs("meena");
    const all = await api.jobs();
    const one = all.jobs[0];
    const found = await api.jobs({ q: one.customer.toLowerCase() });
    expect(found.jobs.map((j) => j.id)).toContain(one.id);
    const pending = await api.jobs({ tab: "pending" });
    expect(pending.shown).toBe(all.counts.pending);
  });

  it("the export sends the same filters, and is not for a technician", async () => {
    await loginAs("meena");
    const list = await api.jobs({ payment: "due" });
    const file = await api.exportJobs({ payment: "due" });
    expect(file.blob.type).toBe("application/pdf");
    const text = await file.blob.text();
    // one text line per job, plus the header row of the table (the title and page number are two more)
    expect(text.match(/\) Tj/g)).toHaveLength(2 + 10 + list.shown * 10);
    await loginAs("raju");
    expect((await failure(api.exportJobs())).code).toBe("not_allowed");
  });
});

describe("the job as a form", () => {
  it("carries the money, the payment state, the confirm state, labels and the log", async () => {
    await loginAs("meena");
    const { jobs } = await api.jobs();
    const done = jobs.find((j) => j.status === "completed" && !j.confirmed);
    const detail = await api.job(done.id);
    expect(detail.job).toMatchObject({
      payment_state: expect.stringMatching(/^(unpaid|partial|paid)$/),
      confirm: { state: "awaiting" },
      labels: { total: expect.any(String) },
    });
    expect(Array.isArray(detail.log)).toBe(true);
    await api.editJob(done.id, { field: "amount", value: done.total + 100 }).catch(() => {});
  });

  it("an edit lands in the log with before and after", async () => {
    await loginAs("meena");
    const { jobs } = await api.jobs();
    const job = jobs.find((j) => j.customer_id && j.total > 0);
    const reply = await api.editJob(job.id, {
      field: "complaint",
      value: "Noise from the front brake",
    });
    expect(reply.receipt.changes[0]).toMatchObject({ after: "Noise from the front brake" });
    const { log } = await api.job(job.id);
    expect(log[0]).toMatchObject({
      field: "complaint",
      after: "Noise from the front brake",
      by: "Meena",
    });
  });
});

describe("a customer's phone and place", () => {
  it("the manager changes them from the job page; the customer page shows them; undo puts them back", async () => {
    await loginAs("meena");
    const { jobs } = await api.jobs();
    const job = jobs.find((j) => j.customer_id);
    const phone = await api.editContact(job.id, { field: "phone", value: "98765 43210" });
    expect(phone.receipt).toMatchObject({
      status: "saved",
      changes: [{ field: "phone", before: null, after: "9876543210" }],
    });
    const place = await api.editContact(job.id, { field: "place", value: "Rohini" });
    expect(place.receipt.changes[0]).toMatchObject({ field: "place", after: "Rohini" });
    const page = await api.customer(job.customer_id);
    expect(page.customer).toMatchObject({ phone: "9876543210", place: "Rohini" });
    await api.undo();
    expect((await api.customer(job.customer_id)).customer.place).toBeNull();
  });

  it("a wrong phone and a technician are refused with the server's kind of line", async () => {
    await loginAs("meena");
    const { jobs } = await api.jobs();
    const job = jobs.find((j) => j.customer_id);
    const bad = await api.editContact(job.id, { field: "phone", value: "12345" });
    expect(bad.refused).toBeTruthy();
    await loginAs("raju");
    const refused = await api.editContact(job.id, { field: "place", value: "Rohini" });
    expect(refused.refused.code).toBe("not_allowed");
  });
});

describe("read back, then save", () => {
  const SENTENCE = "Sharma ji ki Swift, brake pad lagaye, 1500 liye";

  async function sharma() {
    return (await api.jobs()).jobs.find((j) => j.customer === "Sharma ji");
  }

  it("a held sentence is read back and not saved; commit saves it once", async () => {
    await loginAs("meena");
    const before = await sharma();
    const held = await type(SENTENCE, { hold: true });
    expect(held.held).toMatchObject({ commit_after_ms: 10000, line: held.reply });
    expect(held.receipt).toMatchObject({ status: "held", saved: false });
    expect(held.receipt.next.map((n) => n.action)).toEqual(
      expect.arrayContaining(["commit", "cancel"]),
    );
    expect(held.card.can_undo).toBe(false);
    expect(held.heard.text).toBe(SENTENCE);
    expect(held.reply_lang).toBe("en");
    expect((await sharma()).total).toBe(before.total);
    const done = await api.commitHeld(held.held.id);
    expect(done).toMatchObject({ status: "committed", outcome: "saved" });
    expect(done.response.receipt.status).toBe("saved");
    expect((await sharma()).total).not.toBe(before.total);
    // repeating the commit answers what the first did, and saves nothing more
    const again = await api.commitHeld(held.held.id);
    expect(again.outcome).toBe("saved");
    expect(again.response.transcript).toBe(SENTENCE);
  });

  it("cancel drops it; a commit after a cancel is gave_up", async () => {
    await loginAs("meena");
    const before = await sharma();
    const held = await type(SENTENCE, { hold: true });
    const cancelled = await api.cancelHeld(held.held.id);
    expect(cancelled).toMatchObject({ status: "cancelled", outcome: "cancelled", response: null });
    expect((await sharma()).total).toBe(before.total);
    expect((await api.commitHeld(held.held.id)).outcome).toBe("gave_up");
  });

  it("the commit is refused when the job changed meanwhile", async () => {
    await loginAs("meena");
    const job = await sharma();
    const held = await type(SENTENCE, { hold: true });
    await api.editJob(job.id, { field: "complaint", value: "Changed on the other phone" });
    const done = await api.commitHeld(held.held.id);
    expect(done.outcome).toBe("drifted");
    expect(done.response.reply.en).toMatch(/changed meanwhile/);
    expect(done.response.card).toMatchObject({ kind: "error", doubt: true });
  });

  it("a sentence that saves nothing is not held; another phone's held id is not found", async () => {
    await loginAs("meena");
    const answered = await type("mera aaj ka kaam kya hai", { hold: true });
    expect(answered.held).toBeNull();
    const held = await type(SENTENCE, { hold: true });
    await loginAs("raju");
    expect((await failure(api.commitHeld(held.held.id))).code).toBe("not_found");
  });

  it("the server drops a sentence that waited two minutes", async () => {
    await loginAs("meena");
    const held = await type(SENTENCE, { hold: true });
    setMockNow(new Date(CANVAS_NOW.getTime() + 3 * 60 * 1000));
    expect((await api.commitHeld(held.held.id)).outcome).toBe("gave_up");
  });

  it("lang must be one of the five, audio at most 800 KB", async () => {
    await loginAs("meena");
    expect((await failure(type("x", { lang: "fr" }))).code).toBe("bad_request");
    const big = new Blob([new Uint8Array(800001)], { type: "audio/webm" });
    expect(
      (await failure(api.say({ screen: "jobs", source: "voice", audio: big, lang: "kn" }))).code,
    ).toBe("too_large");
  });
});

describe("hints, the brief, today, words, the bill", () => {
  it("hints per screen; a technician is not offered the accounts; a bad screen is 400", async () => {
    await loginAs("meena");
    const jobs = await api.hints("jobs");
    expect(jobs.screen).toBe("jobs");
    expect(jobs.hints[0]).toMatchObject({
      say: { en: expect.any(String) },
      why: { en: expect.any(String) },
    });
    expect((await failure(api.hints("nope"))).code).toBe("bad_request");
    await loginAs("raju");
    const tech = await api.hints("job");
    expect(tech.hints.some((h) => /Raju ko do/.test(h.say.en))).toBe(false);
  });

  it("the brief: a line from the counts; no money for a technician", async () => {
    await loginAs("meena");
    const brief = await api.brief();
    expect(brief.pending_total).toBeGreaterThan(0);
    expect(brief.line.en).toMatch(/pending/);
    expect(brief.pending_jobs.length).toBeLessThanOrEqual(3);
    await loginAs("raju");
    const tech = await api.brief();
    expect(tech.pending_total).toBeNull();
    expect(tech.pending_jobs).toEqual([]);
  });

  it("today counts what the user said today", async () => {
    await loginAs("meena");
    const before = await api.today();
    await type("Sharma ji ki Swift, brake pad lagaye, 1500 liye");
    const after = await api.today();
    expect(after.sentences).toBe(before.sentences + 1);
    expect(after.taps_saved).toBe(after.sentences * 4);
    expect(after.month.sentences).toBeGreaterThanOrEqual(after.sentences);
    await loginAs("raju");
    expect((await api.today()).money).toBeNull();
  });

  it("learned words: list, delete, and a technician is refused", async () => {
    await loginAs("meena");
    const { words } = await api.words();
    expect(words.length).toBeGreaterThan(0);
    expect(await api.deleteWord(words[0])).toEqual({ ok: true });
    expect((await api.words()).words).toHaveLength(words.length - 1);
    await loginAs("raju");
    expect((await failure(api.words())).code).toBe("not_allowed");
    expect((await failure(api.deleteWord(words[0]))).code).toBe("not_allowed");
  });

  it("the bill: the server's text, a WhatsApp link only with a phone, no technician", async () => {
    await loginAs("meena");
    const job = (await api.jobs()).jobs.find((j) => j.customer_id && j.total > 0);
    const bill = await api.bill(job.id, "bill");
    expect(bill).toMatchObject({ kind: "bill", due: job.due_amount, wa_url: null, upi_url: null });
    expect(bill.text.en).toContain(job.labels.total);
    expect((await api.bill(job.id, "remind")).kind).toBe("remind");
    await api.editContact(job.id, { field: "phone", value: "9876543210" });
    const withPhone = await api.bill(job.id, "bill", { lang: "hi" });
    expect(withPhone.phone).toBe("9876543210");
    expect(withPhone.wa_url).toContain("wa.me/919876543210");
    await loginAs("raju");
    expect((await failure(api.bill(job.id, "bill"))).code).toBe("not_allowed");
  });
});
