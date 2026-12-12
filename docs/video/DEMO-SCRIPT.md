# KaamKosh demo: the script

Say each line exactly as written, in this order. Every spoken line is checked by `npm run demo:check`
(33/33 in each of its two runs, typed and in Hindi script; a spoken line arrives without commas, and that reads the same), and the money on screen matches what is written under **Screen shows**.
Details and fallbacks: [DEMO-VIDEO-PLAYBOOK.md](DEMO-VIDEO-PLAYBOOK.md).

**Before you start**
- Reseed once (`npm run seed:reset`), then restart the backend so it runs today's code. A saved line cannot be said
  twice: a retake means reseed and log in again.
- Phone in Chrome. Tap the **ear icon** (right of the mic) to switch Hands-free on. Wait for
  "Listening for "Hey KaamKosh"" above the mic.
- Laptop in Chrome for Meena.
- Say "Hey KaamKosh" and the sentence in one breath, with no pause longer than 2 seconds.
- After each sentence a card reads it back with "Saving in 5 s". Say nothing and it saves itself. "Save now" saves at
  once. "nahi" or Cancel stops it.

Numbers below are for a fresh seed on 30 Nov. Caption from the screen if they differ.

**What to say, and what not to say**
- Do say: start with "Hey KaamKosh", then one customer and one job per sentence. Use the words the lines use: "parts 700" (or "700 lage") for a cost, "3000 ka bill" for the total, "1500 mile" or "700 liye" for money received, "2500 lunga, baaki" for money still to collect (an income amount with no pending cue is counted as billed and received; the cues are "baaki", "pending", "udhaar", "abhi nahi mila", "later"). Parts words ("parts", "saman", "cost", "kharcha", "material") go to cost; "labour 500" is cost when a separate amount charged is also said, income when it is the only money; with no bill said, the bill is the income said.
- Do say numbers as digits or plain words, in one breath, with no pause longer than 2 seconds.
- Do not say: two customers in one sentence; "Hey KaamKosh" twice; a made-up word for a part cost (use "parts" or "lage"); an amount with no word saying what it is.
- Do not change a line to your own words for the video. The lines are the ones checked by `npm run demo:check`.
- Chrome can mishear a number (1500 as 15000). If the read-back is wrong, tap the "Heard" text, fix it and tap Resend, or say "nahi" and say it again.

## A. Imran, solo electrician, phone. Log in 9000000001, OTP 111111

