import { describe, expect, it, vi } from "vitest";
import { translate } from "@/i18n/index.jsx";
import { FIXTURE_NOW, FIXTURES, GAP_FIXTURES, HELD_RESPONSE } from "./fixtures.js";
import { countKind, heldLook, replyId, replyLook } from "./replyLook.js";
import { closeSurface, runNextChip, runReplyAction, runReplyRow, surfaceKind } from "./surface.js";

const look = (name, platform = "phone", lang = "en", more = {}) => {
  const f = FIXTURES[name];
  return replyLook({
    response: f.response,
    localError: f.localError,
    waitMinutes: f.waitMinutes,
    lang,
    team: f.team,
    platform,
    keptRecording: f.keptRecording,
    meName: f.meName,
    now: FIXTURE_NOW,
    ...more,
  });
};
const ids = (l) => l.actions.map((a) => a.id);
const keys = (list) => list.map((item) => item.key);
const clone = (name) => structuredClone(FIXTURES[name].response);

const IDS = {
  network: "network",
  "network-typed": "network",
  not_heard: "not_heard",
  slow_down: "slow_down",
  "slow_down-minutes": "slow_down",
  too_large: "too_large",
  not_saved: "not_saved",
  new_job: "new_job",
  no_amount: "no_amount",
  two_amounts: "two_amounts",
  correction: "correction",
  "saved-shop": "saved",
  "saved-shop-done": "saved",
  "saved-shop-s2": "saved",
  "saved-solo": "saved",
  "saved-solo-short": "saved",
  "history-solo": "history",
  "history-shop": "history",
  pending_answer: "pending_answer",
  matches: "matches",
  "count-parts": "count",
  "count-late": "count",
  answer: "answer",
  new_job_q: "new_job_q",
  duplicate: "duplicate",
  which_job: "which_job",
  ask: "ask",
  removed: "removed",
  confirmed: "confirmed",
  done: "done",
  manager_only: "manager_only",
  job_closed: "job_closed",
  "job_closed-page": "job_closed",
  cant_undo: "cant_undo",
  nothing_to_undo: "nothing_to_undo",
  not_yet: "not_yet",
  "not_yet-answer": "not_yet",
  not_understood: "not_understood",
  "not_understood-doubt": "not_understood",
};
const NAMES = Object.keys(IDS);

