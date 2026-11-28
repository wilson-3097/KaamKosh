// The voice loop's words, taken from the canvas (B2, B3, E2, E4, E5, F3; W7, W8).
// The hint marks are parts.hintWho/What/HowMuch, the blocked-mic line is reply.noMic,
// Send is parts.send and Close is parts.close.
// "voice.notSaved" is not drawn: the server refused the sentence for good (no Retry).
// "voice.slowDownMinutes" is the start screens' line (start.slowDownMinutes).
export default {
  hi: {
    "voice.listening": "सुन रहा हूँ…",
    "voice.thinking": "समझ रहा हूँ…",
    "voice.hint": "बोलिए: किसका काम, क्या किया, कितने पैसे",
    "voice.notHeard": "आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए।",
    "voice.micWhy": "बोलकर काम लिखने के लिए माइक चालू कीजिए",
    "voice.tooLong": "बात बहुत लंबी है, छोटी करके बोलिए।",
    "voice.slowDown": "एक मिनट रुककर फिर कोशिश कीजिए।",
    "voice.slowDownMinutes": "{n} मिनट रुककर फिर कोशिश कीजिए।",
    "voice.notSaved": "यह सेव नहीं हुआ।",
  },
  en: {
    "voice.listening": "Listening…",
    "voice.thinking": "Working it out…",
    "voice.hint": "Say who, what you did, and how much",
    "voice.notHeard": "Nothing heard. Hold the phone closer.",
    "voice.micWhy": "Allow the mic to log work by speaking",
    "voice.tooLong": "That was too long. Say it shorter.",
    "voice.slowDown": "Wait a minute and try again.",
    "voice.slowDownMinutes": "Wait {n} minutes and try again.",
    "voice.notSaved": "This was not saved.",
  },
};
