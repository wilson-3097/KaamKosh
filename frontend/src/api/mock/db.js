// The mock world, as the canvas draws it. Every date is relative to the day of seeding (India time).

import { istDay } from "@/lib/format.js";

const IST_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const DB_VERSION = 2;
export const MEENA_TEAM_CODE = "MEENA2";

const L = (hi, en) => ({ hi, en });

/** The day `n` days after `day` ("YYYY-MM-DD"). */
export function dayPlus(day, n) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** The instant of `h:m` India time on `day`, as ISO. */
export function istAt(day, h, m = 0) {
  return new Date(Date.parse(`${day}T00:00:00Z`) - IST_MS + (h * 60 + m) * 60 * 1000).toISOString();
}

/** An update row with every field present. */
export function blankUpdate() {
  return {
    id: 0,
    job_id: 0,
    author_id: 0,
    at: "",
    transcript: "",
    text: null,
    diagnosis: null,
    work_done: null,
    needs: null,
    amount: null,
    amount_kind: null,
    payment: null,
    status: null,
    kind: "update",
    decision: null,
    reason: null,
    decided_by: null,
    decided_at: null,
    deleted_by: null,
    deleted_at: null,
    creates_job: false,
  };
}

/** A job row with every field present. */
export function blankJob() {
  return {
    id: 0,
    shop_id: 0,
    number: 0,
    customer_id: null,
    vehicle_id: null,
    assignee_id: null,
    complaint: null,
    due: null,
    created_at: "",
    created_by: 0,
    confirmed_at: null,
    confirmed_by: null,
    is_repeat: false,
    deleted: false,
  };
}

const TRADE = {
  electrician: L("इलेक्ट्रीशियन", "Electrician"),
  mechanic: L("गाड़ी मैकेनिक", "Vehicle technician"),
};