describe("replyLook", () => {
  it("has 39 fixtures", () => {
    expect(Object.keys(FIXTURES)).toHaveLength(39);
    expect(Object.keys(FIXTURES).sort()).toEqual([...NAMES].sort());
  });

  it.each(NAMES)("%s gives its reply id", (name) => {
    const f = FIXTURES[name];
    expect(replyId({ response: f.response, localError: f.localError, team: f.team })).toBe(
      IDS[name],
    );
  });

  it.each(
    NAMES.flatMap((name) =>
      ["phone", "web"].flatMap((platform) => ["en", "hi"].map((lang) => [name, platform, lang])),
    ),
  )("%s on %s in %s is fully worded", (name, platform, lang) => {
    const l = look(name, platform, lang);
    expect(l).not.toBeNull();
    expect(l.title).not.toBe("");
    expect(l.title.startsWith("reply.")).toBe(false);
    expect(l.title.startsWith("voice.")).toBe(false);
    for (const action of l.actions) {
      expect(action.label).not.toBe("");
      expect(action.label.startsWith("reply.")).toBe(false);
      expect(action.label.startsWith("voice.")).toBe(false);
    }
    if (l.actions.length > 0) {
      expect(l.actions.at(-1).primary).toBe(true);
      expect(l.actions.filter((a) => a.primary)).toHaveLength(1);
    }
    for (const field of [l.facts, l.chips, l.visits, l.rows])
      expect(Array.isArray(field)).toBe(true);
  });

  it("returns null when there is nothing to show", () => {
    expect(
      replyLook({ response: null, localError: null, lang: "en", platform: "phone" }),
    ).toBeNull();
    expect(
      replyLook({ response: null, localError: "mic_blocked", lang: "en", platform: "phone" }),
    ).toBeNull();
  });

  it("gives each id its tone and icon", () => {
    const expected = {
      network: ["danger", "wifi-off"],
      not_heard: ["danger", "mic-off"],
      slow_down: ["warning", "clock"],
      too_large: ["warning", "clock"],
      not_saved: ["danger", "triangle-alert"],
      new_job: ["success", "plus"],
      no_amount: ["warning", "triangle-alert"],
      two_amounts: ["warning", "triangle-alert"],
      correction: ["primary", "pencil"],
      "saved-shop": ["success", "check"],
      "history-shop": ["info", "history"],
      pending_answer: ["warning", "clock"],
      matches: ["info", "circle-help"],
      "count-parts": ["info", "package"],
      "count-late": ["danger", "triangle-alert"],
      answer: ["info", "circle-help"],
      new_job_q: ["info", "plus"],
      duplicate: ["warning", "triangle-alert"],
      which_job: ["info", "circle-help"],
      ask: ["info", "message-circle"],
      removed: ["neutral", "undo-2"],
      confirmed: ["success", "shield-check"],
      done: ["success", "check"],
      manager_only: ["neutral", "lock"],
      job_closed: ["neutral", "lock"],
      cant_undo: ["warning", "lock"],
      nothing_to_undo: ["neutral", "undo-2"],
      not_yet: ["neutral", "circle-help"],
      not_understood: ["danger", "circle-help"],
      "not_understood-doubt": ["warning", "circle-help"],
    };
    for (const [name, [tone, icon]] of Object.entries(expected)) {
      const l = look(name);
      expect([name, l.tone, l.icon]).toEqual([name, tone, icon]);
    }
  });

  it("words the titles in both languages", () => {
    expect(look("saved-shop").title).toBe("Saved");
    expect(look("saved-shop", "phone", "hi").title).toBe("Save हो गया");
    expect(look("new_job").title).toBe("Job 142 made");
    expect(look("new_job", "phone", "hi").title).toBe("Job 142 बना");
    expect(look("matches").title).toBe("2 jobs found");
    expect(look("matches", "phone", "hi").title).toBe("2 job मिले");
    expect(look("count-parts").title).toBe("Parts wait · 3");
    expect(look("count-parts", "phone", "hi").title).toBe("Parts का wait · 3");
    expect(look("count-parts", "web").title).toBe("Waiting for parts · 3");
    expect(look("count-late").title).toBe("Late · 2");
    expect(look("pending_answer").title).toBe("Pending money · ₹1,450");
    expect(look("pending_answer", "phone", "hi").title).toBe("पैसा बाक़ी · ₹1,450");
    expect(look("history-solo").title).toBe("Sharma ji · Sector 12");
    const shop = look("history-shop");
    expect(shop.title).toBe("Sharma ji · Swift");
    expect(shop.subtitle).toBe("Job 141");
    const web = look("history-shop", "web");
    expect(web.title).toBe("Sharma ji · Swift · 141");
    expect(web.subtitle).toBeNull();
  });

  it("finds the open job of the live answer shape: no status, no job object, a count of earlier visits", () => {
    const live = clone("history-shop");
    live.card.list[0].status = null;
    delete live.card.list[0].job;
    delete live.receipt;
    const numberOf = (id) => (id === 141 ? 141 : null);
    const phone = look("history-shop", "phone", "en", { response: live, numberOf });
    expect(phone.job).toEqual({ id: 141, number: 141 });
    expect(phone.subtitle).toBe("Job 141");
    expect(phone.note.text).toBe("Raju · 10:42 · estimate ₹1,500");
    expect(phone.visits).toHaveLength(2);
    const web = look("history-shop", "web", "en", { response: live, numberOf });
    expect(web.title).toBe("Sharma ji · Swift · 141");
    // With no earlier-visits count the first row is not guessed to be open.
    delete live.card.about.count;
    expect(look("history-shop", "phone", "en", { response: live, numberOf }).job).toBeNull();
  });

  it("says what to do on a which-job reply whose line only repeats the title", () => {
    const same = clone("which_job");
    same.reply = { en: "Which job?", hi: "कौन सा जॉब?" };
    expect(look("which_job", "phone", "en", { response: same }).line).toBe(
      "Pick the job for this update.",
    );
    expect(look("which_job", "phone", "hi", { response: same }).line).toBe(
      "इस update के लिए job चुनिए।",
    );
  });

  it("words the lines", () => {
    for (const lang of ["en", "hi"]) {
      expect(look("saved-shop", "phone", lang).line).toBe(
        FIXTURES["saved-shop"].response.reply[lang],
      );
    }
    expect(look("network").line).toBe(
      "Your recording is kept. Retry sends the same recording again.",
    );
    expect(look("network", "web").line).toBe("No network. Your recording is kept.");
    expect(look("network-typed").line).toBe(translate("en", "reply.network"));
    expect(look("network-typed", "phone", "hi").line).toBe(translate("hi", "reply.network"));
    expect(look("not_heard").line).toBe(
      "No sound came. Bring the phone near your mouth and speak.",
    );
    expect(look("not_heard", "web").line).toBe("No sound came. Bring the mic closer and speak.");
    expect(look("slow_down").line).toBe("Wait a minute and try again.");
    expect(look("slow_down-minutes").line).toBe("Wait 3 minutes and try again.");
    expect(look("too_large").line).toBe(translate("en", "gap.tooLong"));
    expect(look("not_saved").line).toBe(translate("en", "voice.notSaved"));
    for (const name of ["network", "not_understood", "job_closed"]) {
      expect(look(name).lineSize).toBe("18");
    }
    for (const name of ["saved-shop", "which_job"]) expect(look(name).lineSize).toBe("19");
  });

  it("picks the buttons", () => {
    expect(ids(look("saved-shop"))).toEqual(["undo", "ok"]);
    const noUndo = clone("saved-shop");
    noUndo.card.can_undo = false;
    expect(ids(look("saved-shop", "phone", "en", { response: noUndo }))).toEqual(["ok"]);
    expect(ids(look("network"))).toEqual(["type", "retry"]);
    expect(ids(look("not_heard"))).toEqual(["type", "speak"]);
    const noMic = look("not_heard", "phone", "en", { micUsable: false });
    expect(ids(noMic)).toEqual(["type"]);
    expect(noMic.actions[0].primary).toBe(true);
    expect(ids(look("slow_down"))).toEqual(["retry"]);
    expect(ids(look("not_saved"))).toEqual(["ok"]);
    expect(ids(look("new_job_q"))).toEqual(["no", "yes"]);
    expect(ids(look("duplicate"))).toEqual(["no", "yes"]);
    expect(ids(look("matches"))).toEqual([]);
    expect(ids(look("which_job"))).toEqual([]);
    expect(ids(look("count-parts"))).toEqual(["ok"]);
    expect(ids(look("count-parts", "web"))).toEqual([]);
    expect(ids(look("history-shop"))).toEqual(["ok"]);
    const open = look("history-shop", "web");
    expect(ids(open)).toEqual(["open_job", "ok"]);
    expect(open.actions[0].label).toBe("Open job 141");
    expect(look("history-shop", "web", "hi").actions[0].label).toBe("Job 141 खोलें");
    expect(ids(look("history-solo", "web"))).toEqual(["ok"]);
    const ask = look("ask");
    expect(ids(ask)).toEqual(["ok", "open_ask"]);
    expect(ask.actions[1].label).toBe("See the answer");
    expect(ids(look("job_closed", "web"))).toEqual(["ok"]);
    expect(ids(look("job_closed", "web", "en", { screen: "job" }))).toEqual([]);
    expect(ids(look("job_closed", "phone", "en", { screen: "job" }))).toEqual(["ok"]);
    expect(ids(look("removed"))).toEqual(["ok"]);
    expect(ids(look("confirmed"))).toEqual(["undo", "ok"]);
  });

  it("words OK by platform", () => {
    expect(look("removed", "phone", "hi").actions[0].label).toBe("ठीक है");
    expect(look("removed", "web", "hi").actions[0].label).toBe("OK");
    expect(look("removed", "phone").actions[0].label).toBe("OK");
    expect(look("removed", "web").actions[0].label).toBe("OK");
  });

  it("lists the facts of a shop save", () => {
    const l = look("saved-shop");
    expect(keys(l.facts)).toEqual(["job", "finding", "need", "amount", "status"]);
    const value = (key, item = l) => item.facts.find((fact) => fact.key === key);
    expect(value("job").value).toBe("141 · Sharma ji · Swift");
    expect(value("finding").value).toBe("aage ke brake pad ghis gaye hain");
    expect(value("need").value).toBe("naye lagane padenge");
    expect(value("amount")).toMatchObject({
      label: "Estimate",
      value: "₹1,500",
      suffix: "· not added to total",
    });
    expect(value("status")).toMatchObject({
      value: "",
      badge: { tone: "primary", icon: "wrench", label: "In progress" },
    });
    const hi = look("saved-shop", "phone", "hi");
    expect(value("finding", hi).value).toBe("आगे के brake pad घिस गए हैं");
    expect(value("amount", hi)).toMatchObject({ label: "खर्चा", suffix: "· कुल में नहीं जुड़ा" });
    const web = look("saved-shop-s2", "web");
    expect(keys(web.facts)).toEqual(["job", "amount", "status"]);
    expect(web.facts.map((fact) => fact.value)).toEqual([
      "141 · Sharma ji · Swift",
      "₹1,500 · not added",
      "In progress",
    ]);
    const webHi = look("saved-shop-s2", "web", "hi");
    expect(webHi.facts.map((fact) => fact.value).slice(1)).toEqual(["₹1,500 · नहीं जुड़ा", "काम चालू"]);
    for (const fact of web.facts) {
      expect(fact.badge).toBeNull();
      expect(fact.suffix).toBeNull();
    }
  });

  it("lists the facts of a solo save", () => {
    const l = look("saved-solo");
    expect(keys(l.facts)).toEqual(["customer", "finding", "work", "amount", "payment"]);
    expect(l.facts[0].value).toBe("Sharma ji · Sector 12");
    expect(l.facts[3]).toMatchObject({ label: "Amount", value: "₹450" });
    expect(l.facts[4].badge).toMatchObject({ tone: "success", icon: "wallet" });
    expect(keys(look("saved-solo-short").facts)).toEqual(["customer", "work", "amount", "payment"]);
    const web = look("saved-solo", "web");
    expect(keys(web.facts)).toEqual(["customer", "finding", "work", "amount"]);
    expect(web.facts.at(-1).value).toBe("₹450 · received");
    expect(look("saved-solo", "web", "hi").facts.at(-1).value).toBe("₹450 · मिले");
    const plain = clone("saved-solo");
    plain.card.changes[0] = { field: "diagnosis", value: "switch badla" };
    for (const lang of ["en", "hi"]) {
      const shown = look("saved-solo", "phone", lang, { response: plain });
      expect(shown.facts.find((fact) => fact.key === "finding").value).toBe("switch badla");
    }
    for (const name of ["no_amount", "two_amounts", "correction"]) {
      expect(look(name).facts).toEqual([]);
    }
  });

  it("describes a new job", () => {
    const phone = look("new_job");
    expect(keys(phone.chips)).toEqual(["status", "assignee", "due"]);
    expect(phone.chips.map((chip) => chip.label)).toEqual(["New", "Raju", "Due tomorrow"]);
    expect(look("new_job", "phone", "hi").chips.map((chip) => chip.label)).toEqual([
      "नया",
      "Raju",
      "कल तक",
    ]);
    expect(phone.facts).toEqual([]);
    const web = look("new_job", "web");
    expect(keys(web.facts)).toEqual(["vehicle", "complaint", "with", "due"]);
    expect(web.facts.map((fact) => fact.value)).toEqual([
      "Verma ji · Activa",
      "self start nahi ho raha",
      "Raju",
      "Sun, Nov 29",
    ]);
    expect(web.chips).toEqual([]);
    for (const l of [phone, web]) {
      expect(l.heard.startsWith("“")).toBe(true);
      expect(l.heard.endsWith("”")).toBe(true);
      expect(l.job).toEqual({ id: 142, number: 142 });
    }
    expect(look("new_job", "phone", "en", { team: false }).id).toBe("saved");
  });

  it("describes a history answer", () => {
    const shop = look("history-shop");
    expect(shop.note).toEqual({ icon: "wrench", text: "Raju · 10:42 · estimate ₹1,500" });
    expect(look("history-shop", "phone", "hi").note.text).toBe("Raju · 10:42 · खर्चा ₹1,500");
    expect(shop.visits.map((v) => [v.date, v.work, v.amount])).toEqual([
      ["Aug 12", "clutch plate badli", "₹3,400"],
      ["Mar 3", "general service", "₹2,100"],
    ]);
    expect(look("history-shop", "phone", "hi").visits.map((v) => v.date)).toEqual([
      "12 अगस्त",
      "3 मार्च",
    ]);
    expect(shop.job).toEqual({ id: 141, number: 141 });
    expect(shop.heard).toBe("“Sharma ji ki Swift mein pehle kya hua tha?”");
    const web = look("history-shop", "web");
    expect(web.note).toBeNull();
    expect(web.visits).toHaveLength(2);
    const solo = look("history-solo");
    expect(solo.note).toBeNull();
    expect(solo.job).toBeNull();
    expect(solo.visits.map((v) => [v.date, v.work, v.amount])).toEqual([
      ["Oct 14", "pankhe ka regulator badla", "₹250"],
      ["Aug 22", "switchboard theek kiya", "₹350"],
    ]);
    const cost = clone("history-solo");
    cost.card.list[0].amount_kind = "cost";
    expect(look("history-solo", "phone", "en", { response: cost }).visits).toHaveLength(1);
  });

  it("lists the rows", () => {
    const matches = look("matches");
    expect(matches.rows.map((row) => row.title)).toEqual([
      "140 Sharma ji · WagonR",
      "141 Sharma ji · Swift",
    ]);
    expect(matches.rows.map((row) => row.subtitle)).toEqual([
      "AC thanda nahi kar raha",
      "Brake se awaaz aa rahi hai",
    ]);
    expect(look("matches", "phone", "hi").rows[0].subtitle).toBe("AC ठंडा नहीं कर रहा");
    expect(matches.rows[0]).toMatchObject({ kind: "open", jobId: 140 });
    expect(look("count-parts").rows.map((row) => row.subtitle)).toEqual([
      "Chain set",
      "Battery",
      "Clutch wire",
    ]);
    expect(look("count-late").rows.map((row) => row.subtitle)).toEqual([
      "Deepak · due Nov 26",
      "Raju · due Nov 27",
    ]);
    expect(look("count-late", "phone", "hi").rows[0].subtitle).toBe("Deepak · 26 नवं तक");

    const which = look("which_job");
    expect(which.rows.map((row) => row.subtitle)).toEqual([
      "Raju · 2 min ago",
      "Raju · 40 min ago",
      "Deepak · 1 hr ago",
    ]);
    expect(look("which_job", "phone", "hi").rows[0].subtitle).toBe("Raju · 2 मिनट पहले");
    const web = look("which_job", "web");
    expect(web.rows.map((row) => row.subtitle)).toEqual([
      "you, 2 min ago",
      "you, 40 min ago",
      "Deepak, 1 hr ago",
    ]);
    expect(look("which_job", "web", "hi").rows[0].subtitle).toBe("आप, 2 मिनट पहले");
    expect(which.rows[0]).toMatchObject({ kind: "choose", jobId: 141 });
    expect(which.rows[0].choice).toBe(FIXTURES.which_job.response.card.choices[0]);

    const bare = clone("which_job");
    bare.card.choices = [
      { title: "New job", title_t: { hi: "नया job", en: "New job" }, subtitle: "", text: "x" },
    ];
    for (const [lang, title] of [
      ["en", "New job"],
      ["hi", "नया job"],
    ]) {
      const row = look("which_job", "phone", lang, { response: bare }).rows[0];
      expect([row.title, row.subtitle]).toEqual([title, ""]);
    }

    const pending = look("pending_answer");
    expect(pending.rows.map((row) => row.title)).toEqual(["Khanna ji", "Mehra ji"]);
    expect(pending.rows.map((row) => row.subtitle)).toEqual(["₹650 · Nov 27", "₹800 · Nov 25"]);
  });

  it("tells which count it is", () => {
    const row = (fields) => ({ job: { overdue: false, status: "in_progress", ...fields } });
    expect(countKind([row({ overdue: true }), row({ overdue: true })], null)).toBe("late");
    expect(
      countKind([row({ status: "waiting_parts" }), row({ status: "waiting_parts" })], null),
    ).toBe("parts");
    const both = [
      row({ overdue: true, status: "waiting_parts" }),
      row({ overdue: true, status: "waiting_parts" }),
    ];
    expect(countKind(both, { en: "2 jobs are late." })).toBe("late");
    expect(countKind(both, { en: "2 jobs are waiting for parts." })).toBe("parts");
    expect(countKind([row({ status: "completed" }), row({ status: "completed" })], null)).toBe(
      "awaiting",
    );
    expect(countKind([row({ overdue: true }), row({})], null)).toBe("open");
    expect(countKind([], null)).toBe("open");
  });

  it("an undo that brings a removed job back is titled Restored, in every language", () => {
    // What the server's undo sends when a removed job comes back: the done card of any undo, and this sentence.
    const back = clone("removed");
    back.reply = { hi: "जॉब वापस आ गया।", en: "The job is back." };
    const restored = (lang, platform = "phone") =>
      look("removed", platform, lang, { response: back });
    expect(replyId({ response: back, team: true })).toBe("restored");
    const en = restored("en");
    expect([en.title, en.tone, en.icon, en.line]).toEqual([
      "Restored",
      "success",
      "undo-2",
      "The job is back.",
    ]);
    expect(ids(en)).toEqual(["ok"]);
    expect(restored("en", "web").title).toBe("Restored");
    expect(restored("hi").title).toBe("वापस ला दिया");
    for (const lang of ["kn", "bn", "ta"]) {
      expect(restored(lang).title, lang).toBe(translate(lang, "reply.title.restored"));
      expect(restored(lang).title, lang).not.toBe("Restored");
      expect(restored(lang).title, lang).not.toBe(look("removed", "phone", lang).title);
    }
    // An undo that removed something keeps its title.
    expect(look("removed").title).toBe("Removed");
    expect(look("removed", "phone", "hi").title).toBe("हटा दिया");
  });

  it("works without a receipt", () => {
    const without = (name, more = {}) => {
      const response = clone(name);
      delete response.receipt;
      const f = FIXTURES[name];
      return replyId({ response, localError: null, team: f.team, ...more });
    };
    expect(without("no_amount")).toBe("no_amount");
    expect(without("two_amounts")).toBe("two_amounts");
    expect(without("saved-shop")).toBe("saved");
    expect(without("removed")).toBe("removed");
    expect(without("confirmed")).toBe("confirmed");
    expect(without("nothing_to_undo")).toBe("nothing_to_undo");
    expect(without("cant_undo")).toBe("nothing_to_undo");
    expect(without("manager_only")).toBe("not_understood");
    expect(without("job_closed")).toBe("not_understood");
    expect(without("not_understood")).toBe("not_understood");
    expect(without("not_yet")).toBe("not_understood");
    expect(without("not_yet-answer")).toBe("not_yet");
    expect(without("matches")).toBe("matches");
    expect(without("which_job")).toBe("which_job");
  });

  it("reads a server error as a network or no-sound reply", () => {
    const retry = {
      ...clone("not_understood"),
      reply: { hi: "सर्वर busy है", en: "Server is busy" },
      card: { kind: "error", retry: true, doubt: false },
    };
    delete retry.receipt;
    const net = look("not_understood", "phone", "en", { response: retry });
    expect(net.id).toBe("network");
    expect(net.line).toBe("Server is busy");
    expect(ids(net)).toEqual(["type", "retry"]);

    const silent = clone("not_understood");
    silent.receipt.reason = { code: "no_audio" };
    const heard = look("not_understood", "phone", "en", { response: silent });
    expect(heard.id).toBe("not_heard");
    expect(heard.line).toBe(silent.reply.en);
  });
});

