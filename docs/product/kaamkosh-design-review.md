# KaamKosh design brief: Round 2

Nov 27, 2026 · for the teammate drawing the screens · design-ready version

This is what to design. Sections 1 to 7 are the brief. Section 8 has the messages to paste into Claude Design. The appendix keeps the review of the first design, for reference.

**Mockups:** `~/hackathon/kaamkosh-mockups/final/`. Open the `.png` files; the `.html` files are their source. They set the direction, not final pixels. Customer names and the work on Imran's rows are sample text.

| File | Screen |
|---|---|
| `01-login` | Login: mobile number |
| `02-otp` | Login: OTP |
| `03-jobs-imran` | Imran's jobs, in Hindi |
| `03b-jobs-imran-english` | The same, in English |
| `03c-jobs-no-mic` | The bottom bar when there is no mic |
| `04-listening` | Listening |
| `05-reply-saved` | Reply after a save |
| `06-reply-history` | Reply to "what did I do before?" |
| `07-jobs-raju` | The service centre's job cards |
| `08-job-141` | Job 141's page, after Raju's update (board 8b) |
| `09-manager-home-P1` | Manager home (P1) |
| `10-laptop` | The same app on a laptop |
| `03d-jobs-imran-hisaab-button-P1` | Imran's jobs with the हिसाब button in the header (P1.10) |
| `11-hisaab-imran-P1` | Hisaab, the basic dashboard, full scroll (P1.10) |
| `12-chat-imran-P1` | The chat, with two answers (P1.11) |

---

## 1. Decisions

| Decision | What it means for the design |
|---|---|
| **A full app, with no demo mode** | Everyone logs in with a mobile number and an OTP. No demo label, no sample chips, no user switch, no Reset, no reviewer guide inside the app. A demo shows each person by logging in as them |
| **Login with a mock OTP** | Five sample users, each with a fixed number and OTP. The screen never shows the OTP; the team keeps them privately |
| **One shared database** | Everyone logged in as one user sees the same jobs, as in a real app |
| **One language at a time** | The user picks हिं or EN in the account menu. Each screen shows only that language. Draw every screen in Hindi, and the main ones again in English |
| **Voice first, balanced** | The mic is the main control on every screen. Short words and clear icons together: never an icon alone where meaning matters, never a paragraph |
| **Saved at once, with Undo** | No confirm step. After speaking, a small sheet says what was saved, with हटाओ (Undo) |
| **With no API key** | The same app. The mic is hidden and the text bar shows. Nothing says a key is missing |
| **Nothing waits for the manager** | No approvals, no sign-off flow. The manager's one OK per finished job is P1 |
| **Hisaab and chat (P1)** | Hisaab (P1.10) is one screen of six insights on money and work, for the solo owner and the manager. The chat (P1.11, after Hisaab) answers any question about one's own work and money. Code counts every number; the AI only reads the chat question. Technicians get neither |

## 2. What the design must make easy

Every screen is judged by these four jobs. The tap counts are the target.

| Job | How | Taps |
|---|---|---|
| Log work | Tap बोलिए, say one sentence, tap anywhere to stop. The saved sheet appears | 2 |
| Check what was done before | Tap बोलिए and ask: "शर्मा जी के यहाँ पहले क्या किया था?" The answer sheet lists the earlier jobs | 2 |
| Fix a mistake | हटाओ on the saved sheet, or say "हटा दो" | 1 |
| Find a job | Tap its row in the list | 1 |

A person who reads little must be able to tell, at a glance: who the job was for, how much, whether the money came, and what state the job is in. Each of these has a word and an icon.

## 3. Look

### 3.1 Colours

Flat colour only: no gradients, glass or glow. One soft shadow, on sheets. Contrast ratios are computed.

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `paper` | `#FAF7F0` | Page | |
| `surface` | `#FFFFFF` | Cards, sheets, fields | |
| `sunken` | `#F1EDE3` | Neutral marks, info boxes, avatars | |
| `line` | `#E8E2D5` | Dividers, card borders | Decorative |
| `line-strong` | `#8C8576` | Borders of buttons and fields | 3.4 on paper |
| `ink` | `#1B1B18` | Text, main buttons | 16.1 on paper |
| `ink-2` | `#55524A` | Second lines, times, icons beside words | 7.3 on paper |
| `voice` | `#2B3FB5` | **Only** the mic, the listening screen, the app mark | 8.5 with white |
| `voice-tint` | `#E7EAF9` | The mic's ring, the history badge | |
| `rec` | `#FF6B5E` | The recording dot only | |
| `ok` / `ok-tint` | `#176B3D` / `#E1F1E6` | Paid, completed, saved | 5.6 on its tint |
| `wait` / `wait-tint` | `#8A4B00` / `#FDEDC8` | Pending, waiting for parts, estimate | 5.9 on its tint |
| `late` / `late-tint` | `#B3261E` / `#FAE6E3` | Late, removed, errors | 5.4 on its tint |
| `wait-bar` | `#B7791F` | Spending bars on Hisaab and in the chat (P1.10) | 3.6 on white |

### 3.2 Type

The phone's own sans-serif font, for Hindi and English alike (the specs ask for the system font). No monospace, no capitals for labels. Nothing smaller than 16 px.

| Role | Size / line height | Weight | Used for |
|---|---|---|---|
| Large figure | 32 / 38 | Semibold | Amount on a sheet, tile counts |
| Title | 28 / 34 | Semibold | Screen titles, listening line, customer on a job page |
| Heading | 22 / 28 | Semibold | Name in the header, sheet titles |
| Body strong | 18 / 24 | Semibold | Customer on a row, amounts, buttons |
| Body | 18 / 26 | Regular | Reply lines, update text |
| Small | 16 / 22 | Regular or semibold | Work line, times, status words, labels |

### 3.3 Shape, spacing, motion

| Item | Rule |
|---|---|
| Spacing | 4 px grid. Side margin 16 for lists, 20 for headers and sheets |
| Radius | 8 for status marks, 14 for cards and fields, 24 for sheet tops; buttons and the mic are fully round |
| Cards | Rows of one day sit in one white card, with 1 px lines between them |
| Tap targets | 48 px at least; main buttons 56 px high; the mic 88 px with a 7 px tinted ring |
| Icons | 2 px outline, round ends. 16 px inside status marks, 20 to 24 px elsewhere. Always beside a word when they carry meaning |
| Motion | The mic ring follows the voice. The countdown ring empties. Sheets slide up in 200 ms. The saved tick draws itself. Nothing else moves |

### 3.4 Icons

One icon per meaning, used the same way everywhere.

