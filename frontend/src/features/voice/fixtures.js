// One answer of the voice loop per reply the app can show, with the canvas's own sample data, in
// the shapes the screens read (after normalizeSay). Used by the DEV previews (?voice=<name>), the
// DEV galleries and the tests. No screen imports this file.
const L = (hi, en) => ({ hi, en });
const MODE = { speech: "none", nlu: "rules", limited: false };

/** "Now" of the drawings: Sat 28 Nov 2026, 12:00 in India. */
export const FIXTURE_NOW = /* @__PURE__ */ new Date("2026-11-28T06:30:00Z");

/** A JobSummary. The `_hi` twins repeat the Latin names, as the API does when it has no other form. */
const job = (fields) => ({
  id: 0,
  number: 0,
  customer_id: null,
  customer: null,
  vehicle: null,
  plate_last4: null,
  status: "new",
  total: 0,
  payment: null,
  paid: 0,
  advance: 0,
  due_amount: 0,
  visit_time: null,
  due: null,
  is_repeat: false,
  assignee: null,
  overdue: false,
  confirmed: false,
  confirmed_by: null,
  confirmed_by_hi: null,
  confirmed_at: null,
  completed_at: null,
  at: "2026-11-28T06:28:00Z",
  work: null,
  ...fields,
  customer_hi: fields.customer ?? null,
  vehicle_hi: fields.vehicle ?? null,
  assignee_hi: fields.assignee ?? null,
});

const j141 = job({
  id: 141,
  number: 141,
  customer: "Sharma ji",
  vehicle: "Swift",
  plate_last4: "1234",
  status: "in_progress",
  due: "2026-11-29",
  assignee: "Raju",
  at: "2026-11-28T06:28:00Z",
  work: L("Brake से आवाज़ आ रही है", "Brake se awaaz aa rahi hai"),
});
const j140 = job({
  id: 140,
  number: 140,
  customer: "Sharma ji",
  vehicle: "WagonR",
  status: "in_progress",
  due: "2026-11-28",
  assignee: "Salim",
  at: "2026-11-28T04:30:00Z",
  work: L("AC ठंडा नहीं कर रहा", "AC thanda nahi kar raha"),
});
const j139 = job({
  id: 139,
  number: 139,
  customer: "Khan sahab",
  vehicle: "Splendor",
  status: "waiting_parts",
  due: "2026-11-26",
  overdue: true,
  assignee: "Deepak",
  at: "2026-11-28T05:30:00Z",
  work: L("Chain set", "Chain set"),
});
const j138 = job({
  id: 138,
  number: 138,
  customer: "Iyer ji",
  vehicle: "Activa",
  status: "waiting_parts",
  due: "2026-11-30",
  assignee: "Salim",
  at: "2026-11-27T10:00:00Z",
  work: L("Battery", "Battery"),
});
const j137 = job({
  id: 137,
  number: 137,
  customer: "Fernandes",
  vehicle: "Pulsar",
  status: "waiting_parts",
  due: "2026-11-30",
  assignee: "Deepak",
  at: "2026-11-27T09:00:00Z",
  work: L("Clutch wire", "Clutch wire"),
});
const j136 = job({
  id: 136,
  number: 136,
  customer: "Patel ji",
  vehicle: "Innova",
  status: "in_progress",
  due: "2026-11-27",
  overdue: true,
  assignee: "Raju",
  at: "2026-11-28T05:50:00Z",
  work: L("Service चल रही है", "Service chal rahi hai"),
});
const j142 = job({
  id: 142,
  number: 142,
  customer: "Verma ji",
  vehicle: "Activa",
  status: "new",
  due: "2026-11-29",
  assignee: "Raju",
  at: "2026-11-28T06:29:00Z",
  work: L("self start नहीं हो रहा", "self start nahi ho raha"),
});
// Imran's finished job. `place` is on the drawing; the live JobSummary does not carry it.
const s82 = job({
  id: 82,
  number: 82,
  customer: "Sharma ji",
  place: "Sector 12",
  place_hi: "Sector 12",
  status: "completed",
  total: 450,
  payment: "received",
  assignee: "Imran",
  at: "2026-11-28T06:10:00Z",
  completed_at: "2026-11-28T06:10:00Z",
  work: L("नया MCB लगाया", "naya MCB lagaya"),
});

const receipt = (status, more = {}) => ({
  status,
  ok: status === "failed" ? false : status === "needs_input" ? null : true,
  saved: status === "saved",
  reason: null,
  warnings: [],
  next: [],
  job: null,
  ...more,
});

const respond = (intent, reply, card, more = {}) => ({
  mode: MODE,
  transcript: null,
  intent,
  reply,
  card,
  ms: { stt: 0, nlu: 4, total: 4 },
  ...more,
});

const change = (field, value) => ({ field, value });

/** A saved card on job 141 unless told otherwise, with its receipt. */
const saved = (intent, reply, fields = {}, warnings = []) =>
  respond(
    intent,
    reply,
    {
      kind: "saved",
      title: L("Save हो गया", "Saved"),
      is_new: false,
      job: j141,
      line: null,
      note: null,
      amount: null,
      amount_kind: null,
      payment: null,
      status: null,
      old_amount: null,
      changes: [],
      can_undo: true,
      ...fields,
    },
    { receipt: receipt("saved", { warnings: warnings.map((code) => ({ code })) }) },
  );

/** An error card with its reason code. */
const failed = (code, reply, more = {}) =>
  respond(
    more.intent ?? "update_job",
    reply,
    { kind: "error", retry: false, doubt: more.doubt === true },
    { receipt: receipt("failed", { reason: { code } }) },
  );

const about = (fields) => ({
  customer: null,
  customer_hi: null,
  vehicle: null,
  vehicle_hi: null,
  place: null,
  place_hi: null,
  count: 0,
  total: null,
  ...fields,
});

