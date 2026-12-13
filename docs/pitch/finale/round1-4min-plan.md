# Round 1: 4-minute mentor slot (2:30-4:30 PM)

**Changed today:** cut the Iqbal job, its "nahi, barah sau" correction and "kiska paisa baaki hai?" (weakest beat, first on the old cut list). Added Community (30-40 s) and the ownership line. Answers today's jury feedback: "it feels like Urban Company or Snabbit with voice".

4 minutes in all, Q&A included. The mentor has not seen us. Goal: one spoken job live, then Community, then questions.

- **Core task:** one breath with two tasks, parts, bill and part payment. Read back, saved, profit and dues by code.
- **Strongest feature:** Community. He sees what his area pays for parts and work, and picks up open jobs.

The Rathi line is from `docs/voice-test-sentences.md` section 6 (scripted demo check, Latin and Devanagari), checked on a **fresh seed**. Community is **sample data** for one area (Andheri East, 6 members). Always say "sample data".

## Clock

| Time | Who | Say or do | Screen shows |
|---|---|---|---|
| 0:00-0:20 | Presenter | Opener with the ownership line (script below) | Home, Imran logged in, Hindi screen |
| 0:20-0:50 | Operator | Tap the mic: **"Rathi ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile."** | Read-back, 2.5 s, saved: 2 tasks, parts 1,000, bill 3,000, paid 1,500, due 1,500, profit 2,000 |
| 0:50-1:05 | Presenter | Point at parts, still due, profit. "The app did the sum, not the model." | Job card |
| 1:05-1:25 | Operator | Tap **Community**. Rates near you: Copper wire. | Area ₹1,500-1,750; you paid ₹1,900; ₹150 over |
| 1:25-1:45 | Operator | Work: Open jobs near you, tap **I can take it** | "You took it", customer name shown only now |
| 1:45-2:05 | Presenter | Closing line (below). Offer the phone to the mentor. | |
| 2:05-4:00 | Both | Q&A reserve (115 s). Answers in `qa-prep.md`: questions 16, 24, 25, 26 first (marketplaces and "why us"), then 1, 2. | |

Budget about 30 s for the Rathi sentence: speaking, about 2 s to understand, read-back, 2.5 s auto-save.

**Behind the clock?** Cut the Work tap first (keep Rates). Never cut Rathi. Q&A never under 80 s.

## Presenter script

**Opener (20 s).**
"An electrician finishes a job on a ladder, hands in wire. The bill, the parts and who owes him wait for 'tonight', and tonight does not come. KaamKosh is his job and money register by voice. A job log is not new; many apps have one. What no marketplace gives him is a community of his own trade. Urban Company owns the customer. Here the technician owns his customers, his record and his reputation. No commission, no job selling. Let me show you, live."

**During the demo (one line each, only while the read-back is not speaking).**
- After Rathi: "Two tasks, 1,000 in parts, a 3,000 bill, 1,500 paid, 1,500 still due, profit 2,000. Code does the arithmetic."
- On Rates: "Sample data for one area. He paid ₹150 over on copper wire. No names, just the area range."
- On Work: "A job another technician could not take. The customer's name appears only after he takes it."

**Closing line (20 s).**
"Voice is the wedge; the community is the moat. Every spoken job is a data point. Pooled, it becomes a local price list and a work-sharing network no marketplace gives a worker: Urban Company and Snabbit are the customer's app, this is the worker's app. Think Namma Yatri, not Uber. Try a sentence yourself."

## If something fails

| Step | Failure | Do this (under 10 s) | Say |
|---|---|---|---|
| Rathi | Mic gives nothing, or permission blocked | Type the same sentence in the box, press Enter | "The room mic is the variable. Typing is the built-in fallback; same pipeline." |
| Rathi | Speech heard wrong (wrong amount in the read-back) | Tap Edit before 2.5 s ends, or let it save and then say "nahi" plus the right amount. Do not say "haan"/"nahi" during the read-back. | "This is why it reads back before it saves." |
| Rathi | The app asks a question ("Amount?", "Did you mean ...?") | Answer it; on "Did you mean", tap the right choice | "It asks instead of guessing money." |
| Rathi | Model slow (over 3 s) or fails | Wait 3 s; it falls from Gemini to Groq, then rules alone. Then type it. | "If every model is down, the rules engine still reads it." |
| Rathi | Voice fails twice in the hall | Skip to Community. It is plain taps and needs no mic. | "Voice is the input; here is what the data gives back." |
| Work | No open job, or "I can take it" missing | Show Rates and the Parts or People section instead | "Sample data; someone took it already." |
| Any | Network down (page will not load, spinner) | Switch the phone to the backup hotspot, reload, tap once for sound | "Speech needs the network; we have a backup line." |
| Any | Nothing works after 20 s | Show the job card screenshot (`docs/pitch/img/s-card.png`) and move to Q&A | "Here is the same result from this build. Ask me anything." |
| Rathi | A job for Rathi ji already exists today | It adds to that job (same-day rule). Use the backup sentence below. | |

**Backup sentence** (account used today and not reseeded; checked on a fresh seed in the Gemini batch, section 7):
- **"Bhalla ji ke yahan geyser lagaya, parts 1500, bill 2500, 1000 mile, baaki baad mein"**: bill 2,500, paid 1,000, due 1,500, cost 1,500, profit 1,000. Checked in Devanagari only (Sarvam on the Hindi screen writes Devanagari); the Latin form is **[not checked]**.
- Simpler: **"Arora ji ka switch board badla, 350 liye"**: bill 350, paid 350.
- A new name can still prompt "Did you mean ...?". Tap the new-customer choice.

## Operator checklist (before 2:30 PM)

- [ ] **First: ask Wilson to reseed** just before the slot, so the open job for "I can take it" is still open and Rathi is fresh. We do not reseed on our own. Clear nothing else.
- [ ] Phone: Chrome, unlocked, charged, Do Not Disturb, one tab only.
- [ ] Open `https://kaamkosh.cloud.run`. Check `https://kaamkosh.cloud.run/api/health` answers (`"speech":"sarvam"`).
- [ ] Log in as **Imran (solo)** before the slot. Community shows for owners only, not for Raju (technician in a shop). Sample members cannot log in.
- [ ] Open Community once in rehearsal so the one-time visibility notice is already dismissed. Do not tap "I can take it" in rehearsal after the reseed.
- [ ] Tab bar: Home, Jobs, mic, Community, Insights. Ask is the button at the top of Insights.
- [ ] Screen language: **Hindi** (Hinglish lines on the English screen come out in the wrong script).
- [ ] Tap once anywhere after every reload, or the read-back has no sound.
- [ ] Allow the microphone. **Tap the mic.** No hands-free and no "Hey KaamKosh" in the hall. Never type "Hey KaamKosh" into the box.
- [ ] Auto-save is 2.5 s. Corrections: tap Edit, or say them after the save.
- [ ] Rehearse on the live link with throwaway names (for example Kapoor ji, Chauhan ji), never the stage names.
- [ ] Backup hotspot on and paired. Screenshots of the job card and Community Rates ready on the laptop.
- [ ] Phone screen mirrored or held up close; zoom the browser if the mentor is more than a metre away.
