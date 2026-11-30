// kn, bn, ta, mr, te: draft, needs native review.
// The receipt of every reply (voice-first plan, Phase 4): what happened, what was updated, whether it worked, why
// not, and what to do next. Built from the response itself, so no reply can lack one.
import type { Line } from "@kaamkosh/shared/strings";
import type { Heard, JobSummary, NextAction, Receipt, SayResponse } from "@kaamkosh/shared/types";
import { JOB_3 } from "./lang3.ts";
import { findNumbers, phoneSpans, tokenize } from "./numbers.ts";

// kn, bn, ta, mr, te of a label, by its English text. A text with no entry here (an example sentence to say, which stays in
// the romanised words the parser reads) is carried over in English.
const T3: Record<string, [string, string, string]> = {
  Finding: ["ದೋಷ", "সমস্যা", "கோளாறு"],
  "Work done": ["ಮಾಡಿದ ಕೆಲಸ", "করা কাজ", "செய்த வேலை"],
  Needs: ["ಬೇಕಾದದ್ದು", "দরকার", "தேவை"],
  Amount: ["ಮೊತ್ತ", "টাকা", "தொகை"],
  "Amount type": ["ಮೊತ್ತದ ವಿಧ", "টাকার ধরন", "தொகை வகை"],
  Payment: ["ಪಾವತಿ", "পেমেন্ট", "பேமெண்ட்"],
  Status: ["ಸ್ಥಿತಿ", "অবস্থা", "நிலை"],
  With: ["ಯಾರ ಬಳಿ", "কার কাছে", "யாரிடம்"],
  Due: ["ಗಡುವು", "শেষ দিন", "கெடு தேதி"],
  Customer: ["ಗ್ರಾಹಕ", "কাস্টমার", "வாடிக்கையாளர்"],
  Vehicle: ["ವಾಹನ", "গাড়ি", "வாகனம்"],
  Complaint: ["ದೂರು", "অভিযোগ", "புகார்"],
  "Say it again": ["ಮತ್ತೆ ಹೇಳಿ", "আবার বলুন", "மீண்டும் சொல்லுங்கள்"],
  "Type it instead": ["ಟೈಪ್ ಮಾಡಿ", "লিখে জানান", "டைப் செய்யுங்கள்"],
  "Start a new job": ["ಹೊಸ job ಮಾಡಿ", "নতুন job বানান", "புதிய job உருவாக்குங்கள்"],
  "Open the job, or say the customer's name": [
    "job ತೆರೆಯಿರಿ, ಅಥವಾ ಗ್ರಾಹಕರ ಹೆಸರು ಹೇಳಿ",
    "job খুলুন, অথবা কাস্টমারের নাম বলুন",
    "job-ஐ திறக்கவும், அல்லது வாடிக்கையாளர் பெயரைச் சொல்லுங்கள்",
  ],
  "Say the customer's name": ["ಗ್ರಾಹಕರ ಹೆಸರು ಹೇಳಿ", "কাস্টমারের নাম বলুন", "வாடிக்கையாளர் பெயரைச் சொல்லுங்கள்"],
  "Say the customer or the vehicle": [
    "ಗ್ರಾಹಕ ಅಥವಾ ವಾಹನ ಹೇಳಿ",
    "কাস্টমার বা গাড়ি বলুন",
    "வாடிக்கையாளர் அல்லது வாகனத்தைச் சொல்லுங்கள்",
  ],
  "Try again, closer to the mic": [
    "ಮೈಕ್ ಹತ್ತಿರ ಹೇಳಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
    "মাইকের কাছে বলে আবার চেষ্টা করুন",
    "மைக் அருகில் பேசி மீண்டும் முயற்சி செய்யுங்கள்",
  ],
  "Retry when the network is back": [
    "ನೆಟ್ವರ್ಕ್ ಬಂದಾಗ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
    "নেটওয়ার্ক এলে আবার চেষ্টা করুন",
    "நெட்வொர்க் வந்ததும் மீண்டும் முயற்சி செய்யுங்கள்",
  ],
  "Ask the manager": ["ಮ್ಯಾನೇಜರ್ ಬಳಿ ಕೇಳಿ", "ম্যানেজারকে বলুন", "மேனேஜரிடம் கேளுங்கள்"],
  "You can still note a payment": ["ಪಾವತಿ ಬರೆಯಬಹುದು", "পেমেন্ট নোট করতে পারেন", "பேமெண்ட் குறிப்பிடலாம்"],
  "Ask the manager to change it": [
    "ಬದಲಾಯಿಸಲು ಮ್ಯಾನೇಜರ್ ಬಳಿ ಹೇಳಿ",
    "বদলাতে ম্যানেজারকে বলুন",
    "மாற்ற மேனேஜரிடம் சொல்லுங்கள்",
  ],
  "Say a new update": ["ಹೊಸ ಅಪ್ಡೇಟ್ ಹೇಳಿ", "নতুন আপডেট বলুন", "புதிய அப்டேட் சொல்லுங்கள்"],
  "Nothing to do": ["ಏನೂ ಮಾಡಬೇಕಿಲ್ಲ", "কিছু করার নেই", "ஒன்றும் செய்ய வேண்டியதில்லை"],
  "Open the job and edit it by tap": [
    "job ತೆರೆದು ಟ್ಯಾಪ್ ಮಾಡಿ ಬದಲಾಯಿಸಿ",
    "job খুলে ট্যাপ করে বদলান",
    "job-ஐ திறந்து தட்டி மாற்றுங்கள்",
  ],
  "Ask about earnings, spending or pending money": [
    "ಗಳಿಕೆ, ಖರ್ಚು ಅಥವಾ ಬಾಕಿ ಹಣ ಕೇಳಿ",
    "আয়, খরচ বা বাকি টাকার কথা জিজ্ঞেস করুন",
    "வருமானம், செலவு அல்லது பாக்கி பணத்தைப் பற்றி கேளுங்கள்",
  ],
  "Nothing more to do": ["ಇನ್ನೇನೂ ಮಾಡಬೇಕಿಲ್ಲ", "আর কিছু করার নেই", "வேறு எதுவும் செய்ய வேண்டியதில்லை"],
  "Say why": ["ಕಾರಣ ಹೇಳಿ", "কারণ বলুন", "காரணம் சொல்லுங்கள்"],
  "Nothing waits for you": [
    "ನಿಮಗೆ ಯಾವುದೂ ಬಾಕಿ ಇಲ್ಲ",
    "আপনার জন্য কিছু বাকি নেই",
    "உங்களுக்கு எதுவும் பாக்கி இல்லை",
  ],
  "The amount was not clear, so none was saved.": [
    "ಮೊತ್ತ ಸ್ಪಷ್ಟವಿರಲಿಲ್ಲ, ಹಾಗಾಗಿ ಮೊತ್ತ ಸೇವ್ ಆಗಿಲ್ಲ.",
    "টাকার অঙ্ক পরিষ্কার ছিল না, তাই সেভ হয়নি।",
    "தொகை தெளிவாக இல்லை, அதனால் தொகை சேவ் ஆகவில்லை.",
  ],
  "Two amounts were said; the first was kept.": [
    "ಎರಡು ಮೊತ್ತ ಹೇಳಿದ್ದೀರಿ; ಮೊದಲನೆಯದನ್ನು ಇಟ್ಟಿದ್ದೇನೆ.",
    "দুটো টাকার অঙ্ক বলেছেন; প্রথমটা রাখা হয়েছে।",
    "இரண்டு தொகை சொன்னீர்கள்; முதலாவதை எடுத்துக்கொண்டேன்.",
  ],
  "Undo this": ["ಇದನ್ನು ತೆಗೆಯಿರಿ", "এটা সরান", "இதை நீக்குங்கள்"],
  "Say the amount again": ["ಮೊತ್ತ ಮತ್ತೆ ಹೇಳಿ", "টাকা আবার বলুন", "தொகையை மீண்டும் சொல்லுங்கள்"],
  "To change it, say the right amount": [
    "ಬದಲಾಯಿಸಲು ಸರಿಯಾದ ಮೊತ್ತ ಹೇಳಿ",
    "বদলাতে সঠিক টাকার অঙ্ক বলুন",
    "மாற்ற சரியான தொகையைச் சொல்லுங்கள்",
  ],
  "Say more for this job, no name needed": [
    "ಈ job ಬಗ್ಗೆ ಇನ್ನಷ್ಟು ಹೇಳಿ, ಹೆಸರು ಬೇಡ",
    "এই job নিয়ে আরও বলুন, নাম লাগবে না",
    "இந்த job பற்றி மேலும் சொல்லுங்கள், பெயர் தேவையில்லை",
  ],
  "A payment note": ["ಪಾವತಿ ಟಿಪ್ಪಣಿ", "পেমেন্ট নোট", "பேமெண்ட் குறிப்பு"],
  "See the answer": ["ಉತ್ತರ ನೋಡಿ", "উত্তর দেখুন", "பதிலைப் பாருங்கள்"],
  "Try again": ["ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ", "আবার চেষ্টা করুন", "மீண்டும் முயற்சி செய்யுங்கள்"],
  "Save it": ["ಸೇವ್ ಮಾಡಿ", "সেভ করুন", "சேவ் செய்யுங்கள்"],
  Cancel: ["ರದ್ದು ಮಾಡಿ", "বাতিল করুন", "ரத்து செய்யுங்கள்"],
};
// mr and te of the same labels, by the same English text.
const T2: Record<string, [string, string]> = {
  Finding: ["बिघाड", "సమస్య"],
  "Work done": ["केलेले काम", "చేసిన పని"],
  Needs: ["हवे", "కావాల్సింది"],
  Amount: ["रक्कम", "మొత్తం"],
  "Amount type": ["रकमेचा प्रकार", "మొత్తం రకం"],
  Payment: ["पेमेंट", "పేమెంట్"],
  Status: ["स्थिती", "స్థితి"],
  With: ["कोणाकडे", "ఎవరి దగ్గర"],
  Due: ["मुदत", "గడువు"],
  Customer: ["ग्राहक", "కస్టమర్"],
  Vehicle: ["गाडी", "వాహనం"],
  Complaint: ["तक्रार", "ఫిర్యాదు"],
  "Say it again": ["पुन्हा सांगा", "మళ్ళీ చెప్పండి"],
  "Type it instead": ["टाइप करा", "టైప్ చేయండి"],
  "Start a new job": ["नवीन जॉब बनवा", "కొత్త జాబ్ చేయండి"],
  "Open the job, or say the customer's name": [
    "जॉब उघडा, किंवा ग्राहकाचे नाव सांगा",
    "జాబ్ తెరవండి, లేదా కస్టమర్ పేరు చెప్పండి",
  ],
  "Say the customer's name": ["ग्राहकाचे नाव सांगा", "కస్టమర్ పేరు చెప్పండి"],
  "Say the customer or the vehicle": ["ग्राहक किंवा गाडी सांगा", "కస్టమర్ లేదా వాహనం చెప్పండి"],
  "Try again, closer to the mic": ["माइकजवळ बोलून पुन्हा प्रयत्न करा", "మైక్ దగ్గర చెప్పి మళ్ళీ ప్రయత్నించండి"],
  "Retry when the network is back": ["नेटवर्क आल्यावर पुन्हा प्रयत्न करा", "నెట్వర్క్ వచ్చాక మళ్ళీ ప్రయత్నించండి"],
  "Ask the manager": ["मॅनेजरला विचारा", "మేనేజర్ ని అడగండి"],
  "You can still note a payment": ["पेमेंट लिहिता येईल", "పేమెంట్ రాయవచ్చు"],
  "Ask the manager to change it": ["बदलण्यासाठी मॅनेजरला सांगा", "మార్చడానికి మేనేజర్ కి చెప్పండి"],
  "Say a new update": ["नवीन अपडेट सांगा", "కొత్త అప్డేట్ చెప్పండి"],
  "Nothing to do": ["काही करायचे नाही", "ఏమీ చేయాల్సిన పని లేదు"],
  "Open the job and edit it by tap": ["जॉब उघडून टॅप करून बदला", "జాబ్ తెరిచి ట్యాప్ చేసి మార్చండి"],
  "Ask about earnings, spending or pending money": [
    "कमाई, खर्च किंवा बाकी पैशांबद्दल विचारा",
    "సంపాదన, ఖర్చు లేదా బాకీ డబ్బు గురించి అడగండి",
  ],
  "Nothing more to do": ["आणखी काही करायचे नाही", "ఇంకేమీ చేయాల్సిన పని లేదు"],
  "Say why": ["कारण सांगा", "కారణం చెప్పండి"],
  "Nothing waits for you": ["तुमच्यासाठी काहीही बाकी नाही", "మీ కోసం ఏదీ బాకీ లేదు"],
  "The amount was not clear, so none was saved.": [
    "रक्कम स्पष्ट नव्हती, म्हणून रक्कम सेव्ह झाली नाही.",
    "మొత్తం స్పష్టంగా లేదు, అందుకే మొత్తం సేవ్ కాలేదు.",
  ],
  "Two amounts were said; the first was kept.": [
    "दोन रकमा सांगितल्या; पहिली ठेवली.",
    "రెండు మొత్తాలు చెప్పారు; మొదటిది ఉంచాను.",
  ],
  "Undo this": ["हे काढा", "దీన్ని తీసేయండి"],
  "Say the amount again": ["रक्कम पुन्हा सांगा", "మొత్తం మళ్ళీ చెప్పండి"],
  "To change it, say the right amount": ["बदलण्यासाठी योग्य रक्कम सांगा", "మార్చడానికి సరైన మొత్తం చెప్పండి"],
  "Say more for this job, no name needed": [
    "या जॉबबद्दल आणखी सांगा, नाव नको",
    "ఈ జాబ్ గురించి ఇంకా చెప్పండి, పేరు అవసరం లేదు",
  ],
  "A payment note": ["पेमेंट नोंद", "పేమెంట్ నోట్"],
  "See the answer": ["उत्तर पहा", "సమాధానం చూడండి"],
  "Try again": ["पुन्हा प्रयत्न करा", "మళ్ళీ ప్రయత్నించండి"],
  "Save it": ["सेव्ह करा", "సేవ్ చేయండి"],
  Cancel: ["रद्द करा", "రద్దు చేయండి"],
};
function L(en: string, hi: string, three?: [string, string, string, string?, string?]): Line {
  const [kn, bn, ta] = three ?? T3[en] ?? [en, en, en];
  const [mr, te] = three ? [three[3] ?? en, three[4] ?? en] : (T2[en] ?? [en, en]);
  return { en, hi, kn, bn, ta, mr, te };
}
const FIELD_LABEL: Record<string, Line> = {
  diagnosis: L("Finding", "समस्या"),
  work_done: L("Work done", "काम"),
  needs: L("Needs", "ज़रूरत"),
  amount: L("Amount", "रकम"),
  amount_kind: L("Amount type", "रकम का प्रकार"),
  payment: L("Payment", "पेमेंट"),
  status: L("Status", "स्थिति"),
  assignee: L("With", "किसके पास"),
  due: L("Due", "कब तक"),
  customer: L("Customer", "ग्राहक"),
  vehicle: L("Vehicle", "गाड़ी"),
  complaint: L("Complaint", "शिकायत"),
};