const jobRow = (item) => ({
  title: "",
  subtitle: "",
  amount: null,
  payment: null,
  job_id: item.id,
  job: item,
});

const fixture = (response, more = {}) => ({
  response,
  localError: null,
  waitMinutes: null,
  heard: null,
  team: true,
  keptRecording: false,
  speaking: false,
  meName: "Raju",
  ...more,
});

const FINDING = L("आगे के brake pad घिस गए हैं", "aage ke brake pad ghis gaye hain");
const NEED = L("नए लगाने पड़ेंगे", "naye lagane padenge");
const ESTIMATE_REPLY = L(
  "Sharma ji, Swift: आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, खर्चा 1500 रुपये। Save हो गया।",
  "Sharma ji, Swift: aage ke brake pad ghis gaye hain, naye lagane padenge, estimate ₹1,500. Saved.",
);
const SOLO_REPLY = L(
  "Sharma ji: नया MCB लगाया, 450 रुपये मिले। Save हो गया।",
  "Sharma ji: naya MCB lagaya, ₹450 received. Saved.",
);
const MCB = L("नया MCB लगाया", "naya MCB lagaya");
const soloSaved = (changes) =>
  saved("update_job", SOLO_REPLY, {
    job: s82,
    line: MCB,
    amount: 450,
    amount_kind: "charged",
    payment: "received",
    status: "completed",
    changes,
  });

