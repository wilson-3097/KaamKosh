# Design critique: the new KaamKosh screens (28 Nov 2026)

A critique from the seat of a product designer who knows the vision: a voice-first job register for Indian trade shops, where saying one sentence is the whole interface. Based on the 25 mobile and 25 web screens (English and Hindi twins) and the voice-state sheets, read as text and styles; I did not test them on a device, so layout and touch comments come from the markup (sizes, colours, spacing), not from use.

## The verdict in three lines

The design is clean, consistent and honest about voice: the mic is the biggest thing on every screen. But it still treats voice as a way to fill a record that is then confirmed with taps. A voice-first product should feel like talking to a clerk who already understands, answers with what matters, and asks nothing it can work out. The design has not yet drawn the new capabilities that make that true (the job as a form, the read-back, the receipt with next actions, part payments), so today it demonstrates a tidy list app with a mic, not yet a product that is plainly better than the register it replaces.

## What is strong

- **One obvious action.** An 88 px purple mic, centred, with a 56 px Type beside it, on every phone screen, and the prompt line "Say: whose job, what you did, how much" teaches the sentence shape. Space, `/` and Ctrl Z on the web make voice a first-class input on a laptop. Do not lose this.
- **The "no name needed" context.** On a job page the prompt becomes "Say more for Sharma ji, no name needed". This is the best voice-first idea in the set: the screen supplies what the speaker would otherwise have to say.
- **The reply sheet reads back facts, not "OK".** Customer, finding, work, amount, payment are listed, with Undo and OK. "As said" keeps the speaker's own words next to the cleaned fields, which builds trust.
- **Every voice state is drawn.** Listening with a 25 s cap, heard-saving, no mic, no network with the recording kept, which job, new job, duplicate, locked, two amounts, amount not clear. Few teams draw the failures.
- **Money and status are readable at arm's length.** 16 px minimum, 18 to 36 px for amounts, tabular figures, lakh grouping, icon plus colour on chips (wallet, clock, tick), so colour alone never carries meaning. Touch targets are 40 to 56 px.
- **Two real scripts.** Every screen exists in Hindi and English, with Devanagari set in a proper font; the language switch is in the account menu, not buried.
- **Role-shaped homes.** The solo owner sees money; the manager sees four counts, what waits for her OK and cost requests that never block work; the technician sees her record. The Work Passport is a genuine hook.

## Weaknesses

1. **Confirmation is a modal with two buttons.** The saved sheet covers the list and asks Undo or OK on every sentence. In a shop, with oily hands, every extra tap is a failure of the promise. A saved sentence should confirm itself and fade, with a timed Undo, and only stop the user when something is wrong or a decision is the user's.
2. **The reply does not say what to do next.** "Didn't understand, please say again." is a dead end. The backend now sends `next[]` (say this, choose this, open the job, ask the manager). The design has no place to draw those chips.
3. **No sign of what the system understood while it works.** "Heard, saving…" appears after the recording ends. There is no live or early transcript, so the user cannot catch a wrong amount until it is saved.
4. **No "try saying" help.** One static prompt line. A new user, or a judge, does not know what is possible beyond "whose job, what you did, how much". There are no example chips for payments, corrections, history questions or "naya job".
5. **A job is still a paragraph and four rows.** Finding, Work, Amount, Payment. Michael's three priced tasks, the advance, the balance, the visit time and "partly paid" have nowhere to live, and the backend already stores them. The single most visible gap.
6. **The review of a sentence is one box.** A sentence that does three things (opens a job, lists tasks, notes an advance) is shown as one row of fields, so the user cannot see that three things happened or fix one.
7. **Inline correction is missing.** "Nahi, 1200" is a voice trick the screens never show. The amount in the sheet is not tappable or speakable-to-fix, and nothing flags the one number the model was unsure of.
8. **Hands-free mode is in the spec and absent from the screens.** No state shows the always-listening window, the 4-second cancel countdown or the spoken confirmation.
9. **Offline is drawn but not lived.** "Your recording is kept" has no follow-up: no queued badge on the list, no "sent" moment when the network returns.
10. **Hisaab needs reading.** Bars and numbers suit a shopkeeper who reads numbers, but nothing lets the owner ask or hear "how was last week?" from this screen, and the Ask page is a separate destination instead of the mic in context.
11. **Trust cues around money are quiet.** An amount that changes the bill looks like any other row. A discount, a corrected amount and a payment that closes the job should look different from a note.
12. **Web and phone are consistent but the web does not use its space for voice.** The right-column voice panel is a great idea; it still shows one reply at a time, with no running log of today's sentences to scan or re-open.

