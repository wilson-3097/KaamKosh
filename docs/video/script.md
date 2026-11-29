# KaamKosh demo video: plan and script

Target length **2:50** (hard cap 3:00, 10 s of slack). Two people: **Imran**, a solo electrician on a phone with
dirty hands, and **Meena**, a service-centre manager on the web app. Everything below was written from the
code, tests and seed as read on 29 Nov 2026. Nothing was run to write it, so every spoken line in the "to
rehearse" column of section 3 must be tried once on the real build before you film.

## 0. The one-line story

"Hands busy. Just say it." Imran says one sentence under a ceiling fan and the job, the cost of every task, the
profit and the dues are saved. Meena, on the web, approves and assigns by voice, while the technician's phone never
shows shop money. Hindi, English, Kannada, Bengali, Tamil.

## 1. Recommendation (read this first)

| Option | What it is | Risk | Verdict |
|---|---|---|---|
| A. Single continuous take | One screen recording, no cuts | The 10 s read-back countdown and any mis-hear sit in the final cut; no way to hide a bad line | No |
| **B. Phone + web split screen, recorded as separate takes, edited (recommended)** | Imran's phone left, Meena's web right (or full screen in turn); each segment recorded on its own, best take kept | Needs an edit pass (CapCut, 1 to 2 hours) | **Yes** |
| C. Slides + live | Pitch-deck slides, then a live app segment | Judges see a deck they already have; live voice in a hall is fragile | Only as a backup for the live Q&A |

Why B: a failed take costs 30 seconds of re-recording, not the whole video. The read-back countdown (10 s) is cut
to about 3 s with a visible "saves in 10" caption. Meena's web and Imran's phone are different shops (Imran 9000000001,
Meena 9000000002), so they never need to be live at the same moment; the split screen is an editing device.

## 2. Pre-recording checklist

**Data (do this first, in this order)**
1. Reseed on the day you film, once, then do not touch it: `cd backend && node --env-file-if-exists=../.env src/seed.ts --reset`
   (local) or the live line in `docs/video/demo-data.md`. `--reset` wipes sessions, so log in again afterwards.
   (Not done by this plan.)
2. Open Insights for Imran and Meena after the reseed and compare with `demo-data.md` (Imran: billed ₹41,350,
   cost ₹23,740, profit ₹17,610, pending ₹10,800; this month ₹19,100 billed; October loss ₹1,820. Meena:
   billed ₹54,700, profit ₹27,120, October loss ₹800). Numbers move with the seed day; if they differ, caption from
   what is on screen, not from this file.
3. Log in: Imran 9000000001 / 1111 on the phone, Meena 9000000002 / 2222 on the laptop, Raju 9000000003 / 3333
   on a second phone or a second browser profile.
4. Do not film on a reseed you already used for a failed take: a saved job cannot be re-said (Verma ji would
   become a second job). Reseed again, or use a different customer name from the backup table.

**Voice**
5. Hands-free needs **Chrome on Android or desktop Chrome**. iPhone Safari does not have it (the app shows
   "Not available here. Use the mic.", and the one-tap mic still works). So: film Imran on an **Android phone in
   Chrome**, or on **desktop Chrome in mobile size** (DevTools device toolbar, 390 x 844). Do not promise
   hands-free on an iPhone in the video.
6. Hands-free switch on; grant the microphone once and tap anywhere once so the page can listen. Wait for the
   line "Listening for Hey KaamKosh" before you speak. Screen language Hindi (recognition is hi-IN; it hears Hinglish whole).
7. Quiet room, phone mic 20 to 30 cm from the mouth, fan and AC off for the speech shots (re-add fan noise only as
   a sound effect in the edit if you want it). Use earbuds with a mic only if the read-back is audible in the
   recording: the read-back should be heard, so play it from the phone speaker and record with a lav mic or a
   second device.
8. Do Not Disturb on, notifications off, battery above 50 percent, one tab open, keep the tab in front.
9. Wi-Fi, not mobile data; speech and parsing need the network (fallbacks below).

**Recording**
10. Mac screen recording at **1080p** (QuickTime: File, New Screen Recording; or Cmd+Shift+5). Set the browser
    window to exactly 1920 x 1080 for Meena's web shots, or 1280 x 720 scaled up.
11. Phone: see section 6 (mirroring options). Record each shot as its own file named `S2_take1.mov`, etc.
12. Clap or say "take" at the start of each take so the edit can find it. Record 5 s of silence (room tone).
13. Record all voice-over last, in the same quiet room, in one pass, from the lines in section 4.

## 3. The spoken lines

Short, Hinglish, one breath. Start each with "Hey KaamKosh," then the sentence (it also works as two beats:
wake phrase, pause, then the sentence). The column "Covered by" says which test pins the wording; "to rehearse"
means the sentence is built from tested parts but is not itself a test row.