/** @type {Record<string, ReturnType<typeof fixture>>} */
export const FIXTURES = {
  // ---- Held by the app itself (no answer came) ----
  network: fixture(null, { localError: "network", keptRecording: true }),
  "network-typed": fixture(null, {
    localError: "network",
    heard: "Sharma ji ke yahan switch badla 300 liye",
  }),
  not_heard: fixture(null, { localError: "not_heard" }),
  slow_down: fixture(null, { localError: "slow_down" }),
  "slow_down-minutes": fixture(null, { localError: "slow_down", waitMinutes: 3 }),
  too_large: fixture(null, { localError: "too_large" }),
  not_saved: fixture(null, { localError: "not_saved" }),

  // ---- Saved ----
  new_job: fixture(
    respond(
      "new_job",
      L("Verma ji का नया job बन गया, नंबर 142।", "Verma ji’s new job is made, number 142."),
      {
        kind: "saved",
        title: L("नया job बन गया", "New job created"),
        is_new: true,
        job: j142,
        line: L("self start नहीं हो रहा", "self start nahi ho raha"),
        note: null,
        amount: null,
        amount_kind: null,
        payment: null,
        status: "new",
        old_amount: null,
        changes: [change("status", "new"), change("assignee", "Raju"), change("due", "2026-11-29")],
        can_undo: true,
      },
      {
        transcript: L(
          "नया job, Verma ji की Activa, self start नहीं हो रहा, Raju को दो, कल तक देनी है।",
          "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai.",
        ),
        receipt: receipt("saved"),
      },
    ),
  ),
  no_amount: fixture(
    saved(
      "update_job",
      L(
        "Save हो गया। Amount समझ नहीं आया, दोबारा बोलिए।",
        "Saved. Amount not clear, please say it again.",
      ),
      {
        line: L("नए brake pad लगा दिए", "naye brake pad laga diye"),
        note: L("Amount समझ नहीं आया, दोबारा बोलिए।", "Amount not clear, please say it again."),
        status: "in_progress",
        changes: [change("work_done", L("नए brake pad लगा दिए", "naye brake pad laga diye"))],
      },
      ["amount_unclear"],
    ),
  ),
  two_amounts: fixture(
    saved(
      "update_job",
      L("दो amount सुने, 500 रखा।", "Heard two amounts, kept ₹500."),
      {
        note: L("दो amount सुने, 500 रखा।", "Heard two amounts, kept ₹500."),
        amount: 500,
        amount_kind: "charged",
        changes: [change("amount", 500), change("amount_kind", "charged")],
      },
      ["two_amounts"],
    ),
  ),
  correction: fixture(
    saved(
      "correct",
      L(
        "Sharma ji, Swift: amount 1500 से 1200 कर दिया।",
        "Sharma ji, Swift: amount changed from ₹1,500 to ₹1,200.",
      ),
      {
        amount: 1200,
        amount_kind: "charged",
        old_amount: 1500,
        changes: [change("amount", 1200)],
      },
    ),
  ),
  "saved-shop": fixture(
    saved("update_job", ESTIMATE_REPLY, {
      line: L(
        "आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे",
        "aage ke brake pad ghis gaye hain, naye lagane padenge",
      ),
      amount: 1500,
      amount_kind: "estimate",
      status: "in_progress",
      changes: [
        change("diagnosis", FINDING),
        change("needs", NEED),
        change("amount", 1500),
        change("amount_kind", "estimate"),
        change("status", "in_progress"),
      ],
    }),
    { speaking: true },
  ),
  "saved-shop-done": fixture(
    saved(
      "update_job",
      L(
        "Sharma ji, Swift: नए brake pad लगा दिए, 1500 रुपये, complete। Save हो गया।",
        "Sharma ji, Swift: naye brake pad laga diye, ₹1,500, complete. Saved.",
      ),
      {
        job: { ...j141, status: "completed" },
        line: L("नए brake pad लगा दिए", "naye brake pad laga diye"),
        amount: 1500,
        amount_kind: "charged",
        status: "completed",
        changes: [
          change("work_done", L("नए brake pad लगा दिए", "naye brake pad laga diye")),
          change("amount", 1500),
          change("amount_kind", "charged"),
          change("status", "completed"),
        ],
      },
    ),
  ),
  // The web board draws this save with three rows only (Job, Estimate, Status).
  "saved-shop-s2": fixture(
    saved("update_job", ESTIMATE_REPLY, {
      amount: 1500,
      amount_kind: "estimate",
      status: "in_progress",
      changes: [
        change("amount", 1500),
        change("amount_kind", "estimate"),
        change("status", "in_progress"),
      ],
    }),
  ),
  "saved-solo": fixture(
    soloSaved([
      change("diagnosis", L("MCB बार बार trip हो रहा था", "MCB baar baar trip ho raha tha")),
      change("work_done", MCB),
      change("amount", 450),
      change("amount_kind", "charged"),
      change("payment", "received"),
    ]),
    { team: false, speaking: true, meName: "Imran" },
  ),
  "saved-solo-short": fixture(
    soloSaved([
      change("work_done", MCB),
      change("amount", 450),
      change("amount_kind", "charged"),
      change("payment", "received"),
    ]),
    { team: false, meName: "Imran" },
  ),

  // ---- Answers ----
  "history-solo": fixture(
    respond(
      "ask_history",
      L(
        "2 बार गए थे, पिछली बार पंखे का regulator बदला।",
        "Visited 2 times. Last time: pankhe ka regulator badla.",
      ),
      {
        kind: "answer",
        about: about({ kind: "history", customer: "Sharma ji", place: "Sector 12", count: 2 }),
        list: [
          {
            title: "pankhe ka regulator badla",
            subtitle: "",
            amount: 250,
            payment: "received",
            job_id: 60,
            at: "2026-10-14T06:00:00Z",
            author: "Imran",
            amount_kind: "charged",
            status: "completed",
            text: L("पंखे का regulator बदला", "pankhe ka regulator badla"),
          },
          {
            title: "switchboard theek kiya",
            subtitle: "",
            amount: 350,
            payment: "received",
            job_id: 41,
            at: "2026-08-22T06:00:00Z",
            author: "Imran",
            amount_kind: "charged",
            status: "completed",
            text: L("switchboard ठीक किया", "switchboard theek kiya"),
          },
        ],
      },
      {
        transcript: L("Sharma ji के यहाँ पहले क्या किया था?", "Sharma ji ke yahan pehle kya kiya tha?"),
        receipt: receipt("answered"),
      },
    ),
    { team: false, speaking: true, meName: "Imran" },
  ),
  "history-shop": fixture(
    respond(
      "ask_history",
      L(
        "Raju ने बताया: आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे। Status: काम चालू। पहले 2 बार आई थी।",
        "Raju said: aage ke brake pad ghis gaye hain, naye lagane padenge. Status: in progress. 2 visits before.",
      ),
      {
        kind: "answer",
        about: about({ kind: "history", customer: "Sharma ji", vehicle: "Swift", count: 2 }),
        list: [
          {
            title: "",
            subtitle: "",
            amount: 1500,
            payment: null,
            job_id: 141,
            job: j141,
            at: "2026-11-28T05:12:00Z",
            author: "Raju",
            amount_kind: "estimate",
            status: "in_progress",
            text: L(
              "आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे",
              "aage ke brake pad ghis gaye hain, naye lagane padenge",
            ),
          },
          {
            title: "clutch plate badli",
            subtitle: "",
            amount: 3400,
            payment: "received",
            job_id: 120,
            at: "2026-08-12T06:00:00Z",
            author: "Raju",
            amount_kind: "charged",
            status: "completed",
            text: L("clutch plate बदली", "clutch plate badli"),
          },
          {
            title: "general service",
            subtitle: "",
            amount: 2100,
            payment: "received",
            job_id: 96,
            at: "2026-03-03T06:00:00Z",
            author: "Salim",
            amount_kind: "charged",
            status: "completed",
            text: L("general service", "general service"),
          },
        ],
      },
      {
        transcript: L(
          "Sharma ji की Swift में पहले क्या हुआ था?",
          "Sharma ji ki Swift mein pehle kya hua tha?",
        ),
        receipt: receipt("answered"),
      },
    ),
    { speaking: true, meName: "Salim" },
  ),
  pending_answer: fixture(
    respond(
      "ask_count",
      L("पैसा बाक़ी: 1450 रुपये।", "Money pending: ₹1,450."),
      {
        kind: "answer",
        about: about({ kind: "pending", count: 2, total: 1450 }),
        list: [
          {
            title: "Khanna ji",
            subtitle: "",
            amount: 650,
            payment: "pending",
            job_id: 79,
            at: "2026-11-27T12:00:00Z",
            job: job({
              id: 79,
              number: 79,
              customer: "Khanna ji",
              status: "completed",
              total: 650,
              payment: "pending",
            }),
          },
          {
            title: "Mehra ji",
            subtitle: "",
            amount: 800,
            payment: "pending",
            job_id: 77,
            at: "2026-11-25T10:40:00Z",
            job: job({
              id: 77,
              number: 77,
              customer: "Mehra ji",
              status: "completed",
              total: 800,
              payment: "pending",
            }),
          },
        ],
      },
      {
        transcript: L("किसका पैसा बाक़ी है?", "Kiska paisa baaki hai?"),
        receipt: receipt("answered"),
      },
    ),
    { team: false, meName: "Imran" },
  ),
  matches: fixture(
    respond(
      "update_job",
      L("2 job मिले। Job खोलकर बोलिए।", "2 jobs found. Open the job and speak."),
      {
        kind: "answer",
        about: about({ kind: "matches", count: 2 }),
        title: L("2 job मिले", "2 jobs found"),
        line: L("Job खोलकर बोलिए।", "Open the job and speak."),
        list: [jobRow(j140), jobRow(j141)],
      },
      { receipt: receipt("answered") },
    ),
  ),
  "count-parts": fixture(
    respond(
      "ask_count",
      L("3 job parts के wait में हैं।", "3 jobs are waiting for parts."),
      { kind: "answer", about: null, list: [jobRow(j139), jobRow(j138), jobRow(j137)] },
      {
        transcript: L("कितने job parts के wait में हैं?", "Kitne job parts ke wait mein hain?"),
        receipt: receipt("answered"),
      },
    ),
    { meName: "Meena" },
  ),
  "count-late": fixture(
    respond(
      "ask_count",
      L("2 job late हैं।", "2 jobs are late."),
      { kind: "answer", about: null, list: [jobRow(j139), jobRow(j136)] },
      {
        transcript: L("कितने job late हैं?", "Kitne job late hain?"),
        receipt: receipt("answered"),
      },
    ),
    { meName: "Meena" },
  ),
  answer: fixture(
    respond(
      "ask_today",
      L("7 job खुले, 3 parts के wait में, 2 आज पूरे।", "7 open, 3 waiting for parts, 2 completed today."),
      { kind: "answer", about: null, list: [] },
      {
        transcript: L("आज का हाल बताओ", "Aaj ka haal batao"),
        receipt: receipt("answered"),
      },
    ),
    { meName: "Meena" },
  ),

  // ---- Questions ----
  new_job_q: fixture(
    respond(
      "update_job",
      L("इस नाम का खुला job नहीं मिला। नया job बनाऊँ?", "No open job for Verma ji. Make a new job?"),
      {
        kind: "question",
        form: "yes_no",
        choices: [
          {
            title: "New job",
            title_t: L("नया job", "New job"),
            subtitle: "Verma ji",
            text: "verma ji self start nahi ho raha",
            create: true,
          },
        ],
      },
      { receipt: receipt("needs_input") },
    ),
  ),
  duplicate: fixture(
    respond(
      "new_job",
      L(
        "Sharma ji की Swift का job पहले से खुला है। उसी में जोड़ूँ?",
        "Sharma ji’s Swift already has an open job. Add to it?",
      ),
      {
        kind: "question",
        form: "yes_no",
        choices: [
          {
            title: "141 · Sharma ji · Swift",
            subtitle: "",
            text: "sharma ji swift brake se awaaz",
            job_id: 141,
          },
        ],
      },
      { receipt: receipt("needs_input") },
    ),
  ),
  which_job: fixture(
    respond(
      "update_job",
      L("इस update के लिए job चुनिए।", "Pick the job for this update."),
      {
        kind: "question",
        form: "jobs",
        choices: [j141, j136, j139].map((item) => ({
          title: `${item.number} · ${item.customer} · ${item.vehicle}`,
          subtitle: "",
          text: "brake pad badal diye",
          job_id: item.id,
          job: item,
        })),
      },
      { receipt: receipt("needs_input") },
    ),
  ),

  // ---- Accounts question answered through the chat ----
  ask: fixture(
    respond("ask_hisaab", L("इस महीने ₹14,250 कमाए।", "You earned ₹14,250 this month."), null, {
      transcript: L("इस महीने कितना कमाया?", "Is mahine kitna kamaya?"),
      receipt: receipt("answered", {
        next: [
          {
            action: "open_chat",
            label: L("जवाब देखिए", "See the answer"),
            text: "is mahine kitna kamaya",
          },
        ],
      }),
    }),
    { team: false, meName: "Imran" },
  ),

  // ---- Done ----
  removed: fixture(
    respond(
      "undo",
      L("Sharma ji: update हटा दिया।", "Sharma ji: update removed."),
      { kind: "done", can_undo: false },
      { receipt: receipt("done") },
    ),
  ),
  confirmed: fixture(
    respond(
      "confirm_jobs",
      L("2 job confirm हो गए।", "2 jobs confirmed."),
      { kind: "done", can_undo: true, count: 2 },
      { receipt: receipt("done") },
    ),
    { meName: "Meena" },
  ),
  done: fixture(
    respond(
      "mark_paid",
      L("ठीक है, हो गया।", "Okay, done."),
      { kind: "done", can_undo: false },
      { receipt: receipt("done") },
    ),
  ),

  // ---- Refused or not understood ----
  manager_only: fixture(
    failed("not_allowed", L("ये सिर्फ़ manager कर सकते हैं।", "Only the manager can do this."), {
      intent: "confirm_jobs",
    }),
  ),
  job_closed: fixture(
    failed("job_locked", L("ये job बंद है, manager से कहिए।", "This job is closed. Ask the manager.")),
  ),
  "job_closed-page": fixture(
    failed(
      "job_locked",
      L(
        "ये job बंद है, manager से कहिए। पेमेंट फिर भी लिख सकते हैं।",
        "This job is closed. Ask the manager. You can still note a payment.",
      ),
    ),
  ),
  cant_undo: fixture(
    failed(
      "undo_refused",
      L(
        "Sharma ji के job में बाद में बदलाव हुआ है, नया update बोलिए।",
        "Sharma ji’s job changed after that. Say a new update.",
      ),
      { intent: "undo", doubt: true },
    ),
  ),
  nothing_to_undo: fixture(
    failed("nothing_to_undo", L("हटाने को कुछ नहीं है।", "Nothing to remove."), {
      intent: "undo",
      doubt: true,
    }),
  ),
  not_yet: fixture(
    failed("not_available", L("ये अभी नहीं आता।", "This doesn’t work yet."), {
      intent: "remove_job",
    }),
  ),
  "not_yet-answer": fixture(
    respond("unknown", L("इसका जवाब अभी नहीं है।", "No answer for this yet."), null),
  ),
  not_understood: fixture(
    failed(
      "not_understood",
      L("समझ नहीं आया, दोबारा बोलिए।", "Didn’t understand, please say again."),
      { intent: "unknown" },
    ),
  ),
  "not_understood-doubt": fixture(
    failed("no_open_job", L("इस नाम का खुला job नहीं मिला।", "No open job by that name."), {
      doubt: true,
    }),
  ),
};

