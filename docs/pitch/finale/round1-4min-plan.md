# Round 1: 4-minute mentor slot (2:30-4:30 PM)

4 minutes in all, Q&A included. The mentor has not seen us. Goal: core task live by voice, then the strongest feature, then questions.

- **Core task:** say a job, hear it read back, it saves itself. Correct it by voice.
- **Strongest feature:** one breath with two tasks, parts, bill and part payment. The app returns profit and money due. Then ask "who owes me" by voice.

Every line below is from `docs/voice-test-sentences.md` section 6 (the scripted demo check, Latin and Devanagari) or section 7 (the Gemini batch). Both sets were checked on a **fresh seed**.

## Clock

| Time | Who | Say or do | Screen shows |
|---|---|---|---|
| 0:00-0:20 | Presenter | Opener (script below) | Jobs screen, Imran logged in, Hindi screen |
| 0:20-0:40 | Operator | Tap the mic: **"Iqbal ji ke ghar ceiling fan lagaya, 700 liye"** | Read-back, 2.5 s countdown, saved: bill 700, paid 700 |
| 0:40-1:05 | Operator | Tap the mic: **"nahi, barah sau"** | Bill 700 becomes 1,200 |
| 1:05-1:35 | Operator | Tap the mic: **"Rathi ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile."** | 2 tasks, parts 1,000, bill 3,000, paid 1,500, due 1,500, profit 2,000 |
| 1:35-1:50 | Presenter | Point at three numbers: parts, still due, profit. "The app did the sum, not the model." | Job card |
| 1:50-2:10 | Operator | Tap the mic: **"kiska paisa baaki hai?"** | Who owes, with Remind |
| 2:10-2:30 | Presenter | Bridge line (below). Offer the phone to the mentor. | |
| 2:30-4:00 | Both | Q&A reserve (90 s). Answers in `qa-prep.md`, questions 1 to 3 first. | |

Budget about 15 s per sentence: speaking, about 2 s to understand (40 ms when the rules alone read it), read-back, 2.5 s auto-save.

**Behind the clock?** Cut "kiska paisa baaki hai" first, then the Iqbal correction. Never cut the Rathi sentence.

## Presenter script

**Opener (20 s).**
"An electrician finishes a job on a ladder, hands in wire. The bill, the parts and who still owes him all wait for 'tonight', and tonight does not come. KaamKosh is his job and money register by voice: he says one sentence in Hindi, Hinglish or English, and it is saved, read back, and turned into profit and dues. Let me show you, live."

**During the demo (one line each, only while the read-back is not speaking).**
- After Iqbal: "Saved. Customer, work, 700 received. Say I got it wrong."
- After the correction: "Corrected by voice. Now how he really talks."
- After Rathi: "Two tasks, 1,000 in parts, a 3,000 bill, 1,500 paid, 1,500 still due, profit 2,000. Code does the arithmetic."
- After the question: "A list he can act on, with a WhatsApp reminder."

**Bridge into Q&A (20 s).**
"Most sentences are read by our own rules engine in about 40 ms, with no AI call. A model is called only when the rules are unsure. Nothing is saved without a read-back, and typing always works. Try a sentence yourself."

## If something fails

| Step | Failure | Do this (under 10 s) | Say |
|---|---|---|---|
| Any sentence | Mic gives nothing, or permission blocked | Type the same sentence in the box, press Enter | "The room mic is the variable. Typing is the built-in fallback; same pipeline." |
| Any sentence | Speech heard wrong (wrong amount in the read-back) | Say "nahi" plus the right amount, or tap Edit before the 2.5 s ends | "This is why it reads back before it saves." |
| Any sentence | The app asks a question ("Amount?", "Did you mean ...?") | Answer it by voice; on "Did you mean", tap the right choice | "It asks instead of guessing money." |
| Rathi | Model slow (over 3 s) or fails | Wait 3 s; it falls from Gemini to Groq, then rules alone. Then type it. | "If every model is down, the rules engine still reads it." |
| Any | Network down (page will not load, spinner) | Switch the phone to the backup hotspot, reload, tap once for sound | "Speech needs the network; we have a backup line." |
| Any | Nothing works after 20 s | Show the job card screenshot (`docs/pitch/img/s-card.png`) and move to Q&A | "Here is the same result from this build. Ask me anything." |
| Iqbal | A job for Iqbal ji already exists today | It adds to that job (same-day rule). Use the backup set below. | |

**Backup sentence set** (used when the account has been used today and is not reseeded; checked on a fresh seed in the Gemini batch, section 7):
- Simple: **"Arora ji ka switch board badla, 350 liye"**: bill 350, paid 350.
- Correction: **"Ansari ji ka pump theek kiya, 700 liye"**; during the read-back tap **Edit** (stops the 2.5 s clock, opens the mic) and say **"nahi nahi 900 liye, 300 parts ke the"**: bill 900, paid 900, cost 300.
- Strongest: **"Bhalla ji ke yahan geyser lagaya, parts 1500, bill 2500, 1000 mile, baaki baad mein"**: bill 2,500, paid 1,000, due 1,500, cost 1,500, profit 1,000. Checked in Devanagari only (Sarvam on the Hindi screen writes Devanagari); the Latin form is **[not checked]**.
- A new name can still prompt "Did you mean ...?". Tap the new-customer choice.

## Operator checklist (before 2:30 PM)

- [ ] Phone: Chrome, unlocked, charged, Do Not Disturb, one tab only.
- [ ] Open `https://kaamkosh.cloud.run`. Check `https://kaamkosh.cloud.run/api/health` answers (`"speech":"sarvam"`).
- [ ] Log in as **Imran (solo)** before the slot. Do not wait for an SMS code at the table.
- [ ] Screen language: **Hindi** (Hinglish lines on the English screen come out in the wrong script).
- [ ] Tap once anywhere after every reload, or the read-back has no sound.
- [ ] Allow the microphone. Use **tap to talk**, not hands-free, in a noisy hall. Hands-free only if the room is quiet.
- [ ] Never type "Hey KaamKosh" into the box. Say it at most once.
- [ ] Ask Wilson: reseed the demo data before the slot? We do not reseed on our own. If not reseeded and Iqbal or Rathi was used today, use the backup set.
- [ ] Confirm today's parser changes (uncommitted at 10:50 AM) are deployed to the live link, or that these sentences still pass on what is live. Rehearse on the live link with throwaway names (for example Kapoor ji, Chauhan ji), never the stage names.
- [ ] Backup hotspot on and paired. Screenshots of the job card and pending list ready on the laptop.
- [ ] Phone screen mirrored or held up close; zoom the browser if the mentor is more than a metre away.