describe("surfaceKind", () => {
  const saved = { card: { kind: "saved" } };
  it("names the surface", () => {
    expect(surfaceKind({ phase: "permission" })).toBe("permission");
    expect(surfaceKind({ phase: "listening" })).toBe("listening");
    expect(surfaceKind({ phase: "thinking" })).toBe("thinking");
    expect(surfaceKind({ phase: "reply", localError: "network" })).toBe("message");
    expect(surfaceKind({ phase: "reply", response: saved })).toBe("saved");
    expect(surfaceKind({ phase: "reply", response: { card: { kind: "answer" } } })).toBe("answer");
    expect(surfaceKind({ phase: "reply", response: { card: { kind: "question" } } })).toBe(
      "question",
    );
    expect(surfaceKind({ phase: "reply", response: { card: { kind: "done" } } })).toBe("message");
    expect(surfaceKind({ phase: "reply", response: { card: { kind: "error" } } })).toBe("message");
    expect(surfaceKind({ phase: "reply", response: { card: null } })).toBe("message");
    expect(surfaceKind({ phase: "reply", localError: "mic_blocked", response: null })).toBeNull();
    expect(surfaceKind({ phase: "idle" })).toBeNull();
  });
});

describe("closeSurface", () => {
  const spies = () => ({ stopListening: vi.fn(), dismiss: vi.fn(), cancel: vi.fn() });
  it("throws the turn away while listening: it never sends", () => {
    const voice = { ...spies(), phase: "listening" };
    closeSurface(voice);
    expect(voice.cancel).toHaveBeenCalled();
    expect(voice.stopListening).not.toHaveBeenCalled();
    expect(voice.dismiss).not.toHaveBeenCalled();
  });
  it("waits while thinking", () => {
    const voice = { ...spies(), phase: "thinking" };
    closeSurface(voice);
    expect(voice.stopListening).not.toHaveBeenCalled();
    expect(voice.dismiss).not.toHaveBeenCalled();
  });
  it("dismisses a reply and the mic explainer", () => {
    for (const voice of [
      { ...spies(), phase: "reply", response: { card: { kind: "saved" } } },
      { ...spies(), phase: "permission" },
    ]) {
      closeSurface(voice);
      expect(voice.dismiss).toHaveBeenCalled();
    }
  });
  it("does nothing at rest", () => {
    const voice = { ...spies(), phase: "idle" };
    closeSurface(voice);
    expect(voice.stopListening).not.toHaveBeenCalled();
    expect(voice.dismiss).not.toHaveBeenCalled();
  });
});