// ---- The gap screens (en-gap-states, en-gap-web-states and the voice artboards) ----
// The new answer shape: heard, reply_lang, held, insight, refused and repeatPayment are always there.

/** A SayResponse with the fields the seam always adds. */
const answer = (intent, reply, card, more = {}) =>
  respond(intent, reply, card, {
    heard: null,
    reply_lang: null,
    held: null,
    insight: null,
    refused: null,
    repeatPayment: false,
    ...more,
  });

/** One entry of receipt.changes. */
const ch = (field, label, before, after) => ({
  field,
  label,
  from: before,
  to: after,
  before,
  after,
});
const next = (action, more = {}) => ({ action, label: null, ...more });
const warn = (code, text) => ({ code, text });
const refused = (code, text) => ({ code, text });

/** A failed receipt: nothing saved, the reason in the server's words. */
const refusal = (intent, code, text, more = {}) =>
  answer(
    intent,
    text,
    { kind: "error", retry: false, doubt: more.doubt === true },
    {
      refused: refused(code, text),
      receipt: receipt("failed", { reason: { code, text } }),
      ...more.fields,
    },
  );

const sharmaReadBack = L(
  "Sharma ji, Swift: नए brake pad लगा दिए, 1500 रुपये, complete।",
  "Sharma ji, Swift: naye brake pad laga diye, ₹1,500, complete.",
);
const SHARMA_SAID = "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di";
const spanOf = (text, part, kind, value = null) => ({
  start: text.indexOf(part),
  end: text.indexOf(part) + part.length,
  kind,
  value,
});
const SHARMA_HEARD = {
  text: SHARMA_SAID,
  spans: [
    spanOf(SHARMA_SAID, "Sharma ji ki Swift", "name"),
    spanOf(SHARMA_SAID, "pandrah sau rupaye", "money", 1500),
  ],
};

