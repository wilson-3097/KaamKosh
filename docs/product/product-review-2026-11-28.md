# KaamKosh product review (CTO and head of product)

Date: 28 Nov 2026, night. Submission: Mon 30 Nov, 6 pm IST (the spec also says the portal closes 11:59 pm; submit by 6 pm anyway).

Basis: the specs, system design, API tracker, design decisions, bug log, voice-first plan and design system; a read of `backend/src/say`, `backend/src/insights` and `frontend/src`; typed read-only calls against the running backend (login as Imran, `/api/jobs`, `/api/hisaab`, typed `/api/say` questions only); and the web app driven in a browser at 375 px width as Imran. Web facts are cited in section 3. Nothing was edited, committed or pushed. No .env was opened.

Limits of this review: I could not test the mic (no audio from this session), a real phone, install-as-app, or the deployed AWS link. The live app's data is already polluted by test entries (see item 6 below).

---

## 1. What we do well

1. **The product idea is sharp and honest.** One sentence, one job, one line back. The user is a shop owner with greasy hands, and the main control is a big "बोलिए" pill with a "लिखिए" fallback. Nothing else competes for attention. This is the right shape for a voice hackathon.
2. **Money safety is a real design principle, not a slogan.** "A dropped amount is better than a wrong one"; the model may never invent an amount; the rules parser is the ceiling on both paths; a golden set counts wrong rupees. Most hackathon voice demos let the LLM write numbers straight into the record. This is the strongest technical story we have.
3. **It works with no key.** Rules parser plus typed input, mic hidden when there is no speech key, Docker with no secrets. This matches the organisers' hard rule and survives a quota outage (Groq already ran out on 28 Nov).
4. **Failure design is mature.** Provider fallback (Claude, Groq, Gemini, rules), cooldowns, undo that works per update, "nahi" semantics, a command is a command only when the sentence says nothing else, advisory-locked start-up, TLS defaults, a five-reviewer pass with 20+ proven findings fixed. The bug log (100+ rows with a rule per row) is unusually disciplined and is good deck material.
5. **Hinglish and Devanagari are first-class.** Real model checks on messy sentences; number words (pandra sau, dhaai sau, sawa do hazaar, 1,25,000); the app writes its own Hindi; one language at a time.
6. **The UI is calm and legible.** At 375 px: no horizontal overflow (scrollWidth 375), no tap target under 44 px, large type, paper background, one accent colour, status shown with icon plus colour. The Hisaab tab (this month's received, baaki list with a "मिले" button, weekly bars) is something a shop owner understands in two seconds.
7. **Questions answer as pictures, not paragraphs.** A history question on the main mic opened a sheet with dated rows and amounts, and a speaker icon. Right for low-literacy users.
8. **Installable shell is in place.** Manifest (standalone, portrait, icons 192/512, maskable), a registered service worker, `lang="hi"`, apple-touch-icon, `/api` excluded from caching.
9. **Speed.** Rules-only paths answer in 3 to 12 ms; model paths about 1.5 s. Fast enough.

---

## 2. What to improve, ranked

Ranking = impact on a judge watching a 3-minute video and clicking the live link, and on a real shop owner.

### A. The frontend does not show the thing we just built (highest impact)

The job is now "a form": line items, paid, advance, due, partial payment. The API returns `items`, `paid`, `due_amount`, `advance`. **The frontend uses none of them** (grep for `items`, `due_amount`, `paid`, `advance` in `frontend/src` finds only the status label). I opened Michael's job (three priced tasks, total 1,700): the page shows the raw dictated paragraph, two money lines and the total, with no task table, no "advance 500 / paid 1,200 / due 0". A judge sees a paragraph, not a form. The "money ledger" feature is invisible.
How: on `JobPanel`, add a table of `items` (task, price), a total row, then three small figures Advance / Paid / Due, with "Due" in the wait colour when above 0. 1 to 2 hours. Also render `payment: "partial"` as a distinct badge ("आंशिक" / "Part paid") in rows and Hisaab; today only "मिले" exists.

### B. The saved read-back is not built, and the voice-first plan's headline decision is not in the product

Wilson decided on 28 Nov: read back, then save (Phase 1b). Today, a sentence saves at once; there is no `held` state in the frontend or server contract that ships. For a real owner, a wrong job or a wrong amount saved silently is the trust-breaker; Undo exists but is a second action. For a judge, the video of "I said 1500 and it saved 150" is fatal.
How, minimum for Monday: do not build the whole Phase 1b. Add a **money-only confirm**: when the saved card contains an amount, the reply says "Sharma ji, brake pad, ₹1,500, paid. Saved." and the card shows a 6-second Undo bar (it exists, make it prominent and timed). If the amount came from words the rules read with low confidence (numbers like "dhaai sau"), hold it and ask "₹250?" with two big buttons. This keeps the speed and kills the worst demo failure. Full held-save and "haan" listening: later.

### C. Known wrong answers on the main mic (verified on the running server today)

- "Mehta ji ka kitna baaki hai?" answers "2 jobs unpaid, ₹3800 in all" (the whole shop; Mehta ji owes 2,400). Still open from the plan.
- "aaj kitna aaya?" answers "0 open, 0 waiting, 8 completed today": job counts, not money.
- "kal ka plan kya hai" gets the same today-count answer. A confident wrong answer is worse than "not understood".
- "kiska paisa baaki hai?" on the Jobs mic gives a count with a total, while the Hisaab screen has the table of names. The same question should land on the table.
- "sabse zyada paisa kisne diya?" gives "Not understood".
How: route any sentence containing a customer name plus "baaki" to the per-person figure; route "kitna aaya / kitna kamaya / paisa" to Hisaab money; make `ask_today` fire only on "aaj" with counts or work words, not on "kal". Add these five lines to the golden set. Half a day.

### D. Demo data is polluted and the "Raju / काम किया" row looks like a bug

The jobs list shows a customer called "Raju" with the text "काम किया" and no amount, two Michael jobs (one in English, one in Hindi, from two earlier tests), a "John" job, and four near-duplicate MCB jobs under Sharma ji from today. A judge's first screen is the list. Reseed once just before submit (already in the spec) and, before that, confirm the seed Imran shows realistic customers only. Also: an English-dictated sentence is shown in English on a Hindi screen (Michael's row mixes scripts). Acceptable, but the video should use Hinglish lines.