describe("runReplyAction and runReplyRow", () => {
  const setup = () => {
    const order = [];
    const voice = {};
    for (const name of ["undo", "dismiss", "choose", "openTyping", "startListening", "retry"]) {
      voice[name] = vi.fn(() => order.push(name));
    }
    const navigate = vi.fn();
    const focusComposer = vi.fn(() => order.push("focusComposer"));
    return { voice, navigate, focusComposer, order };
  };
  const shown = look("history-shop", "web");

  it("does what each button says", () => {
    const { voice, navigate, order } = setup();
    const ctx = { voice, look: shown, navigate };
    runReplyAction("undo", ctx);
    runReplyAction("ok", ctx);
    runReplyAction("no", ctx);
    runReplyAction("retry", ctx);
    expect(order).toEqual(["undo", "dismiss", "dismiss", "retry"]);
    runReplyAction("open_job", ctx);
    expect(navigate).toHaveBeenCalledWith("/jobs/141");
    runReplyAction("open_ask", ctx);
    expect(navigate).toHaveBeenCalledWith("/ask");
  });

  it("yes sends the choice", () => {
    const { voice, navigate } = setup();
    const question = look("new_job_q");
    runReplyAction("yes", { voice, look: question, navigate });
    expect(voice.choose).toHaveBeenCalledWith(question.choice);
  });

  it("type focuses the box on the web and opens the text dock on the phone", () => {
    const web = setup();
    runReplyAction("type", {
      voice: web.voice,
      look: shown,
      navigate: web.navigate,
      focusComposer: web.focusComposer,
    });
    expect(web.order).toEqual(["dismiss", "focusComposer"]);
    expect(web.voice.openTyping).not.toHaveBeenCalled();
    const phone = setup();
    runReplyAction("type", { voice: phone.voice, look: shown, navigate: phone.navigate });
    expect(phone.order).toEqual(["dismiss", "openTyping"]);
  });

  it("speak dismisses then listens", () => {
    const { voice, navigate, order } = setup();
    runReplyAction("speak", { voice, look: shown, navigate });
    expect(order).toEqual(["dismiss", "startListening"]);
  });

  it("a row opens a job or answers with its choice", () => {
    const open = setup();
    runReplyRow(
      { kind: "open", jobId: 140, choice: null },
      { voice: open.voice, navigate: open.navigate },
    );
    expect(open.voice.dismiss).toHaveBeenCalled();
    expect(open.navigate).toHaveBeenCalledWith("/jobs/140");
    const pick = setup();
    const choice = { job_id: 141 };
    runReplyRow(
      { kind: "choose", jobId: 141, choice },
      { voice: pick.voice, navigate: pick.navigate },
    );
    expect(pick.voice.choose).toHaveBeenCalledWith(choice);
    expect(pick.voice.dismiss).not.toHaveBeenCalled();
    expect(pick.navigate).not.toHaveBeenCalled();
  });
});

