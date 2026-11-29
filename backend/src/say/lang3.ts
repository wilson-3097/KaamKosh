// kn, bn, ta: draft, needs native review.
// Helpers for the three extra languages of a Line. Words are tables by language; sentences take their words from
// them, so one template serves kn, bn and ta. Free text and names are never translated, only placed.
import type { JobStatus } from "@kaamkosh/shared/types";

export type L3 = "kn" | "bn" | "ta";
export type Tri = Record<L3, string>;
export const tri = (f: (l: L3) => string): Tri => ({ kn: f("kn"), bn: f("bn"), ta: f("ta") });
/** The sentence end of each script: Bengali uses the danda. */
export const STOP: Tri = { kn: ".", bn: "।", ta: "." };

export const STATUS_3: Record<JobStatus, Tri> = {
  new: { kn: "ಹೊಸದು", bn: "নতুন", ta: "புதியது" },
  in_progress: { kn: "ಕೆಲಸ ನಡೆಯುತ್ತಿದೆ", bn: "কাজ চলছে", ta: "வேலை நடக்கிறது" },
  waiting_parts: { kn: "ಪಾರ್ಟ್ಸ್ ಕಾಯುತ್ತಿದೆ", bn: "পার্টসের অপেক্ষা", ta: "பார்ட்ஸ் காத்திருப்பு" },
  completed: { kn: "ಮುಗಿದಿದೆ", bn: "শেষ", ta: "முடிந்தது" },
};

const t3 = (kn: string, bn: string, ta: string): Tri => ({ kn, bn, ta });
/** Month names, full and short, January first. */
export const MONTH_FULL_3: Tri[] = [
  t3("ಜನವರಿ", "জানুয়ারি", "ஜனவரி"),
  t3("ಫೆಬ್ರವರಿ", "ফেব্রুয়ারি", "பிப்ரவரி"),
  t3("ಮಾರ್ಚ್", "মার্চ", "மார்ச்"),
  t3("ಏಪ್ರಿಲ್", "এপ্রিল", "ஏப்ரல்"),
  t3("ಮೇ", "মে", "மே"),
  t3("ಜೂನ್", "জুন", "ஜூன்"),
  t3("ಜುಲೈ", "জুলাই", "ஜூலை"),
  t3("ಆಗಸ್ಟ್", "আগস্ট", "ஆகஸ்ட்"),
  t3("ಸೆಪ್ಟೆಂಬರ್", "সেপ্টেম্বর", "செப்டம்பர்"),
  t3("ಅಕ್ಟೋಬರ್", "অক্টোবর", "அக்டோபர்"),
  t3("ನವೆಂಬರ್", "নভেম্বর", "நவம்பர்"),
  t3("ಡಿಸೆಂಬರ್", "ডিসেম্বর", "டிசம்பர்"),
];
export const MONTH_SHORT_3: Tri[] = [
  t3("ಜನ", "জানু", "ஜன"),
  t3("ಫೆಬ್ರ", "ফেব্রু", "பிப்"),
  t3("ಮಾರ್ಚ್", "মার্চ", "மார்"),
  t3("ಏಪ್ರಿ", "এপ্রিল", "ஏப்"),
  t3("ಮೇ", "মে", "மே"),
  t3("ಜೂನ್", "জুন", "ஜூன்"),
  t3("ಜುಲೈ", "জুলাই", "ஜூலை"),
  t3("ಆಗ", "আগস্ট", "ஆக"),
  t3("ಸೆಪ್ಟೆಂ", "সেপ্টে", "செப்"),
  t3("ಅಕ್ಟೋ", "অক্টো", "அக்"),
  t3("ನವೆಂ", "নভে", "நவ"),
  t3("ಡಿಸೆಂ", "ডিসে", "டிச"),
];
/** Weekday short names, Sunday first. */
export const WEEKDAY_3: Tri[] = [
  t3("ಭಾನು", "রবি", "ஞாயிறு"),
  t3("ಸೋಮ", "সোম", "திங்கள்"),
  t3("ಮಂಗಳ", "মঙ্গল", "செவ்வாய்"),
  t3("ಬುಧ", "বুধ", "புதன்"),
  t3("ಗುರು", "বৃহ", "வியாழன்"),
  t3("ಶುಕ್ರ", "শুক্র", "வெள்ளி"),
  t3("ಶನಿ", "শনি", "சனி"),
];
export const L3S: L3[] = ["kn", "bn", "ta"];