### E. Language polish: numerals and place names

Timeline lines show Devanagari digits ("१२०० मिल गए") while totals show Latin digits ("₹1,700"). Pick Latin digits everywhere (Indian shop owners read both, and Latin digits match the keyboard, UPI and bills). The job subtitle shows "ghar · आज" ("ghar" is untranslated; "dukaan" has the same gap per the design decisions). Add `place_en`/`place_hi` mapping for ghar, dukaan, shop.

### F. Voice failure paths are untested on a phone

Notes say nothing has been run on a phone. The two biggest risks are: iOS Safari `MediaRecorder` mime (the recorder picks from a list; verify `audio/mp4` is sent and accepted) and Hindi `speechSynthesis` voice availability on cheap Android phones (the fallback is the on-screen line; good). Spend 30 minutes on one Android Chrome and one iPhone before filming. If neither works, film the typed path with `device_speech`.

### G. Quota and key risk for judges

Groq's free tier is about 60 sentences a day; the deployed link has no Claude key. If a judge tries ten sentences, the last ones fall to the rules path, which is the path that makes the most wrong saves (the plan itself says so). How: set a per-session model budget and, once spent, say honestly "Typing mode: simple sentences only" instead of silently degrading; put a cheap hosted model (Gemini Flash paid tier, or Haiku) on the deployed link with a hard daily cap. A few dollars buys the whole judging window.

### H. Accessibility gaps

