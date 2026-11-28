// Responses as the API sends them, with the canvas's own sample data. Used by the tests only.
const L = (hi, en) => ({ hi, en });
const MODE = { speech: "none", nlu: "rules", limited: false };

const respond = (intent, reply, card) => ({
  mode: MODE,
  transcript: null,
  intent,
  reply,
  card,
  ms: { stt: 0, nlu: 4, total: 4 },
});

/** "Today" of the drawings: Thu 26 Nov 2026, 4:00 pm in India. */
export const NOW = new Date("2026-11-26T10:30:00Z");

export const sharma = {
  id: 9,
  number: 9,
  customer: "Sharma ji",
  customer_hi: "शर्मा जी",
  vehicle: null,
  vehicle_hi: null,
  status: "completed",
  total: 450,
  payment: "received",
  due: null,
  overdue: false,
  assignee: "Imran",
  assignee_hi: "इमरान",
  work: L("नया एमसीबी लगाया", "Fitted a new MCB"),
  at: "2026-11-26T09:00:00Z",
};

export const job141 = {
  id: 141,
  number: 141,
  customer: "Sharma ji",
  customer_hi: "शर्मा जी",
  vehicle: "Swift",
  vehicle_hi: "स्विफ्ट",
  plate_last4: "1234",
  status: "new",
  total: 0,
  payment: null,
  due: "2026-11-27",
  overdue: false,
  assignee: "Raju",
  assignee_hi: "राजू",
  work: null,
  at: "2026-11-25T05:00:00Z",
};

export const job140 = {
  ...job141,
  id: 140,
  number: 140,
  vehicle: "WagonR",
  vehicle_hi: "वैगनआर",
  status: "in_progress",
  due: "2026-11-26",
  assignee: "Salim",
  assignee_hi: "सलीम",
};

const savedCard = (fields) => ({
  kind: "saved",
  title: L("सेव हो गया", "Saved"),
  is_new: false,
  job: sharma,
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
});

/** B4: a solo save. */
export const savedSolo = respond(
  "update_job",
  L(
    "शर्मा जी: नया एमसीबी लगाया, 450 रुपये मिले। सेव हो गया।",
    "Saved for Sharma ji: ₹450 charged, received.",
  ),
  savedCard({
    line: L("नया एमसीबी लगाया", "Fitted a new MCB"),
    amount: 450,
    amount_kind: "charged",
    payment: "received",
    status: "completed",
  }),
);

/** C2: an estimate on job 141. */
export const savedEstimate = respond(
  "update_job",
  L("शर्मा जी, स्विफ्ट: सेव हो गया।", "Saved on job 141."),
  savedCard({
    job: { ...job141, status: "in_progress" },
    line: L("आगे के ब्रेक पैड घिस गए हैं, नए लगाने पड़ेंगे", "Front brake pads are worn, new ones needed"),
    amount: 1500,
    amount_kind: "estimate",
    status: "in_progress",
  }),
);

/** D4: the amount was not understood, the rest is saved. */
export const savedNoAmount = respond(
  "update_job",
  L("सेव हो गया।", "Saved."),
  savedCard({
    job: { ...job141, status: "in_progress" },
    line: L("नए ब्रेक पैड लगा दिए", "Fitted new brake pads"),
    note: L("रकम समझ नहीं आई, दोबारा बोलिए।", "Amount not understood. Say it again."),
    status: "in_progress",
  }),
);

/** G5: a correction, the old amount stays struck through. */
export const savedCorrection = respond(
  "correct",
  L("रकम 1500 से 1200 कर दी।", "Amount changed from ₹1500 to ₹1200."),
  savedCard({
    job: { ...job141, status: "completed" },
    line: L("नए ब्रेक पैड लगा दिए", "Fitted new brake pads"),
    amount: 1200,
    amount_kind: "charged",
    status: "completed",
    old_amount: 1500,
  }),
);