| # | Say (exact words) | Screen shows | Voice-over (recorded later) |
|---|---|---|---|
| 1 | (nothing; show busy hands, then the Jobs screen) | Jobs list, "Listening for "Hey KaamKosh"" | "Imran is an electrician. His hands are full of wire, so he just says it." |
| 2 | "Hey KaamKosh, Iqbal ji ke ghar ceiling fan lagaya, 700 liye." | "Saved for Iqbal ji: work done, ₹700 charged, received." | "A new customer, one amount, paid in cash." |
| 3 | **Edit by voice.** Right after it saves: "nahi, barah sau." (After a read-back the mic reopens by itself: no tap, no hands-free needed. A longer fix works too: "nahi nahi 200 nahi 300 liye, 400 parts ke the" gives bill ₹300, paid ₹300, cost ₹400. A correction replaces the amount; "aur" adds to it.) | "Job (Iqbal ji): amount changed from ₹700 to ₹1,200." | "Said the wrong number? Just say the right one." |
| 4 | **Edit on the job page.** Tap **Iqbal ji**, then: "Hey KaamKosh, parts cost 300." | "Job (Iqbal ji): parts cost changed from - to ₹300." Bill shows profit ₹900. | "On a job, he changes any field by saying it. No name needed: the page knows the job." |
| 5 | **Remove by voice.** "Hey KaamKosh, yeh job galti se bana, hata do." | Read-back asks to remove it; after the 5 s countdown: "Job (Iqbal ji) removed. Say undo to bring it back." | "A job made by mistake? Remove it by voice." |
| 6 | "Hey KaamKosh, undo." | "The job is back." | "And one word brings it back." |
| 7 | Back to Jobs. "Hey KaamKosh, Rane ji ne 1500 aur de diye." | "Saved for Rane ji: payment note, ₹1,500 received. Job total ₹7,500." | "A part payment goes to the right old job." |
| 8 | "Hey KaamKosh, kiska paisa baaki hai?" Then tap the **Pending money** strip. | "2 jobs unpaid, ₹6,400 in all." Pending money list with Mark received. (Asked again after the Rathi ji lines it still reads 2 jobs, ₹6,400, because Rathi ji has paid in full; after the Verma ji line it reads 3 jobs, ₹8,900.) | "Who owes him money? He just asks." |
| 9 | Tap the **chart icon** (top right) for Insights. On **Ask**: "Pichhle mahine kitna kamaya?" Then: "Is mahine ka profit kitna hai?" | "October: billed ₹2,400 across 1 job. My cost ₹2,900, loss ₹500." Then "November: billed … profit …" (read the November figures from the screen). | "Profit by month, and the month he lost money on wiring where the parts cost more than the bill. Counted by code from his own jobs." |
| | **Now the complex sentences. Same app, same voice: it handles long updates too.** | | "Those were simple updates. It also handles the long, real ones." |
| 10 | "Hey KaamKosh, Rathi ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile." (English backup line: "Hey KaamKosh, Rathi ji. Fan swapped, parts 700. New MCB, parts 300. I charged 3,000, he paid 1,500.") Wait for the save. | Read-back "For Rathi ji: work done, ₹3,000 total, ₹1,000 parts cost. ₹1,500 received, ₹1,500 due…". | "One breath: the customer, two jobs and what each part cost, the bill, and what was paid." |
| 10b | **Open and show.** Back to Jobs, tap **Rathi ji**, tap the **Bill** row. | Bill: fan ₹700 and MCB ₹300 in the Cost column; Total ₹3,000 / ₹1,000. **Profit ₹2,000.** Advance received ₹1,500. **Balance due ₹1,500.** | "KaamKosh works out the profit and what is still due, from the parts he named." |
| 10c | **Stay inside Rathi ji's job page.** Say: "Rathi ji ne bache 1500 bhi de diye MCB ke." Do not say the wake phrase again; the open job supplies the context. | The same Rathi ji job changes to **Received ₹3,000 / Balance due ₹0** and becomes paid. The MCB cost remains ₹300; no second job is created. | "He opened the job, so he does not have to repeat the customer or explain the whole bill. He just says who paid the balance, and KaamKosh updates that job." |
| 11 | Back to Jobs. "Hey KaamKosh, Verma ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, geyser ke 900 lage, 2500 lunga, baaki." | "Saved for Verma ji: work done, ₹2,500 charged, ₹1,610 parts cost… Charged ₹2,500, profit ₹890." | "The same in Hinglish: four costs and the bill he will collect. Profit ₹890, and the full ₹2,500 goes on his pending list." |
| 11b | **Open and show.** Tap **Verma ji**, tap the **Bill** row. | Four costs: fan ₹400, mixer ₹250, switch ₹60, geyser ₹900. Total cost ₹1,610 against ₹2,500. **Profit ₹890.** Balance due ₹2,500. | "Every part he bought is on the bill, so he sees what he really made." |
| 12 | (nothing; open Verma ji, tap the **send icon**, show the Send bill sheet, then switch the language from the account menu: Hindi, then back to English) | WhatsApp bill text "Hello Verma ji, your bill from Imran Electricals. Total ₹2,500. Due ₹2,500." Screens in Hindi. | "One tap sends the bill or a reminder on WhatsApp. Five screen languages." |

> **Say on camera, after row 11b:** "Simple or complex, he talks the way he normally does. One sentence can carry the customer, two jobs, every part cost, the bill and the payment."

> **Say on camera, after row 10c:** "And because I am inside Rathi ji's job, the context stays with me. I only say that the remaining ₹1,500 was paid; KaamKosh updates that same job."

## B. Raju, technician, phone. Log out, log in 9000000003, OTP 333333