type Reason = { code: string; next: NextAction[] };
const SAY_AGAIN: NextAction = {
  action: "say",
  label: L("Say it again", "दोबारा बोलिए"),
  hint: L(
    "Sharma ji ki Swift, brake pad lagaye, 1500 liye",
    "शर्मा जी की स्विफ्ट, ब्रेक पैड लगाए, 1500 लिए",
  ),
};
const TYPE: NextAction = { action: "type", label: L("Type it instead", "लिखकर बताइए") };

// The failure replies of say/reply.ts, by their English text (the set is closed): code, and what to do about it.
const REASONS: [RegExp, Reason][] = [
  [
    /^No open job by that name/,
    {
      code: "no_open_job",
      next: [
        {
          action: "say",
          label: L("Start a new job", "नया जॉब बनाइए"),
          hint: L("Naya job, <name>, <vehicle>, <complaint>", "नया जॉब, <नाम>, <गाड़ी>, <शिकायत>"),
        },
      ],
    },
  ],
  [
    /^Which job\?/,
    {
      code: "job_unclear",
      next: [
        {
          action: "say",
          label: L("Open the job, or say the customer's name", "जॉब खोलिए, या ग्राहक का नाम बोलिए"),
          hint: L("Sharma ji ki Swift ...", "शर्मा जी की स्विफ्ट ..."),
        },
      ],
    },
  ],
  [
    /^Whose\?/,
    {
      code: "name_missing",
      next: [
        {
          action: "say",
          label: L("Say the customer's name", "ग्राहक का नाम बोलिए"),
          hint: L("Sharma ji ...", "शर्मा जी ..."),
        },
      ],
    },
  ],
  [
    /^Say the customer or the vehicle/,
    {
      code: "name_missing",
      next: [
        {
          action: "say",
          label: L("Say the customer or the vehicle", "ग्राहक या गाड़ी बोलिए"),
          hint: L("Sharma ji ki Swift ...", "शर्मा जी की स्विफ्ट ..."),
        },
      ],
    },
  ],
  [/^Not understood|^Didn't understand/, { code: "not_understood", next: [SAY_AGAIN, TYPE] }],
  [
    /^Nothing heard|^No sound/,
    {
      code: "no_audio",
      next: [
        {
          action: "retry",
          label: L("Try again, closer to the mic", "माइक के पास बोलकर फिर कोशिश कीजिए"),
        },
        TYPE,
      ],
    },
  ],
  [
    /^No network/,
    {
      code: "no_network",
      next: [
        {
          action: "retry",
          label: L("Retry when the network is back", "नेटवर्क आने पर फिर कोशिश कीजिए"),
        },
        TYPE,
      ],
    },
  ],
  [/^No microphone here/, { code: "no_mic", next: [TYPE] }],
  [
    /^Only the manager/,
    {
      code: "not_allowed",
      next: [{ action: "ask_manager", label: L("Ask the manager", "मैनेजर से कहिए") }],
    },
  ],
  [
    /^This job is closed/,
    {
      code: "job_locked",
      next: [
        {
          action: "say",
          label: L("You can still note a payment", "पेमेंट नोट कर सकते हैं"),
          hint: L("1200 rupaye liye", "1200 रुपये लिए"),
        },
        {
          action: "ask_manager",
          label: L("Ask the manager to change it", "बदलने के लिए मैनेजर से कहिए"),
        },
      ],
    },
  ],
  [
    /^That job changed since/,
    {
      code: "undo_refused",
      next: [
        {
          action: "say",
          label: L("Say a new update", "नया अपडेट बोलिए"),
          hint: L("Nahi, 1200", "नहीं, 1200"),
        },
      ],
    },
  ],
  [
    /^Nothing to remove/,
    {
      code: "nothing_to_undo",
      next: [{ action: "ok", label: L("Nothing to do", "कुछ करना नहीं है") }],
    },
  ],
  [/^Nothing to change/, { code: "nothing_to_change", next: [SAY_AGAIN] }],
  [
    /can't be made by voice yet/,
    {
      code: "not_by_voice",
      next: [{ action: "ok", label: L("Open the job and edit it by tap", "जॉब खोलकर टैप से बदलिए") }],
    },
  ],
  [
    /^Not available yet|^No answer for that yet|doesn't work yet/,
    {
      code: "not_available",
      next: [
        {
          action: "ok",
          label: L("Ask about earnings, spending or pending money", "कमाई, खर्च या बाकी पैसे पूछिए"),
        },
      ],
    },
  ],
  [
    /^This cost request is already answered/,
    {
      code: "already_answered",
      next: [{ action: "ok", label: L("Nothing more to do", "कुछ करना नहीं है") }],
    },
  ],
  [
    /^Not sent back/,
    {
      code: "reason_needed",
      next: [
        {
          action: "say",
          label: L("Say why", "वजह बोलिए"),
          hint: L(
            "Customer ne mana kar diya / amount galat hai / zaroorat nahi",
            "ग्राहक ने मना कर दिया / रकम गलत है / ज़रूरत नहीं",
          ),
        },
      ],
    },
  ],
  [
    /^Nothing to decide here/,
    {
      code: "nothing_to_decide",
      next: [{ action: "ok", label: L("Nothing waits for you", "आपके लिए कुछ बाकी नहीं") }],
    },
  ],
  [/^Not saved\./, { code: "timed_out", next: [SAY_AGAIN] }],
];

const WARNINGS: [RegExp, string][] = [
  [/Amount not understood/, "amount_unclear"],
  [/Two amounts heard/, "two_amounts"],
];

const jobLabel = (j: JobSummary): Line => ({
  kn: `job ${j.number}${j.customer ? ` · ${j.customer}` : ""}${j.vehicle ? ` · ${j.vehicle}` : ""}`,
  bn: `job ${j.number}${j.customer ? ` · ${j.customer}` : ""}${j.vehicle ? ` · ${j.vehicle}` : ""}`,
  ta: `job ${j.number}${j.customer ? ` · ${j.customer}` : ""}${j.vehicle ? ` · ${j.vehicle}` : ""}`,
  mr: `${JOB_3.mr} ${j.number}${j.customer ? ` · ${j.customer}` : ""}${j.vehicle ? ` · ${j.vehicle}` : ""}`,
  te: `${JOB_3.te} ${j.number}${j.customer ? ` · ${j.customer}` : ""}${j.vehicle ? ` · ${j.vehicle}` : ""}`,
  en: `Job ${j.number}${j.customer ? ` · ${j.customer}` : ""}${j.vehicle ? ` · ${j.vehicle}` : ""}`,
  hi: `जॉब ${j.number}${j.customer_hi ? ` · ${j.customer_hi}` : ""}${j.vehicle_hi ? ` · ${j.vehicle_hi}` : ""}`,
});

const moneyOf = (j: JobSummary) => ({
  total: j.total,
  paid: j.paid,
  advance: j.advance,
  due_amount: j.due_amount,
  payment: j.payment,
});

const WAS_SAID_OPTIONAL: Line = L(
  "Say more for this job, no name needed",
  "इसी जॉब के बारे में और बोलिए, नाम नहीं चाहिए",
);

/** The receipt of a response. `items` are the job's line items (read by the caller for a saved card). */
export function receiptOf(res: SayResponse, items: Receipt["items"] = []): Receipt | undefined {
  const card = res.card;
  if (!card) return undefined;
  const what: Line = res.reply ?? L("", "");
  const base: Receipt = {
    status: "done",
    ok: true,
    saved: false,
    what,
    changes: [],
    created: [],
    updated: [],
    removed: [],
    reason: null,
    warnings: [],
    next: [],
    job: null,
    items: [],
    money: null,
  };

  if (card.kind === "saved") {
    const j = card.job;
    const label = jobLabel(j);
    const changes = card.changes.map((c) => ({
      field: c.field,
      label: FIELD_LABEL[c.field] ?? L(c.field, c.field),
      from: c.field === "amount" ? card.old_amount : null,
      to: c.value,
    }));
    const warnings = WARNINGS.filter(([re]) => re.test(what.en)).map(([, code]) => ({
      code,
      text:
        code === "amount_unclear"
          ? L(
              "The amount was not clear, so none was saved.",
              "रकम साफ़ नहीं थी, इसलिए रकम सेव नहीं हुई।",
            )
          : L("Two amounts were said; the first was kept.", "दो रकम सुनीं; पहली रखी।"),
    }));
    const next: NextAction[] = [];
    if (card.can_undo) next.push({ action: "undo", label: L("Undo this", "यह हटाइए") });
    for (const w of warnings)
      next.push(
        w.code === "amount_unclear"
          ? {
              action: "say",
              label: L("Say the amount again", "रकम दोबारा बोलिए"),
              hint: L("1500 rupaye", "1500 रुपये"),
            }
          : {
              action: "say",
              label: L("To change it, say the right amount", "बदलना हो तो सही रकम बोलिए"),
              hint: L("Nahi, 700", "नहीं, 700"),
            },
      );
    if (j.payment !== "received" && j.total > 0 && j.due_amount > 0)
      next.push({
        action: "say",
        label: L(
          `₹${j.due_amount} is due: say when it is received`,
          `₹${j.due_amount} बाकी है: मिलने पर बोलिए`,
          [
            `₹${j.due_amount} ಬಾಕಿ ಇದೆ: ಬಂದಾಗ ಹೇಳಿ`,
            `₹${j.due_amount} বাকি: পেলে বলুন`,
            `₹${j.due_amount} பாக்கி: வந்ததும் சொல்லுங்கள்`,
            `₹${j.due_amount} बाकी आहे: मिळाल्यावर सांगा`,
            `₹${j.due_amount} బాకీ ఉంది: వచ్చినప్పుడు చెప్పండి`,
          ],
        ),
        hint: L(`${j.due_amount} rupaye liye`, `${j.due_amount} रुपये लिए`),
      });
    next.push({
      action: "say",
      label: WAS_SAID_OPTIONAL,
      hint: L("Brake pad lagaye, 1500", "ब्रेक पैड लगाए, 1500"),
    });
    next.push({ action: "open_job", label: label, job_id: j.id });
    return {
      ...base,
      status: "saved",
      saved: true,
      changes,
      created: [
        ...(card.is_new ? [{ type: "job" as const, id: j.id, label }] : []),
        ...(items.length > 0
          ? [
              {
                type: "items" as const,
                id: null,
                label: L(`${items.length} priced tasks`, `${items.length} काम कीमत के साथ`, [
                  `${items.length} ಕೆಲಸ ಬೆಲೆಯೊಂದಿಗೆ`,
                  `${items.length}টা কাজ দামসহ`,
                  `${items.length} வேலை விலையுடன்`,
                  `${items.length} काम किमतीसह`,
                  `${items.length} పనులు ధరతో`,
                ]),
              },
            ]
          : []),
        ...(card.changes.some((c) => c.field === "amount_kind" && c.value === "payment")
          ? [{ type: "payment" as const, id: null, label: L("A payment note", "पेमेंट नोट") }]
          : []),
      ],
      updated: card.is_new ? [] : [{ type: "job", id: j.id, label }],
      warnings,
      next,
      job: j,
      items,
      money: moneyOf(j),
    };
  }

  if (card.kind === "answer") {
    const next: NextAction[] = [];
    for (const r of card.list.slice(0, 5))
      if (r.job_id !== null)
        next.push({ action: "open_job", label: L(r.title, r.title), job_id: r.job_id });
    return { ...base, status: "answered", next };
  }

  if (card.kind === "question") {
    return {
      ...base,
      status: "needs_input",
      ok: null,
      next: card.choices.map((c) => ({
        action: "choose" as const,
        label: L(c.title_t?.en ?? c.title, c.title_t?.hi ?? c.title, [
          c.title_t?.kn ?? c.title_t?.en ?? c.title,
          c.title_t?.bn ?? c.title_t?.en ?? c.title,
          c.title_t?.ta ?? c.title_t?.en ?? c.title,
          c.title_t?.mr ?? c.title_t?.en ?? c.title,
          c.title_t?.te ?? c.title_t?.en ?? c.title,
        ]),
        text: c.text,
        ...(c.job_id !== undefined && { job_id: c.job_id }),
        ...(c.create !== undefined && { create: c.create }),
      })),
    };
  }

  if (card.kind === "open_chat") {
    return {
      ...base,
      status: "answered",
      next: [{ action: "open_chat", label: L("See the answer", "जवाब देखिए"), text: card.text }],
    };
  }

  if (card.kind === "done") {
    const next: NextAction[] = [];
    if (card.can_undo) next.push({ action: "undo", label: L("Undo this", "यह हटाइए") });
    const jobs = card.jobs ?? [];
    return {
      ...base,
      status: "done",
      updated: jobs.map((j) => ({ type: "job" as const, id: j.id, label: jobLabel(j) })),
      removed: res.intent === "undo" ? [{ type: "update", id: null, label: what }] : [],
      next,
    };
  }

  // error
  const hit = REASONS.find(([re]) => re.test(what.en))?.[1];
  const next = [...(hit?.next ?? [SAY_AGAIN, TYPE])];
  if (card.retry && !next.some((n) => n.action === "retry"))
    next.unshift({ action: "retry", label: L("Try again", "फिर कोशिश कीजिए") });
  return {
    ...base,
    status: "failed",
    ok: false,
    reason: { code: hit?.code ?? "failed", text: what },
    next,
  };
}

/** The same receipt for a sentence that is read back and not yet saved: nothing is written, commit or cancel. */
export function heldReceipt(r: Receipt, heldId: string): Receipt {
  return {
    ...r,
    status: "held",
    saved: false,
    what: r.what,
    next: [
      { action: "commit", label: L("Save it", "सेव कीजिए"), held_id: heldId },
      { action: "cancel", label: L("Cancel", "रहने दीजिए"), held_id: heldId },
      ...r.next.filter((n) => n.action === "say"),
    ],
  };
}

/** The sentence as heard, with the parts the app should mark so a wrong amount or name is caught at a glance: each
 * amount (with its value), each phone number, and the customer's name when it was said. Null without a transcript. */
export function heardOf(transcript: string | null, card: SayResponse["card"]): Heard | null {
  if (!transcript) return null;
  const { tokens } = tokenize(transcript);
  const spans: Heard["spans"] = [];
  const phones = phoneSpans(
    tokens,
    transcript,
    /(phone|number|नंबर|नम्बर|mobile|मोबाइल)/i.test(transcript),
  );
  const inPhone = (i: number) => phones.some((p) => i >= p.start && i < p.end);
  for (const p of phones) {
    const a = tokens[p.start];
    const b = tokens[p.end - 1];
    if (a && b) spans.push({ start: a.start, end: b.end, kind: "phone" });
  }
  for (const n of findNumbers(tokens)) {
    if (inPhone(n.start)) continue;
    const a = tokens[n.start];
    const b = tokens[n.end - 1];
    if (!a || !b) continue;
    // not money: a time or a count ("3 din", "10 baje"), a job number ("job 142"), the digits of a number plate
    const next = tokens[n.end]?.norm ?? "";
    const prev = tokens[n.start - 1]?.norm ?? "";
    const plate = n.end - n.start === 1 && /^\d{4}$/.test(a.norm) && /^[a-z]{1,2}$/.test(prev);
    if (!n.hasCurrencyMark && (NOT_MONEY_AFTER.has(next) || NOT_MONEY_BEFORE.has(prev) || plate))
      continue;
    spans.push({ start: a.start, end: b.end, kind: "money", value: n.value });
  }
  const lower = transcript.toLowerCase();
  const named = (said: string | null | undefined) => {
    const bare = (said ?? "").replace(/\s+(ji|जी)$/i, "").trim();
    if (!bare) return false;
    const at = lower.indexOf(bare.toLowerCase());
    if (at < 0) return false;
    const letter = /[\p{L}\p{M}]/u;
    if (letter.test(transcript[at - 1] ?? "") || letter.test(transcript[at + bare.length] ?? ""))
      return false;
    spans.push({ start: at, end: at + bare.length, kind: "name" });
    return true;
  };
  if (card?.kind === "saved" && !named(card.job.customer)) named(card.job.customer_hi);
  return { text: transcript, spans: spans.sort((x, y) => x.start - y.start) };
}
const NOT_MONEY_AFTER = new Set(
  "din dino ghante ghanta minute min mins hafte hafta mahine mahina saal baje o'clock am pm days day hours hour weeks week दिन घंटे घंटा मिनट हफ्ते महीने साल बजे नंबर".split(
    " ",
  ),
);
const NOT_MONEY_BEFORE = new Set([
  "job",
  "jobs",
  "no",
  "number",
  "नंबर",
  "जॉब",
  "sector",
  "block",
  "phase",
  "gali",
  "सेक्टर",
]);

/** Romanised Hindi words that English never uses: a Latin-script sentence with one is Hindi. */
const ROMAN_HINDI = new Set(
  "ka ki ke hai hain tha kiya diya liya liye kitna kitne kya mera meri mujhe nahi nahin paisa baaki kal aaj abhi wala wali ghar kaam theek bhi aur ko lage laga hua hui".split(
    " ",
  ),
);

/**
 * Marathi words Hindi does not use: Devanagari text with one is Marathi. Both are written in Devanagari, so the
 * letters cannot tell them apart; the speech engine's language (`heard`) can, and so can these.
 */
const MARATHI_WORDS = new Set(
  "आहे आहेत आहेस नाही नव्हते नव्हता होते होता केले केला केली घेतले घेतला घेतली दिले दिला दिली झाले झाला झाली बदलला बदलली बदलले पाहिजे मला माझा माझी माझे तुमचे तुमच्या यांच्याकडे यांच्या यांचा यांची यांचे यांनी कडून आणि पैसे रुपये".split(
    " ",
  ),
);

/**
 * The language to answer in: the one the speaker's sentence is written in (a tie goes to Hindi). A sentence in Latin
 * letters is the language the speech engine heard (`heard`) unless that is English, and Hindi when its words are
 * romanised Hindi. Devanagari is Marathi when the engine heard Marathi or a Marathi-only word is in it. Null when
 * nothing was said (the app keeps its own setting).
 */
export function replyLangOf(
  transcript: string | null,
  heard?: "hi" | "en" | "kn" | "bn" | "ta" | "mr" | "te",
): "hi" | "en" | "kn" | "bn" | "ta" | "mr" | "te" | null {
  if (!transcript?.trim()) return null;
  const count = (re: RegExp) => (transcript.match(re) ?? []).length;
  const n = {
    hi: count(/[\u0900-\u097F]/g),
    en: count(/[A-Za-z]/g),
    kn: count(/[\u0C80-\u0CFF]/g),
    bn: count(/[\u0980-\u09FF]/g),
    ta: count(/[\u0B80-\u0BFF]/g),
    te: count(/[\u0C00-\u0C7F]/g),
  };
  const top = (Object.keys(n) as (keyof typeof n)[]).reduce(
    (m, k) => (n[k] > n[m] ? k : m),
    "hi" as keyof typeof n,
  );
  if (n[top] === 0) return null;
  if (top === "hi")
    return heard === "mr" ||
      (transcript.match(/[\u0900-\u097F]+/g) ?? []).some((w) => MARATHI_WORDS.has(w))
      ? "mr"
      : "hi";
  if (top !== "en") return top;
  if (heard && heard !== "en") return heard;
  return transcript
    .toLowerCase()
    .match(/[a-z]+/g)
    ?.some((w) => ROMAN_HINDI.has(w))
    ? "hi"
    : "en";
}
