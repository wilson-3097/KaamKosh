# Hands-free voice: demo notes

**What it does.** Signed in, with a voice dock (phone) or voice panel (web) on screen, the app listens for
"Hey KaamKosh". Say it with the job in one breath ("Hey KaamKosh, Madhuri ke ghar fan badla, 500 liye") or say it
alone and then the sentence. The sentence is read back aloud and saved after the 5-second countdown (Save now or "haan" saves at once); say "hata do",
"undo" or "nahi" to cancel it. Then it goes back to listening. No tap at any step.

**On by default.** A saved off choice (the switch) wins and is kept on the device (`kk.handsFree` = `false`).
It never opens the microphone on the login or sign-up screens, when the page is hidden, or after sign-out. Only
the words after the wake phrase are sent to the server; everything before it is dropped on the device.

**States under the switch.** "Listening for Hey KaamKosh" · "Tap to allow the microphone" (the browser needs a
tap: the first tap anywhere also retries) · "Say hata do to cancel" (while a read-back waits) · "Not available
here. Use the mic." (no browser speech recognition, e.g. iOS Safari or Firefox: the one-tap mic still works) ·
"Blocked in the browser settings".

**Where it works.** Chrome on desktop and Android Chrome (Web Speech API). Hindi and English are heard best
with the screen language set to match (recognition uses hi-IN or en-IN). Keep the tab open and in front;
background tabs stop listening. Wake-phrase accuracy drops in noise: demo in a quiet place, speak after the beep-free
"Listening" line shows.

**Demo script.** 1. Open Jobs on a phone in Chrome, allow the microphone once. 2. Say "Hey KaamKosh, Sharma ji ka
fan badla, 500 liye". 3. Hear the read-back; say "hata do" to show the cancel, or say nothing to show it saved.
4. Say "Hey KaamKosh", pause, then the next sentence.

**Code.** `speech/wake.js` (matching + listener), `features/voice/VoiceProvider.jsx` (the loop),
`features/voice/HandsFreeToggle.jsx` (the switch). Tests: `speech/wake.test.js`,
`VoiceProvider.handsfree.test.jsx`, `HandsFreeToggle.test.jsx`.