/** The sentence read back and waiting (en-gap-held, en-gap-web-held): 4 s of 5 s left. */
export const HELD_RESPONSE = answer(
  "update_job",
  sharmaReadBack,
  {
    kind: "saved",
    title: L("Save हो गया", "Saved"),
    is_new: false,
    job: j141,
    line: null,
    note: null,
    amount: 1500,
    amount_kind: "charged",
    payment: null,
    status: "completed",
    old_amount: null,
    changes: [],
    can_undo: false,
  },
  {
    held: { id: "held-1", line: sharmaReadBack, commit_after_ms: 5000 },
    heard: SHARMA_HEARD,
    reply_lang: "hi",
    receipt: receipt("held", {
      next: [next("commit", { held_id: "held-1" }), next("cancel", { held_id: "held-1" })],
    }),
  },
);

const savedReply = L(
  "Sharma ji, Swift: नए brake pad लगा दिए, 1500 रुपये, complete। Save हो गया।",
  "Sharma ji, Swift: naye brake pad laga diye, ₹1,500, complete. Saved.",
);
const savedSharma = (more = {}) =>
  answer(
    "update_job",
    savedReply,
    {
      kind: "saved",
      title: L("Save हो गया", "Saved"),
      is_new: false,
      job: j141,
      line: null,
      note: null,
      amount: 1500,
      amount_kind: "charged",
      payment: null,
      status: "completed",
      old_amount: null,
      changes: [],
      can_undo: true,
    },
    { receipt: receipt("saved"), ...more },
  );

const GUPTA = L(
  "Gupta ji: tubelight लगाई, 4000 रुपये मिले। Save हो गया।",
  "Gupta ji: tubelight lagayi, ₹4,000 received. Saved.",
);
const guptaJob = job({
  id: 90,
  number: 90,
  customer: "Gupta ji",
  status: "completed",
  total: 4000,
  paid: 4000,
  payment: "received",
  assignee: "Imran",
  work: L("tubelight लगाई", "tubelight lagayi"),
});
const MEHTA_REPLY = L(
  "Mehta ji: amount 2400 से 3000 कर दिया। Save हो गया।",
  "Mehta ji: amount ₹2,400 to ₹3,000. Saved.",
);
const mehtaJob = job({
  id: 91,
  number: 91,
  customer: "Mehta ji",
  status: "completed",
  total: 3000,
  payment: "pending",
  assignee: "Imran",
  work: L("geyser का thermostat बदला", "geyser ka thermostat badla"),
});
const correctionSolo = (more = {}) =>
  answer(
    "correct",
    MEHTA_REPLY,
    {
      kind: "saved",
      title: L("Save हो गया", "Saved"),
      is_new: false,
      job: mehtaJob,
      line: null,
      note: null,
      amount: 3000,
      amount_kind: "charged",
      payment: null,
      status: null,
      old_amount: 2400,
      changes: [],
      can_undo: true,
    },
    {
      receipt: receipt("saved", {
        changes: [
          ch("amount", L("रकम", "Amount"), 2400, 3000),
          ch("due_amount", L("बाकी", "Still due"), 2400, 3000),
        ],
        warnings: [
          warn(
            "amount_unusual",
            L(
              "3000 रुपये आपके आम काम से बहुत ज़्यादा हैं।",
              "₹3,000 is far from your usual for this kind of work.",
            ),
          ),
        ],
        next: [
          next("say", { label: L("बिल भेजें", "Send bill"), hint: L("bill bhejo", "bill bhejo") }),
          next("say", { label: L("याद दिलाएँ", "Remind"), hint: L("yaad dilao", "yaad dilao") }),
          next("say", {
            label: L("पैसे मिले", "Mark received"),
            hint: L("paisa mil gaya", "paisa mil gaya"),
          }),
        ],
      }),
      transcript: L(
        "Mehta ji का बिल 3000 था, ग़लती से 2400 लिखा।",
        "Mehta ji ka bill 3000 tha, galti se 2400 likha.",
      ),
      ...more,
    },
  );