| ID | Who | Say | Covered by | Expected result |
|---|---|---|---|---|
| L1 | Imran | "Hey KaamKosh, Verma ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, geyser ke 900 lage, 2500 lunga" | `multitask.test.ts` (Verma ji, four tasks, row near line 255), exact | Verma ji (new customer), 4 tasks with their costs, cost ₹1,610, total ₹2,500, profit ₹890 |
| L1 short | Imran | "Hey KaamKosh, fan ke 500 lage, TV ke 1000 lage, 2000 lunga, 800 abhi mile" | `multitask.test.ts` ("money received beside the tasks"), exact | 2 tasks, cost ₹1,500, total ₹2,000, profit ₹500, ₹800 paid, ₹1,200 due |
| L2 | Imran | "Hey KaamKosh, Bose ji ne 1400 de diye" | Pattern "<name> ne <n> de diye" in `golden.ts` r08 ("Mehta ji ne 350 de diye"); Bose ji job #32 is seeded unpaid ₹1,400. To rehearse | Bose ji's ₹1,400 is marked received; pending list shrinks |
| L3 | Imran | "hata do" (during the read-back countdown) | `golden.ts` c02, exact | The sentence is cancelled, nothing saved |
| L4 | Imran | "is mahine ka hisaab" | `insights/ask.test.ts` (line 220), exact | The month's money answer |
| L4 alt | Imran | "Pichhle mahine kitna kamaya?" | `insights/ask.test.ts` (line 35), exact | Last month's earnings (October: a loss) |
| L5 | Meena | "Khan sahab ka 1800 manzoor hai, kar do" | `parser.test.ts` "manzoor" test (line 1113), exact | The waiting cost request for Khan sahab's Splendor chain set (job 139, ₹1,800) is approved |
| L6 | Meena | "Singh ji ki Bolero Salim ko de do" | Pattern "Sharma ji ki Swift Raju ko de do" (`parser.test.ts` line 1070). To rehearse | Job 135 (Singh ji, Bolero, unassigned, due today) goes to Salim |
| L7 | Meena | "Sharma ji ki Swift ka kaam ho gaya" | `parser.test.ts` ("Sharma ji ki gaadi ka kaam ho gaya", line 55) pattern. To rehearse (the app may show "Which job?" because Sharma ji has two open jobs; that is fine, see backup) | A completion update on Sharma ji's job |

Notes on the headline sentence from the brief, "Sharma ji ka fan theek kiya, 500 ka part, 1200 charge": it is not a
test row, and in Imran's shop "Sharma ji" already has an older job (#25) and #34, so it could attach to an
existing job. For the video use **L1 with Verma ji** (new name, exact tested sentence). Say the brief's headline
sentence only as the **voice-over** and as a caption, not as the spoken demo line.

Spoken-number rule: say digits as numbers ("do hazaar", "1400"), no filler words, no "umm". The tested rows tolerate
a little "matlab" and "um", but a clean read is safer.

## 4. Shot list (timestamps, picture, speech, product, voice-over, captions)

Duration cells are the on-screen length after editing. Total 170 s.

