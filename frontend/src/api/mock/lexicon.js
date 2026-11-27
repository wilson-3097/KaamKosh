// The small word lists of the rules parser: names, vehicles, and the phrases the canvas draws.
// A phrase that is not here comes back as said, on both sides. Nothing is ever translated by guess.

/** One spelling for matching: lower case, no nukta, one kind of nasal mark, single spaces. */
export function key(text) {
  return String(text ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/़/g, "")
    .replace(/ँ/g, "ं")
    .replace(/\s+/g, " ")
    .trim();
}

export const isDevanagari = (text) => /[ऀ-ॿ]/.test(String(text ?? ""));

/** Honorifics, Latin and Devanagari, in pairs. */
export const HONORIFICS = [
  ["ji", "जी"],
  ["sahab", "साहब"],
  ["bhai", "भाई"],
];

/** Surnames in both scripts, for a customer the shop has not seen yet. */
export const NAMES = [
  ["Sharma", "शर्मा"],
  ["Verma", "वर्मा"],
  ["Gupta", "गुप्ता"],
  ["Mehta", "मेहता"],
  ["Yadav", "यादव"],
  ["Rao", "राव"],
  ["Nair", "नायर"],
  ["Bose", "बोस"],
  ["Khan", "खान"],
  ["Iyer", "अय्यर"],
  ["Joshi", "जोशी"],
  ["Patel", "पटेल"],
  ["Singh", "सिंह"],
  ["Dubey", "दुबे"],
  ["Thomas", "थॉमस"],
  ["Agarwal", "अग्रवाल"],
  ["Kapoor", "कपूर"],
  ["Jain", "जैन"],
  ["Khanna", "खन्ना"],
  ["Mishra", "मिश्रा"],
  ["Tiwari", "तिवारी"],
  ["Reddy", "रेड्डी"],
  ["Das", "दास"],
  ["Roy", "रॉय"],
  ["Shah", "शाह"],
  ["Malhotra", "मल्होत्रा"],
  ["Chopra", "चोपड़ा"],
  ["Bhatt", "भट्ट"],
  ["Desai", "देसाई"],
  ["Ghosh", "घोष"],
  ["Menon", "मेनन"],
  ["Pillai", "पिल्लै"],
  ["Naik", "नाइक"],
  ["Lal", "लाल"],
  ["Saxena", "सक्सेना"],
  ["Pandey", "पांडे"],
  ["Kumar", "कुमार"],
  ["Javed", "जावेद"],
];

/** Vehicle models in both scripts, with other spellings people use. */
export const VEHICLES = [
  { en: "Swift", hi: "स्विफ्ट", alt: ["स्विफ़्ट"] },
  { en: "WagonR", hi: "वैगनआर", alt: ["wagon r", "वैगन आर"] },
  { en: "Splendor", hi: "स्प्लेंडर", alt: ["splendour"] },
  { en: "i20", hi: "आई20", alt: ["i 20", "आई 20", "आई ट्वेंटी"] },
  { en: "Pulsar", hi: "पल्सर", alt: [] },
  { en: "Alto", hi: "ऑल्टो", alt: ["अल्टो"] },
  { en: "Bolero", hi: "बोलेरो", alt: [] },
  { en: "Dzire", hi: "डिज़ायर", alt: ["desire", "dezire"] },
  { en: "Access", hi: "एक्सेस", alt: [] },
  { en: "Activa", hi: "एक्टिवा", alt: ["activa", "एक्टिवा"] },
  { en: "Innova", hi: "इनोवा", alt: [] },
  { en: "City", hi: "सिटी", alt: [] },
  { en: "Creta", hi: "क्रेटा", alt: [] },
  { en: "Ertiga", hi: "अर्टिगा", alt: [] },
  { en: "Brezza", hi: "ब्रेज़ा", alt: [] },
  { en: "Nexon", hi: "नेक्सॉन", alt: [] },
  { en: "Scooty", hi: "स्कूटी", alt: [] },
  { en: "Jupiter", hi: "जुपिटर", alt: [] },
  { en: "Platina", hi: "प्लेटिना", alt: [] },
  { en: "Thar", hi: "थार", alt: [] },
  { en: "Baleno", hi: "बलेनो", alt: [] },
  { en: "Bullet", hi: "बुलेट", alt: [] },
];

/**
 * Known phrases. `all` is a list of groups: the clause must hold one spelling of every group.
 * `ctx`, when present, must be found somewhere in the whole sentence. `cost` marks a part that is
 * asked for (a cost request when an estimate comes with it).
 */
