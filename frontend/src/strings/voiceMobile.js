// The phone's voice sheets: the mic explainer (en-mic-permission), listening (en-listening),
// saving (en-thinking) and the extras of a reply sheet (en-reply-saved, en-salim-history).
// Words shared with other screens live in base.js, shell.js and reply.js.
export default {
  hi: {
    "m.voice.permission.title": "KaamKosh को आपका mic चाहिए",
    "m.voice.permission.body":
      "ताकि आप काम लिखने की जगह बोल सकें। ये सिर्फ़ tap करने के बाद सुनता है, और सुनते समय screen पर दिखता है।",
    "m.voice.permission.note": "अब browser पूछेगा।",
    "m.voice.permission.allow": "Mic चालू करें",
    "m.voice.permission.typeInstead": "लिखें",
    "m.voice.permission.waitTitle": "Browser में Allow दबाइए",
    "m.voice.permission.waitBody":
      "ऊपर browser ने mic के लिए पूछा है। “Allow” दबाइए। नहीं दिख रहा? Address bar में mic के निशान पर tap करें।",
    "m.voice.permission.waiting": "इंतज़ार…",
    "m.voice.listening": "सुन रहा है",
    "m.voice.listening.left": "{n} सेकंड बाकी · 30 पर अपने-आप रुकेगा",
    "m.voice.listening.stop": "Recording रोकें",
    "m.voice.listening.hint": "भेजने के लिए “पूरा हुआ” दबाइए। बंद करने पर कुछ नहीं जाएगा",
    "m.voice.thinking": "Save हो रहा है…",
    "m.voice.heard": "सुना",
    "m.voice.thinking.hint": "लगभग 2 सेकंड",
    "m.voice.speaking": "बोल रहा है · रोकने के लिए tap करें",
    "m.voice.earlier": "पहले की visits · {n}",
  },
  en: {
    "m.voice.permission.title": "KaamKosh needs your mic",
    "m.voice.permission.body":
      "So you can say your work instead of typing it. It listens only after you tap, and the screen always shows when it is listening.",
    "m.voice.permission.note": "Your browser will ask next.",
    "m.voice.permission.allow": "Allow mic",
    "m.voice.permission.typeInstead": "Type instead",
    "m.voice.permission.waitTitle": "Tap Allow in your browser",
    "m.voice.permission.waitBody":
      "Your browser is asking for the mic at the top of the screen. Tap “Allow”. Don't see it? Tap the mic icon in the address bar.",
    "m.voice.permission.waiting": "Waiting…",
    "m.voice.listening": "Listening",
    "m.voice.listening.left": "{n} seconds left · stops by itself at 30",
    "m.voice.listening.stop": "Stop recording",
    "m.voice.listening.hint": "Tap Done to send. Close to throw it away",
    "m.voice.thinking": "Saving…",
    "m.voice.heard": "Heard",
    "m.voice.thinking.hint": "About 2 seconds",
    "m.voice.speaking": "Speaking · tap to stop",
    "m.voice.earlier": "Earlier visits · {n}",
  },
};