Good: labelled OTP inputs, `role="timer"`, tap targets, reduced reliance on colour. Gaps found: the only ARIA in the job list and sheets is thin (about 4 role/aria uses in routes, a handful per feature); row cards that open jobs are clickable `div`s in the accessibility tree (the page text showed them as "generic"), so they are not keyboard or screen-reader operable. Make rows `<a>`/`<button>`. The OTP boxes are `type=password` with no hint of the pretend OTP; the login page does not say the OTP (1111). For judges, add a "Try as Imran / Meena" chip row on the login page. That is the most valuable 20 minutes on this list for the live-link bonus.

### I. Smaller product gaps

- Rows show "आज" groups but no time or visit; `visit_time` is never read from speech. Fine for now.
- Editing an amount on an update with items leaves items stale (known). Hide the edit for item jobs rather than allow a mismatch.
- Undo is per session; a second phone cannot undo (known, fine).
- Remove/edit by voice say "can't be done by voice yet". Judges will try "delete this job". Make the reply point to the tap path.
- Hisaab "₹6,400 मिले" next to the chat's "kamaya" (₹10,200 earned for the month, includes ₹3,800 pending). Both are right but one word ("kamaya") means two numbers. Label "कमाया ₹10,200 · मिले ₹6,400 · बाकी ₹3,800" once.

---

## 3. Comparable products and the market

Facts below come from web searches on 28 Nov 2026. Vendor-stated numbers are marked as such.

