// The sample lines of the specs (section 12): the test set, the README's lines to try and the video script.
// No app shows them. `en` is the English reply line of design 4.5 on fresh sample data, or after the line it follows.
import type { Feature } from "./types.ts";

export type Sample = {
  who: "Imran" | "Raju" | "Meena" | "anyone";
  latin: string;
  deva: string;
  en: string;
  tier: "P0" | "P1";
  feature: Feature | null;
};

export const SAMPLES: Sample[] = [
  {
    who: "Imran",
    latin: "Sharma ji ke yahan pehle kya kiya tha?",
    deva: "शर्मा जी के यहाँ पहले क्या किया था?",
    en: "2 earlier jobs. The last one is read out.",
    tier: "P0",
    feature: null,
  },
  {
    who: "Imran",
    latin:
      "Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye.",
    deva: "शर्मा जी के घर MCB बार-बार trip हो रहा था, नया MCB लगाया, साढ़े चार सौ रुपये लिए।",
    en: "Saved for Sharma ji: finding, work done, ₹450 charged, received.",
    tier: "P0",
    feature: null,
  },
  {
    who: "Raju",
    latin: "Sharma ji ki Swift mein pehle kya hua tha?",
    deva: "शर्मा जी की Swift में पहले क्या हुआ था?",
    en: "2 earlier visits. The last one is read out.",
    tier: "P0",
    feature: null,
  },
  {
    who: "Raju",
    latin:
      "Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.",
    deva: "शर्मा जी की Swift, आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।",
    en: "Saved on job 141 (Sharma ji, Swift): finding, need, ₹1,500 estimate.",
    tier: "P0",
    feature: null,
  },
  {
    who: "Raju",
    latin: "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.",
    deva: "शर्मा जी की Swift, नए brake pad लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी।",
    en: "Saved on job 141 (Sharma ji, Swift): work done, ₹1,500 charged, completed.",
    tier: "P0",
    feature: null,
  },
  {
    who: "anyone",
    latin: "Hata do.",
    deva: "हटा दो।",
    en: "Removed the last change on Sharma ji.",
    tier: "P0",
    feature: null,
  },
  {
    who: "Meena",
    latin: "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai.",
    deva: "नया job, वर्मा जी की Activa, self start नहीं हो रहा, राजू को दो, कल तक देनी है।",
    en: "New job 144 for Verma ji.",
    tier: "P1",
    feature: "new_job",
  },
  {
    who: "Raju",
    latin: "Nahi, amount barah sau hai.",
    deva: "नहीं, amount बारह सौ है।",
    en: "Job 141 (Sharma ji, Swift): amount changed from ₹1,500 to ₹1,200.",
    tier: "P1",
    feature: "correct",
  },
  {
    who: "Meena",
    latin: "Kitne job parts ke wait mein hain?",
    deva: "कितने job parts के wait में हैं?",
    en: "3 jobs are waiting for parts.",
    tier: "P1",
    feature: "manager",
  },
  {
    who: "Meena",
    latin: "Sab theek hai.",
    deva: "सब ठीक है।",
    en: "2 jobs confirmed.",
    tier: "P1",
    feature: "manager",
  },
];