| # | Say (exact words) | Screen shows | Voice-over |
|---|---|---|---|
| 13 | "Hey KaamKosh, mera aaj ka kaam." | "You have 3 open jobs: 141 Sharma ji, 143 Kohli ji, 138 Iyer ji." No money anywhere. | "Raju is a technician at a service centre. He sees only his own jobs, never the shop's money." |
| 14 | "Hey KaamKosh, Kohli ji ki XUV700, steering rack kharab hai, naya lagana padega, saadhe teen hazaar ka kharcha hai." | "Saved on job 143 (Kohli ji, XUV700): finding, need." | "He needs a part. He says so, and the cost goes to the manager for approval." |
| 14b | **Open and show.** Tap the **Kohli ji** job. | Job 143: finding "steering rack kharab", the ₹3,500 request waiting for the manager. No money of the shop is shown. | "The job page keeps what he found and what he asked for." |
| 15 | (nothing; tap the **shield icon** (My work), then the work page) | My work and the Work Passport page | "Every confirmed job builds his Work Passport for the next employer." |

## C. Meena, manager, laptop. Log in 9000000002, OTP 222222 (replies show on screen, not spoken)

| # | Say (exact words) | Screen shows | Voice-over |
|---|---|---|---|
| 16 | "Kohli ji ka 3500 manzoor hai, kar do." | "Job 143 (Kohli ji, XUV700): ₹3,500 estimate approved." The cost request leaves Home. | "Meena runs the service centre on the web. She approves Raju's request by voice." |
| 17 | "Rathod ji ki Ecosport Salim ko do." Then: "Singh ji ki Bolero Deepak ko do." | "Job 142 (Rathod ji, Ecosport): given to Salim." "Job 135 (Singh ji, Bolero): given to Deepak." | "She hands jobs to technicians, by voice." |
| 18 | "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai." | "New job 144 for Verma ji." Raju, due tomorrow. | "A new job, with who does it and by when, in one sentence." |
| 19 | **Edit by voice.** "Singh ji ka number 9876543210 hai." | "Job 135 (Singh ji, Bolero): phone number changed from - to 9876543210." | "She fixes a detail by saying it." |
| 20 | **Remove by voice.** "Verma ji ki Activa ka job galti se bana, hata do." Then: "undo." | "Job 144 (Verma ji, Activa) removed. Say undo to bring it back." Then "The job is back." | "Removes a job by name, and brings it back." |
| 21 | "Sab theek hai." | "2 jobs confirmed." | "And approves the finished work in one word." |
| 21b | **Open and show.** Open **Kohli ji** (job 143), then tap the **Bill** row. | Estimate ₹3,500 approved, the change list shows who approved it and when. Cost and profit of the job are in the Bill. | "Everything she approved is on the job, with the history." |
| 22 | On **Ask**: "Is mahine kitna kamaya?" Then: "Is mahine kisne kitne job kiye?" Then: "Kiska paisa baaki hai?" | "November: billed ₹7,600 across 5 jobs. My cost ₹1,700, profit ₹5,900." "November: most from Deepak, ₹4,200 from 2 jobs." "₹3,300 pending, on 4 jobs." | "Questions about the shop's money, answered from the real jobs." |

## D. A new user, phone. Log out

| # | Do | Screen shows | Voice-over |
|---|---|---|---|
| 23 | Type a new number (for example 9876500001), tap Get OTP. | The pretend OTP appears and the app logs in by itself to an empty Jobs screen. | "Anyone starts in seconds: a number, and they are in." |
| 24 | (end card) | "KaamKosh · Team Shard Spartans" | "KaamKosh. Hands busy. Just say it." |

## Where to switch

1. After row 12 (the last row of A): log out of Imran on the phone, log in as Raju.
2. After row 15: move to the laptop, log in as Meena.
3. After row 22: back to the phone, log out, type a new number.
4. Record the voice-over last, in one pass, against the final cut.

## If a line goes wrong

Say "nahi" (or tap Cancel) before the 5-second countdown ends, and say it again, slower. Still wrong: tap the keyboard
icon and type the same line without "Hey KaamKosh". A line already saved by mistake: "hata do" removes the last change,
"undo" brings it back.