/** Build a fresh world for the India day of `nowDate`. */
export function seed(nowDate = new Date()) {
  const D = istDay(nowDate);
  const nowMs = nowDate.getTime();
  // A time on a day before today, or today but never in the future and never before today began
  // (a seed in the first minute after midnight must not date today's work as yesterday).
  const at = (daysAgo, h, m = 0) => {
    const t = Date.parse(istAt(dayPlus(D, -daysAgo), h, m));
    const floor = daysAgo === 0 ? Date.parse(istAt(D, 0, 0)) : Number.NEGATIVE_INFINITY;
    return new Date(Math.max(floor, Math.min(t, nowMs - 60 * 1000))).toISOString();
  };

  const users = [
    { id: 1, name: "Imran", name_hi: "इमरान", role: "solo", shop_id: 1, mobile: "9000000001" },
    { id: 2, name: "Meena", name_hi: "मीना", role: "manager", shop_id: 2, mobile: "9000000002" },
    { id: 3, name: "Raju", name_hi: "राजू", role: "technician", shop_id: 2, mobile: "9000000003" },
    { id: 4, name: "Salim", name_hi: "सलीम", role: "technician", shop_id: 2, mobile: "9000000004" },
    {
      id: 5,
      name: "Deepak",
      name_hi: "दीपक",
      role: "technician",
      shop_id: 2,
      mobile: "9000000005",
    },
  ].map((u) => ({
    ...u,
    otp: String(u.id).repeat(4),
    trade: u.shop_id === 1 ? TRADE.electrician : TRADE.mechanic,
    passport_token: `kk${u.id}${u.name.toLowerCase()}${(u.id * 7919).toString(36)}`,
  }));

  const shops = [
    { id: 1, name: "Imran Electricals", kind: "solo", team_code: null, next_number: 10 },
    {
      id: 2,
      name: "Meena Service Centre",
      kind: "team",
      team_code: MEENA_TEAM_CODE,
      next_number: 142,
    },
  ];

  // ---- Imran's customers -------------------------------------------------------------------
  const soloCustomers = [
    [1, "Sharma ji", "शर्मा जी", "Sector 12", "सेक्टर 12"],
    [2, "Gupta ji", "गुप्ता जी", "Shop", "दुकान"],
    [3, "Mehta ji", "मेहता जी"],
    [4, "Yadav ji", "यादव जी"],
    [5, "Rao ji", "राव जी"],
    [6, "Nair ji", "नायर जी"],
    [7, "Bose ji", "बोस जी"],
  ].map(([id, name, name_hi, place = null, place_hi = null]) => ({
    id,
    shop_id: 1,
    name,
    name_hi,
    place,
    place_hi,
  }));

  // ---- The service centre's customers and vehicles -----------------------------------------
  const teamRows = [
    [8, "Sharma ji", "शर्मा जी", 1, "Swift", "स्विफ्ट", "1234"],
    [8, "Sharma ji", "शर्मा जी", 2, "WagonR", "वैगनआर", "4321"],
    [9, "Khan sahab", "खान साहब", 3, "Splendor", "स्प्लेंडर", "2468"],
    [10, "Iyer ji", "अय्यर जी", 4, "i20", "आई20", "7788"],
    [11, "Joshi ji", "जोशी जी", 5, "Pulsar", "पल्सर", "9090"],
    [12, "Patel ji", "पटेल जी", 6, "Alto", "ऑल्टो", "3141"],
    [13, "Singh ji", "सिंह जी", 7, "Bolero", "बोलेरो", "5566"],
    [14, "Dubey ji", "दुबे जी", 8, "Dzire", "डिज़ायर", "6021"],
    [15, "Thomas ji", "थॉमस जी", 9, "Access", "एक्सेस", "8810"],
    [16, "Verma ji", "वर्मा जी", 10, "Activa", "एक्टिवा", "5678"],
  ];
  const teamCustomers = [];
  const vehicles = [];
  for (const [cid, name, name_hi, vid, label, label_hi, plate_last4] of teamRows) {
    if (!teamCustomers.some((c) => c.id === cid)) {
      teamCustomers.push({ id: cid, shop_id: 2, name, name_hi, place: null, place_hi: null });
    }
    vehicles.push({ id: vid, shop_id: 2, customer_id: cid, label, label_hi, plate_last4 });
  }

  const jobs = [];
  const updates = [];
  let updateId = 0;
  const addUpdate = (fields) => {
    updateId += 1;
    updates.push({ ...blankUpdate(), id: updateId, ...fields });
  };

  // ---- Imran's jobs: [customer, work hi, work en, amount, days ago, hour, payment, sentence] ----
  const soloJobs = [
    [1, "स्विचबोर्ड की वायरिंग ठीक की", "Fixed the switchboard wiring", 800, 43, 11, "received"],
    [6, "नया स्विचबोर्ड लगाया", "Fitted a new switchboard", 550, 20, 12, "received"],
    [7, "दो पंखे लगाए", "Fitted two fans", 700, 18, 16, "received"],
    [1, "पंखे का रेगुलेटर बदला", "Replaced the fan regulator", 300, 14, 11, "received"],
    [6, "डोरबेल लगाई", "Fitted a doorbell", 300, 4, 11, "received"],
    [5, "ट्यूबलाइट लगाई", "Fitted a tube light", 250, 4, 16, "pending"],
    [4, "इन्वर्टर की वायरिंग ठीक की", "Fixed the inverter wiring", 800, 2, 13, "received"],
    [3, "रसोई में सॉकेट लगाया", "Fitted a socket in the kitchen", 400, 1, 11, "pending"],
    [
      2,
      "गीज़र का थर्मोस्टैट बदला",
      "Replaced the geyser thermostat",
      650,
      1,
      17,
      "received",
      L(
        "गुप्ता जी की दुकान पर गीज़र का थर्मोस्टैट बदला, साढ़े छह सौ रुपये लिए।",
        "Replaced the geyser thermostat at Gupta ji’s shop. Took 650 rupees.",
      ),
    ],
  ];
  soloJobs.forEach(([customerId, hi, en, amount, daysAgo, hour, payment, sentence], index) => {
    const id = index + 1;
    const customer = soloCustomers.find((c) => c.id === customerId);
    const when = at(daysAgo, hour);
    const text =
      sentence ??
      (payment === "received"
        ? L(
            `${customer.name_hi} के यहाँ ${hi}, ${amount} रुपये लिए।`,
            `${en} at ${customer.name}’s. Took ${amount} rupees.`,
          )
        : L(
            `${customer.name_hi} के यहाँ ${hi}, ${amount} रुपये बाकी हैं।`,
            `${en} at ${customer.name}’s. ${amount} rupees pending.`,
          ));
    jobs.push({
      ...blankJob(),
      id,
      shop_id: 1,
      number: id,
      customer_id: customerId,
      created_at: when,
      created_by: 1,
    });
    addUpdate({
      job_id: id,
      author_id: 1,
      at: when,
      transcript: text.hi,
      text,
      work_done: L(hi, en),
      amount,
      amount_kind: "charged",
      payment,
      status: "completed",
      creates_job: true,
    });
  });

  // ---- The service centre: finished and confirmed work ---------------------------------------
  const RAJU = 3;
  const SALIM = 4;
  const DEEPAK = 5;
  const MEENA = 2;
  const vehicleOf = (id) => vehicles.find((v) => v.id === id);
  const teamJob = (number, vehicleId, assignee, fields = {}) => {
    const vehicle = vehicleOf(vehicleId);
    const job = {
      ...blankJob(),
      id: number,
      shop_id: 2,
      number,
      customer_id: vehicle.customer_id,
      vehicle_id: vehicleId,
      assignee_id: assignee,
      created_by: MEENA,
      ...fields,
    };
    jobs.push(job);
    return job;
  };
  const sentenceOf = (vehicleId, hi, en, amountHi, amount) => {
    const vehicle = vehicleOf(vehicleId);
    const customer = teamCustomers.find((c) => c.id === vehicle.customer_id);
    return L(
      `${customer.name_hi} की ${vehicle.label_hi}, ${hi}, ${amountHi} रुपये, गाड़ी दे दी।`,
      `${customer.name}’s ${vehicle.label}: ${en.charAt(0).toLowerCase()}${en.slice(1)}, ${amount.toLocaleString("en-IN")} rupees, vehicle handed over.`,
    );
  };
  const finished = [
    [120, 1, SALIM, "सर्विस की", "Serviced", 2100, "इक्कीस सौ", 48],
    [124, 10, SALIM, "सेल्फ स्टार्ट ठीक किया", "Fixed the self start", 750, "साढ़े सात सौ", 30],
    [126, 1, RAJU, "क्लच प्लेट बदली", "Replaced the clutch plate", 4200, "बयालीस सौ", 23],
    [129, 4, RAJU, "ब्रेक ऑयल बदला", "Changed the brake oil", 900, "नौ सौ", 7],
    [131, 7, RAJU, "क्लच केबल बदली", "Replaced the clutch cable", 600, "छह सौ", 1],
  ];
  for (const [number, vehicleId, who, hi, en, amount, amountHi, daysAgo] of finished) {
    const when = at(daysAgo, 11);
    teamJob(number, vehicleId, who, {
      created_at: at(daysAgo + 1, 11),
      confirmed_at: at(daysAgo, 14),
      confirmed_by: MEENA,
      is_repeat: number === 126,
    });
    const text = sentenceOf(vehicleId, hi, en, amountHi, amount);
    addUpdate({
      job_id: number,
      author_id: who,
      at: when,
      transcript: text.hi,
      text,
      work_done: L(hi, en),
      amount,
      amount_kind: "charged",
      payment: "received",
      status: "completed",
    });
  }

  // ---- Finished today, waiting for the manager's OK -------------------------------------------
  teamJob(133, 8, SALIM, {
    created_at: at(1, 10),
    due: D,
    complaint: L("एसी ठंडा नहीं करता", "AC is not cooling"),
  });
  addUpdate({
    job_id: 133,
    author_id: SALIM,
    at: at(0, 14, 10),
    transcript: "दुबे जी की डिज़ायर, एसी की गैस भरी, बाईस सौ रुपये, गाड़ी दे दी।",
    text: L(
      "दुबे जी की डिज़ायर, एसी की गैस भरी, बाईस सौ रुपये, गाड़ी दे दी।",
      "Dubey ji’s Dzire: refilled the AC gas, 2,200 rupees, car handed over.",
    ),
    work_done: L("एसी की गैस भरी", "Refilled the AC gas"),
    amount: 2200,
    amount_kind: "charged",
    status: "completed",
  });
  teamJob(134, 9, DEEPAK, {
    created_at: at(1, 12),
    due: D,
    complaint: L("ब्रेक कम लगता है", "The brakes are weak"),
  });
  addUpdate({
    job_id: 134,
    author_id: DEEPAK,
    at: at(0, 13, 20),
    transcript: "थॉमस जी की एक्सेस, ब्रेक शू बदले, साढ़े छह सौ रुपये, गाड़ी दे दी।",
    text: L(
      "थॉमस जी की एक्सेस, ब्रेक शू बदले, साढ़े छह सौ रुपये, गाड़ी दे दी।",
      "Thomas ji’s Access: replaced the brake shoes, 650 rupees, vehicle handed over.",
    ),
    work_done: L("ब्रेक शू बदले", "Replaced the brake shoes"),
    amount: 650,
    amount_kind: "charged",
    status: "completed",
  });

  // ---- The seven open jobs ---------------------------------------------------------------------
  teamJob(135, 7, RAJU, {
    created_at: at(2, 10),
    due: D,
    complaint: L("गाड़ी बंद हो जाती है", "The engine cuts out"),
  });
  addUpdate({
    job_id: 135,
    author_id: RAJU,
    at: at(1, 15),
    transcript: "काम चालू है।",
    text: L("काम चालू है।", "Work has started."),
    status: "in_progress",
  });

  teamJob(136, 6, DEEPAK, {
    created_at: at(5, 10),
    due: dayPlus(D, -2),
    complaint: L("एसी ठंडा नहीं करता", "AC is not cooling"),
  });
  addUpdate({
    job_id: 136,
    author_id: DEEPAK,
    at: at(2, 12),
    transcript: "गैस लीक मिली, काम चालू है।",
    text: L("गैस लीक मिली, काम चालू है।", "Found a gas leak. Work is going on."),
    diagnosis: L("गैस लीक मिली", "Found a gas leak"),
    status: "in_progress",
  });

  teamJob(137, 5, SALIM, {
    created_at: at(3, 10),
    due: dayPlus(D, 3),
    complaint: L("क्लच सख़्त है", "The clutch is stiff"),
  });
  addUpdate({
    job_id: 137,
    author_id: SALIM,
    at: at(1, 18),
    transcript: "पार्ट्स मँगाए हैं।",
    text: L("पार्ट्स मँगाए हैं।", "Parts have been ordered."),
    status: "waiting_parts",
  });

  teamJob(138, 4, RAJU, {
    created_at: at(2, 16),
    due: dayPlus(D, 1),
    complaint: L("स्टार्ट नहीं होती", "Does not start"),
    is_repeat: true,
  });
  addUpdate({
    job_id: 138,
    author_id: RAJU,
    at: at(0, 9, 30),
    transcript: "बैटरी चाहिए, साढ़े चार हज़ार का खर्चा है।",
    text: L(
      "बैटरी चाहिए, साढ़े चार हज़ार का खर्चा है।",
      "A battery is needed. It will cost 4,500 rupees.",
    ),
    needs: L("बैटरी चाहिए", "Needs a battery"),
    amount: 4500,
    amount_kind: "estimate",
    status: "waiting_parts",
    kind: "cost_request",
  });

  teamJob(139, 3, DEEPAK, {
    created_at: at(4, 10),
    due: dayPlus(D, -1),
    complaint: L("चेन से आवाज़ आ रही है", "Noise from the chain"),
  });
  addUpdate({
    job_id: 139,
    author_id: DEEPAK,
    at: at(1, 13),
    transcript: "चेन सेट चाहिए, अठारह सौ का खर्चा है।",
    text: L(
      "चेन सेट चाहिए, अठारह सौ का खर्चा है।",
      "A chain set is needed. It will cost 1,800 rupees.",
    ),
    needs: L("चेन सेट चाहिए", "Needs a chain set"),
    amount: 1800,
    amount_kind: "estimate",
    status: "waiting_parts",
    kind: "cost_request",
  });

  teamJob(140, 2, SALIM, {
    created_at: at(1, 9),
    due: D,
    complaint: L("सर्विस करनी है", "Service is due"),
  });
  addUpdate({
    job_id: 140,
    author_id: SALIM,
    at: at(0, 10),
    transcript: "वैगनआर का काम चालू है।",
    text: L("वैगनआर का काम चालू है।", "Work on the WagonR has started."),
    status: "in_progress",
  });

  teamJob(141, 1, RAJU, {
    created_at: at(0, 9),
    due: dayPlus(D, 1),
    complaint: L("ब्रेक से आवाज़ आ रही है", "Noise from the brakes"),
    is_repeat: true,
  });

  return {
    v: DB_VERSION,
    seedDay: D,
    seq: { job: 200, update: 200, change: 0, customer: 100, vehicle: 100, user: 5, shop: 2 },
    users,
    shops,
    customers: [...soloCustomers, ...teamCustomers],
    vehicles,
    jobs,
    updates,
    changes: [],
    sessions: {},
    signups: {},
    chats: {},
  };
}
