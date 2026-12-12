# KaamKosh demo video: the playbook


> **The exact words to say, in order, are in [DEMO-SCRIPT.md](DEMO-SCRIPT.md)** (30 Nov: opens with the deck's Rathi ji sentence, and shows editing and removing a job by voice). Where this playbook's line list differs, the script wins.

One file for the whole video: the rules it must obey, the data it is filmed on, every sentence to say, the shot list,
the pre-flight and the recording order. It replaces `script.md` and `demo-data.md` (their still-good parts are folded in
below). Written on **30 Nov 2026** and re-checked the same afternoon against the current app: every spoken line in
section 6 runs through the real backend (`POST /api/say`, `/api/ask`) on a freshly seeded database, in recording order,
**twice**: as typed Hinglish and as the Devanagari the phone's Hindi recogniser writes ("वर्मा जी के यहां फैन के 400 लगे ...").
Both pass 26 of 26. The replies quoted here are what came back. Re-run it any time before filming (section 4, step 4a).
What was **not** checked is listed in section 12.

## 1. The rules the video must obey

Source: `~/hackathon/kaamkosh-team-brief.md` (the team's reading of the organisers' site and dashboard, 27 Nov).

| Rule | Quoted | Where |
|---|---|---|
| What, how long, where | "Demo video on YouTube (required) ... Public or unlisted (but see "Video visibility" in 3.9). 3 minutes or less (the form's limit is 180 seconds). It must show the product working. Only YouTube links are accepted." | brief 3.2, row 2 |
| It must show the product working | "The video must show the product working." | brief 3.6 |
| Visibility | "publishing the video as public is the safe choice." | brief 3.9 |
| The form field | "YouTube demo: A YouTube link (watch, shorts, live or youtu.be)" | brief 3.3 |
| Final | "Submitting is final. It can be done once, and no changes are accepted afterwards." | brief 3.4 |
| Stays up | "change nothing (visibility, the repository's name, the video, the hosting) until results are out, and at least through 3 Dec." | brief 3.2 |
| Checklist | "On YouTube. Public is the safe choice / 3 minutes or less / Shows the product working, with real speech / Plays in a signed-out browser, and stays up until results are out" | brief section 8 |
| Same rule in the specs | "A YouTube demo of at most 3 minutes ... Published as Public" | `kaamkosh-specs.md` rules table |

What this means for the file: **at most 180 s**, so the master cut is **2:50 (170 s)** with 10 s of slack, and the length
is checked on the exported file, not the timeline. It must show the real app working with real speech (not a mock-up).
Nothing in the rules says what must be spoken: there is no required sentence. The deck, not the video, carries the four
required topics.

Things that are **not** rules, so do not treat them as such:
- No scoring rubric for Round 2 is published (brief 3.6). Do not claim to match one.
- Brief 6.8 ("aim for 2 minutes 45 seconds ... Narrate in English and put English captions on the Hinglish speech ...
  record a full backup take") and the "video path" in specs section 13 are **team proposals**. This playbook follows the
  English-narration and caption advice and the 2:45 to 2:50 target, and it supersedes the older path (see section 3).
- Masterclass advice (brief 3.6): cut most features, have a backup, explain the mic permission. Advice only.
- The "5 minute demo video" in `~/hackathon/click-a-thon-2026/InMobi/README_START_HERE.md` belongs to a **different
  event** (the ClickHouse click-a-thon). It does not apply.

## 2. The plan in one screen

- **Length:** 2:50 master. Two roles on two devices: Imran (solo electrician) and Raju (technician) on a **phone**,
  Meena (service-centre manager) on the **web** (laptop).
- **From the first second it is voice:** the first thing heard after a 5 s hook is the hero sentence, said hands-free
  ("Hey KaamKosh, ...").
- **Live vs pre-done:** live = spoken on camera, saved in front of the viewer. Pre-done = already in the data, shown by
  scrolling or opening it (jobs that need no performance: waiting parts, an estimate, a loss job, part paid).
- **Honest limits to keep in mind:** replies on a desktop-class pointer are **silent** (only the read-back before a save
  is spoken), so web beats carry the narrator's voice-over; hands-free is **off** until the switch is turned on; the
  model is on, so wording that is not in this file can misread (section 8).

### Coverage table (every requested workflow, where it is shown)

| Workflow | Live or pre-done | Device / role | Master beat (time) |
|---|---|---|---|
| New customer, multi-task, per-task costs, profit | LIVE (hero) | phone, Imran | 2 (0:05) |
| New customer, single amount, no cost | LIVE | phone, Imran | 3 (0:31) |
| Edit (correct an amount) | LIVE | phone, Imran | 4 (0:38) |
| Delete, then undo | LIVE | phone, Imran | 5 (0:42) |
| Part payment, money still due | LIVE (Rane ji) + Rathi ji context beat | phone, Imran | 6 (0:50), 10c, 9 |
| Who owes me | LIVE question | phone, Imran | 7 (0:56) |
| Insights and Ask (profit, last month's loss) | pre-done screen + LIVE questions | phone, Imran | 8 (1:03) |
| Repeat customer (history read out) | LIVE, reserve beat | phone, Imran | section 6, I-10 (cut-first) |
| Multi-task with a loss | pre-done (Dalal ji) | phone, Imran | 9 (1:13) |
| No cost said | pre-done (Gupta ji) and live Iqbal | phone | 3, 9 |
| Estimate waiting (a solo job stays in progress; waiting for parts is a team status) | pre-done (Deshmukh ji) and Hira ji (live, reserve) | phone | 9, I-11 |
| Languages (hi, en, kn, bn, ta) | pre-done flip, one typed line | phone | 9 (1:13) |
| Hands-free ("Hey KaamKosh") | LIVE, used in every phone beat | phone | 1 to 9 |
| Technician: My work, no money, cost request | LIVE | phone, Raju | 10 (1:21) |
| Manager: approve a cost request by voice | LIVE | web, Meena | 11a (1:42) |
| Manager: assign a new job, assign an unassigned job in progress | LIVE | web, Meena | 11b, 11c (1:48, 1:53) |
| Manager: new job with assignee and due day in one sentence | LIVE | web, Meena | 11d (1:58) |
| Manager: voice edit, voice delete with undo | LIVE | web, Meena | 11e, 11f (2:06, 2:10) |
| Manager: "To approve" and "Sab theek hai" | pre-done list + LIVE | web, Meena | 11a, 11g (2:17) |
| Manager Insights, Ask, search | pre-done + LIVE question + typed search | web, Meena | 12 (2:22) |
| Work Passport | pre-done | phone, Raju | 13 (2:32) |
| Sign-up with the pretend OTP | pre-done (screen recording) | phone | 13 (2:32) |

## 3. What changed from the old plan, and what was kept

Kept: the Imran-then-Meena story; "Hands busy. Just say it."; the Verma ji four-task sentence; the October loss month; the
rule that the caption number is read from the screen, not from a document; cutting the read-back countdown in the edit
but keeping the spoken read-back audible once; the recording tool list (QuickTime or OBS, CapCut or DaVinci Resolve,
export MP4 H.264 1920 x 1080 30 fps).

Changed: (1) the old plan assumed "Deshmukh ji ka kaam ho gaya, 3000 liye" would finish Imran's open job. It does **not**:
in a solo shop every sentence about a customer **makes a new job** (checked on the job page too). Open solo jobs are
shown, not updated by voice; updating an open job by voice is the technician's and manager's flow. (2) Prices
(Rs 99 and Rs 399) are left out: the deck review calls the price a hypothesis. (3) The old line "he had never seen that
before" is dropped: it was an invented claim. (4) The old 2:50 had no live sentence in the manager's assign, edit and
delete flows; they are in now. (5) "docker compose up" and a technician-test clip from specs section 13 are optional:
if the team wants them, they replace beat 13 (10 s) and nothing else moves.

## 4. Pre-flight checklist

**Day and data (do this first)**
1. Film on **30 Nov, IST**. Dates in the seed are relative to the day it runs: "this month" is November until midnight.
   After midnight "this month" would be December and empty, and "last month" would be November.
2. Reseed once: `cd ~/hackathon/KaamKosh && npm run seed:reset` (local Docker database on localhost:5442, takes about a
   second). It wipes every session, so log in again afterwards. Do **not** reseed the live Supabase database for filming:
   the specs allow one reload, just before submitting, never during judging.
3. Do not touch the data between takes unless you reseed again. A saved line cannot be re-said (a second "Verma ji ke
   yahan..." makes a second Verma ji job). Re-take = reseed + log in again.
4. Check the numbers once after the reseed (section 9, "Numbers to expect"). They move with the seed day; caption from
   the screen.
4a. Check every line still reads right on today's code: `cd ~/hackathon/KaamKosh/backend && npm run demo:check` (one
   minute, in-memory database, touches nothing). It must end "33/33 passed (rules)" and "33/33 passed (rules) (Devanagari)".
   `npm run demo:check:model` does the same with the real model (about 8 minutes: it pauses between lines as filming does).

**Servers and keys**
5. Backend on :8080 and the frontend on :5173 (`npm run dev:backend`, `npm run dev:frontend` at the repo root). Check
   `http://localhost:5173/api/health` shows `"speech":"sarvam"` and `"nlu":"model"`: that is real speech and the real
   model. (If it says `"none"`, the keys are not loaded: there is no mic.)
6. Wi-Fi, not mobile data. Quiet room, mic 20 to 30 cm from the mouth, fan and AC off for speech shots.

**Logins (from `backend/src/config.ts`, `TEAM_LOGINS`). The login screen shows the pretend OTP; you only type it.**

| Who | Mobile | OTP | Device | Role |
|---|---|---|---|---|
| Imran | 9000000001 | 111111 | phone | solo |
| Raju | 9000000003 | 333333 | phone | technician |
| Meena | 9000000002 | 222222 | web (laptop) | manager |
| Salim / Deepak (not needed on camera) | 9000000004 / 9000000005 | 444444 / 555555 | | technicians |

**Phone setup**
7. Use **Chrome**. Hands-free needs Chrome (desktop or Android); iPhone Safari shows "Not available here. Use the mic."
   Easiest and retakeable: desktop Chrome with DevTools device mode at **390 x 844** (the phone design shows below 1025 px
   wide, and device mode reports a touch pointer, so replies are spoken). A real Android phone on the laptop's address
   (or the deployed link) is the alternative. Film a real hand and phone only for beat 1 and the end card.
8. Allow the microphone once, and tap the page once so it can listen. **Switch Hands-free ON**: on the phone it is the
   **ear icon at the right of the voice dock** (keyboard icon left, mic in the middle); it fills in when on, and it is
   **off** by default. Wait for "Listening for "Hey KaamKosh"" in the line above the dock before speaking. Screen language Hindi or English (speech recognition is hi-IN either way).
9. Do Not Disturb on, battery above 50 percent, one tab, tab in front, no other app using the mic.

**Laptop (web) setup**
10. Chrome, one window, **1366 x 800 or larger** (the web design needs a window wider than 1024 px and a mouse),
    browser zoom 100 percent (110 if captions need it), bookmarks bar hidden, no other tabs. Meena's side is silent
    ("Silent here" under the mic), so there is no audio to match. Space = speak or stop; Ctrl Z = undo.
11. Allow the mic, switch Hands-free ON, or just hold the habit of pressing Space.

**Rehearse before recording (5 minutes)**
12. Say every line of section 6 once, then reseed. Check that "haan" saves a held sentence by voice. If it does not,
    tap "Save now", or let the 5 s countdown run and cut it (section 10).
13. Recording limit: speech stops by itself at 30 s, and a tap stops it. **A sentence also ends after 3 s of quiet**: say
    each line in one go, with no pause longer than about 2 s in the middle. Taps (Save now, delete, confirm) are answered
    on screen only, never read aloud; spoken lines are answered aloud on the phone.
14. Rate limit: 40 sentences per user per minute. No problem at normal speed.

## 5. The exact words: what to say so it is generated properly

Rules the parser follows (all checked):

1. **Name first, then the work, then the money.** "Verma ji ke yahan ... 2500 lunga".
2. **Per-task costs:** say "<task> ke <amount> lage" once per task, then the bill: "... 2500 lunga". The costs add up;
   the bill is what he charges; profit = bill minus costs. A bill below the costs prints **Loss**.
3. **Money words (default-paid):** any income amount said counts as billed **and** received, unless a pending cue comes with it
   ("baaki", "pending", "udhaar", "abhi nahi mila", "later"): "lunga ... baaki" / "fan lagaya 800 baaki" = a bill that is still due.
   Parts words ("parts", "saman", "cost", "kharcha", "material") go to cost. "Labour 500" is cost when a separate amount
   charged or received is also said, income when it is the only money. With no bill said, the bill is the income said.
   Examples: "parts cost 300, my labour charge 800" = bill 800, paid 800, cost 300, profit 500; "labour 500, parts 300,
   received 1000" = bill 1000, paid 1000, cost 800, profit 200; "labour 500, parts 300, billed 2000, 500 pending" = bill 2000,
   paid 1500, due 500, cost 800, profit 1200.
   "ne <n> de diye" or "<n> aur de diye" = a payment on a job that is still owed.
4. **Solo shop (Imran): every sentence about a customer is a NEW job.** A known name starts another job for that customer.
   The exceptions that act on an old job: payments ("ne 1500 aur de diye"), "nahi, <amount>" (right after a save),
   "yeh job galti se bana, hata do", "undo", a phone or place edit, a cost said alone ("saamaan 200 ka aaya").
5. **Team shop (Raju, Meena): "<customer> ki <vehicle>" picks the job.** A customer with two open jobs gets "Which job?":
   say the vehicle word, or tap a choice (Sharma ji has a Swift job and a WagonR job on purpose).
6. **Wake phrase:** say "Hey KaamKosh" and then the sentence in one breath. The app drops the wake phrase on the device.
   **Never type "Hey KaamKosh"** in the text box: it is read as part of the customer's name.
7. **Language:** Hinglish (Hindi grammar, English nouns) is the language the app is built for. The phone's Hindi
   recogniser writes it in Devanagari ("राणे जी ने 1500 और दे दिए"), and every line below is verified in that form too.
   **English money sentences are not for camera**: see the "do not say" list.
8. Numbers: digits or words both work ("2500", "ढाई हज़ार", "saadhe teen hazaar" = 3,500). Say numbers plainly.

**Do not say (checked, they misread or fail):**

| Do not say | What happens |
|---|---|
| "Naya job Kamat ji ... 5500 ka estimate" (a solo shop) | the amount is not saved ("open the job and say it again") |
| "... ka saamaan laga" / "... ke 200 ka saamaan laga" | read as a charge, not a cost. Say "saamaan 200 ka aaya" |
| Anything about a discount ("100 kam kiye") | misread as a total |
| "Kamat ji ke yahan ... 5500 ka estimate", "Bhide ji ... switch ka wait hai" in the solo shop | the job saves as completed. Only "... parts ka wait hai" gave waiting-for-parts, and only that |
| "Patil ji ka inverter aa gaya, kaam shuru", "Joshi ji ki Pulsar ka kaam kal tak karna hai" | not understood |
| English money lines: "Approve Kohli ji's 3500", "Rane ji gave 1500 more", "I will take 2500", "Confirm all done jobs" | **wrong saves** (a charge of 3,500 on top of the estimate, a 1,500 charge, a wrong total, a job completed). Not for camera |
| Sending a send-back with a reason by voice | saves as a plain note. Use the "No" button and pick the reason |
| "Hey KaamKosh ..." typed into the box | corrupts the customer name |
| Names in Devanagari for a new customer in the solo shop | becomes an odd Latin spelling ("Ikabal Ji"). Use Latin names for new customers |

**English lines that did work (queries and assignment), usable if the narrator wants an English clip:** "Whose money is
pending?", "My work today", "What did we do for Sharma ji before?", "Give Rathod ji's Ecosport to Salim", "Give Singh ji's
Bolero to Deepak", "How much profit this month?", "How much did I earn last month?".

## 6. The live lines, step by step

How to read a step: **Who / device** is who is logged in and where; **Say** is the sentence (primary Hinglish, then other
scripts where verified); **Screen** is what appears; **Point out** is what the narrator draws attention to; **Next** is
the cut; **Fallback** is what to do if the speech is misheard (every step also has the general fallbacks in section 10).
"Capture" is real time to record; "On screen" is the length in the master cut. The reply wording is exactly what the
backend returned.

### 6.1 Imran on the phone (log in once: 9000000001 / 111111, hands-free ON)

Imran's shop before filming: 7 jobs and 8 customers (Kapadia ji and Nair ji have no job), **Pending money ₹7,900 on 2 jobs**
(Rane ji ₹5,500, Mehta ji ₹2,400). Customers who do **not** exist (so they are new on camera): Verma ji, Iqbal ji, Hira ji, Pawar ji,
Kamat ji, Nikam ji, Sen ji, Mani ji. Keep it that way.

**I-1. The hero: four tasks with their costs (beat 2, capture ~35 s, on screen 26 s)**
- **Say:** "Hey KaamKosh, Verma ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, geyser ke 900 lage, 2500 lunga, baaki."
  Devanagari (verified): "वर्मा जी के यहाँ फैन के 400 लगे, मिक्सर के 250 लगे, स्विच के 60 लगे, गीज़र के 900 लगे, 2500 लूंगा, बाकी" (the name
  then saves as "Varma ji"; prefer the Latin spelling). Word-numbers also work ("चार सौ ... ढाई हज़ार").
- **Screen:** a buzz and "जी, बोलिए" when the wake phrase is heard, then the read-back sheet (on the phone with hands-free
  on, the "Heard" text is not shown): "For Verma ji: work done, ₹2,500 charged, ₹1,610 parts
  cost. Cost: fan ₹400, mixer ₹250, switch ₹60, geyser ₹900, ₹1,610 in all. Charged ₹2,500, profit ₹890." with "Saving in 10 s",
  "Say "haan" to save now, "nahi" to cancel", Cancel and Save now. After the save: the Jobs list shows **Verma ji, ₹2,500,
  Profit ₹890** with an amber clock icon (pending); on the job page tap the **Bill** row to open the task table, each task with its
  cost, the dashed total line and the green profit.
- **Point out:** one sentence became a customer, four tasks, what each cost (₹1,610), the bill (₹2,500), the profit (₹890).
  Verma ji now owes ₹2,500.
- **Next:** I-2. **Fallback:** if a number is wrong in the read-back say "nahi" (or tap Cancel) and say it again slower;
  spell the numbers as words ("chaar sau"). Typed fallback (the keyboard icon at the left of the dock), without the wake phrase: the same sentence.

**I-2. New customer, one amount, no cost (beat 3, capture ~20 s, on screen 7 s)**
- **Say:** "Hey KaamKosh, Iqbal ji ke ghar ceiling fan lagaya, 700 liye." (Devanagari: "इक़बाल जी के घर सीलिंग फैन लगाया, 700 लिए".)
- **Screen:** read-back "For Iqbal ji: work done, ₹700 charged, received." then **Iqbal ji ₹700** with a green check icon (paid; no profit line: no cost was said).
- **Point out:** "liye" means the money is in; no cost said, no profit shown.
- **Fallback:** if the model asks "Which job?" choose the Iqbal ji row, or reseed and use Hira ji.

**I-3. Edit: "nahi, barah sau" (beat 4, capture ~8 s, on screen 4 s)**
- **Say, right after I-2 saves:** "nahi, barah sau." (Phone writes: "नहीं बारह सौ"; verified.)
- **Screen:** "Job 9 (Iqbal ji): amount changed from ₹700 to ₹1,200." The old amount is shown struck through.
- **Point out:** a correction by voice, no form. After a read-back the mic reopens by itself (no tap, no hands-free), so a
  longer fix also works: "nahi nahi 200 nahi 300 liye, 400 parts ke the" gives bill ₹300, paid ₹300, cost ₹400. A correction
  replaces the amount; "aur" adds to it. **Fallback:** the job page, amount, edit.

**I-4 and I-5. Delete, then undo (beat 5, capture ~15 s, on screen 8 s)**
- **Say:** "yeh job galti se bana, hata do." Then: "undo." (Phone writes: "यह जॉब गलती से बना हटा दो", then "अनडू"; verified.
  "Bring the last deleted job back" and "job wapas lao" also undo.)
- **Screen:** "Job 9 (Iqbal ji) removed. Say undo to bring it back." then "The job is back."
- **Point out:** a soft delete: nothing is lost. Distinguish: "hata do" alone, right after a save, only takes back the last
  change ("Removed the last change on Iqbal ji.").
- **Fallback:** Ctrl Z on the web, or the Undo button on the reply sheet.

**I-6. Part payment on a job that is still owed (beat 6, capture ~20 s, on screen 6 s)**
- **Say:** "Hey KaamKosh, Rane ji ne 1500 aur de diye." (Phone writes: "राणे जी ने 1500 और दे दिए"; verified.)
- **Screen:** read-back, then "Saved for Rane ji: payment note, ₹1,500 received. Job total ₹7,500." The Rane ji row shows the **half-filled amber icon** (part paid);
  the Pending money card drops.
- **Point out:** it goes to Rane ji's old job (₹7,500 bill, ₹2,000 advance earlier, ₹3,500 paid now, ₹4,000 still due).
  Same-day repeat of the same amount is refused ("₹1,500 was just saved. To add it again, say "phir se"."), so do not say it twice.
- **Fallback:** the "Received" button on the job.

**I-0b. Context payment inside Rathi ji (beat 10c, capture ~15 s)**
- **Precondition:** open the Rathi ji Job page. The bill is ₹3,000, parts are ₹1,000, and ₹1,500 has already been received.
- **Say exactly:** "Rathi ji ne bache 1500 bhi de diye MCB ke." Do not repeat "Hey KaamKosh" while the job page's voice turn is open.
- **Expected:** the existing Rathi ji job receives another ₹1,500, becomes fully paid at ₹3,000, and shows zero balance. MCB remains a ₹300 cost item. No new job or customer is created.
- **Narration:** "Inside the job, the page carries the context. He only says that the remaining money was paid, and KaamKosh updates the same job."
- **Fallback:** cancel before save, edit the Heard line, or use the Received button. Do not continue if the customer, amount or payment type is wrong.

**I-7. Who owes me (beat 7, capture ~6 s, on screen 7 s)**
- **Say:** "Hey KaamKosh, kiska paisa baaki hai?" on the Jobs mic (phone writes "किसका पैसा बाकी है"; verified).
- **Screen:** "3 jobs unpaid, ₹8,900 in all." and the Pending money list with Verma ji ₹2,500 on it.
  (Right after I-6, before Verma ji, it reads "2 jobs unpaid, ₹6,400".) On the Ask page the same question answers "₹8,900 pending, on 3 jobs." with the list of who owes what.
- **Point out:** the live sentence from I-1 already shows as money owed.

**I-8. Insights and Ask (beat 8, capture ~25 s, on screen 10 s)**
- **Screen first:** tap **Insights**: Total billed, cost, profit; "Month by month" bars with **October** red; "At a glance":
  "Weakest month (Oct)", a ₹500 loss (June also ran at a loss, ₹150).
- **Then say on the Ask page** (or the Jobs mic): "Pichhle mahine kitna kamaya?" -> "October: billed ₹2,400 across 1 job. My cost
  ₹2,900, loss ₹500." And: "is mahine ka profit kitna hai?" -> "November: billed ₹6,950 across 4 jobs. My cost ₹4,170,
  profit ₹2,780." (at that point in the recording order). Devanagari verified: "पिछले महीने कितना कमाया?", "इस महीने का प्रॉफिट कितना है?".
  The example cards on the Ask page ("Pichhle mahine kitna kamaya?", "Kiska paisa baaki hai?", "Har mahine kitna bacha?",
  "Kis customer se sabse zyada kamaya?") are answered from saved queries: instant and always the same.
- **Point out:** code does the counting, the model only reads the question; October is a loss because Mehta ji's wiring
  parts cost more than its bill. **Fallback:** tap an example card ("Last month's billing", "Who owes me money", "Profit each month", "My best customers").

**I-9. Pre-done jobs and languages (beat 9, on screen 8 s)** see section 7.

**I-10 (reserve, cut first). Repeat customer.** Say "Sharma ji ke yahan pehle kya kiya tha?" (phone: "शर्मा जी के यहां पहले क्या किया था") -> "2 earlier jobs. The last one is
read out." (English also works: "What did we do for Sharma ji before?") Sharma ji has two earlier jobs (a switchboard
job and a fan regulator). (Mehta ji has only one job, so use Sharma ji for this.)

**I-11 (reserve). Waiting for parts.** Say "Hey KaamKosh, Hira ji ke yahan parts ka wait hai." (phone: "हीरा जी के यहां पार्ट्स का वेट है") -> "Saved for Hira ji." and the job lands in
**Waiting for parts**. This is the only wording that gave waiting-for-parts for a new solo customer; judge it by the row, not the reply.

### 6.2 Raju on the phone (log out of Imran, log in 9000000003 / 333333)

Raju's shop is Meena's. His job cards: **Mine 3** (141 Sharma ji Swift, 143 Kohli ji XUV700, 138 Iyer ji i20) and All 19.
There is no money anywhere on his screens: "Totals and pending money are hidden for technicians." Ask him a money question
and the app answers "Only the manager can do this."

**R-1. My work (beat 10, capture ~6 s, on screen 5 s)**
- **Say:** "Hey KaamKosh, mera aaj ka kaam." (phone: "मेरा आज का काम"; also "mere kaam"; English "My work today".)
- **Screen:** "You have 3 open jobs: 141 Sharma ji, 143 Kohli ji, 138 Iyer ji." The Job cards show only his three, no totals.

**R-2. A cost request to the manager (beat 10, capture ~30 s, on screen 12 s)**
- **Say:** "Hey KaamKosh, Kohli ji ki XUV700, steering rack kharab hai, naya lagana padega, saadhe teen hazaar ka kharcha hai."
  (Phone writes: "कोहली जी की XUV700 स्टीयरिंग रैक खराब है नया लगाना पड़ेगा साढ़े तीन हजार का खर्चा है"; verified.)
- **Screen:** read-back "On job 143 (Kohli ji, XUV700): finding, need.", then the same with "Saved on". On the job: a **cost
  request of ₹3,500, pending** the manager's answer.
- **Point out:** he says what is wrong, what is needed and the cost; it goes to the manager; **work never waits**.
- **Fallback:** the job page, mic, same sentence; or reseed if it asks "Which job?" (the job named is 143).

**Optional R-3 (not in the master, 5 s):** "Hey KaamKosh, Sharma ji ki Swift ka kaam ho gaya, 1500 liye" -> "Saved on job 141 (Sharma
ji, Swift): work done, received, completed." Adds a third item under **To approve** at Meena's, and "Sab theek hai" then confirms 3.
Without R-3 it confirms 2. Pick one before recording so the caption matches.

### 6.3 Meena on the web (log in 9000000002 / 222222 on the laptop)

Her Home before the beats: Done today 2, Billed today ₹0, **Pending ₹3,300 (4 jobs: Dubey ji ₹1,500, Naik ji ₹700, Thomas ji
₹600, Menon ji ₹500 part paid)**; **To approve 2** (134 Thomas ji ₹600 by Deepak, 133 Dubey ji ₹1,500 by Salim) with "Confirm all (2)" and a Confirm
button each; **Cost requests**: 138 Iyer ji ₹4,500 (Raju), 139 Khan sahab ₹1,800 (Deepak, late), and after R-2, 143 Kohli ji
₹3,500 (Raju). Team today: Raju 3 open, Deepak 2, Salim 1. Job cards: New 2 (142 Rathod ji Ecosport, **unassigned**; 141),
In progress 4, Waiting for parts 3, Completed today 2. Unassigned: 142 (new), 135 Singh ji Bolero (in progress), 137 Joshi ji Pulsar.
The web design says "Silent here": replies are shown, not spoken.

**M-1. Home (beat 11a, on screen 4 s, pre-done).** Point out **To approve**, **Cost requests**, **Pending money** and **Team today** in one pass.

**M-2. Approve a cost request by voice (beat 11a, capture ~25 s, on screen 6 s)**
- **Say:** "Kohli ji ka 3500 manzoor hai, kar do." (Devanagari: "कोहली जी का 3500 मंज़ूर है, कर दो". Also "Kohli ji ka 3500 approved hai".)
  Backup if R-2 was not recorded: "Khan sahab ka 1800 manzoor hai, kar do" -> "Job 139 (Khan sahab, Splendor): ₹1,800 estimate approved."
- **Screen:** "Job 143 (Kohli ji, XUV700): ₹3,500 estimate approved." The request leaves the Cost requests card.
- **Point out:** Raju's request arrived, Meena answered by voice. (A refusal is the **No** button, then a reason:
  customer refused, wrong amount, not needed; shown on Iyer ji's 4,500 if there is time, not by voice.)

**M-3. Assign a new job (beat 11b, capture ~20 s, on screen 5 s)**
- **Say:** "Rathod ji ki Ecosport Salim ko do." (Devanagari: "राठौड़ जी की इकोस्पोर्ट सलीम को दे दो"; English: "Give Rathod ji's Ecosport to Salim".)
- **Screen:** "Job 142 (Rathod ji, Ecosport): given to Salim." The New card now shows Salim's initial.

**M-4. Assign an unassigned job that is already in progress (beat 11c, capture ~10 s, on screen 5 s)**
- **Say:** "Singh ji ki Bolero Deepak ko do." (Devanagari: "सिंह जी की बोलेरो दीपक को दे दो"; also "... Salim ko de do".)
- **Screen:** "Job 135 (Singh ji, Bolero): given to Deepak." Team today: Deepak 3 open.

**M-5. New job, assignee and due day in one sentence (beat 11d, capture ~25 s, on screen 8 s)**
- **Say:** "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai."
  (Phone writes: "नया जॉब वर्मा जी की एक्टिवा सेल्फ स्टार्ट नहीं हो रहा राजू को दो कल तक देनी है"; verified.)
- **Screen:** "New job 144 for Verma ji." The card has a **Repeat** tag (Verma ji's Activa was serviced before), Raju, Due tomorrow.
- **Fallback:** if it says "A job is already open for Verma ji's Activa. Add to it?" you reused a dirty database: reseed.

**M-6. Voice edit (beat 11e, capture ~8 s, on screen 4 s)**
- **Say:** "Singh ji ka number 9876543210 hai." (phone: "सिंह जी का नंबर 9876543210 है"; say the number as digits; Singh ji has only one job.)
- **Screen:** "Job 135 (Singh ji, Bolero): phone number changed from - to 9876543210." Place works the same way:
  "Singh ji ki jagah Rohini hai".

**M-7. Voice delete with undo (beat 11f, capture ~20 s, on screen 7 s)**
- **Say:** "Verma ji ki Activa ka job galti se bana, hata do." Then: "undo." (phone: "वर्मा जी की एक्टिवा का जॉब गलती से बना हटा दो", "अनडू"; verified.)
- **Screen:** "Job 144 (Verma ji, Activa) removed. Say undo to bring it back." then "The job is back."
- Only the manager (and the solo owner) can delete; a technician gets "Only the manager can do this."

**M-8. To approve, all at once (beat 11g, capture ~6 s, on screen 5 s)**
- **Say:** "Sab theek hai." (Devanagari "सब ठीक है".)
- **Screen:** "2 jobs confirmed." (3 with R-3.) Dubey ji and Thomas ji leave **To approve**; the confirmed job is stamped
  "Employer attested" in the technician's passport.

**M-9. Insights, Ask and search (beat 12, capture ~25 s, on screen 10 s)**
- **Say (Ask or the voice panel):** "Is mahine kitna kamaya?" -> "November: billed ₹7,600 across 5 jobs. My cost ₹1,700,
  profit ₹5,900." Then "Is mahine kisne kitne job kiye?" -> "November: most from Deepak, ₹4,200 from 2 jobs."
  Then "Kiska paisa baaki hai?" -> on Ask "₹3,300 pending, on 4 jobs." with Dubey ji ₹1,500, Naik ji ₹700, Thomas ji ₹600, Menon ji ₹500 listed;
  on the Jobs mic "4 jobs unpaid, ₹3,300 in all."
- **Search (typed, 3 s):** in Job cards, "Search name, plate or number": type **Sharma** (4 jobs: 140, 141, 128, 120), **Swift**
  (3 jobs), **brake**, **battery**. Do not search a bare number such as "141": it also matches other jobs.
- **Point out:** Ask examples on screen: "Is mahine kitna kamaya?", "Is mahine kisne kitne job kiye?", "Kiska paisa baaki hai?",
  "Har mahine kitna bacha?".

## 7. Pre-done examples (already in the data, shown, not performed)

| Scenario | Where | What it shows |
|---|---|---|
| Multi-task job with per-task costs and a **loss** | Imran, **Dalal ji**, job 5 | Did the fan, geyser and switch: billed ₹1,750, costs fan ₹400 + geyser ₹1,800 + switch ₹60 = ₹2,260, **Loss ₹510**, paid. Open the job page and tap the **Bill** row: it opens in place and lists each task with its cost |
| Loss job, small | Imran, Sharma ji (fan regulator, ₹300, cost ₹450) and Mehta ji (kitchen wiring ₹2,400, cost ₹2,900, unpaid) | **Loss ₹150**, **Loss ₹500** tags in the Jobs list |
| The loss month | Imran, October | billed ₹2,400 on 1 job, cost ₹2,900, **loss ₹500** (Mehta ji's kitchen wiring) |
| Estimate waiting | Imran, Deshmukh ji | in progress, ₹5,500 estimate, not billed |
| Advance and part payment | Imran, Rane ji (₹7,500 bill, ₹2,000 paid) | half-filled amber icon (part paid) |
| No cost said | Imran, Gupta ji (₹1,800) | paid, no Profit tag |
| Customer with one job / several | Imran: Gupta ji and Mehta ji (one job each), Sharma ji (two jobs) | Kapadia ji and Nair ji have none (empty customer page) |
| Money due | Imran: ₹7,900 on 2 jobs; Meena: ₹3,300 on 4 jobs | **Pending money** card |
| Awaiting the manager's OK | Meena, 133 Dubey ji (₹1,500), 134 Thomas ji (₹600) | **To approve** |
| Cost requests waiting | Meena, 138 Iyer ji (₹4,500, Raju), 139 Khan sahab (₹1,800, Deepak, late) | **Cost requests**, "Work never waits" |
| Unassigned jobs | Meena, 142 Rathod ji (new), 135 Singh ji (in progress), 137 Joshi ji (waiting parts) | to assign by voice |
| In progress with Raju | Meena, 143 Kohli ji XUV700 | Raju's "Mine" list |
| Late | Meena, 136 Patel ji, 139 Khan sahab | **Late** tags |
| Loss job (team) | Meena, 119 Chopra ji (Creta battery, billed ₹3,200, cost ₹9,500) and 130 Naik ji (₹700, cost ₹1,400, unpaid) | loss tags, the October loss (billed ₹10,950, cost ₹11,600) |
| Repeat vehicle | Sharma ji's Swift (jobs 120, 128, 141) | **Repeat** tag, history question |
| Work Passport | Raju, My work | Completed 15, Attested 15, Self 0, "Share my work page" ("Employer attested" on each row) |
| Several jobs for one name | Sharma ji in Meena's shop (Swift 141, WagonR 140) | "Which job?" choice, a feature to show if it happens |

**Languages (beat 9, 4 s of the 8):** open the account menu (top right on the phone) and flip the screen language
Hindi, English, then Kannada, Bengali, Tamil on the same Jobs screen, one second each. Caption: "Hindi, English, Kannada,
Bengali, Tamil". The app **listens** in Hindi and English best. Kannada, Bengali and Tamil sentences were verified only
as **typed** text with the customer's name in Latin letters, and they were flaky (the same line saved once and asked
"Which job?" the next time):

| Language | Typed line (new name each time) | Result when it worked |
|---|---|---|
| Kannada | "Nikam ji ke ghar ಫ್ಯಾನ್ ರಿಪೇರಿ ಮಾಡಿದೆ, ಐನೂರು ರೂಪಾಯಿ ಬಂತು" | "Saved for Nikam ji: work done, ₹500 charged, received." |
| Bengali | "Sen ji এর বাড়িতে পাখা ঠিক করেছি, পাঁচশো টাকা পেয়েছি" | "Saved for Sen ji: work done, ₹500 charged, received." |
| Tamil | "Mani ji வீட்டில் ஃபேன் சரி செய்தேன், ஐநூறு ரூபாய் வந்தது" | "Saved for Mani ji: work done, ₹500 charged, received." |

If these are filmed, take the first good one and caption it honestly: "Kannada, Bengali, Tamil: first version". A spoken
sentence in these languages needs the language chosen in the dock's language picker first.

**Hands-free (beats 1 to 9):** state it once in the voice-over, show the switch and the line "Listening for "Hey KaamKosh"" in
beat 1. It is Chrome-only, so the caption stays "Hands-free works in Chrome".

**Sign-up with the pretend OTP (beat 13, 5 s, screen recording at 2x):** log out, tap **Sign up**, a new name, a fresh mobile
number (for example 9876500001; a number that exists is refused), the next screen shows **"Your pretend OTP" with the code
and a "pretend" badge** and "No SMS is sent": type it, choose the first card (works alone), land on the empty Jobs screen: "No jobs yet. Just say it:
whose job, what you did, how much." The number keeps working until the next reseed. Do this **last** on the phone.

## 8. Voice-over and captions (English narration, English captions on the Hinglish speech)

Speak slowly. Record the voice-over last, in one pass, in the same quiet room. Captions: white on a dark band, at least
36 px at 1080p, 3 to 7 words, burned in.

| Beat | Voice-over (VO) | Caption (on screen) |
|---|---|---|
| 1 hook | "Imran is an electrician. His hands are full of wire, so he just says it." | "Hands busy? Just say it." / "KaamKosh" |
| 2 hero | "One sentence: the customer, four jobs, what each cost him, what he charged, and his profit. Saved." | "4 tasks, cost ₹1,610, charged ₹2,500, profit ₹890" |
| 3 | "A new customer, one amount, no parts: just the money." | "New customer, ₹700" |
| 4 | "A wrong number? Say the right one." | "Fixed by voice: ₹700 to ₹1,200" |
| 5 | "A job made by mistake? Gone, and one word brings it back." | "Delete. Undo." |
| 6 | "Part payment goes to the right old job." | "₹1,500 received, ₹4,000 still due" |
| 7 | "Who owes him money? He just asks." | "Who owes me? 3 jobs, ₹8,900" |
| 8 | "Profit, and the month he lost money: parts that cost more than the bill. Counted by code, not guessed." | "October: loss ₹500" |
| 9 | "Jobs waiting for parts, estimates, losses, part payments: all in one list. In Hindi, English, Kannada, Bengali, Tamil." | "5 languages" |
| 10 | "Raju is a technician. He sees only his work, never the shop's money. He needs a part: he says so, and it goes to the manager." | "Technicians never see shop money" |
| 11a | "Meena runs the service centre, on the web. She approves Raju's request by voice." | "Approved by voice: ₹3,500" |
| 11b-c | "She gives new and running jobs to technicians, by voice." | "Assign by voice" |
| 11d | "A new job, with who and when, in one sentence." | "New job + technician + due day" |
| 11e-f | "She fixes a detail, removes a job, and undoes it." | "Edit. Delete. Undo." |
| 11g | "And approves finished work in one word." | "Sab theek hai: jobs approved" |
| 12 | "Questions about the shop's money: answered from the real jobs." | "Insights and Ask" |
| 13 | "Every technician builds a Work Passport, stamped by the employer. Sign-up needs no SMS in this demo." | "Work Passport" / "Sign up: pretend OTP" |
| 14 | "KaamKosh. Hands busy. Just say it." | "KaamKosh · Team Shard Spartans" |

Nothing in the narration claims results, users, prices or partners that are not in the repository.

## 9. Shot list (master, 2:50 = 170 s)

Running clock is the position in the **exported** video. "Cap" is how long it takes to record the beat live.

| # | Clock | Dur | Screen | Device | Role | Say (live) | Show |
|---|---|---|---|---|---|---|---|
| 1 | 0:00-0:05 | 5 | Imran's hands, phone on a shelf, then the Jobs screen | phone | Imran | none (VO) | Hands-free switch on, "Listening for "Hey KaamKosh"" |
| 2 | 0:05-0:31 | 26 | Jobs, voice sheet, job page | phone | Imran | I-1 Verma ji, four tasks | read-back (audio kept), countdown cut, saved tasks, cost ₹1,610, profit ₹890 |
| 3 | 0:31-0:38 | 7 | Jobs | phone | Imran | I-2 Iqbal ji, 700 liye | Iqbal ji ₹700, green paid check |
| 4 | 0:38-0:42 | 4 | Job reply | phone | Imran | I-3 "nahi, barah sau" | ₹700 to ₹1,200 |
| 5 | 0:42-0:50 | 8 | Job reply | phone | Imran | I-4 hata do, I-5 undo | removed, "The job is back." |
| 6 | 0:50-0:56 | 6 | Jobs | phone | Imran | I-6 Rane ji ne 1500 aur de diye | payment note, part-paid icon |
| 7 | 0:56-1:03 | 7 | Pending money | phone | Imran | I-7 kiska paisa baaki hai? | 3 jobs unpaid, ₹8,900 |
| 8 | 1:03-1:13 | 10 | Insights, Ask | phone | Imran | pichhle mahine kitna kamaya? | October loss ₹500; this month profit ₹2,780 |
| 9 | 1:13-1:21 | 8 | Jobs list, Dalal ji job page, language flip | phone | Imran | none | Waiting parts, part-paid icon, Loss lines; Bill row opened for per-task costs; 5 languages |
| 10 | 1:21-1:38 | 17 | My work, Job cards, voice sheet | phone | Raju | R-1 mera aaj ka kaam; R-2 Kohli ji steering rack ... 3500 | 3 open jobs; no money; cost request ₹3,500 |
| 11a | 1:38-1:48 | 10 | Home | web | Meena | M-2 Kohli ji ka 3500 manzoor hai, kar do | To approve, Cost requests, approval |
| 11b | 1:48-1:53 | 5 | Job cards | web | Meena | M-3 Rathod ji ki Ecosport Salim ko do | New job given to Salim |
| 11c | 1:53-1:58 | 5 | Job cards | web | Meena | M-4 Singh ji ki Bolero Deepak ko do | in-progress job given to Deepak |
| 11d | 1:58-2:06 | 8 | Job cards | web | Meena | M-5 Naya job, Verma ji ki Activa ... Raju ko do, kal tak deni hai | job 144, Repeat, Raju, due tomorrow |
| 11e | 2:06-2:10 | 4 | Job page | web | Meena | M-6 Singh ji ka number 9876543210 hai | phone number changed |
| 11f | 2:10-2:17 | 7 | Job cards | web | Meena | M-7 Verma ji ki Activa ka job galti se bana, hata do; undo | removed, back |
| 11g | 2:17-2:22 | 5 | Home | web | Meena | M-8 Sab theek hai | 2 jobs confirmed |
| 12 | 2:22-2:32 | 10 | Insights, Ask, search | web | Meena | M-9 is mahine kitna kamaya?; kisne kitne job kiye? | ₹7,600 / profit ₹5,900; Deepak 2 jobs ₹4,200; typed search "Sharma" |
| 13 | 2:32-2:42 | 10 | My work, passport page, sign-up | phone | Raju, new user | none | Completed 15, Attested 15; pretend OTP card |
| 14 | 2:42-2:50 | 8 | End card | | | none | "Hands busy. Just say it." Team Shard Spartans |

Sum: 5 + 26 + 7 + 4 + 8 + 6 + 7 + 10 + 8 + 17 + 10 + 5 + 5 + 8 + 4 + 7 + 5 + 10 + 10 + 8 = **170 s**.

If it runs long in the edit, cut in this order: 13 (sign-up), the language flip in 9, 11e, 11c, 8's second question, 4.
If a beat will not record, the replacement is a pre-done shot of the same screen with the caption and VO unchanged.

**Numbers to expect (30 Nov seed, then the master sequence):** read them from the screen before captioning.
Imran: Pending money ₹7,900 on 2 jobs before filming; after I-1 and I-6: ₹8,900 on 3 jobs. This month: billed ₹6,950, 4 jobs,
cost ₹4,170, profit ₹2,780 (before the sequence ₹3,250, 2 jobs, cost ₹2,560, profit ₹690; the after-figures are my sum of I-1 and
I-2, not read from a run). October: billed ₹2,400, 1 job, cost ₹2,900, loss ₹500. Meena: this month billed ₹7,600, 5 jobs, cost ₹1,700,
profit ₹5,900; October billed ₹1,850, cost ₹0; pending ₹3,300 on 4 jobs; Deepak most (2 jobs, ₹4,200). These are the figures at the clock and day of the seed;
a reseed on another day moves the months.

## 10. Fallbacks and the edit

| What went wrong | Do this |
|---|---|
| Wake phrase not heard | Say "Hey KaamKosh", wait one second, then the sentence. Check "Listening for "Hey KaamKosh"". Still failing: tap the mic in the middle of the dock (works everywhere) and say the sentence without the wake phrase |
| Heard, but a number or name is wrong in the read-back | Say "nahi" or tap Cancel before the countdown ends, re-say slower, numbers as words ("chaar sau") |
| "Which job?" | Tap the right row (it is a feature); or reseed and use a name that is not in the data yet |
| The same customer is already saved from an earlier take | Reseed, or use the next name in the pool: Iqbal ji -> Hira ji -> Pawar ji -> Kamat ji |
| Speech service slow or down | The app falls back to Groq Whisper, then to browser speech; or tap the keyboard icon and type the same sentence **without** the wake phrase; caption "No network? Type it." |
| Mic blocked | Click the lock icon, allow the microphone, reload, wait for "Listening" |
| Hands-free not available (iPhone Safari) | Use Chrome on Android or desktop device mode |
| The model misreads an otherwise tested line | Re-say it once; if it fails twice use the typed fallback; never publish a take with a wrong total |
| A caption number differs from the screen | Re-take the caption, never the screen |

**Edit rules.** Keep the read-back audio of beat 2 whole (it is the proof the app speaks); cut the 5 s countdown to about
2 s with a visible cut mark and the caption "saves in 5 s unless you say hata do" (or say "haan" / tap Save now if that works).
Every other read-back is trimmed to its first 3 s. Trim silence at the start of each take. No music in beats 2 to 5.
Export MP4, H.264, 1920 x 1080, 30 fps; **check the exported length is at most 3:00 (aim 2:50)** before uploading to YouTube
as **Public**, then open it signed out.

## 11. Recording order (fewest re-logins)

One reseed at the start; each session logs in once. A saved line cannot be re-said, so a retake of any beat means: reseed,
redo the sessions that come before it in this order.

| # | Session | Device and login | Beats recorded | Why this order |
|---|---|---|---|---|
| A | Imran | phone, 9000000001 | 1 to 9 (I-1 to I-8, pre-done, languages) | Imran's shop is separate: no dependency on the others |
| B | Raju | phone, log out then 9000000003 | 10 (R-1, R-2, optional R-3), then 13 first half (My work, passport) | his cost request (R-2) must exist before Meena answers it |
| C | Meena | laptop, 9000000002 | 11a to 11g, 12 | needs R-2 (and R-3) to exist |
| D | Sign-up | phone, log out, then sign up | 13 second half | creates an account; do it after everything else |
| E | Hook and end card | real hands, or title cards | 1 (B-roll), 14 | no data needed |
| F | Voice-over | quiet room | all VO in section 8, in one pass | last, so the VO matches the final cut |

One reseed gives one take of the whole sequence. If one beat fails, you can still re-record any single beat that does not
depend on earlier saves by **using a different name from the pool** (section 6.1) instead of reseeding.

## 12. What this playbook did not verify

- **Real speech through a microphone.** Every line is sent as text, in Hinglish and in the Devanagari the phone's Hindi
  recogniser writes (`npm run demo:check`). A real recogniser may still spell a word another way or write a number as
  words; rehearse each line aloud once and watch the read-back.
- **Whether "haan" said aloud saves a held sentence.** The server accepts "haan" (checked); the browser's hands-free loop
  only documents "hata do" while the read-back waits. Test it in pre-flight 12.
- **The spoken read-back on desktop device mode** (code says read-backs are always spoken, and hands-free speaks on
  desktop), and the Android phone path.
- **Kannada, Bengali and Tamil by voice.** Only typed text was run, and it was flaky.
- **The deployed (Cloud Run) link.** The check runs on an in-memory copy of the seed, with the same code. The live
  database is not reseeded for filming (section 4, step 2).
- **The model under load.** The model's free tier allows about 8,000 tokens a minute; at filming pace (a line every
  20 s or more) that is enough. If it is ever refused, the app reads the line with its own rules, and every line here
  also passes with the rules alone.
- The **web layout and the phone layout** were seen on a real render (Imran Jobs, Insights, Ask; Meena Home, Job cards, a
  job page; Raju My work, Job cards); the web Insights and Ask pages, the passport public page and the sign-up screens were
  read from source and the API, not looked at.

## 13. Data reference: what the seed holds (and what the video changes)

`backend/src/seed.ts` and `seedHistory.ts` build one world, the team's (Imran, and Meena's shop). Reseed with
`npm run seed:reset`. Every other login, the judge-kit numbers included, starts empty: the login screen makes a fresh
account for a number it does not know.