const PHRASE_LIST = [
  {
    slot: "diagnosis",
    all: [
      ["mcb", "एमसीबी"],
      ["trip", "ट्रिप", "tripping"],
    ],
    hi: "एमसीबी बार-बार ट्रिप हो रहा था",
    en: "The MCB kept tripping",
  },
  {
    slot: "work_done",
    all: [
      [
        "naya mcb lagaya",
        "नया mcb लगाया",
        "नया एमसीबी लगाया",
        "fitted a new mcb",
        "fitted a new one",
      ],
    ],
    ctx: ["mcb", "एमसीबी"],
    hi: "नया एमसीबी लगाया",
    en: "Fitted a new MCB",
  },
  {
    slot: "diagnosis",
    all: [
      ["brake pad", "ब्रेक पैड"],
      ["ghis", "घिस", "worn"],
      ["aage", "आगे", "front"],
    ],
    hi: "आगे के ब्रेक पैड घिस गए हैं",
    en: "Front brake pads are worn",
  },
  {
    slot: "needs",
    all: [["naye lagane padenge", "नए लगाने पड़ेंगे", "new ones are needed", "new ones needed"]],
    hi: "नए लगाने पड़ेंगे",
    en: "new ones needed",
  },
  {
    slot: "work_done",
    all: [
      [
        "naye brake pad laga diye",
        "naye brake pad lagaye",
        "नए brake pad लगा दिए",
        "नए ब्रेक पैड लगा दिए",
        "fitted new brake pads",
        "brake pad laga diye",
        "ब्रेक पैड लगा दिए",
        "fitted brake pads",
      ],
    ],
    hi: "नए ब्रेक पैड लगा दिए",
    en: "Fitted new brake pads",
  },
  {
    slot: "diagnosis",
    all: [
      [
        "self start nahi ho raha",
        "self start नहीं हो रहा",
        "सेल्फ स्टार्ट नहीं हो रहा",
        "self start is not working",
      ],
    ],
    hi: "सेल्फ स्टार्ट नहीं हो रहा",
    en: "Self start is not working",
  },
  {
    slot: "needs",
    cost: true,
    all: [
      [
        "chain set chahiye",
        "चेन सेट चाहिए",
        "chain set चाहिए",
        "needs a chain set",
        "need a chain set",
        "chain set is needed",
      ],
    ],
    hi: "चेन सेट चाहिए",
    en: "Needs a chain set",
  },
  {
    slot: "needs",
    cost: true,
    all: [["battery chahiye", "बैटरी चाहिए", "needs a battery", "battery is needed"]],
    hi: "बैटरी चाहिए",
    en: "Needs a battery",
  },
  {
    slot: "work_done",
    all: [
      [
        "pankhe ka capacitor badla",
        "fan ka capacitor badla",
        "पंखे का कैपेसिटर बदला",
        "पंखे का capacitor बदला",
        "replaced the fan capacitor",
      ],
    ],
    hi: "पंखे का कैपेसिटर बदला",
    en: "Replaced the fan capacitor",
  },
  {
    slot: "work_done",
    all: [
      [
        "pankhe ka regulator badla",
        "fan ka regulator badla",
        "पंखे का रेगुलेटर बदला",
        "replaced the fan regulator",
      ],
    ],
    hi: "पंखे का रेगुलेटर बदला",
    en: "Replaced the fan regulator",
  },
  {
    slot: "work_done",
    all: [
      [
        "rasoi mein socket lagaya",
        "kitchen mein socket lagaya",
        "रसोई में सॉकेट लगाया",
        "fitted a socket in the kitchen",
      ],
    ],
    hi: "रसोई में सॉकेट लगाया",
    en: "Fitted a socket in the kitchen",
  },
  {
    slot: "work_done",
    all: [["geyser ka thermostat badla", "गीज़र का थर्मोस्टैट बदला", "replaced the geyser thermostat"]],
    hi: "गीज़र का थर्मोस्टैट बदला",
    en: "Replaced the geyser thermostat",
  },
  {
    slot: "work_done",
    all: [["tubelight lagayi", "tube light lagayi", "ट्यूबलाइट लगाई", "fitted a tube light"]],
    hi: "ट्यूबलाइट लगाई",
    en: "Fitted a tube light",
  },
  {
    slot: "work_done",
    all: [["doorbell lagayi", "door bell lagayi", "डोरबेल लगाई", "fitted a doorbell"]],
    hi: "डोरबेल लगाई",
    en: "Fitted a doorbell",
  },
  {
    slot: "work_done",
    all: [["ac ki gas bhari", "ac gas bhari", "एसी की गैस भरी", "refilled the ac gas"]],
    hi: "एसी की गैस भरी",
    en: "Refilled the AC gas",
  },
  {
    slot: "work_done",
    all: [["clutch plate badli", "क्लच प्लेट बदली", "replaced the clutch plate"]],
    hi: "क्लच प्लेट बदली",
    en: "Replaced the clutch plate",
  },
  {
    slot: "work_done",
    all: [["clutch cable badli", "क्लच केबल बदली", "replaced the clutch cable"]],
    hi: "क्लच केबल बदली",
    en: "Replaced the clutch cable",
  },
  {
    slot: "work_done",
    all: [["brake oil badla", "ब्रेक ऑयल बदला", "changed the brake oil"]],
    hi: "ब्रेक ऑयल बदला",
    en: "Changed the brake oil",
  },
];

