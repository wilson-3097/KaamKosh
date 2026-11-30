// kn, bn, ta, mr, te: draft, needs native review.
// Helpers for the five extra languages of a Line. Words are tables by language; sentences take their words from
// them, so one template serves kn, bn, ta, mr and te. Free text and names are never translated, only placed.
import type { JobStatus } from "@kaamkosh/shared/types";

export type L3 = "kn" | "bn" | "ta" | "mr" | "te";
export type Tri = Record<L3, string>;
export const tri = (f: (l: L3) => string): Tri => ({
  kn: f("kn"),
  bn: f("bn"),
  ta: f("ta"),
  mr: f("mr"),
  te: f("te"),
});
/** The word for "job": kn, bn and ta keep the English one, mr and te write it in their script. */
export const JOB_3: Tri = { kn: "job", bn: "job", ta: "job", mr: "जॉब", te: "జాబ్" };
/** The sentence end of each script: Bengali uses the danda; Marathi and Telugu a full stop. */
export const STOP: Tri = { kn: ".", bn: "।", ta: ".", mr: ".", te: "." };

export const STATUS_3: Record<JobStatus, Tri> = {
  new: { kn: "ಹೊಸದು", bn: "নতুন", ta: "புதியது", mr: "नवीन", te: "కొత్తది" },
  in_progress: {
    kn: "ಕೆಲಸ ನಡೆಯುತ್ತಿದೆ",
    bn: "কাজ চলছে",
    ta: "வேலை நடக்கிறது",
    mr: "काम चालू आहे",
    te: "పని జరుగుతోంది",
  },
  waiting_parts: {
    kn: "ಪಾರ್ಟ್ಸ್ ಕಾಯುತ್ತಿದೆ",
    bn: "পার্টসের অপেক্ষা",
    ta: "பார்ட்ஸ் காத்திருப்பு",
    mr: "पार्ट्सची वाट",
    te: "పార్ట్స్ కోసం ఎదురుచూపు",
  },
  completed: { kn: "ಮುಗಿದಿದೆ", bn: "শেষ", ta: "முடிந்தது", mr: "पूर्ण", te: "పూర్తయింది" },
};

const t3 = (kn: string, bn: string, ta: string, mr: string, te: string): Tri => ({
  kn,
  bn,
  ta,
  mr,
  te,
});
/** Month names, full and short, January first. */
export const MONTH_FULL_3: Tri[] = [
  t3("ಜನವರಿ", "জানুয়ারি", "ஜனவரி", "जानेवारी", "జనవరి"),
  t3("ಫೆಬ್ರವರಿ", "ফেব্রুয়ারি", "பிப்ரவரி", "फेब्रुवारी", "ఫిబ్రవరి"),
  t3("ಮಾರ್ಚ್", "মার্চ", "மார்ச்", "मार्च", "మార్చి"),
  t3("ಏಪ್ರಿಲ್", "এপ্রিল", "ஏப்ரல்", "एप्रिल", "ఏప్రిల్"),
  t3("ಮೇ", "মে", "மே", "मे", "మే"),
  t3("ಜೂನ್", "জুন", "ஜூன்", "जून", "జూన్"),
  t3("ಜುಲೈ", "জুলাই", "ஜூலை", "जुलै", "జూలై"),
  t3("ಆಗಸ್ಟ್", "আগস্ট", "ஆகஸ்ட்", "ऑगस्ट", "ఆగస్టు"),
  t3("ಸೆಪ್ಟೆಂಬರ್", "সেপ্টেম্বর", "செப்டம்பர்", "सप्टेंबर", "సెప్టెంబర్"),
  t3("ಅಕ್ಟೋಬರ್", "অক্টোবর", "அக்டோபர்", "ऑक्टोबर", "అక్టోబర్"),
  t3("ನವೆಂಬರ್", "নভেম্বর", "நவம்பர்", "नोव्हेंबर", "నవంబర్"),
  t3("ಡಿಸೆಂಬರ್", "ডিসেম্বর", "டிசம்பர்", "डिसेंबर", "డిసెంబర్"),
];
export const MONTH_SHORT_3: Tri[] = [
  t3("ಜನ", "জানু", "ஜன", "जाने", "జన"),
  t3("ಫೆಬ್ರ", "ফেব্রু", "பிப்", "फेब्रु", "ఫిబ్ర"),
  t3("ಮಾರ್ಚ್", "মার্চ", "மார்", "मार्च", "మార్చి"),
  t3("ಏಪ್ರಿ", "এপ্রিল", "ஏப்", "एप्रि", "ఏప్రి"),
  t3("ಮೇ", "মে", "மே", "मे", "మే"),
  t3("ಜೂನ್", "জুন", "ஜூன்", "जून", "జూన్"),
  t3("ಜುಲೈ", "জুলাই", "ஜூலை", "जुलै", "జూలై"),
  t3("ಆಗ", "আগস্ট", "ஆக", "ऑग", "ఆగ"),
  t3("ಸೆಪ್ಟೆಂ", "সেপ্টে", "செப்", "सप्टें", "సెప్టెం"),
  t3("ಅಕ್ಟೋ", "অক্টো", "அக்", "ऑक्टो", "అక్టో"),
  t3("ನವೆಂ", "নভে", "நவ", "नोव्हें", "నవం"),
  t3("ಡಿಸೆಂ", "ডিসে", "டிச", "डिसें", "డిసెం"),
];
/** Weekday short names, Sunday first. */
export const WEEKDAY_3: Tri[] = [
  t3("ಭಾನು", "রবি", "ஞாயிறு", "रवि", "ఆది"),
  t3("ಸೋಮ", "সোম", "திங்கள்", "सोम", "సోమ"),
  t3("ಮಂಗಳ", "মঙ্গল", "செவ்வாய்", "मंगळ", "మంగళ"),
  t3("ಬುಧ", "বুধ", "புதன்", "बुध", "బుధ"),
  t3("ಗುರು", "বৃহ", "வியாழன்", "गुरु", "గురు"),
  t3("ಶುಕ್ರ", "শুক্র", "வெள்ளி", "शुक्र", "శుక్ర"),
  t3("ಶನಿ", "শনি", "சனி", "शनि", "శని"),
];
export const L3S: L3[] = ["kn", "bn", "ta", "mr", "te"];