// ---- The gap screens ----
const gap = (name, more = {}, platform = "phone", lang = "en") => {
  const f = GAP_FIXTURES[name];
  return replyLook({
    response: f.response,
    localError: f.localError,
    waitMinutes: f.waitMinutes,
    waitSeconds: f.waitSeconds,
    ending: f.ending,
    speechLang: f.speechLang,
    lang,
    team: f.team,
    platform,
    meName: f.meName,
    now: FIXTURE_NOW,
    ...more,
  });
};

describe("replyLook: the gap cards", () => {
  // name -> [id, title, the card's text, button ids]
  const CARDS = {
    "held-cancelled": ["cancelled", "Cancelled", "Cancelled. Nothing saved.", ["ok"]],
    "held-gave_up": [
      "gave_up",
      "Could not save",
      "Could not save, please say it again.",
      ["type", "speak"],
    ],
    "held-drifted": [
      "drifted",
      "Not saved",
      "The job changed meanwhile. Nothing saved. Say it again.",
      ["speak"],
    ],
    nothing_saved: [
      "nothing_saved",
      "Nothing saved",
      "Nothing to save. Say whose job, what was done, and how much.",
      ["ok"],
    ],
    edit_locked: [
      "job_closed",
      "Job closed",
      "This job is closed. Only Meena can change it now. A payment can still be noted.",
      ["ok"],
    ],
    not_allowed: [
      "not_allowed",
      "Not allowed",
      "Only the manager can change a phone number. Tell Meena.",
      ["ok"],
    ],
    hisaab_not_yours: [
      "manager_only",
      "Manager only",
      "Accounts are the manager’s. Ask “mera aaj ka kaam” for your own work.",
      ["ok"],
    ],
    speech_down: ["speech_down", "Could not hear", "Could not hear, type instead.", ["type"]],
    "slow_down-seconds": ["slow_down", "Wait", "Too fast, try again in 12 s.", ["retry"]],
    repeat_payment: [
      "repeat_payment",
      "Already saved",
      "Same payment already saved: Sharma ji, ₹1,500 received at 12:20.",
      ["add_again", "ok"],
    ],
    discount: ["discount", "Discount", "Reddy ji, i20: ₹200 off.", ["undo", "ok"]],
    edit_place: [
      "edit_field",
      "Place changed",
      "Sharma ji: place Sector 12 to Sector 14.",
      ["undo", "ok"],
    ],
    schedule: [
      "schedule",
      "Scheduled",
      "Patel ji, Innova: due Tuesday, given to Deepak.",
      ["undo", "ok"],
    ],
    decide: [
      "decided",
      "Approved by voice",
      "137 Fernandes, Pulsar: clutch wire, ₹350. Approved by voice.",
      ["undo", "ok"],
    ],
    remove_job: [
      "job_removed",
      "Job removed",
      "Gupta ji: tubelight lagayi, ₹400 removed. Undo brings it back.",
      ["undo", "ok"],
    ],
    other_one: [
      "moved",
      "Moved",
      "Moved to the other job: 140 Sharma ji · WagonR.",
      ["undo", "ok"],
    ],
    ask_status: [
      "status_answer",
      "WagonR · 140",
      "In progress with Salim. Latest: gas refill karni hai. Due today.",
      ["open_job", "ok"],
    ],
    ask_mine: [
      "mine_answer",
      "Your work today",
      "2 done today, 1 in progress: 136 Patel ji · Innova.",
      ["ok"],
    ],
    payment_noted: ["payment_noted", "Payment noted", null, ["undo", "ok"]],
    advance: [
      "advance",
      "Advance saved",
      "₹300 advance received. Say the bill when it is ready.",
      ["undo", "ok"],
    ],
    amount_unusual: [
      "saved",
      "Saved",
      "Gupta ji: tubelight lagayi, ₹4,000 received. Saved.",
      ["undo", "ok"],
    ],
    insight: ["insight", "October", null, ["open_hisaab", "ok"]],
    "held-no_answer": ["saved", "Saved", null, ["undo", "ok"]],
  };

  it.each(Object.entries(CARDS))("%s", (name, [id, title, line, buttons]) => {
    const l = gap(name);
    expect(l.id).toBe(id);
    expect(l.title).toBe(title);
    if (line) expect(l.line).toBe(line);
    expect(ids(l)).toEqual(buttons);
  });

  it("draws every gap fixture in both languages and both platforms without a missing word", () => {
    for (const name of Object.keys(GAP_FIXTURES)) {
      for (const lang of ["en", "hi"]) {
        for (const platform of ["phone", "web"]) {
          const l = gap(name, {}, platform, lang);
          expect(l, name).not.toBeNull();
          expect(`${l.title}${l.line}`, name).not.toMatch(/\b(reply|voice|gap)\.[a-z_]+/);
          for (const action of l.actions) expect(action.label, name).not.toMatch(/^(reply|gap)\./);
        }
      }
    }
  });

  it("shows the server's reason, not the app's words, on every refusal", () => {
    expect(gap("edit_locked").line).toBe(
      "This job is closed. Only Meena can change it now. A payment can still be noted.",
    );
    // A refusal the server words in Hindi is shown in Hindi.
    expect(gap("not_allowed", {}, "phone", "hi").line).toBe(
      "फ़ोन नंबर सिर्फ़ manager बदल सकते हैं। Meena से कहिए।",
    );
  });

  it("gives before to after for a correction, a place and a schedule", () => {
    expect(gap("receipt_correction").changes).toEqual([
      expect.objectContaining({ label: "Amount", before: "₹2,400", after: "₹3,000" }),
      expect.objectContaining({ label: "Still due", before: "₹2,400", after: "₹3,000" }),
    ]);
    expect(gap("receipt_correction").changesTitle).toBe("What changed");
    expect(gap("edit_place").changes[0]).toMatchObject({ before: "Sector 12", after: "Sector 14" });
    expect(gap("schedule").changes).toEqual([
      expect.objectContaining({ label: "Due", before: "Mon", after: "Tue" }),
      expect.objectContaining({ label: "With", before: "Raju", after: "Deepak" }),
    ]);
    expect(gap("discount").changes[0]).toMatchObject({ before: "₹3,000", after: "₹2,800" });
  });

  it("keeps the unusual-amount warning as a quiet note and gives the next chips", () => {
    expect(gap("amount_unusual").quietNote).toBe(
      "₹4,000 is far from your usual for this kind of work.",
    );
    const l = gap("receipt_correction");
    expect(l.nextChips.map((chip) => [chip.action, chip.label, chip.text])).toEqual([
      ["say", "Send bill", "bill bhejo"],
      ["say", "Remind", "yaad dilao"],
      ["say", "Mark received", "paisa mil gaya"],
    ]);
    expect(gap("nothing_saved").quietNote).toBeNull();
  });

  it("sends a chip as a typed sentence, a choice as a choice", () => {
    const voice = { submitText: vi.fn(), choose: vi.fn(), dismiss: vi.fn() };
    const navigate = vi.fn();
    runNextChip({ action: "say", text: "bill bhejo" }, { voice, navigate });
    expect(voice.submitText).toHaveBeenCalledWith("bill bhejo");
    runNextChip({ action: "choose", text: "141", jobId: 141, create: false }, { voice, navigate });
    expect(voice.choose).toHaveBeenCalledWith({ text: "141", job_id: 141, create: false });
    runNextChip({ action: "open_job", jobId: 141 }, { voice, navigate });
    expect(navigate).toHaveBeenCalledWith("/jobs/141");
  });

  it("repeat-payment: Add again sends the sentence with phir se", () => {
    const l = gap("repeat_payment");
    expect(l.again).toEqual({ text: "Sharma ji 1500 mile phir se" });
    const voice = { submitText: vi.fn() };
    runReplyAction("add_again", { voice, look: l, navigate: vi.fn() });
    expect(voice.submitText).toHaveBeenCalledWith("Sharma ji 1500 mile phir se");
  });

  it("underlines what was heard, with no English-only note for a Kannada speaker", () => {
    const l = gap("lang_heard");
    expect(l.heardSpans.text).toContain("ಶರ್ಮಾ");
    expect(l.heardSpans.spans.map((span) => span.kind)).toEqual(["name", "money"]);
    expect(l.heardLabel).toBe("Heard");
    expect(l.replyNote).toBeNull();
    expect(gap("heard_spans").heardLabel).toBe("Heard");
    expect(gap("heard_spans").replyNote).toBeNull();
  });

  it("lists the bill's lines and money rows of a part-paid save", () => {
    const l = gap("heard_spans");
    expect(l.itemRows.map((row) => [row.label, row.value])).toEqual([
      ["Wiring", "₹800"],
      ["Switch", "₹200"],
    ]);
    expect(l.moneyRows.map((row) => [row.label, row.value])).toEqual([
      ["Total", "₹1,000"],
      ["Received", "₹600"],
      ["Still due", "₹400"],
    ]);
    expect(l.payBadge.label).toBe("Part paid");
  });

  it("subtitles a payment's job choices with what each owes", () => {
    const l = gap("which_job-payment");
    expect(l.id).toBe("which_job");
    expect(l.rows.map((row) => [row.title, row.subtitle])).toEqual([
      ["140 Sharma ji · WagonR", "₹2,000 due"],
      ["141 Sharma ji · Swift", "₹1,500 due"],
    ]);
  });

  it("says a saved-after-no-answer line first", () => {
    expect(gap("held-no_answer").line).toBe(
      "Saved after you did not answer. Sharma ji, Swift: naye brake pad laga diye, ₹1,500, complete. Saved.",
    );
    expect(gap("held-no_answer").lateSave).toBe(true);
  });

  it("an insight reply is its title, line and range", () => {
    const l = gap("insight");
    expect(l.insight.range).toBe("Oct 1 – 31 · same numbers as Insights");
    expect(l.line).toContain("₹16,900 earned from 26 jobs");
  });

  it("the read-back card: title, ring, hint, line and the two buttons", () => {
    const held = {
      id: "held-1",
      line: HELD_RESPONSE.held.line,
      response: HELD_RESPONSE,
      secondsLeft: 4,
      fraction: 0.8,
      status: "waiting",
    };
    const l = heldLook({ held, lang: "en", speechLang: "hi" });
    expect(l.title).toBe("Saving in 4 s");
    expect(l.hint).toBe("Say “haan” to save now, “nahi” to cancel");
    expect(l.line).toBe("Sharma ji, Swift: naye brake pad laga diye, ₹1,500, complete.");
    expect(l.actions.map((a) => [a.id, a.label])).toEqual([
      ["cancel_held", "Cancel"],
      ["save_held", "Save now"],
    ]);
    expect(l.heardSpans.spans).toHaveLength(2);
    expect(heldLook({ held: { ...held, status: "saving" }, lang: "en" }).busy).toBe(true);
  });

  it("surfaceKind: a read-back is its own surface; an ending with no answer is a message", () => {
    expect(surfaceKind({ phase: "held" })).toBe("held");
    expect(surfaceKind({ phase: "reply", response: null, ending: "cancelled" })).toBe("message");
    expect(surfaceKind({ phase: "reply", response: null, ending: null })).toBeNull();
    const voice = { phase: "held", dismiss: vi.fn(), stopListening: vi.fn() };
    closeSurface(voice);
    expect(voice.dismiss).not.toHaveBeenCalled();
  });
});