| Product | What it does better than us | Worth borrowing | Source |
|---|---|---|---|
| **Khatabook** | A mass-market ledger with a very simple "who owes me" model, reminders to customers, a loan funnel. Its own Play Store listing claims 5 crore+ users (self-reported); it said 10 million monthly users in 2021. No voice entry found in the results. | The one-screen "kiska kitna baaki" list and a one-tap payment reminder to the customer on WhatsApp. | [Similarweb listing](https://www.similarweb.com/app/google/com.vaibhavkalpe.android.khatabook/india), [startup profile](https://www.indianstartuptimes.com/?p=24718) |
| **OkCredit** | A ledger for shopkeepers with a lean UX; TechCrunch (older article) cites 5 million merchants. | Zero-setup start: name plus amount in two taps; we already beat it on typing effort. | [TechCrunch](https://techcrunch.com/?p=1888997) |
| **Vyapar** | GST invoices, inventory, a commercial standard for billing. A research paper describes a voice-first "Vyapar AI" prototype in Hindi and English, and lists the commercial Vyapar app as GUI-first and not voice-first. I found no source that a voice invoice has shipped in it. | A shareable bill/receipt (PDF or WhatsApp image) per job: it makes our "job as a form" useful to the customer. | [IJERT paper](https://www.ijert.org/vyapar-ai-voice-first-business-assistant-for-small-enterprises-IJERTV15IS061078), [Entrepreneur](https://entrepreneur.com/en-in/finance/these-fintech-apps-are-digitizing-the-book-keeping-for/342364) |
| **Jobber** | Mature field-service suite: quotes, scheduling, invoices, payments. "Jobber Voice" in its mobile app lets a pro do 100+ tasks hands-free (create quotes, reschedule, get directions), and it launched an AI Receptionist (calls and texts) in Aug 2025. | The framing: voice is a hands-free admin layer, not a gimmick. Their receptionist idea (a customer call becomes a job) is the natural next feature for us. | [Jobber AI page](https://www.getjobber.com/features/jobber-ai/), [Receptionist launch](https://www.greenindustrypros.com/business-management/software/product/22951270/jobber-jobber-launches-aipowered-receptionist) |
| **ServiceTitan** | Enterprise dispatch, pricing books, reporting. Atlas is an AI assistant that answers questions; per the press it could not take many actions in 2025. A separate AI Voice Agent books jobs from calls. | Answers as insights, not chat: our "pictures not paragraphs" is the same direction at 1/1000th the price. | [Fall 2025 release](https://www.servicetitan.com/blog/fall-2025-release-guide), [Voice Agent](https://servicetitan.com/features/pro/voice-agent) |
| **Urban Company partner app** | Demand and trust: it brings the customer. Its 2024 accessibility work was on the customer side. I found no evidence of a partner-side Hindi voice log. | A partner "profile of verified work" is exactly our Work Passport; pitch it as the portable record for people who work on any platform. | [YourStory](https://yourstory.com/socialstory/2024/02/urban-company-customises-app-for-visually-impaired-persons) |
| **WhatsApp Business** | It is where Indian shops already live. Reported 15 million+ active Business users in India by end 2024 (secondary source); India has 65 million+ small businesses of which about 5 million sell online (Meta/Bain, 2024 framing). Meta launched Business AI for eligible Indian businesses in 2026. | Delivery channel: send the job summary or receipt, and later accept voice notes. WhatsApp voice notes are the lowest-friction input for the same user. | [Meta, Business AI](https://about.fb.com/news/2026/05/introducing-business-ai-on-whatsapp-for-small-businesses-in-india/), [Business Standard](https://www.business-standard.com/amp/companies/news/whatsapp-expands-business-tools-features-india-125091601364_1.html) |
| **Voice stack (Sarvam)** | Saaras handles 23 languages with a code-mixed output mode (English words in English, Indic words in native script); real-time REST is capped at 30 s clips. | Already used. Our 25 s cap is safe. Check the model version in the docs (two pages disagreed on the default). | [Sarvam docs](https://docs.sarvam.ai/api/getting-started/models/saaras) |

**Where we stand.** No researched competitor we found combines (a) spoken Hindi/Hinglish capture of a job, (b) a per-customer history that is asked by voice, and (c) a worker-owned Work Passport, aimed at trade shops that are not on any platform. Ledger apps are about money owed, not work done. Field-service suites assume an office and English typing. The honest weakness: our market claims (52 lakh electrical, 18 lakh mechanics) are Round 1 numbers and the survival risk is not tech but whether a technician says a sentence every day. That is why a filmed real-user test matters more than a new feature.

---

## 4. Next 2 days versus later

**Sunday 29 Nov (before the 9 pm freeze)**
1. Job page shows line items, advance, paid, due, partial badge (2A). Highest visible gain.
2. Money-safe read-back: amount in the reply, timed Undo, ask when the amount is low-confidence (2B).
3. Fix the five wrong mic answers and add them to the golden set (2C).
4. Phone test on one Android and one iPhone: mic, mime type, Hindi voice (2F). Film a backup take.
5. Login page "Try as Imran / Meena" chips and the OTP shown (2H). Row cards as real links.
6. Put a capped paid model on the deployed link (2G). Reseed (2D) only at the very end.
7. One real-user test, filmed, even if it is one electrician. Spec risk table already flags this.

**Monday 30 Nov (no new features)**: video, deck, README, link check, reseed once, submit before 6 pm. One named person presses Submit.

**Later (after the hackathon)**
- Full Phase 1b held save with "haan/nahi" listening; Phase 3 voice edit/remove; Phase 4 receipt; Phase 5 per-shop vocabulary memory.
- WhatsApp: send a job summary or bill to the customer; accept a voice note as input.
- Shareable PDF bill per job (borrowed from Vyapar).
- Customer call to job (Jobber receptionist idea), regional languages beyond Hindi, real SMS OTP, offline queue of recordings.
- Cookie token instead of localStorage before real customer data.

---

## 5. Frontend and mobile review

Seen in the browser at 375 x 812 as Imran (Hindi), plus code.

**Layout at 375 px.** Good. No horizontal scroll, no tap targets under 44 px, safe-area padding (`viewport-fit=cover`, `pt-safe`), a pinned bottom bar. Note the browser emulation dropped back to 800 x 600 between steps, so layout was checked at 375 with a JS metrics probe, not just screenshots.

**Login.** Clean, one field, "+91" prefix, a disabled-looking primary button until valid. After entering the OTP the "शुरू करें" button still looks grey with four digits filled, so a user may think it is disabled; it works (the app also advanced on completion). Make it visibly enabled when four digits are present. The OTP is hidden and unexplained; say "Sample OTP: 1111" for sample users.

**Jobs list.** Strong typography. Issues: Hindi and English text in one list; rows show no time; rows are clickable divs (not focusable); the seed list reads as test data (2D).

**Voice dock.** Two pills at the bottom (लिखिए, बोलिए), the mic pill is the primary. Typing a sentence opens a bottom sheet with the answer, an icon, a speaker button and a full-width "ठीक है". Good. The reply surface has distinct views for listening, thinking, saved, question, message and mic permission. Listening shows a red dot, a timer (role="timer") and a waveform, with a Stop button; recording hard-stops at 25 s. Missing: the read-back and hands-free "haan/nahi" (not built); a clear "heard: ..." line on the saved card so the user sees the transcript (the API returns it; check the card shows it).

**Job page with line items.** This is the main miss (2A). The timeline shows the update lines in Devanagari digits and the total in Latin digits.

**Hindi/English.** A language page exists at first run and in the account body; strings live in per-feature files with hi and en. Hindi is natural and short. Gaps: untranslated "ghar"/"dukaan", digit mix, and the spec's own risk that no native reader has read the Hindi. Have one Hindi reader read `frontend/src/strings` before Monday.

**Accessibility.** Positives: labelled inputs, `role="alert"`, `role="timer"`, `aria-hidden` on decoration, speaker button, sufficient contrast on the paper/ink palette (ink #1b1b18 on #faf7f0; wait colour #8a4b00 on #fdedc8 is fine). Gaps: row cards not operable by keyboard; the Hisaab bars need text alternatives (the values are printed above the bars, so acceptable); dynamic replies should use `aria-live`. Test with TalkBack once.

**Install as app.** Manifest, icons, service worker are all present and served (manifest returned 200). The `maskable` icon reuses the 512 "any" icon, so on Android it may be cropped; supply a padded maskable icon. Add an in-app "Add to home screen" hint for iPhone (Safari has no install prompt; apple-touch-icon exists). `theme-color` matches the paper colour. Offline: shell only, by design; the record is never queued, so a dropped connection loses the sentence (the spec says Retry resends the recording; verify on a phone).

**Desktop.** There is a wide layout (`WebShell`, 480 px list column with a text row). Not reviewed visually.

---

## 6. Verdict and the five actions

**Verdict.** The backend is ahead of the product. The money-safety story, the fallback chain, the bug log and the Hinglish handling are genuinely strong and rare for a hackathon. But the visible app does not yet show the best of it: the job form is invisible on the job page, the "read back then save" decision is not in the product, and a few confident wrong answers on the main mic are one judge sentence away. The risk for Monday is not missing features. It is a demo where the first thing a judge says or sees goes wrong. Spend Sunday on what a judge sees and says, not on new backend depth.

**Top five actions**
1. Render line items, advance, paid, due and a partial-payment badge on the job page and in rows (about 2 hours).
2. Add the money-safe confirm: amount in the reply, a timed Undo, ask when the amount is low-confidence. Do not build the full held save.
3. Fix the five wrong mic answers (Mehta ji baaki, "aaj kitna aaya", "kal ka plan", baaki list on the jobs mic, "kisne diya") and add them to the golden set.
4. Test on a real Android and an iPhone (mic, Hindi voice, install), film a backup take, then do one real-user test. Add "Try as Imran / Meena" on the login page and make job rows real links.
5. Put a capped paid model on the deployed link so judges do not fall to the rules path, and reseed the sample data once at the very end.

Also: say the truth in the deck on what was not tested (Claude path, AWS deploy, real phones) and on the 3 limits we kept on purpose (rules as accuracy ceiling, held-save not built, regional languages not built).

---
Not checked: the mic with real audio, the deployed AWS link, desktop layout, Claude provider, CI. Market figures are vendor-stated or secondary and unverified.