const GUPTA_SAID = "Gupta ji ke yahan wiring 800, switch 200, total 1000, 600 mile";
const KANNADA_SAID = "ಶರ್ಮಾ ಜಿ ಅವರ ಸ್ವಿಫ್ಟ್, ಬ್ರೇಕ್ ಪ್ಯಾಡ್ ಬದಲಾಯಿಸಿದೆ, ಐನೂರು ರೂಪಾಯಿ ಬಂತು";
const BENGALI_SAID = "শর্মা জি, দুইশো পঞ্চাশ টাকা বাকি";
const NAMED_PADS = "ಬ್ರೇಕ್ ಪ್ಯಾಡ್ ಬದಲಾಯಿಸಿದೆ";
const solo = { team: false, meName: "Imran" };

/** One fixture per card of the gap artboards; names listed in specs/gap/CORE.md. Not in FIXTURES: the galleries and their tests keep to the earlier set. */
export const GAP_FIXTURES = {
  // 1, 4 · endings of the read-back
  "held-cancelled": fixture(null, { ending: "cancelled" }),
  "held-cancelled-voice": fixture(
    answer(
      "cancel_held",
      L("ठीक है, कुछ save नहीं हुआ।", "Okay, nothing saved."),
      { kind: "done", can_undo: false },
      { receipt: receipt("done") },
    ),
  ),
  "held-gave_up": fixture(null, { ending: "gave_up" }),
  "held-no_answer": fixture(savedSharma(), { ending: "no_answer" }),
  "held-drifted": fixture(
    answer(
      "answer",
      L(
        "बीच में job बदल गया, कुछ save नहीं हुआ। दोबारा बोलिए।",
        "The job changed meanwhile. Nothing saved. Say it again.",
      ),
      { kind: "error", retry: false, doubt: true },
    ),
    { ending: "drifted" },
  ),
  // H · filler: no job, a reason
  nothing_saved: fixture(
    refusal(
      "update_job",
      "name_missing",
      L(
        "कुछ save करने को नहीं है। किसका job, क्या काम हुआ और कितना, बोलिए।",
        "Nothing to save. Say whose job, what was done, and how much.",
      ),
      { doubt: true },
    ),
  ),
  // H · discount by voice
  discount: fixture(
    answer(
      "update_job",
      L("Reddy ji, i20: 200 रुपये की छूट।", "Reddy ji, i20: ₹200 off."),
      {
        kind: "saved",
        title: L("Save हो गया", "Saved"),
        is_new: false,
        job: job({
          id: 92,
          number: 92,
          customer: "Reddy ji",
          vehicle: "i20",
          total: 2800,
          assignee: "Raju",
        }),
        line: null,
        note: null,
        amount: 200,
        amount_kind: "discount",
        payment: null,
        status: null,
        old_amount: null,
        changes: [],
        can_undo: true,
      },
      { receipt: receipt("saved", { changes: [ch("amount", L("कुल", "Total"), 3000, 2800)] }) },
    ),
  ),
  // 17 · edit_field
  edit_place: fixture(
    answer(
      "edit_field",
      L("Sharma ji: जगह Sector 12 से Sector 14।", "Sharma ji: place Sector 12 to Sector 14."),
      {
        kind: "saved",
        title: L("बदल दिया", "Changed"),
        is_new: false,
        job: s82,
        line: null,
        note: null,
        amount: null,
        amount_kind: null,
        payment: null,
        status: null,
        old_amount: null,
        changes: [],
        can_undo: true,
      },
      {
        receipt: receipt("saved", {
          changes: [ch("place", L("जगह", "Place"), "Sector 12", "Sector 14")],
        }),
      },
    ),
    solo,
  ),
  // 16 · ask_status
  ask_status: fixture(
    answer(
      "ask_status",
      L(
        "Salim के पास चल रहा है। आख़िरी: gas refill करनी है। आज देना है।",
        "In progress with Salim. Latest: gas refill karni hai. Due today.",
      ),
      {
        kind: "answer",
        about: null,
        list: [
          { title: "", subtitle: "", amount: null, payment: null, job_id: j140.id, job: j140 },
        ],
        can_undo: false,
      },
      { receipt: receipt("answered", { job: { id: 140, number: 140 } }) },
    ),
  ),
  // 28 · locked job
  edit_locked: fixture(
    refusal(
      "edit_field",
      "job_locked",
      L(
        "ये job बंद है। अब सिर्फ़ Meena बदल सकती हैं। पेमेंट फिर भी लिख सकते हैं।",
        "This job is closed. Only Meena can change it now. A payment can still be noted.",
      ),
    ),
  ),
  // 5 · repeat-payment guard
  repeat_payment: fixture(
    answer(
      "update_job",
      L(
        "वही पेमेंट पहले से save है: Sharma ji, 1500 रुपये, 12:20 पर।",
        "Same payment already saved: Sharma ji, ₹1,500 received at 12:20.",
      ),
      { kind: "error", retry: false, doubt: false },
      {
        repeatPayment: true,
        transcript: L("Sharma ji 1500 mile", "Sharma ji 1500 mile"),
        receipt: receipt("failed", { reason: { code: "failed" } }),
      },
    ),
  ),
  // C · payment on a closed job
  payment_noted: fixture(
    answer(
      "update_job",
      L(
        "Sharma ji, Swift: बंद job 141 पर 1200 रुपये मिले। कुल 1200 ही रहा।",
        "Sharma ji, Swift: ₹1,200 received on closed job 141. Total stays ₹1,200.",
      ),
      {
        kind: "saved",
        title: L("Save हो गया", "Saved"),
        is_new: false,
        job: { ...j141, status: "completed", confirmed: true },
        line: null,
        note: null,
        amount: 1200,
        amount_kind: "payment",
        payment: "received",
        status: null,
        old_amount: null,
        changes: [],
        can_undo: true,
      },
      { receipt: receipt("saved") },
    ),
  ),
  // H · correction in a solo shop
  correction_solo: fixture(
    correctionSolo({
      receipt: receipt("saved", { changes: [ch("amount", L("रकम", "Amount"), 2400, 3000)] }),
    }),
    solo,
  ),
  // 2, 3 · the correction with its receipt, the quiet note and the next chips (en-gap-receipt)
  receipt_correction: fixture(
    {
      ...correctionSolo(),
      response: {
        ...correctionSolo().response,
        heard: { text: "Mehta ji ka bill 3000 tha, galti se 2400 likha.", spans: [] },
      },
    },
    solo,
  ),
  // 18 · schedule
  schedule: fixture(
    answer(
      "schedule",
      L(
        "Patel ji, Innova: मंगलवार तक, Deepak को दिया।",
        "Patel ji, Innova: due Tuesday, given to Deepak.",
      ),
      {
        kind: "saved",
        title: L("तय हो गया", "Scheduled"),
        is_new: false,
        job: j136,
        line: null,
        note: null,
        amount: null,
        amount_kind: null,
        payment: null,
        status: null,
        old_amount: null,
        changes: [],
        can_undo: true,
      },
      {
        receipt: receipt("saved", {
          changes: [
            ch("due", L("देना है", "Due"), "2026-11-30", "2026-12-01"),
            ch("assignee", L("किसके पास", "With"), "Raju", "Deepak"),
          ],
        }),
      },
    ),
    { meName: "Meena" },
  ),
  // 16 · ask_mine
  ask_mine: fixture(
    answer(
      "ask_mine",
      L(
        "आज 2 हो गए, 1 चल रहा है: 136 Patel ji · Innova।",
        "2 done today, 1 in progress: 136 Patel ji · Innova.",
      ),
      { kind: "answer", about: null, list: [], can_undo: false },
      { receipt: receipt("answered") },
    ),
  ),
  // D · speech failing
  speech_down: fixture(
    answer(
      "unknown",
      L("नेटवर्क नहीं है।", "No network."),
      { kind: "error", retry: true, doubt: false },
      {
        refused: refused("no_network", L("नेटवर्क नहीं है।", "No network.")),
        receipt: receipt("failed", {
          reason: { code: "no_network" },
          next: [next("retry"), next("type")],
        }),
      },
    ),
  ),
  // 6 · slow_down with its seconds
  "slow_down-seconds": fixture(null, { localError: "slow_down", waitSeconds: 12 }),
  // C · which job? for a payment
  "which_job-payment": fixture(
    answer(
      "update_job",
      L(
        "Sharma ji के 2 job में पैसे बाकी हैं। ये 1500 रुपये किसके लिए हैं?",
        "Sharma ji has 2 unpaid jobs. Which one is this ₹1,500 for?",
      ),
      {
        kind: "question",
        form: "pick",
        choices: [
          { title: "", job_id: 140, job: { ...j140, due_amount: 2000 }, text: "140" },
          { title: "", job_id: 141, job: { ...j141, due_amount: 1500 }, text: "141" },
        ],
      },
      { receipt: receipt("needs_input") },
    ),
  ),
  // 20 · remove a job
  remove_job: fixture(
    answer(
      "remove_job",
      L(
        "Gupta ji: tubelight लगाई, 400 रुपये हटाए। Undo से वापस आ जाएगा।",
        "Gupta ji: tubelight lagayi, ₹400 removed. Undo brings it back.",
      ),
      { kind: "done", can_undo: true },
      { receipt: receipt("done") },
    ),
    solo,
  ),
  // 19 · decide
  decide: fixture(
    answer(
      "decide",
      L(
        "137 Fernandes, Pulsar: clutch wire, 350 रुपये। आवाज़ से मंज़ूर।",
        "137 Fernandes, Pulsar: clutch wire, ₹350. Approved by voice.",
      ),
      { kind: "done", can_undo: true },
      {
        receipt: receipt("done", {
          changes: [ch("decision", L("फ़ैसला", "Decision"), null, "approved")],
        }),
      },
    ),
    { meName: "Meena" },
  ),
  // 9, 29 · technician refusals in the server's words
  not_allowed: fixture(
    refusal(
      "edit_field",
      "not_allowed",
      L(
        "फ़ोन नंबर सिर्फ़ manager बदल सकते हैं। Meena से कहिए।",
        "Only the manager can change a phone number. Tell Meena.",
      ),
    ),
  ),
  hisaab_not_yours: fixture(
    refusal(
      "ask_hisaab",
      "not_allowed",
      L(
        "हिसाब manager का है। अपना काम जानने के लिए “mera aaj ka kaam” बोलिए।",
        "Accounts are the manager’s. Ask “mera aaj ka kaam” for your own work.",
      ),
    ),
  ),
  // 3 · an unusual amount: a quiet note beside Undo
  amount_unusual: fixture(
    answer(
      "update_job",
      GUPTA,
      {
        kind: "saved",
        title: L("Save हो गया", "Saved"),
        is_new: false,
        job: guptaJob,
        line: null,
        note: null,
        amount: 4000,
        amount_kind: "charged",
        payment: "received",
        status: null,
        old_amount: null,
        changes: [],
        can_undo: true,
      },
      {
        receipt: receipt("saved", {
          warnings: [
            warn(
              "amount_unusual",
              L(
                "4000 रुपये आपके आम काम से बहुत ज़्यादा हैं।",
                "₹4,000 is far from your usual for this kind of work.",
              ),
            ),
          ],
        }),
      },
    ),
    solo,
  ),
  // D, H · advance with no bill yet
  advance: fixture(
    answer(
      "update_job",
      L(
        "300 रुपये advance मिले। बिल तैयार हो तो बोलिए।",
        "₹300 advance received. Say the bill when it is ready.",
      ),
      {
        kind: "saved",
        title: L("Save हो गया", "Saved"),
        is_new: false,
        job: { ...j141, total: 0, paid: 300, payment: "partial" },
        line: null,
        note: null,
        amount: 300,
        amount_kind: "payment",
        payment: "partial",
        status: null,
        old_amount: null,
        changes: [],
        can_undo: true,
      },
      {
        receipt: receipt("saved", {
          money: { total: 0, paid: 300, advance: 300, due_amount: 0, payment: "partial" },
        }),
      },
    ),
  ),
  // 21 · other_one
  other_one: fixture(
    answer(
      "other_one",
      L(
        "दूसरे job पर चला गया: 140 Sharma ji · WagonR।",
        "Moved to the other job: 140 Sharma ji · WagonR.",
      ),
      {
        kind: "saved",
        title: L("Save हो गया", "Saved"),
        is_new: false,
        job: j140,
        line: null,
        note: null,
        amount: null,
        amount_kind: null,
        payment: null,
        status: null,
        old_amount: null,
        changes: [],
        can_undo: true,
      },
      { receipt: receipt("saved") },
    ),
  ),
  // 15 · insight inside the voice reply
  insight: fixture(
    answer(
      "ask_hisaab",
      L(
        "अक्टूबर: 26 job से 16,900 रुपये कमाए।",
        "₹16,900 earned from 26 jobs. ₹3,800 on parts, ₹13,100 kept.",
      ),
      { kind: "answer", about: null, list: [], can_undo: false },
      {
        insight: {
          reply: L(
            "अक्टूबर: 26 job से 16,900 रुपये कमाए। 3,800 parts पर, 13,100 बचे।",
            "₹16,900 earned from 26 jobs. ₹3,800 on parts, ₹13,100 kept.",
          ),
          result: {
            kind: "figures",
            period: {
              from: "2026-10-01",
              to: "2026-10-31",
              label_hi: "अक्टूबर",
              label_en: "October",
            },
            figures: [{ measure: "earned", value: 16900 }],
            jobs: 26,
          },
        },
        receipt: receipt("answered"),
      },
    ),
    { meName: "Meena" },
  ),
  // heard spans (en-gap-heard-spans): part paid, with its lines
  heard_spans: fixture(
    answer(
      "update_job",
      L(
        "Gupta ji: कुल 1000 रुपये, 600 मिले, 400 बाकी। Save हो गया।",
        "Gupta ji: total ₹1,000, ₹600 received, ₹400 due. Saved.",
      ),
      {
        kind: "saved",
        title: L("Save हो गया", "Saved"),
        is_new: false,
        job: { ...guptaJob, total: 1000, paid: 600, payment: "partial", due_amount: 400 },
        line: null,
        note: null,
        amount: 1000,
        amount_kind: "total",
        payment: "partial",
        status: null,
        old_amount: null,
        changes: [],
        can_undo: true,
      },
      {
        heard: {
          text: GUPTA_SAID,
          spans: [
            spanOf(GUPTA_SAID, "Gupta ji", "name"),
            { ...spanOf(GUPTA_SAID, "800", "money", 800) },
            { ...spanOf(GUPTA_SAID, "200", "money", 200) },
            { ...spanOf(GUPTA_SAID, "1000", "money", 1000) },
            { ...spanOf(GUPTA_SAID, "600", "money", 600) },
          ],
        },
        receipt: receipt("saved", {
          items: [
            { id: 1, description: "Wiring", amount: 800, minutes: null },
            { id: 2, description: "Switch", amount: 200, minutes: null },
          ],
          money: { total: 1000, paid: 600, advance: 0, due_amount: 400, payment: "partial" },
        }),
      },
    ),
    solo,
  ),
  // F · Kannada said, English reply
  lang_heard: fixture(
    answer(
      "update_job",
      L(
        "Sharma ji, Swift: ಬ್ರೇಕ್ ಪ್ಯಾಡ್ ಬದಲಾಯಿಸಿದೆ, ₹500 received. Saved.",
        `Sharma ji, Swift: ${NAMED_PADS}, ₹500 received. Saved.`,
      ),
      {
        kind: "saved",
        title: L("Save हो गया", "Saved"),
        is_new: false,
        job: j141,
        line: L(NAMED_PADS, NAMED_PADS),
        note: null,
        amount: 500,
        amount_kind: "charged",
        payment: "received",
        status: null,
        old_amount: null,
        changes: [
          change("work_done", L(NAMED_PADS, NAMED_PADS)),
          change("amount", 500),
          change("payment", "received"),
        ],
        can_undo: true,
      },
      {
        heard: {
          text: KANNADA_SAID,
          spans: [
            spanOf(KANNADA_SAID, "ಶರ್ಮಾ ಜಿ ಅವರ ಸ್ವಿಫ್ಟ್", "name"),
            spanOf(KANNADA_SAID, "ಐನೂರು ರೂಪಾಯಿ", "money", 500),
          ],
        },
        reply_lang: "en",
        receipt: receipt("saved"),
      },
    ),
    { speechLang: "kn" },
  ),
  // F · set to Tamil, spoke Bengali: not understood
  lang_wrong: fixture(
    answer(
      "unknown",
      L("समझ नहीं आया, दोबारा बोलिए।", "Didn’t understand, please say again."),
      { kind: "error", retry: false, doubt: false },
      {
        heard: { text: BENGALI_SAID, spans: [] },
        refused: refused(
          "not_understood",
          L("समझ नहीं आया, दोबारा बोलिए।", "Didn’t understand, please say again."),
        ),
        receipt: receipt("failed", { reason: { code: "not_understood" } }),
      },
    ),
    { speechLang: "ta" },
  ),
};

/** The sample example sentences of en-gap-hints and en-gap-web-hints (the server sends the real ones). */
export const HINTS_SAMPLE = [
  {
    say: L("Gupta ji ke yahan fan lagaya, 300 liye", "Gupta ji ke yahan fan lagaya, 300 liye"),
    why: null,
  },
  {
    say: L("Sharma ji ke yahan pehle kya kiya tha?", "Sharma ji ke yahan pehle kya kiya tha?"),
    why: null,
  },
  { say: L("Pichhle mahine kitna kamaya?", "Pichhle mahine kitna kamaya?"), why: null },
];