## Gaps against a voice-first product that impresses

- **Nothing shows the time saved.** The register's value is "I said one sentence and the job, the bill and the balance exist". There is no before and after, no running count of "sentences today, taps saved".
- **No path from the record to the customer.** Indian shops live on WhatsApp and UPI. Nothing turns a finished job into a bill or a reminder: "Khanna ji ko bill bhej do", "Mehra ji ko yaad dila do" are the sentences owners would pay for.
- **The system never speaks first.** No proactive line: "Khanna ji ka 650 abhi baaki hai", "Kal 3 jobs due hain". Voice-first products earn trust by being useful before they are asked.
- **Language follows a switch, not the speaker.** A shopkeeper who says a sentence in Hindi should get Hindi back, in the same register, without touching the toggle.
- **No first-run.** A new user lands on an empty list. There is no guided first sentence, no "Try as Imran" for a judge, no sample voice to listen to.
- **Duplicates and identity are handled only on the web.** "Merge customer" is a web action; on the phone the second "Sharma ji" should be caught when it is said ("Same Sharma ji, Sector 12?").
- **No accessibility story for voice itself.** Nothing for a hoarse or noisy shop: a visible input level, a "too noisy" hint, a retry that keeps the words, a text fallback that is as fast as voice.

## How to close the gaps (in the order I would do them)

1. **Draw the job as a form, not a paragraph.** Header: customer · place, visit date and time. A summary line. A task table (item, price, minutes when said) with a total row. Below it a money block: Advance, Paid, Due, and one chip (Paid, Part paid, Pending). Every row editable by tap or by voice ("fan ka 500 nahi, 600"). This is what the backend now sends; it is the demo's centrepiece.
2. **Replace OK/Undo with a read-back that confirms itself.** A bottom card reads the facts (and speaks them on a phone), shows a 4-second ring, then saves. One tap or "nahi" cancels. After saving, a toast with a 10-second Undo. Ask only when the receipt says `needs_input` or `failed`. This halves the taps and still never saves a misheard amount silently.
3. **Draw the receipt.** Four lines in order: What happened, What changed (old → new), Result (green or red with the reason in words), Next (up to three chips: say this, open the job, ask the manager). The same component serves every state in the voice sheet.
4. **Show understanding as it happens.** Stream a partial transcript while recording, then highlight the money and the name in the final transcript; tapping a highlighted number lets the user fix it by voice or keypad.
5. **Add "Try saying" chips.** Context-aware: on a job page ("1500 liye", "kal tak deni hai", "Raju ko do"); on the list ("Khanna ji ka kitna baaki hai?"); on Hisaab ("pichhle hafte kitna kamaya?"). First run shows three sentences to try, and plays one.
6. **Split a multi-part sentence into its parts.** One receipt with a line per thing it did, each undoable on its own.
7. **Make money changes look like money.** Bill, advance, discount and payment get their own marks. A discount shows the old and new total; a payment that closes a job shows a stamp.
8. **Put the customer in the loop.** Add "Send bill" and "Remind" on the job page and as sentences: a WhatsApp message with the task table, total, advance and due (and a UPI link). It is the clearest answer to "why would I use this over a notebook".
9. **Let the app speak first.** A morning line on Jobs: "Aaj 3 jobs due hain, ₹1,450 baaki hai: Khanna ji, Mehra ji". Tap to hear it, say "yaad dila do" to act.
10. **Draw hands-free and offline properly.** The always-listening window with its countdown; a queued badge on a row until it syncs, then a quiet "saved".
11. **Match the speaker's language.** Reply in the language of the sentence; keep the toggle for the screens' chrome only.
12. **Prove the value on screen.** A small "Today" strip: sentences said, jobs saved, money noted, taps avoided; on Hisaab, "this month you spoke 94 jobs worth ₹1,42,600".

## What I would cut or hold back

- Do not add more tabs or filters on the phone: the mic and the list are enough.
- Keep the web boards and tables (a manager scans them), but make the voice panel, not a form, the way to change anything.
- Hold the Work Passport design until the job form and receipt are drawn; it is good but not the demo's first minute.

## The demo this design should make easy

Thirty seconds, one take: say the Michael sentence; the card reads it back with three tasks, an advance and a balance, and saves itself; say "500 advance mila"; the chip turns Part paid with ₹1,200 due; say "Khanna ji ka kitna baaki hai?"; the answer shows ₹650 with a Remind button; tap it and a WhatsApp bill appears. No form, no typing, no repeated OK. Everything in that minute except the screens already exists in the backend.
