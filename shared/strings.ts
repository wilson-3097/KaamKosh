// kn, bn, ta, mr, te: draft, needs native review.
// Lines every app and the API show. Hindi is in Devanagari only, loan words included (v2 screens); tests compare
// the English only.

/** hi and en always; kn, bn, ta, mr, te are drafts. The app shows `line[lang] ?? line.en ?? line.hi`. */
export type Line = {
  hi: string;
  en: string;
  kn?: string;
  bn?: string;
  ta?: string;
  mr?: string;
  te?: string;
};

export const REPLY_22: Line = {
  hi: "नेटवर्क नहीं है।",
  en: "No network.",
  kn: "ನೆಟ್ವರ್ಕ್ ಇಲ್ಲ.",
  bn: "নেটওয়ার্ক নেই।",
  ta: "நெட்வொர்க் இல்லை.",
  mr: "नेटवर्क नाही.",
  te: "నెట్వర్క్ లేదు.",
};
export const REPLY_23: Line = {
  hi: "माइक यहाँ नहीं चलेगा, लिखिए।",
  en: "No microphone here. Type instead.",
  kn: "ಇಲ್ಲಿ ಮೈಕ್ ಕೆಲಸ ಮಾಡುವುದಿಲ್ಲ, ಟೈಪ್ ಮಾಡಿ.",
  bn: "এখানে মাইক চলবে না, লিখুন।",
  ta: "இங்கே மைக் வேலை செய்யாது, தட்டச்சு செய்யுங்கள்.",
  mr: "इथे माइक चालणार नाही, टाइप करा.",
  te: "ఇక్కడ మైక్ పనిచేయదు, టైప్ చేయండి.",
};
export const LOGIN_BAD: Line = {
  hi: "ओटीपी गलत है",
  en: "Wrong OTP",
  kn: "OTP ತಪ್ಪಾಗಿದೆ",
  bn: "OTP ভুল",
  ta: "OTP தவறு",
  mr: "ओटीपी चुकीचा आहे",
  te: "ఓటీపీ తప్పు",
}; // as A3 draws it, with no full stop
// Sign-up (P1 item 9): 409 mobile_taken and 404 bad_team_code.
export const SIGNUP_TAKEN: Line = {
  hi: "इस नंबर का खाता पहले से है, लॉग इन कीजिए।",
  en: "This number already has an account. Log in.",
  kn: "ಈ ನಂಬರಿಗೆ ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ, ಲಾಗಿನ್ ಮಾಡಿ.",
  bn: "এই নম্বরে আগে থেকেই অ্যাকাউন্ট আছে, লগইন করুন।",
  ta: "இந்த நம்பரில் ஏற்கனவே கணக்கு உள்ளது, லாகின் செய்யுங்கள்.",
  mr: "या नंबरचे खाते आधीच आहे, लॉग इन करा.",
  te: "ఈ నంబర్ తో ఇప్పటికే ఖాతా ఉంది, లాగిన్ చేయండి.",
};
export const SIGNUP_BAD_CODE: Line = {
  hi: "यह टीम कोड नहीं मिला, दोबारा देखिए।",
  en: "No team has this code. Check it again.",
  kn: "ಈ ಟೀಮ್ ಕೋಡ್ ಸಿಗಲಿಲ್ಲ, ಮತ್ತೆ ನೋಡಿ.",
  bn: "এই টিম কোড পাওয়া যায়নি, আবার দেখুন।",
  ta: "இந்த டீம் கோடு கிடைக்கவில்லை, மீண்டும் பாருங்கள்.",
  mr: "हा टीम कोड सापडला नाही, पुन्हा पहा.",
  te: "ఈ టీమ్ కోడ్ దొరకలేదు, మళ్ళీ చూడండి.",
};
export const LOGIN_WAIT: Line = {
  hi: "एक मिनट रुककर फिर कोशिश कीजिए।",
  en: "Wait a minute and try again.",
  kn: "ಒಂದು ನಿಮಿಷ ಕಾದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
  bn: "এক মিনিট অপেক্ষা করে আবার চেষ্টা করুন।",
  ta: "ஒரு நிமிடம் காத்திருந்து மீண்டும் முயற்சி செய்யுங்கள்.",
  mr: "एक मिनिट थांबा आणि पुन्हा प्रयत्न करा.",
  te: "ఒక నిమిషం ఆగి మళ్ళీ ప్రయత్నించండి.",
};

// Cost requests (P1 item 6, I3): the manager's "नहीं" asks why, with three reasons.
export const WHY_NOT: Line = {
  hi: "क्यों नहीं?",
  en: "Why not?",
  kn: "ಯಾಕೆ ಬೇಡ?",
  bn: "কেন নয়?",
  ta: "ஏன் வேண்டாம்?",
  mr: "का नाही?",
  te: "ఎందుకు వద్దు?",
};
export const REASONS: Record<"customer_refused" | "wrong_amount" | "not_needed", Line> = {
  customer_refused: {
    hi: "ग्राहक ने मना किया",
    en: "Customer refused",
    kn: "ಗ್ರಾಹಕರು ಬೇಡ ಅಂದರು",
    bn: "কাস্টমার রাজি হননি",
    ta: "வாடிக்கையாளர் மறுத்தார்",
    mr: "ग्राहकाने नकार दिला",
    te: "కస్టమర్ వద్దన్నారు",
  },
  wrong_amount: {
    hi: "रकम गलत है",
    en: "Wrong amount",
    kn: "ಮೊತ್ತ ತಪ್ಪಾಗಿದೆ",
    bn: "টাকার অঙ্ক ভুল",
    ta: "தொகை தவறு",
    mr: "रक्कम चुकीची आहे",
    te: "మొత్తం తప్పు",
  },
  not_needed: {
    hi: "ज़रूरत नहीं",
    en: "Not needed",
    kn: "ಅಗತ್ಯವಿಲ್ಲ",
    bn: "দরকার নেই",
    ta: "தேவையில்லை",
    mr: "गरज नाही",
    te: "అవసరం లేదు",
  },
};
// The Work Passport's two stamps (P1 item 8): self recorded, and attested by the manager's OK.
export const STAMPS: Record<"self" | "employer", Line> = {
  self: {
    hi: "खुद दर्ज किया",
    en: "Self recorded",
    kn: "ತಾವೇ ದಾಖಲಿಸಿದ್ದು",
    bn: "নিজে লিখেছেন",
    ta: "தானே பதிவு செய்தது",
    mr: "स्वतः नोंदवले",
    te: "స్వయంగా నమోదు చేశారు",
  },
  employer: {
    hi: "मालिक ने पक्का किया",
    en: "Employer attested",
    kn: "ಮಾಲೀಕರು ಖಚಿತಪಡಿಸಿದ್ದು",
    bn: "মালিক পাকা করেছেন",
    ta: "முதலாளி உறுதிப்படுத்தினார்",
    mr: "मालकाने पक्के केले",
    te: "యజమాని నిర్ధారించారు",
  },
};
