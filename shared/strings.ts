// Lines every app and the API show. Hindi is in Devanagari (design Appendix A); tests compare the English only.

export type Line = { hi: string; en: string };

export const REPLY_22: Line = { hi: "Network नहीं है।", en: "No network. Retry, or type." };
export const REPLY_23: Line = {
  hi: "Mic यहाँ नहीं चलेगा, लिखिए।",
  en: "No microphone here. Type instead.",
};
export const LOGIN_BAD: Line = { hi: "Number या OTP गलत है।", en: "Wrong number or OTP." };
// Sign-up (P1 item 9): 409 mobile_taken and 404 bad_team_code.
export const SIGNUP_TAKEN: Line = {
  hi: "इस नंबर का खाता पहले से है, लॉग इन कीजिए।",
  en: "This number already has an account. Log in.",
};
export const SIGNUP_BAD_CODE: Line = {
  hi: "यह टीम कोड नहीं मिला, दोबारा देखिए।",
  en: "No team has this code. Check it again.",
};
export const LOGIN_WAIT: Line = {
  hi: "एक मिनट रुककर फिर कोशिश कीजिए।",
  en: "Wait a minute and try again.",
};