| # | Time | Dur | Picture | Who speaks | What the product does | Voice-over (VO) | On-screen caption |
|---|---|---|---|---|---|---|---|
| 1 | 0:00 to 0:10 | 10 s | Imran on a ladder, hands on a fan wire, phone on a shelf. Cut to the KaamKosh phone screen (Jobs). | Imran, no line | Dock shows "Listening for Hey KaamKosh" | "Imran is an electrician. His hands are full of wire. His books are in his head." | "Hands busy. Just say it." / "KaamKosh: voice-first job and money register" |
| 2 | 0:10 to 0:45 | 35 s | Phone, full screen. Imran says L1. Read-back plays, countdown shows, "saves in 10" caption, cut to the saved job card for Verma ji with the task table: fan, mixer, switch, geyser, each with its cost, then Total ₹2,500, Cost ₹1,610, Profit ₹890. | Imran says L1 | Hears the wake phrase, sends only the words after it, reads the job back, saves after the countdown, shows profit | "One sentence. Four tasks. What each one cost, what he charged, and the profit: all saved." | "Say it. It saves." / "4 tasks, cost ₹1,610, charged ₹2,500, profit ₹890" |
| 3 | 0:45 to 1:05 | 20 s | Phone. Imran says L2: Bose ji's ₹1,400 marked received. Then, in the Pending view, Rane ji ₹5,500 and Mehta ji ₹2,400 still owed. Then a quick second try of L1 short and "hata do" (L3) to show cancel. | Imran: L2, then L3 | Marks money received; Pending list updates; "hata do" cancels before it saves | "He says who paid. KaamKosh knows who still owes. A wrong sentence? Say 'hata do'." | "Who owes you, always up to date" / "Wrong? Say hata do." |
| 4 | 1:05 to 1:25 | 20 s | Phone Hisaab (Insights): bar chart, the red October loss bar (billed ₹4,150, cost ₹5,970, loss ₹1,820), this month ₹19,100 billed, kept ₹8,070. Then the job list showing a red Loss line on Mehta ji's job (#29: billed ₹2,400, cost ₹2,900). | Imran: L4 (or L4 alt) | Answers the question from his own books; code counts, the model never sees an amount | "He sees profit, and also the months he lost money. October, a battery bought for a job. He had never seen that before." | "Profit and loss, job by job and month by month" |
| 5 | 1:25 to 1:35 | 10 s | Phone or web, switch the app language across Hindi, English, Kannada, Bengali, Tamil in turn (one second each) on the same Jobs screen. | none (music only) | Whole UI in five languages | "Hindi, English, Kannada, Bengali, Tamil." | "5 languages: hi, en, kn, bn, ta" |
| 6 | 1:35 to 2:05 | 30 s | Web (Meena), 1080p. Home/Team view: Dubey ji's Dzire (#133, ₹1,500, done, awaiting OK) and Khan sahab's Splendor request (#139, ₹1,800, waiting for approval). Meena says L5. The request flips to approved. Then she presses OK on Dubey ji. | Meena: L5 | Applies a manager's decision; confirming a job stamps it "Employer attested" for the technician's passport | "Meena runs a service centre. Her three technicians ask for money, she says yes by voice." | "Manager: approve by voice" / "Cost request approved: ₹1,800" |
| 7 | 2:05 to 2:30 | 25 s | Web: Meena says L6; Singh ji's Bolero (#135) now shows Salim. Cut to Raju's phone (Raju 9000000003): "Mera kaam", his jobs, no Hisaab, no bills, no shop money. Split screen: Meena's web with money, Raju's phone without. | Meena: L6 | Assigns the job; technician's app has no Hisaab and no shop money | "Technicians see their own work. Never the shop's money." | "Technicians never see shop money" |
| 8 | 2:30 to 2:50 | 20 s | Back to Imran under the fan, phone still listening; end card: KaamKosh logo, "Say one sentence. The job is saved." Team Shard Spartans; ₹99 a month, ₹399 service centre. | none | | "KaamKosh. Hands busy. Just say it. ₹99 a month for one trade, ₹399 for a whole service centre." | "Hands busy. Just say it." / "Team Shard Spartans" |

Running total: 10 + 35 + 20 + 20 + 10 + 30 + 25 + 20 = **170 s (2:50)**.

Edit rules: cut the 10 s read-back countdown to about 3 s; the audio of the read-back stays in full (it is the
proof the product speaks). If a hands-free line took two tries, keep only the good one. Add a thin "1080p, real
app, real voice" lower-third in shot 2 only.

## 5. If a take fails

| What went wrong | Do this |
|---|---|
| Wake phrase not heard ("Hey KaamKosh" ignored) | Say it alone, pause one second, then the sentence (two-beat form works). Move closer, check the "Listening" line. Still failing: tap the one-tap mic (works everywhere) and say the sentence without "Hey KaamKosh". |
| Heard but numbers wrong (read-back says other amounts) | Say "hata do", re-say slower. Spell with words if needed: "paanch sau", "hazaar", "do hazaar" (tested: `multitask.test.ts` rows near line 213 and 221). |
| "Which job?" appears (a customer with two open jobs, e.g. Sharma ji in Meena's shop) | Tap the right choice on camera; it is a feature (decision in demo-data.md note 3). Or use a different name. |
| Verma ji already saved, take needs repeating | Reseed (local), or switch to a backup customer from the list below, or use L1 short, which has no name. |
| Speech service slow or down | Fallbacks are built in: Chrome speech or a typed box. Type the same sentence in the box on camera and carry on; caption "No network? Type it." |
| Mic blocked or "Tap to allow the microphone" | Tap once on the page; if "Blocked in the browser settings", open site settings and allow, reload, wait for "Listening". |
| Hands-free unavailable (iPhone Safari) | Film on Android Chrome or desktop Chrome at phone size. |
| L2, L6 or L7 not parsed as planned | Fall back to a tested row: Mehra ji ("Mehra ji ne 500 de diye", tested per demo-data.md), or Khan sahab (L5). Or use the buttons for that one action and record the voice-over over it. |
| Background noise | Re-record the shot in a closet or with a lav mic; do not caption over a bad take. |
| A number in the result differs from the caption | The caption must read the screen, not this file. Re-take the caption or the shot. |

**Backup for a reused name:** reseed, or say L1 short, which names nobody. Do not swap in Gupta ji or Rao ji: both
are seeded customers in Imran's shop and the sentence could attach to their existing jobs.

## 6. Seeded jobs and customers to use on screen (from `demo-data.md`)

**Imran (mobile)**
- New job by voice: **Verma ji** (not seeded; a new customer in a solo shop).
- Payment by voice: **Bose ji** #32, ₹1,400 done, unpaid.
- Pending list: Rane ji ₹5,500, Mehta ji ₹2,400, Joglekar ji ₹1,500, Bose ji ₹1,400.
- Loss job on screen: **Mehta ji** #29 (₹2,400 billed, ₹2,900 cost); Insights: October bar, loss ₹1,820.
- Backup open job to update by voice: **Deshmukh ji** #39 (open, no bill). Do not use "ho gaya, 3000 liye" as the
  main line; it is not tested. If you want it, rehearse "Deshmukh ji ka kaam ho gaya, 3000 liye" first.
- Do not demo a discount: it is not staged, and the sentence is untested (demo-data.md note 1).
- Mehta ji and Mehra ji sound alike; avoid both together in the same take.

**Meena (web)**
- Cost request by voice: **Khan sahab**, Splendor chain set, #139, ₹1,800 (late, due 27 Nov).
- Confirm by button: **Dubey ji**, Dzire, #133, ₹1,500, done, not confirmed (Salim). Backup: Thomas ji #134 (₹600).
- Assign by voice: **Singh ji**, Bolero, #135, unassigned, due today. Backup: Joshi ji #137.
- Loss job on screen: **Chopra ji**, Creta battery, #119 (₹3,200 billed, ₹9,500 cost, the October loss).
- Insights: this month ₹11,950 billed on 10 jobs; Deepak most jobs (4, ₹6,600).
- Technician view: **Raju** 9000000003 (Mera kaam, no money).
- Not Iyer ji #138 (₹4,500 battery) unless L5 is used on a second take; it is the second pending request.

## 7. Phone mirroring and recording options

| Option | How | Pros | Cons |
|---|---|---|---|
| Android phone + `scrcpy` (free) | USB, then `scrcpy`; record the window with QuickTime or OBS, or `scrcpy --record out.mp4` | Chrome hands-free works; sharp; audio from the phone mic can be captured separately | Needs USB debugging on |
| iPhone Mirroring (macOS Sequoia+) | Mirror the iPhone to the Mac, record with QuickTime | Easy, looks like a real phone | iPhone Safari has no hands-free; use the one-tap mic, caption it honestly |
| QuickTime with iPhone over a cable | File, New Movie Recording, choose the iPhone as the camera | Free, simplest | Same Safari limit; no mic input from the phone unless you pick it |
| Desktop Chrome in phone size (DevTools, 390 x 844) | Record the window with QuickTime | Hands-free works; no extra device; fastest to retake | Looks like a window, not a phone; put it in a phone frame in the edit |
| Real phone filmed by a second person | Camera over the shoulder | Most human | Sound and focus risk; use only for shot 1 and 8 |

For the cleanest result: record every Imran shot on desktop Chrome at phone size (reliable, retakeable) and film
shot 1 and 8 with a real phone as picture only.

## 8. Free tools

- **Record:** QuickTime (Mac screen recording, File, New Screen Recording, microphone off for screen shots) or
  Cmd+Shift+5; **OBS Studio** for scenes (phone window + web window, hotkeys, 1080p 30 fps, MP4).
- **Edit:** **CapCut** (desktop or phone, free; easiest, auto-captions, split screen via picture-in-picture) or
  **DaVinci Resolve** (free; more control, Fairlight for audio cleanup).
- **Captions:**
  - CapCut: Text, Auto captions, pick Hindi or English, then fix the words by hand. Use manual text for the
    short on-screen captions in section 4.
  - Resolve: Edit page, Timeline, Create Subtitles from Audio, then edit; or Text+ for the on-screen captions.
  - Burn them in (open captions), white on a dark band, minimum 36 px at 1080p, 3 to 7 words each.
- **Voice-over:** record in QuickTime (File, New Audio Recording) or Audacity; one pass, then trim.
- **Music:** only royalty-free, quiet, under the speech; no music in shots 2 and 3 where the read-back matters.
- **Export:** MP4, H.264, 1920 x 1080, 30 fps. Keep the file under the platform limit and check the length is
  under 3:00 in the exported file, not the timeline.

## 9. Final check before export

1. Length under 3:00 in the exported file.
2. Every caption number equals the screen number.
3. The read-back is audible in shots 2 and 3.
4. No keys, no phone numbers beyond the demo logins, no real customer data on screen (the logins are demo ones).
5. Technician shot shows no money anywhere.
6. Five languages are named correctly: hi, en, kn, bn, ta.