- **Imran (solo, 7 jobs, 8 customers):** jobs 1 to 7 in time order: Sharma ji (fan regulator, loss), Gupta ji (meter board),
  Mehta ji (kitchen wiring, loss, unpaid), Sharma ji (switch board), **5 Dalal ji (three tasks, loss)**, 6 Rane ji (advance,
  ₹5,500 due), 7 Deshmukh ji (estimate, in progress). Kapadia ji and Nair ji have no job (empty customer page).
- **Meena's shop (19 jobs):** Dutta ji's three history jobs 97 to 99 (Jun to Sep, with Banerjee ji as an empty customer), then
  finished and confirmed 120 Sharma ji Swift, 124 Verma ji, 128 Sharma ji Swift, 129 Menon ji, 130 Naik ji; **133, 134 to
  approve**, **135 Singh ji Bolero (in progress, unassigned)**, 136 Patel ji (late), **137 Joshi ji (waiting parts, unassigned)**,
  **138 Iyer ji and 139 Khan sahab (cost requests)**, 140 Sharma ji WagonR (Salim), 141 Sharma ji Swift (Raju, new, repeat),
  **142 Rathod ji Ecosport (new, unassigned)**, **143 Kohli ji XUV700 (in progress, Raju)**.
- **Absent on purpose, so the live sentences create them:** Imran: Verma ji (new job 8), Iqbal ji (new job 9), Hira ji, Pawar ji, Kamat ji, Nikam ji,
  Sen ji, Mani ji. Meena's shop: Reddy ji and any Baleno. (Verma ji **exists** in Meena's shop with an old Activa, which is why M-5
  shows Repeat.)
- Tests that hard-code the seed were updated for the new numbers (jobs 142 and 143, Dalal ji, new counts): see the backend tests.