| Icon | Means |
|---|---|
| Microphone | Speak |
| Keyboard | Type |
| Arrow right | Send, next |
| Check in a circle | Paid (मिले) |
| Clock | Pending (बाकी), time left |
| Plus in a circle | New job (नया) |
| Wrench | In progress (काम चालू), "what was done" |
| Box | Waiting for parts |
| Check | Completed, saved |
| Warning triangle | Late |
| Rupee | Estimate (खर्चा), "how much" |
| Person | Assigned to, "whose work" |
| Calendar | Due day |
| Circular arrow with clock | Past work (history) |
| Curved back arrow | Undo (हटाओ) |
| Speaker | The reply is being read out |
| Speech bubble | Customer's complaint |
| Lightning | Electrician (Imran's trade) |
| Car | Vehicle service centre |
| Lock | Login |
| Bar chart | Hisaab, month by month (P1.10) |
| Wallet | Earned |
| Bag | Spent on parts |
| Tag | Work type |
| Two people | Customers, technicians |
| Speech bubble with a question mark | Ask, the chat (P1.11) |
| Chevron right | Opens a list |

## 4. Components

| Component | Content and rules |
|---|---|
| **Header** | Left: the person's name (22) and below it their trade or shop with its icon (16). Right: a 48 px round account button with their initial. It opens the account menu |
| **Account menu** | A small sheet: name and shop, the हिं · EN switch, Logout. Nothing else |
| **Day label** | आज, कल, then the weekday and date: "मंगल, 24 Nov". 16, semibold, `ink-2` |
| **Job row, solo** | Left: customer (18 semibold), work in a few words (16 `ink-2`). Right: amount (18 semibold) and below it the payment mark |
| **Job card row, shop** | Left: job number in `ink-2` and customer · vehicle (18 semibold); the complaint or need in a few words (16); a meta line with person icon + who, calendar icon + due day. Right: the status mark, and a late mark below it when late |
| **Status mark** | Icon + word on a tinted background, 16 semibold, radius 8. Table below |
| **Bottom bar (mic)** | One hint line above it, centred, 16 `ink-2`: "बोलिए: किसका काम, क्या किया, कितने पैसे". Then two controls: the 56 px लिखें button (keyboard icon, word under it) on the left and the 88 px blue बोलिए mic (word under it) in the centre. Same on every screen that has the mic |
| **Bottom bar (no mic)** | A 56 px rounded field "यहाँ लिखिए…" and a 56 px round black send button. Shown when there is no mic, and when लिखें is tapped |
| **Sheet** | Slides up over the current screen, which dims. Grab handle, a 48 px round badge with an icon, a title (22), one reply line (18), the details card, then buttons. A speaker line at the bottom while it is read out: "बोल रहा है… टैप करके रोकें" |
| **Buttons** | 56 px, fully round. Filled black for the main action, outlined for Undo and Back, filled blue only for mic actions, filled green only for "सब ठीक है" (P1) |
| **Update in a timeline** | A 36 px avatar with the initial, "Raju · 11:40" (16 `ink-2`), the words as said (18), then amount and its kind mark. A removed update stays, struck through, with "हटाया" in `late` |
| **Tile (P1)** | White card: a large count, a small icon top right, and the status mark below |
| **Hisaab button (P1.10)** | In the header of the solo owner and the manager, left of the account button: a 48 px outlined pill with the bar-chart icon and the word हिसाब |
| **Insight card (P1.10)** | White card. A 16 px label in `ink-2` with its icon, then the figure (32, or 28 in a half-width card), then one short line or mark under it. One meaning per card |
| **Month bars (P1.10)** | Six rows, oldest first: the month, a 10 px `ink` bar for earned with a 6 px `wait-bar` bar under it for spent, and the earned figure on the right. A legend under them. Plain boxes, no axis, no chart library |
| **Type row (P1.10)** | Name (semibold), a 6 px bar on `sunken` showing its share, the job count in `ink-2`, and the money on the right |
| **Chat bubbles (P1.11)** | The question: right-aligned, `sunken`, with a small mic icon when it was spoken. The answer: full width, white card with a border: the reply line (18), then one of four views drawn from the count: up to three number tiles; a table, largest first, with a plain bar per row; a bar chart by month or week (two bars a row for earned and spent); or two tiles compared, with the difference up or down. Missing data shows only the reply line (unavailable, absent or too few records), never a ₹0 tile. Then a calendar icon with the period it covers ("1–31 Oct"). The speaker line under the newest answer while it is read out |

### Status marks

| Meaning | हिं | EN | Icon | Colours |
|---|---|---|---|---|
| Paid | मिले | Paid | Check in a circle | `ok` on `ok-tint` |
| Pending | बाकी | Pending | Clock | `wait` on `wait-tint` |
| New | नया | New | Plus in a circle | `ink` on `sunken` |
| In progress | काम चालू | In progress | Wrench | `ink` on `sunken` |
| Waiting for parts | parts का wait | Waiting for parts | Box | `wait` on `wait-tint` |
| Completed | complete | Done | Check | `ok` on `ok-tint` |
| Late | late | Late | Warning triangle | `late` on `late-tint` |
| Estimate | खर्चा | Estimate | Rupee | `wait` on `wait-tint` |
| Removed | हटाया | Removed | none, text struck through | `late` text |
| Confirmed (P1.3) | OK हो गया | Confirmed | Check in a circle | `ok` on `ok-tint` |

## 5. Screens

### P0: draw these first

| # | Screen | What it shows | Mockup |
|---|---|---|---|
| 1 | Login | App mark (blue rounded square with the mic), "KaamKosh", "बोलिए, काम लिख जाएगा". Label "मोबाइल नंबर", a 60 px field with +91. Button "आगे" at the bottom | 01 |
| 2 | OTP | Back button. "OTP डालिए", "+91 90000 00001 पर भेजा गया". Four 64 px boxes. Button "शुरू करें" with a lock. Wrong number or OTP (one error for both, so a number cannot be tested): the boxes turn `late` and "Number या OTP गलत है।" shows under them. After 5 tries in a minute: "एक मिनट रुककर फिर कोशिश कीजिए।" | 02 |
| 3 | Jobs, Imran (solo) | Header. Finished jobs by day in cards: customer, work, amount, payment mark. Bottom bar with the mic | 03, 03b |
| 4 | Job cards, Raju (shop) | Header with the shop. "खुले job · 7", then job card rows, open ones first, late ones marked. Bottom bar with the mic. Meena and the other technicians see the same | 07 |
| 5 | Job page | Back, "Job 141" mark, customer (28), vehicle and plate, status + who + due, the complaint box, then "अपडेट" with the timeline. Bottom bar with the mic: here a sentence needs no name. The mockup shows 141 after Raju's update; in the seed it is नया with no updates. Imran's rows open the same page without number, vehicle or assignee: customer, date, the sentence as said, amount and payment mark. A sentence said there with no name is saved as a new job for that customer | 08 |
| 6 | Listening | Whole screen blue. Top: red dot and time left, "0:18 बाकी". "सुन रहा हूँ…" (28). A white ring that empties over 25 seconds around the white mic, with a pulse that follows the voice. Three hint marks: किसका काम (person), क्या किया (wrench), कितने पैसे (rupee). Bottom: "रोकने के लिए कहीं भी दबाएँ" | 04 |
| 7 | Thinking | Back on the screen behind, the mic in `voice-tint` with a turning ring, "समझ रहा हूँ…". Under a second; one state, no screen of its own | none |
| 8 | Saved sheet | Green tick badge, "Save हो गया", the reply line, a details card (customer, work, amount at 32, payment mark), buttons "हटाओ" (outlined, undo icon) and "ठीक है". The new row is at the top of the list behind | 05 |
| 8b | Saved sheet, shop update | The same, with the job number, the status mark, and the amount marked खर्चा when it is an estimate. A completion shows "complete" and the job's total | none |
| 9 | History sheet | Blue history badge, "Sharma ji · पिछला काम", "Sector 12 · 2 बार", the reply line, the earlier jobs (date, work, amount, mark). For a vehicle the same with visits; when a colleague added an update, it is listed first with their name | 06 |
| 10 | Undo sheet | Undo badge, "शर्मा जी: update हटा दिया।" With nothing to remove: "हटाने को कुछ नहीं है।" | none |
| 11 | Several jobs fit | Sheet: "2 job मिले। Job खोलकर बोलिए।" and the matching job rows to tap. Nothing was saved, so no tick and no Undo | none |
| 12 | Other doubts | "इस नाम का खुला job नहीं मिला।" and "कौन सा job? Job खोलकर बोलिए, या नाम बोलिए।" save nothing, so they use the sheet of screen 13. "Amount समझ नहीं आया, दोबारा बोलिए।" and "दो amount सुने, 500 रखा।" are added to the saved sheet, with the tick: the rest was saved | none |
| 13 | Errors | Sheet with a `late` badge. "समझ नहीं आया, दोबारा बोलिए।"; "आवाज़ नहीं आई, phone मुँह के पास लाकर बोलिए।"; "Network नहीं है।" with a "दोबारा" button (the recording is kept) | none |
| 14 | Mic permission | Before the browser asks: blue mic badge, "बोलकर काम लिखने के लिए mic चालू कीजिए", button "Mic चालू करें". If blocked: "Mic यहाँ नहीं चलेगा, लिखिए।" and the text bar opens | none |
| 15 | Account menu | Sheet: name, shop, हिं · EN switch, Logout | none |
| 16 | No mic | Screen 3 with the no-mic bottom bar | 03c |
| 17 | Laptop | The phone column, centred, on `sunken`. Nothing beside it. No voice: sheets show the reply line | 10 |
| 18 | App icon | The blue rounded square with the white mic, 512 and 192 px | none |

Draw 3, 6 and 8 in English as well. Also draw screen 3 at 360 × 640, with the keyboard open, with a three-line sentence typed, and with no jobs yet ("अभी कोई job नहीं। बोलिए: किसका काम, क्या किया, कितने पैसे").

### P1: after P0 is checked

| Screen | What it shows | Tier |
|---|---|---|
| Manager home | Four tiles: खुले job, late, parts का wait, OK बाकी. Today's line. A green "सब ठीक है" button | P1.3 (mockup 09) |
| OK given | Sheet "2 job confirm हो गए।" with हटाओ; the job page shows "OK · Meena · 4:10 pm" | P1.3 |
| New job by voice | Saved sheet "वर्मा जी का नया job बन गया, number 142।"; question sheets "कौन सा job?" with up to three rows, "… का खुला job नहीं है। नया job बनाऊँ?" and "… का job पहले से खुला है। उसी में जोड़ूँ?", each with हाँ and नहीं | P1.1 |
| Correction | Sheet "amount 1500 से 1200 कर दिया।"; on the job page the old value struck through with who changed it; tap a field to fix a misheard name | P1.2 |
| Money pending | The jobs marked बाकी with their sum, one tap per row to mark मिले | P1.5 |
| Cost request | On a job page: the need with its estimate. For the manager: OK, or नहीं with three reasons: Customer ने मना किया · Amount गलत है · ज़रूरत नहीं | P1.6 |
| Mera kaam | A worker's finished jobs with a stamp each: "Employer attested" or "Self recorded" | P1.8 |
| Public passport | Name, trade, number of jobs, each job with date, work and stamp. Never a customer name, place or amount | P1.8 |
| Sign-up | Name and number ("कोई भी 10 अंक डालिए, असली number नहीं"); pretend OTP shown on screen; अकेले or team (team code); empty Jobs screen | P1.9 |
| Hisaab | Back, "हिसाब", "Imran · नवंबर 2026". Six cards: इस महीने की कमाई (₹, jobs, average, last month); सामान पर खर्च with बचा; बाकी पैसा with its job count and a chevron to the list; महीने के हिसाब से (six months of bars); काम के प्रकार · इस महीने (top four and बाकी काम); पक्के customer · 6 महीने (Meena: किसने कितना काम किया). At the bottom a wide blue पूछिए button with the mic and "जैसे: पिछले महीने कितना कमाया?" Empty: "अभी कोई हिसाब नहीं। काम बोलिए, यहाँ दिखेगा।" | P1.10 (mockups 03d, 11) |
| Chat | Back, "पूछिए", "आपके काम का हिसाब". Bubbles as in section 4. Bottom: hint "पूछिए: कमाई, खर्च, बाकी, किस काम से…", then लिखें and a blue mic labelled पूछिए. Empty: the hint and "जैसे: पिछले महीने कितना कमाया?" in the middle. A work sentence: "यहाँ हिसाब पूछिए। काम लिखने के लिए Jobs पर बोलिए।" | P1.11 (mockup 12) |

## 6. Words

Labels, in both languages. The app shows one. Reply lines come from Appendix A and section 4.5 of the system design; the mockups use them.

| Thing | हिं | EN |
|---|---|---|
| Speak | बोलिए | Speak |
| Type | लिखें | Type |
| Text field | यहाँ लिखिए… | Type here… |
| Hint above the mic | बोलिए: किसका काम, क्या किया, कितने पैसे | Say who, what you did, and how much |
| Listening | सुन रहा हूँ… | Listening… |
| Thinking | समझ रहा हूँ… | Working it out… |
| Time left | 0:18 बाकी | 0:18 left |
| Stop hint | रोकने के लिए कहीं भी दबाएँ | Tap anywhere to stop |
| Hint marks | किसका काम · क्या किया · कितने पैसे | Who · What · How much |
| Saved | Save हो गया | Saved |
| Undo | हटाओ | Undo |
| Close a sheet | ठीक है | OK |
| Retry | दोबारा | Retry |
| Reading out | बोल रहा है… टैप करके रोकें | Speaking… tap to stop |
| Past work | पिछला काम | Past work |
| Today, yesterday | आज, कल | Today, Yesterday |
| Due | कल तक, आज तक | Due tomorrow, Due today |
| Open jobs | खुले job | Open jobs |
| Complaint | शिकायत | Complaint |
| Updates | अपडेट | Updates |
| Removed | हटाया | Removed |
| Mobile number | मोबाइल नंबर | Mobile number |
| Next | आगे | Next |
| Enter OTP | OTP डालिए | Enter the OTP |
| Sent to | +91 … पर भेजा गया | Sent to +91 … |
| Start | शुरू करें | Start |
| Wrong login | Number या OTP गलत है। | Wrong number or OTP. |
| Too many tries | एक मिनट रुककर फिर कोशिश कीजिए। | Wait a minute and try again. |
| Tagline | बोलिए, काम लिख जाएगा | Speak, and the work is written down |
| Mic permission | बोलकर काम लिखने के लिए mic चालू कीजिए · Mic चालू करें | Allow the mic to log work by speaking · Allow mic |
| Logout | Logout | Log out |
| All good (P1) | सब ठीक है | All good |
| Accounts (P1.10) | हिसाब | Accounts |
| Earned this month | इस महीने की कमाई | Earned this month |
| Spent on parts · Kept | सामान पर खर्च · बचा | Spent on parts · Kept |
| Money pending | बाकी पैसा | Money pending |
| Month by month | महीने के हिसाब से | Month by month |
| Work by type | काम के प्रकार | Work by type |
| Regular customers | पक्के customer | Regular customers |
| Jobs by technician | किसने कितना काम किया | Jobs by technician |
| Ask (P1.11) | पूछिए | Ask |
| Chat hint | पूछिए: कमाई, खर्च, बाकी, किस काम से… | Ask: earned, spent, pending, which work… |

Statuses, due words, payment words, Undo, Send and the mic states come from Appendix A of the system design. The other Hindi words above are new: one Hindi reader should check them, and they go into Appendix A and `shared/strings.ts` before building.

## 7. Sample data and logins

Use the real seed so the design matches the app (system design, section 10).

| Login | Number | OTP | Lands on |
|---|---|---|---|
| Imran, electrician | (seeded) | (private) | His jobs |
| Meena, manager | (seeded) | (private) | Meena Service Centre |
| Raju, technician | (seeded) | (private) | Meena Service Centre |
| Salim, technician | (seeded) | (private) | Meena Service Centre |
| Deepak, technician | (seeded) | (private) | Meena Service Centre |

The numbers and OTPs are a proposal. Hisaab's numbers in mockup 11 are samples; the seed decides the real ones: about 90 jobs for Imran over six months and older job cards 61 to 116 for the shop, with parts costs. **Imran's customers:** Sharma ji (Sector 12) twice before, the last "पंखे का regulator बदला"; Gupta ji once; Mehta, Yadav, Bose, Nair and Rao ji; two jobs बाकी. **Job cards:** 141 Sharma ji, Swift (1234), नया, Raju, due कल, complaint "brake से आवाज़ आ रही है", no updates; 140 Sharma ji, WagonR (4321), काम चालू, Salim, आज; 139 Khan sahab, Splendor (2468), parts का wait, Deepak, late, needs chain set, ₹1,800 खर्चा; 138 Iyer ji, i20 (7788), parts का wait, Raju, कल, battery ₹4,500 खर्चा; 137 Joshi ji, Pulsar (9090), parts का wait, Salim; 136 Patel ji, Alto (3141), काम चालू, Deepak, late; 135 Singh ji, Bolero (5566), काम चालू, Raju, आज; 133 and 134 completed today.

---

## 8. What to tell Claude Design

Send these one at a time and check the boards after each. Attach the mockup images from `kaamkosh-mockups/final/` to message 1 if the tool takes images.

### Message 1: rules and the P0 screens

```text
Redo the KaamKosh screens on a new page called "Final · P0". Use the old pages only for reference; do not copy their layout, colours or flows.

KaamKosh is a voice-first job log for repair technicians in India who read little and use the phone with dirty hands. They tap the mic, say one sentence in Hindi mixed with English, tap to stop, and it is saved at once under the right customer or job card. A small sheet confirms it, with Undo. Users: Imran, an electrician working alone; Raju, Salim and Deepak, technicians at Meena Service Centre; Meena, its manager.

REMOVE COMPLETELY (they came from an older draft): the slip that checks fields before saving and its हाँ/नहीं; "Heard" and "Needs confirmation" tags; approvals, "Approval pending", "Send back", "Sign off"; bottom tabs; Insights, Team, Add member; the customer page; the type-it-in forms; the "Received this week" card and week dots; avatars on list rows; charts; sample mode, recorded runs and the SAMPLE mic; the demo sheet and user switch; the language picker with five languages; separate laptop layouts; the hands-free switch.

THE IDEA: voice first, balanced. The mic is the main control. Every meaning that matters is shown with a short word AND a clear icon together: never an icon alone, never a paragraph. Clean, warm, calm, readable in sunlight.

ONE LANGUAGE AT A TIME: the user picks हिं or EN in the account menu, and the screen shows only that language. Draw every board in Hindi (Devanagari, with English words like job, MCB, brake pad in Latin letters, and customer names in Latin letters). Then draw boards 3, 6 and 8 again in English.

COLOURS (flat; no gradients, glass or glow; one soft shadow, on sheets only):
paper #FAF7F0 page · surface #FFFFFF cards, sheets, fields · sunken #F1EDE3 neutral marks and info boxes · line #E8E2D5 dividers · line-strong #8C8576 button and field borders · ink #1B1B18 text and main buttons · ink-2 #55524A second lines and small icons · voice #2B3FB5 ONLY the mic, the listening screen and the app mark · voice-tint #E7EAF9 the mic ring · rec #FF6B5E the recording dot only · ok #176B3D on #E1F1E6 paid, completed, saved · wait #8A4B00 on #FDEDC8 pending, waiting for parts, estimate · late #B3261E on #FAE6E3 late, removed, errors.

TYPE: the phone's system sans-serif for both scripts. Sizes 32, 28, 22, 18, 16; nothing smaller. Regular and semibold only. No monospace, no capital-letter labels.

SHAPE: 4 px grid; side margin 16. Radius 8 for status marks, 14 for cards and fields, 24 for sheet tops; buttons and the mic fully round. Rows of one day sit in one white card with 1 px lines between them. Tap targets 48 px minimum, main buttons 56 px high, the mic 88 px with a 7 px voice-tint ring.

ICONS: 2 px outline with round ends; 16 px in status marks, 20 to 24 elsewhere; always beside a word. Microphone = speak; keyboard = type; arrow = send/next; check in circle = paid; clock = pending and time left; plus in circle = new; wrench = in progress; box = waiting for parts; check = completed/saved; warning triangle = late; rupee = estimate and "how much"; person = assigned to; calendar = due; circular arrow with clock = past work; curved back arrow = undo; speaker = being read out; speech bubble = complaint; lightning = electrician; car = service centre; lock = login.

STATUS MARKS (icon + word on its tint, 16 semibold): मिले (check circle, ok) · बाकी (clock, wait) · नया (plus, neutral) · काम चालू (wrench, neutral) · parts का wait (box, wait) · complete (check, ok) · late (triangle, late) · खर्चा (rupee, wait). In English: Paid, Pending, New, In progress, Waiting for parts, Done, Late, Estimate.

COMPONENTS
- Header: the person's name (22 semibold), below it their trade or shop with its icon (16, ink-2). Right: a 48 px black round button with their initial, opening the account menu (name, shop, हिं · EN switch, Logout).
- Day label: आज, कल, then "मंगल, 24 Nov". 16 semibold ink-2.
- Solo job row: customer (18 semibold) and work in a few words (16 ink-2) on the left; amount (18 semibold) with the payment mark under it on the right.
- Shop job row: job number (ink-2) and "Sharma ji · Swift" (18 semibold); the complaint or need in a few words (16); a meta line "person icon Raju · calendar icon कल". Right: the status mark, with a late mark under it when late.
- Bottom bar with the mic, the same on every screen that has the mic: a centred hint line "बोलिए: किसका काम, क्या किया, कितने पैसे" (16 ink-2); then a 56 px round "लिखें" button with a keyboard icon on the left and the 88 px blue "बोलिए" mic in the centre, each with its word under it.
- Bottom bar without a mic: a 56 px rounded field "यहाँ लिखिए…" and a 56 px round black send button.
- Sheet: slides up over the screen, which dims. Grab handle; a 48 px round badge with an icon; a 22 px title; one 18 px reply line; a details card; then buttons. While the reply is read out, a small line at the bottom: speaker icon "बोल रहा है… टैप करके रोकें".
- Job page update: 36 px avatar with the initial; "Raju · 11:40" (16 ink-2); the words as said (18); amount with its kind mark. A removed update stays, struck through, with "हटाया" in red.

SAMPLE DATA: logins Imran 90000 00001, Meena …02, Raju …03, Salim …04, Deepak …05 (OTP never shown on screen). Imran's customers: Sharma ji (Sector 12) twice before, the last "पंखे का regulator बदला"; Gupta ji; Mehta, Yadav, Bose, Nair and Rao ji; two jobs बाकी. Job cards: 141 Sharma ji, Swift 1234, नया, Raju, due कल, complaint "brake से आवाज़ आ रही है"; 140 Sharma ji, WagonR 4321, काम चालू, Salim, आज; 139 Khan sahab, Splendor 2468, parts का wait, Deepak, late, chain set ₹1,800 खर्चा; 138 Iyer ji, i20 7788, parts का wait, Raju, कल, battery ₹4,500 खर्चा; 137 Joshi ji, Pulsar 9090, parts का wait, Salim; 136 Patel ji, Alto 3141, काम चालू, Deepak, late; 135 Singh ji, Bolero 5566, काम चालू, Raju, आज.

DRAW THESE BOARDS (390 × 844, linked in order):
1. Login: blue rounded-square app mark with a white mic; "KaamKosh"; "बोलिए, काम लिख जाएगा"; label "मोबाइल नंबर"; a 60 px field with "+91"; a black "आगे →" button at the bottom.
2. OTP: back button; "OTP डालिए"; "+91 90000 00001 पर भेजा गया"; four 64 px boxes; a black "शुरू करें" button with a lock. A second state with the boxes in red and "Number या OTP गलत है।"
3. Imran's jobs: header "Imran / lightning बिजली का काम / I"; day cards with rows (Gupta ji, Geyser का thermostat बदला, ₹650, मिले; Mehta ji, Kitchen में socket लगाया, ₹400, बाकी; …); the bottom bar with the mic.
4. Raju's job cards: header "Raju / car Meena Service Centre / R"; "खुले job · 7"; shop rows for 141 to 135, open first, late ones marked; the bottom bar with the mic.
5. Job 141, after Raju's update in board 8b (in the seed it is नया with no updates; draw that state too): back button; "Job 141" mark; "Sharma ji" (28); "Swift · 1234"; काम चालू + Raju + कल तक; a sunken complaint box with a speech-bubble icon; "अपडेट" and two updates by Raju, the newer one removed (struck through, "हटाया"); the bottom bar. Also Imran's job page from a row on board 3: the same page without number, vehicle or assignee, showing the customer, date, the sentence as said, amount and payment mark.
6. Listening: the whole screen blue. Top: a pill with a red dot and "0:18 बाकी". "सुन रहा हूँ…" (28, white). In the centre a white mic in a white circle, with a soft pulse and an outer ring that empties over 25 seconds. Three outlined white marks: person "किसका काम", wrench "क्या किया", rupee "कितने पैसे". At the bottom "रोकने के लिए कहीं भी दबाएँ".
7. Thinking: board 3 with the mic in voice-tint and a turning ring, word "समझ रहा हूँ…".
8. Saved: over board 3 (with the new row "Sharma ji, नया MCB लगाया, ₹450, मिले" at the top under आज), a sheet: green tick badge, "Save हो गया", "शर्मा जी: नया MCB लगाया, 450 रुपये मिले।", a details card (Sharma ji, नया MCB लगाया, ₹450 at 32, मिले), buttons "हटाओ" (outlined, back-arrow icon) and "ठीक है" (black), and the speaker line.
8b. Saved, shop: over board 4: "शर्मा जी, Swift: आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, खर्चा 1500 रुपये। Save हो गया।", details with "141", काम चालू, ₹1,500 marked खर्चा. A second version for a completion: "… 1500 रुपये, complete।", marked complete, total ₹1,500.
9. Past work: over board 3, a sheet with a blue history badge, "Sharma ji · पिछला काम", "Sector 12 · 2 बार", "2 बार गए थे, पिछली बार पंखे का regulator बदला।", and two rows: 12 Nov पंखे का regulator बदला ₹300 मिले; 14 Oct Switchboard की wiring ठीक की ₹800 मिले. A vehicle version over board 4: "2 बार आई थी, पिछली बार clutch plate बदली।"; and one that lists Raju's update first: "Raju ने बताया: आगे के brake pad घिस गए हैं… Status: काम चालू। पहले 2 बार आई थी।"
10. Undo: a sheet with the undo badge, "शर्मा जी: update हटा दिया।"; and "हटाने को कुछ नहीं है।"
11. Several jobs: a sheet "2 job मिले। Job खोलकर बोलिए।" with the rows for 141 and 140 to tap. No tick, no Undo.
12. Doubts: "इस नाम का खुला job नहीं मिला।" and "कौन सा job? Job खोलकर बोलिए, या नाम बोलिए।" on the error sheet of board 13 (nothing was saved); "Amount समझ नहीं आया, दोबारा बोलिए।" and "दो amount सुने, 500 रखा।" as an extra line on the saved sheet of board 8, with the tick (the rest was saved).
13. Errors, sheets with a red badge: "समझ नहीं आया, दोबारा बोलिए।"; "आवाज़ नहीं आई, phone मुँह के पास लाकर बोलिए।"; "Network नहीं है।" with a "दोबारा" button.
14. Mic permission: a sheet with a blue mic badge, "बोलकर काम लिखने के लिए mic चालू कीजिए", a blue "Mic चालू करें" button. Blocked: "Mic यहाँ नहीं चलेगा, लिखिए।" with the text bar open.
15. Account menu: a sheet with name, shop, the हिं · EN switch, Logout.
16. No mic: board 3 with the text bar instead of the mic bar.
17. Laptop (1440 × 900): board 3 centred on sunken, nothing beside it, no speaker line.
18. App icon at 512 and 192 px: the blue rounded square with the white mic.
Also: board 3 at 360 × 640, with the keyboard open, with a three-line sentence typed, and empty ("अभी कोई job नहीं।" with the hint).
```

### Message 2: P1 screens

```text
On a new page "Final · P1", using exactly the rules, colours, type, icons and components of "Final · P0", draw:
1. Manager home (P1.3), Meena: header "Meena / car Meena Service Centre · manager / M"; four tiles in a 2 × 2 grid, each a 32 px count, a small icon top right and a status mark: 7 खुले job (list icon), 2 late (triangle), 3 parts का wait (box), 2 OK बाकी (check circle); "आज" with "7 job open, 3 parts के wait में, 2 आज complete।"; a green "सब ठीक है" button with a check; the bottom bar with the mic. Each tile opens its list.
2. OK given (P1.3): a sheet "2 job confirm हो गए।" with हटाओ; on the job page a line "OK · Meena · 4:10 pm" with a green mark.
3. New job (P1.1): saved sheet "वर्मा जी का नया job बन गया, number 142।" with हटाओ. Question sheets with हाँ and नहीं buttons: "कौन सा job?" with up to three rows; "वर्मा जी की Activa का खुला job नहीं है। नया job बनाऊँ?"; "वर्मा जी की Activa का job पहले से खुला है। उसी में जोड़ूँ?".
4. Correction (P1.2): sheet "शर्मा जी, Swift: amount 1500 से 1200 कर दिया।"; on the job page the old amount struck through with "Raju ने बदला". Tapping a name opens a field to type it.
5. Money pending (P1.5): a list of the jobs marked बाकी with their total at the top ("2 job का पैसा बाकी है, कुल 650 रुपये।"), each row with a "मिले" button.
6. Cost request (P1.6): on job 139's page, the need "chain set" with ₹1,800 खर्चा. For Meena, two buttons: OK and नहीं; नहीं opens three choices: Customer ने मना किया · Amount गलत है · ज़रूरत नहीं. Work never waits for this.
Draw 1 and 3 in English as well.
7. Hisaab (P1.10), Imran: follow mockup 11. Header with back, "हिसाब", "Imran · नवंबर 2026". Insight cards: इस महीने की कमाई ₹14,350, "21 job · औसतन ₹680 एक job", "पिछला महीना ₹16,900"; two half cards: सामान पर खर्च ₹3,120 with a green "बचा ₹11,230", and बाकी पैसा ₹650 with "2 job" and a chevron; महीने के हिसाब से, Jun to Nov, earned bars in ink and spending bars in #B7791F; काम के प्रकार · इस महीने with Wiring, MCB fuse, Geyser, पंखा, बाकी काम; पक्के customer · 6 महीने. A wide blue "पूछिए" button at the bottom. New icons in the same style: bar chart = हिसाब; wallet = earned; bag = spent on parts; tag = work type; two people = customers or technicians; chevron = opens a list; speech bubble with a question mark = पूछिए. Also Meena's version, with किसने कितना काम किया (Raju, Salim, Deepak) in place of the customers, and Imran's Jobs header with the हिसाब pill (mockup 03d).
8. Chat (P1.11), Imran: follow mockup 12. Header "पूछिए". A spoken question "पिछले महीने कितना कमाया?" and its answer "अक्टूबर में ₹16,900 की कमाई, 26 job। सामान पर ₹3,800 खर्च, ₹13,100 बचे।" with three figure boxes and "1–31 Oct"; then "किस काम से सबसे ज़्यादा कमाई हुई?" with type rows. Bottom: the hint, लिखें, and a blue mic labelled पूछिए. Also the empty chat, and the reply to a work sentence.
Draw 7 and 8 in English as well.
```

### Message 3: the work record and sign-up

```text
On "Final · P1", same rules:
1. Mera kaam (P1.8), Raju: his finished jobs, newest first: date, customer and vehicle, work. Each with a stamp: "Employer attested" (green, check circle) once Meena gave the OK, "Self recorded" (neutral, person icon) before that. No money totals, no charts.
2. Public passport (P1.8): a page anyone can open with a link: name, trade, "On KaamKosh since Oct 2026", number of finished jobs, then each job as date, work and stamp. Never a customer name, place, phone number or amount.
3. Sign-up (P1.9), four screens: name and mobile number with "कोई भी 10 अंक डालिए, असली number नहीं"; a pretend OTP shown on the same screen, labelled as pretend; two large choices "अकेले काम करता हूँ" and "Team है", with a team-code field for a teammate; then an empty Jobs screen.
```

### Before sending

- One Hindi reader checks the new words in section 6.
- Wilson confirms the sample logins (section 7).
- The specs and system design now match this brief (login, no demo mode, one language, balanced screens). Where they differ on a screen, this brief decides.

---

## Appendix: review of the first design

Kept for reference. Screen codes (A4, F2…) point to the first design. Rows that the decisions above changed (no demo mode, login, one language, balanced screens) have been rewritten to match.

### A.1 Verdict

| | |
|---|---|
| **The look** | Pleasant and tidy, but it reads as a general assistant app, not as a tool for a workshop. It is too faint and too small for dirty hands and sunlight |
| **The product it draws** | The earlier draft, not the final specs. About 40 of the 69 screens show steps that the specs removed: the confirm slip, approvals and sign-off, forms, recorded runs, extra languages, tabs, charts |
| **The words** | English first. 56% of the text pieces are English only, and 16% contain any Hindi. The design itself says "Labels and buttons stay in English" |
| **The size** | 57% of the text pieces are under the specs' 16 px minimum, and 24% are under 13 px |
| **The mic** | The main control is the faintest thing on the screen: its colours differ from the page by 1.1 to 1.6 to 1, where 3 to 1 is the minimum for a control |
| **Worth keeping** | The calm spacing, the big rupee figures, the Hindi headline while listening, the three hint words, the screen that explains the mic before the browser asks, and the passport stamps |

---

### A.2 Issues

Severity: **A** = contradicts the final specs or would stop a user. **B** = should change. **C** = polish.

#### A.2.1 Product: does it draw what we are building

| # | Sev | The design shows | Screens | The specs say | Do this instead |
|---|---|---|---|---|---|
| P1 | A | A "slip" to check before every save, with हाँ and नहीं and a 5-second countdown | A4, A5, B5, B13, C3, F4, F5, L2 | Saved at once. "There is no confirm card and there are no tags" (section 5) | Delete the slip. After speaking, show the reply sheet: the reply line, what was saved, and हटाओ (Undo) |
| P2 | A | "Heard" and "Needs confirmation" tags on each field | every slip | No tags. The reply says what was understood | Delete |
| P3 | A | An extra part, extra work and completion wait for the manager: "Approval pending", "मैनेजर को भेज दिया" | B4 to B15, C1b, S-B7, L3 | "Nothing a technician says waits for approval" (section 8) | Delete the approvals flow. Keep two small things, both later tiers: one OK for finished jobs (P1.3) and a cost request (P1.6) |
| P4 | A | "Send back" beside a completion, and "Sign off" job by job | B7, B14, B15, S-B7 | A finished job cannot be refused. One "OK all", by voice ("सब ठीक है") or one tap | A manager home with four counts and one OK button |
| P5 | A | Bottom tabs: Jobs and My Work; Job cards, Approvals, Insights, Team | almost every screen | "There are no tabs in P0." Jobs list, a job page behind each row, the reply sheet over either | Remove the tab bar. The header holds the name and the account button |
| P6 | A | No text box, and typing hides behind an unlabelled keyboard icon. B1 has no mic or typing at all | Main, B1, B2, C1 | A text box for typing the same sentence (sections 5 and 11) | A labelled 'लिखें' button beside the mic; with no mic, the text box shows |
| P7 | A | "Type it instead" opens a form with five fields. "New job card" is a six-field form | A12, C4b | "No forms." Typing means typing the same sentence | One text box. No field forms in this round |
| P8 | A | With no key: "The mic plays a recorded run", and a mic labelled SAMPLE | F1, F1b, L0, L0b | No demo mode. With no key the same app runs: the mic is hidden and typed sentences are understood | Delete the sample-mode screens. Draw the no-mic bottom bar |
| P9 | A | Five voice languages, and a language button on 55 of the 76 screens | F3, E1, E4, E5, most headers | Hindi and English only in this round | Replace the picker with the हिं · EN switch in the account menu |
| P10 | A | "Labels and buttons stay in English" | F3, and all labels | "The app writes its own Hindi in Devanagari", with English words in Latin letters | Hindi labels from Appendix A. One language on screen at a time |
| P11 | A | The saved state is a small toast: "SAVED · सेव हो गया" | A6, C4, S-A6 | The reply sheet: the reply line, what was saved, Undo. This is where trust comes from | Make the reply sheet the most designed moment in the app |
| P12 | A | Separate laptop layouts: a side menu, a board with four columns, side panels | all 10 laptop screens | One layout. The laptop shows the same phone-width column, centred | Delete the laptop designs. Draw one wide frame: the phone column centred |
| P13 | A | "Open a job card to speak an update" | B1 | "Nobody has to open a job first." A sentence said on the list is filed under the job it names | The mic and the लिखें button sit on the job list too |
| P14 | A | A demo sheet to open as three people, with "Sign up" | F2 | Login with a mobile number and a mock OTP per user; no user switch | Replace with the login and OTP screens and a small account menu (language, Logout) |
| P15 | A | Add a member by name and mobile number. "Technicians see only the job cards given to them" | C6, C7, E6 | A team is joined with a code, never by a mobile number. Anyone in the shop can add to any job | Delete Team and Add member. Joining with a code is part of sign-up, P1.9 |
| P16 | B | A hero card "Received this week ₹950", week dots, "₹400 pending" | 27 screens, Main among them | Not in the specs. Money pending is P1.5. Earned totals are "not in this round" | Remove. The top of the screen belongs to the last reply and the list |
| P17 | B | Insights with a table per technician and a bar chart | C5, L4 | "Counts, not charts." Four counts: open, late, waiting for parts, awaiting the OK | Four tiles and today's line (P1.3). Hisaab's six insights with plain bars come in P1.10 |
| P18 | B | My Work with money totals, a chart and a mic (D1); Raju's version with shop counts (D5) | D1, D5 | "Mera kaam": completed jobs, each stamped "Self recorded" or "Employer attested". No mic (P1.8) | A plain list of finished jobs with their stamps |
| P19 | B | Sign-up over six screens, asking trade, business and language | E1 to E6 | Four short steps: name and number, a pretend code shown on screen, alone or team, home. Built last (P1.9) | Four screens, and the note "use any ten digits, not a real number" |
| P20 | B | Statuses and due dates in English: "In progress", "Waiting for parts", "Due today, 6 pm" | every job card | नया · काम चालू · parts का wait · complete. Due: आज · कल · late | Appendix A words, in colour and in words |
| P21 | B | The sample data differs from the seed: plate KA 05 MJ 4127, job 141 "In progress" and due today, other names and job numbers | B1, B2, L1, A6 | Job 141 is Sharma ji's Swift (1234), new, with Raju, due tomorrow, no updates. Section 10 of the system design has the rest | Use the seed, so the design and the app show the same thing |
| P22 | B | The timer shows time used, "0:07 / 0:25", and a caption "Tap when you are done" | A2, A7, B4, C2 | The screen shows how much time is left. A tap anywhere stops it | A countdown, and the whole screen as the stop button |
| P23 | B | No state for "speaking" the reply, and no reply sheet for a question about several jobs | none | Mic states: ready, listening, thinking, speaking, error with Retry. Several jobs fit: the matches are listed and nothing is saved | Draw these states |
| P24 | B | A hands-free switch with a dot on every screen | every mic screen | Hands-free is P1.7 and depends on phone tests | Remove it from the first-tier screens |
| P25 | B | A customer page, an "Edit" button, "Mark paid", and tap-to-fix inside a slip | A9, A10, A10b, A11 | Not in the screen list. Correction is P1.2: say the new value, or tap the field and type a misheard name. A payment is one sentence, or one tap in P1.5 | Leave out of P0. Draw tap-to-fix as P1.2 and Mark paid as P1.5 |
| P26 | B | Failure sheets with their own wording and two buttons each | F6 to F9 | Exact lines and next steps (section 5): "समझ नहीं आया, दोबारा बोलिए।", "Network नहीं है।" with Retry, "Mic यहाँ नहीं चलेगा, लिखिए।" | Use those lines. लिखें is already beside the mic, so "Type it instead" is not needed |
| P27 | C | The public passport counts "Customers 10" and "Came back 2" | D2, D4 | Repeat-customer numbers are not in this round. No customer details or prices on the public page (the design already respects that) | Keep the page plain: name, trade, jobs, stamps |
| P28 | C | Laptop layouts with their own navigation | L0 to L6 | One phone-width column, centred | Draw the laptop as the phone column on a quiet background |

#### A.2.2 Design: how it looks and reads

| # | Sev | Issue | Evidence | Do this instead |
|---|---|---|---|---|
| D1 | A | Text is too small for the people who will use it | 1,783 of 3,141 text pieces (57%) are under 16 px. 754 are under 13 px. Section labels are 10 and 11 px | Nothing under 16 px. Five or six sizes in all |
| D2 | A | The mic does not look like the main action | The orb's colours against the page: 1.1 to 1.6 to 1. A thin 1.5 px glyph. No word under it. The black हाँ button is far stronger | One solid colour that nothing else uses, a bold glyph, 88 px, with the word बोलिए under it |
| D3 | A | English carries the meaning | 56% of text pieces are English only. Every section label, tab, status and stamp is English, mostly in capitals | Hindi first, in Devanagari. One or two words per label |
| D4 | B | Small capitals in a typewriter font for labels | 685 pieces (22%) in JetBrains Mono, 357 in capitals: "RECEIVED THIS WEEK", "CHECK BEFORE SAVING", "WORK DONE" | Drop the typewriter font. Labels in the main font, sentence case, 16 px |
| D5 | B | Too many type sizes | 18 sizes from 10 to 52 px | Five sizes: 16, 18, 22, 28, 32 |
| D6 | B | Pastel glow, glass cards and soft shadows wash out in bright light | Grey text on the lavender and peach glow is 4.5 to 4.6 to 1, at the limit. The cards and the page differ by almost nothing | A plain warm background, solid cards, thin lines. Colour only where it means something |
| D7 | B | The eye lands on the wrong thing | On Jobs the largest element is "₹950 received this week", which the specs do not ask for. The mic and the last result come last | Order of weight: the last reply, then the mic, then the list |
| D8 | B | The bottom of the screen is crowded | A hint line, three round buttons and a tab bar: two rows of controls, with the list fading out behind them | One row: लिखें and the mic, with one hint line above |
| D9 | B | Three different looks for the main button | A pastel orb when idle, a black circle while listening, a black pill for हाँ | One control that changes state in place |
| D10 | B | Decoration with no information | Avatar letters in pastel circles on every row, week dots, an orb on the passport, the top glow | Remove. Rows show the customer, the work, the amount and the status |
| D11 | B | Colour does two jobs | Violet, peach and amber are used for avatars and also for statuses | One meaning per colour: blue is active, amber is waiting, green is done or paid, red is late or failed |
| D12 | B | Every row is its own card with a 24 px radius and a shadow | 430 uses of the 24 px radius; 26 different radii in all | Rows of one day in one plain white card, thin lines between them, radius 14, no shadow |
| D13 | C | Status pills are 12 to 13 px with a small dot | every job card | 16 px, a tinted background, the word in Hindi |
| D14 | C | Text is cut off in job rows | "Maruti Swift · Brake लगाने पर आवा…" | Two lines for the work, never cut the customer or the amount |
| D15 | C | Icons are thin and small | 1.5 px strokes at 16 to 20 px, in grey | 2 px strokes at 24 px, with a word beside any icon that matters |

#### A.2.3 Art and tech: can it be built well this weekend, for the web and for React Native

| # | Sev | Issue | Evidence | Do this instead |
|---|---|---|---|---|
| T1 | A | Five font families loaded from Google at run time | Inter and Noto Sans Devanagari, Gujarati and Kannada at four weights each, and JetBrains Mono at two. The specs say the system font | One family for both scripts, two weights, shipped inside the app, with the system font as fallback. The design must still look right in the fallback |
| T2 | A | A second user interface for the laptop | 10 laptop screens with their own layout | One layout. It halves the screen work and matches the specs |
| T3 | B | Effects that are slow on cheap phones and missing in React Native | Three stacked radial gradients on every screen, see-through "glass" cards, wide soft shadows, an orb made of five gradients and a glow | Flat colour, 1 px lines, one soft shadow, on sheets. A solid mic |
| T4 | B | No shared values | Every screen sets its own colours and sizes inline: about 40 colours, 18 sizes, 26 radii | A small set of named values, used everywhere. The same names go into the web app and the React Native app |
| T5 | B | Many layers | Slips, sheets and toasts over dimmed screens | One kind of overlay: the sheet |
| T6 | B | Only one phone size is drawn, and only the happy case | 390 × 844 everywhere. No small phone, no open keyboard, no long name, no long sentence, no empty list, no loading | Draw the main screen at 360 × 640, with the keyboard open, with a three-line sentence, and empty |
| T7 | B | Some tap targets are under 48 px | The laptop menu items are 44 px high. Phone tabs and many icons show a visible part of 30 to 44 px | 48 px at least, 56 px for buttons that matter, 88 px for the mic |
| T8 | B | Charts need a chart component | C5, D1, L4 | No chart library. Hisaab's bars (P1.10) are plain boxes with their figures |
| T9 | C | Motion is implied but not described | A waveform, a glowing orb, a countdown | Three simple motions: the mic ring follows the voice, the countdown ring empties, the sheet slides up |
| T10 | C | Screens are marked as English | `lang="en"` on screens whose main text is Hindi | `lang="hi"`, so screen readers and fonts pick the right script |

#### A.2.4 What to keep

| Keep | Where it is now |
|---|---|
| Calm spacing and one clear column | every screen |
| Big rupee figures | job rows, the job record |
| The Hindi headline while listening, "बोलिए, सुन रहा हूँ" | A2 |
| Three hint words while listening: किसका काम · क्या किया · कितने पैसे | A2 |
| A time limit that the speaker can see | A2 |
| A screen that explains the mic before the browser asks | F6 |
| A reason and a next step on every failure | F7, F8, F9 |
| The three reasons for saying no to a cost: Customer ने मना किया, Amount गलत है, ज़रूरत नहीं | B10 |
| The two stamps and the passport line, as the one playful detail | D2, D4 |
| A hint above the mic saying what to say | Main |
| Mixed Hindi and English kept as people say it: "Geyser का thermostat बदला" | every list |

---