/** G1: a new job card. */
export const savedNewJob = respond(
  "new_job",
  L("वर्मा जी का नया जॉब बन गया, नंबर 142।", "New job 142 for Verma ji."),
  savedCard({
    title: L("नया जॉब बन गया", "New job created"),
    is_new: true,
    job: {
      ...job141,
      id: 142,
      number: 142,
      customer: "Verma ji",
      customer_hi: "वर्मा जी",
      vehicle: "Activa",
      vehicle_hi: "एक्टिवा",
    },
    line: L("सेल्फ स्टार्ट नहीं हो रहा", "Self start is not working"),
  }),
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

/** B6: past work of a customer (solo). */
export const historySolo = respond("ask_history", L("2 बार गए थे।", "2 earlier jobs."), {
  kind: "answer",
  about: about({ kind: "history", customer: "Sharma ji", customer_hi: "शर्मा जी", count: 2 }),
  list: [
    {
      title: "Replaced the fan regulator",
      subtitle: "Imran · 12 Nov",
      amount: 300,
      payment: "received",
      job_id: 5,
      at: "2026-11-12T06:00:00Z",
      author: "Imran",
      author_hi: "इमरान",
      amount_kind: "charged",
      status: "completed",
      text: L("पंखे का रेगुलेटर बदला", "Replaced the fan regulator"),
    },
    {
      title: "Fixed the switchboard wiring",
      subtitle: "Imran · 14 Oct",
      amount: 800,
      payment: "received",
      job_id: 2,
      at: "2026-10-14T06:00:00Z",
      author: "Imran",
      author_hi: "इमरान",
      amount_kind: "charged",
      status: "completed",
      text: L("स्विचबोर्ड की वायरिंग ठीक की", "Fixed the switchboard wiring"),
    },
  ],
});

/** C6: past work of a vehicle, a colleague's update from today first. */
export const historyTeam = respond("ask_history", L("2 बार आई थी।", "2 earlier visits."), {
  kind: "answer",
  about: about({
    kind: "history",
    customer: "Sharma ji",
    customer_hi: "शर्मा जी",
    vehicle: "Swift",
    vehicle_hi: "स्विफ्ट",
    count: 2,
  }),
  list: [
    {
      title: "",
      subtitle: "",
      amount: 1500,
      payment: null,
      job_id: 141,
      at: "2026-11-26T06:10:00Z",
      author: "Raju",
      author_hi: "राजू",
      amount_kind: "estimate",
      status: "in_progress",
      text: L("आगे के ब्रेक पैड घिस गए हैं, नए लगाने पड़ेंगे", "Front brake pads are worn, new ones needed"),
    },
    {
      title: "",
      subtitle: "",
      amount: 4200,
      payment: null,
      job_id: 120,
      at: "2026-11-03T06:00:00Z",
      author: "Raju",
      author_hi: "राजू",
      amount_kind: "charged",
      status: "completed",
      text: L("क्लच प्लेट बदली", "Replaced the clutch plate"),
    },
  ],
});

/** H5: whose money is pending. */
export const pending = respond("ask_pending", L("पैसा बाकी: 650 रुपये।", "Money pending: ₹650."), {
  kind: "answer",
  about: about({ kind: "pending", count: 2, total: 650 }),
  list: [
    {
      title: "Mehta ji",
      subtitle: "",
      amount: 400,
      payment: "pending",
      job_id: 7,
      job: { ...sharma, id: 7, customer: "Mehta ji", customer_hi: "मेहता जी", payment: "pending" },
      at: "2026-11-25T06:00:00Z",
      status: "completed",
      text: null,
    },
    {
      title: "Rao ji",
      subtitle: "",
      amount: 250,
      payment: "pending",
      job_id: 4,
      job: { ...sharma, id: 4, customer: "Rao ji", customer_hi: "राव जी", payment: "pending" },
      at: "2026-11-22T06:00:00Z",
      status: "completed",
      text: null,
    },
  ],
});

/** H6: one tap marked it paid. */
export const paid = respond(
  "mark_paid",
  L("मेहता जी: 400 रुपये मिले। सेव हो गया।", "Saved for Mehta ji: ₹400 received."),
  savedCard({
    job: { ...sharma, id: 7, customer: "Mehta ji", customer_hi: "मेहता जी" },
    line: L("रसोई में सॉकेट लगाया", "Fitted a socket in the kitchen"),
    amount: 400,
    amount_kind: "payment",
    payment: "received",
  }),
);

/** D1: several jobs fit. */
export const several = respond(
  "ask_history",
  L("2 जॉब मिले। जॉब खोलकर बोलिए।", "2 jobs match. Open one and say it again."),
  {
    kind: "answer",
    about: about({ kind: "matches", customer: "Sharma ji", customer_hi: "शर्मा जी", count: 2 }),
    title: L("2 जॉब मिले", "2 jobs match"),
    line: L("जॉब खोलकर बोलिए।", "Open one and say it again."),
    list: [job141, job140].map((job) => ({
      title: "",
      subtitle: "",
      amount: null,
      payment: null,
      job_id: job.id,
      job,
    })),
  },
);

/** G2: which job? */
export const whichJob = respond("update_job", L("कौन सा जॉब?", "Which job?"), {
  kind: "question",
  form: "jobs",
  choices: [job141, job140].map((job) => ({
    title: `${job.number} · ${job.customer} · ${job.vehicle}`,
    subtitle: "",
    text: "sharma ji brake pad",
    job_id: job.id,
    job,
  })),
});

/** G3: start a new job? */
export const makeNew = respond(
  "update_job",
  L(
    "वर्मा जी की एक्टिवा का खुला जॉब नहीं है। नया जॉब बनाऊँ?",
    "No open job for Verma ji’s Activa. Start a new one?",
  ),
  {
    kind: "question",
    form: "yes_no",
    choices: [
      {
        title: "New job",
        title_t: L("नया जॉब", "New job"),
        subtitle: "Verma ji · Activa",
        text: "verma ji activa self start",
        create: true,
      },
    ],
  },
);

/** B5: the undo is done. */
export const undone = respond(
  "undo",
  L("शर्मा जी: अपडेट हटा दिया।", "Removed the last change on Sharma ji."),
  { kind: "done", can_undo: false },
);

/** D6: nothing to undo. */
export const nothingToUndo = respond("undo", L("हटाने को कुछ नहीं है।", "Nothing to remove."), {
  kind: "error",
  retry: false,
  doubt: true,
});

/** H2: the manager's OK is given. */
export const okGiven = respond("confirm_jobs", L("2 जॉब पक्के हो गए।", "2 jobs confirmed."), {
  kind: "done",
  can_undo: true,
  count: 2,
});

/** D2: a doubt, nothing saved. */
export const noJob = respond(
  "update_job",
  L("इस नाम का खुला जॉब नहीं मिला।", "No open job by that name."),
  { kind: "error", retry: false, doubt: true },
);

/** E1: not understood. */
export const notUnderstood = respond(
  "unknown",
  L("समझ नहीं आया, दोबारा बोलिए।", "Not understood. Nothing was saved."),
  { kind: "error", retry: false, doubt: false },
);