describe("money check card", () => {
  const asMoney = () => {
    const f = FIXTURES.duplicate;
    const card = { ...f.response.card, about: "money" };
    return replyLook({
      response: { ...f.response, card },
      lang: "en",
      team: f.team,
      platform: "phone",
      now: FIXTURE_NOW,
    });
  };
  it("a one-choice money question is titled Check the amounts, never Already open", () => {
    const l = asMoney();
    expect(l.title).toBe("Check the amounts");
    expect(l.title).not.toBe("Already open");
    expect(ids(l)).toEqual(["no", "yes"]);
  });
  it("the check line is the card's text, nothing is saved yet, in every language", () => {
    const f = FIXTURES.duplicate;
    const title_t = {
      en: "Parts ₹300 but bill ₹1,00,000: is that right?",
      hi: "पुर्ज़े ₹300 पर बिल ₹1,00,000: क्या यह सही है?",
      kn: "ಕನ್",
      bn: "বাংলা",
      ta: "தமிழ்",
    };
    for (const lang of ["en", "hi", "kn", "bn", "ta"]) {
      const card = {
        ...f.response.card,
        about: "money",
        choices: [{ ...f.response.card.choices[0], title_t }],
      };
      const l = replyLook({
        response: { ...f.response, card },
        lang,
        team: f.team,
        platform: "phone",
        now: FIXTURE_NOW,
      });
      expect(l.line).toBe(title_t[lang]);
      expect(l.note).toBe(translate(lang, "sense.note"));
      expect(l.note).not.toBe("sense.note");
      expect(l.title).not.toBe("Already open");
    }
  });
  it("a real duplicate-job question still says Already open", () => {
    expect(look("duplicate").title).toBe("Already open");
  });
});
