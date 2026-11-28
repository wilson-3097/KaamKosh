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
      "cancel_held",
      L("ठीक है, कुछ save नहीं हुआ।", "Okay, nothing saved."),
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
