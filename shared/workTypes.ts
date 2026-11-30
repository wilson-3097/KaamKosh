// kn, bn, ta, mr, te: draft, needs native review.
// Work types per trade and their keywords (design 6.7 and Appendix B, P1 item 10). A job's type is the first type,
// in list order, one of whose words appears in its complaint or its updates' finding, work or parts; else "other".
// A new profession is a new entry here, not a table change.
import type { Line } from "./strings.ts";
import type { Trade } from "./trades.ts";

export type WorkType = {
  id: string;
  label: Line;
  /** Comma-separated words, matched whole in text of either script. */
  latin: string;
  /** Devanagari forms added to the Latin ones. */
  deva: string;
};

export const OTHER_WORK = "other";
export const OTHER_WORK_LABEL: Line = {
  hi: "बाकी काम",
  en: "Other work",
  kn: "ಬೇರೆ ಕೆಲಸ",
  bn: "অন্য কাজ",
  ta: "வேறு வேலை",
  mr: "इतर काम",
  te: "ఇతర పని",
};

export const WORK_TYPES: Record<Trade, WorkType[]> = {
  electrician: [
    {
      id: "wiring",
      label: {
        hi: "Wiring",
        en: "Wiring",
        kn: "ವೈರಿಂಗ್",
        bn: "ওয়্যারিং",
        ta: "வயரிங்",
        mr: "वायरिंग",
        te: "వైరింగ్",
      },
      latin: "wiring, taar, wire, fitting",
      deva: "तार",
    },
    {
      id: "mcb_fuse",
      label: {
        hi: "MCB और fuse",
        en: "MCB and fuse",
        kn: "MCB ಮತ್ತು ಫ್ಯೂಸ್",
        bn: "MCB আর ফিউজ",
        ta: "MCB மற்றும் ஃபியூஸ்",
        mr: "एमसीबी आणि फ्यूज",
        te: "ఎంసీబీ మరియు ఫ్యూజ్",
      },
      latin: "mcb, fuse, trip, db",
      deva: "",
    },
    {
      id: "fan",
      label: { hi: "पंखा", en: "Fan", kn: "ಫ್ಯಾನ್", bn: "পাখা", ta: "ஃபேன்", mr: "पंखा", te: "ఫ్యాన్" },
      latin: "pankha, pankhe, fan, regulator",
      deva: "पंखा, पंखे",
    },
    {
      id: "appliance",
      label: {
        hi: "Geyser और appliance",
        en: "Geyser and appliances",
        kn: "ಗೀಸರ್ ಮತ್ತು ಉಪಕರಣಗಳು",
        bn: "গিজার আর যন্ত্রপাতি",
        ta: "கீசர் மற்றும் சாதனங்கள்",
        mr: "गिझर आणि उपकरणे",
        te: "గీజర్ మరియు ఉపకరణాలు",
      },
      latin: "geyser, heater, iron, mixer, cooler, motor",
      deva: "गीज़र",
    },
    {
      id: "switch_socket",
      label: {
        hi: "Switch और socket",
        en: "Switch and socket",
        kn: "ಸ್ವಿಚ್ ಮತ್ತು ಸಾಕೆಟ್",
        bn: "সুইচ আর সকেট",
        ta: "ஸ்விட்ச் மற்றும் சாக்கெட்",
        mr: "स्विच आणि सॉकेट",
        te: "స్విచ్ మరియు సాకెట్",
      },
      latin: "switch, socket, board",
      deva: "",
    },
    {
      id: "inverter_battery",
      label: {
        hi: "Inverter और battery",
        en: "Inverter and battery",
        kn: "ಇನ್ವರ್ಟರ್ ಮತ್ತು ಬ್ಯಾಟರಿ",
        bn: "ইনভার্টার আর ব্যাটারি",
        ta: "இன்வெர்ட்டர் மற்றும் பேட்டரி",
        mr: "इन्व्हर्टर आणि बॅटरी",
        te: "ఇన్వర్టర్ మరియు బ్యాటరీ",
      },
      latin: "inverter, battery",
      deva: "",
    },
    {
      id: "lights",
      label: {
        hi: "बत्ती",
        en: "Lights",
        kn: "ದೀಪಗಳು",
        bn: "বাতি",
        ta: "விளக்குகள்",
        mr: "दिवे",
        te: "లైట్లు",
      },
      latin: "light, tubelight, bulb, led",
      deva: "बत्ती",
    },
  ],
  vehicle: [
    {
      id: "brakes",
      label: {
        hi: "Brake",
        en: "Brakes",
        kn: "ಬ್ರೇಕ್",
        bn: "ব্রেক",
        ta: "பிரேக்",
        mr: "ब्रेक",
        te: "బ్రేక్",
      },
      latin: "brake, pad, disc",
      deva: "ब्रेक",
    },
    {
      id: "clutch_gears",
      label: {
        hi: "Clutch और gear",
        en: "Clutch and gears",
        kn: "ಕ್ಲಚ್ ಮತ್ತು ಗಿಯರ್",
        bn: "ক্লাচ আর গিয়ার",
        ta: "கிளட்ச் மற்றும் கியர்",
        mr: "क्लच आणि गिअर",
        te: "క్లచ్ మరియు గేర్",
      },
      latin: "clutch, gear",
      deva: "क्लच",
    },
    {
      id: "battery_electrical",
      label: {
        hi: "Battery और bijli",
        en: "Battery and electrical",
        kn: "ಬ್ಯಾಟರಿ ಮತ್ತು ವಿದ್ಯುತ್",
        bn: "ব্যাটারি আর বিদ্যুৎ",
        ta: "பேட்டரி மற்றும் மின்சாரம்",
        mr: "बॅटरी आणि इलेक्ट्रिकल",
        te: "బ్యాటరీ మరియు ఎలక్ట్రికల్",
      },
      latin: "battery, self, start, light, wiring",
      deva: "",
    },
    {
      id: "chain_tyres",
      label: {
        hi: "Chain और tyre",
        en: "Chain and tyres",
        kn: "ಚೈನ್ ಮತ್ತು ಟೈರ್",
        bn: "চেন আর টায়ার",
        ta: "செயின் மற்றும் டயர்",
        mr: "चेन आणि टायर",
        te: "చైన్ మరియు టైర్లు",
      },
      latin: "chain, sprocket, tyre, tire, puncture",
      deva: "चेन, टायर",
    },
    {
      id: "engine_oil",
      label: {
        hi: "Engine और oil",
        en: "Engine and oil",
        kn: "ಎಂಜಿನ್ ಮತ್ತು ಆಯಿಲ್",
        bn: "ইঞ্জিন আর অয়েল",
        ta: "என்ஜின் மற்றும் ஆயில்",
        mr: "इंजिन आणि ऑइल",
        te: "ఇంజిన్ మరియు ఆయిల్",
      },
      latin: "engine, oil, service, tuning, filter",
      deva: "इंजन",
    },
    {
      id: "body",
      label: { hi: "Body", en: "Body", kn: "ಬಾಡಿ", bn: "বডি", ta: "பாடி", mr: "बॉडी", te: "బాడీ" },
      latin: "dent, paint, body, glass",
      deva: "",
    },
  ],
  general: [],
};

/** The label of a work type id of any trade; "other" and unknown ids read as other work. */
export function workTypeLabel(id: string): Line {
  for (const list of Object.values(WORK_TYPES)) {
    const t = list.find((x) => x.id === id);
    if (t) return t.label;
  }
  return OTHER_WORK_LABEL;
}