export const PHRASES = PHRASE_LIST.map((phrase) => ({
  ...phrase,
  all: phrase.all.map((group) => group.map(key)),
  ctx: phrase.ctx ? phrase.ctx.map(key) : null,
}));

/** Whole sentences the canvas draws, with the amount they carry. */
const SENTENCE_LIST = [
  {
    all: [
      ["mcb", "एमसीबी"],
      ["trip", "ट्रिप"],
      ["sharma", "शर्मा"],
    ],
    amount: 450,
    hi: "शर्मा जी के घर एमसीबी बार-बार ट्रिप हो रहा था, नया एमसीबी लगाया, साढ़े चार सौ रुपये लिए।",
    en: "At Sharma ji’s house the MCB kept tripping. Fitted a new one. Took 450 rupees.",
  },
  {
    all: [
      ["brake", "ब्रेक"],
      ["ghis", "घिस", "worn"],
      ["swift", "स्विफ्ट"],
    ],
    amount: 1500,
    hi: "शर्मा जी की स्विफ्ट, आगे के ब्रेक पैड घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।",
    en: "Sharma ji’s Swift: the front brake pads are worn. New ones are needed. It will cost 1,500 rupees.",
  },
  {
    all: [
      ["brake", "ब्रेक"],
      ["laga diye", "लगा दिए", "fitted new"],
      ["swift", "स्विफ्ट"],
    ],
    amount: 1500,
    hi: "शर्मा जी की स्विफ्ट, नए ब्रेक पैड लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी।",
    en: "Sharma ji’s Swift: fitted new brake pads, 1,500 rupees, car handed over.",
  },
  {
    all: [
      ["chain set", "चेन सेट"],
      ["chahiye", "चाहिए", "needed", "needs"],
    ],
    amount: 1800,
    hi: "चेन सेट चाहिए, अठारह सौ का खर्चा है।",
    en: "A chain set is needed. It will cost 1,800 rupees.",
  },
];

const SENTENCES = SENTENCE_LIST.map((s) => ({ ...s, all: s.all.map((group) => group.map(key)) }));

/** The drawn pair of a whole sentence, or the words as said on both sides. */
export function sentenceLine(raw, wholeKey, amount) {
  const found = SENTENCES.find(
    (s) => s.amount === amount && s.all.every((group) => group.some((w) => wholeKey.includes(w))),
  );
  return found ? { hi: found.hi, en: found.en } : { hi: raw, en: raw };
}

const cap = (word) => word.charAt(0).toUpperCase() + word.slice(1);

/** A spoken name with its honorific, in both scripts when the surname is a known one. */
export function namePair(nameRaw, honorificRaw) {
  const honorific = HONORIFICS.find(
    ([en, hi]) => key(honorificRaw) === en || key(honorificRaw) === key(hi),
  );
  const [honEn, honHi] = honorific ?? [honorificRaw, honorificRaw];
  const said = key(nameRaw).replace(/w/g, "v");
  const found = NAMES.find(
    ([en, hi]) => key(en).replace(/w/g, "v") === said || key(hi) === key(nameRaw),
  );
  if (isDevanagari(nameRaw)) {
    return { name: found ? `${found[0]} ${honEn}` : null, name_hi: `${nameRaw} ${honHi}` };
  }
  return { name: `${cap(nameRaw)} ${honEn}`, name_hi: found ? `${found[1]} ${honHi}` : null };
}

/** A known name in the other script, or null. Used when a name is typed in Devanagari. */
export function latinName(text) {
  const words = String(text).trim().split(/\s+/);
  const out = [];
  for (const word of words) {
    const name = NAMES.find(([, hi]) => key(hi) === key(word));
    const honorific = HONORIFICS.find(([, hi]) => key(hi) === key(word));
    if (name) out.push(name[0]);
    else if (honorific) out.push(honorific[0]);
    else return null;
  }
  return out.join(" ");
}

/** A vehicle model of the list, by any of its spellings (spaces ignored). */
export function findVehicleModel(compactKey) {
  return (
    VEHICLES.find((v) =>
      [v.en, v.hi, ...v.alt].some((form) => key(form).replace(/ /g, "") === compactKey),
    ) ?? null
  );
}
