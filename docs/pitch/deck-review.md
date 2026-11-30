# KaamKosh pitch deck: skeptical YC partner + seed VC review

> **Status, 30 Nov.** This review was written against an earlier 14-page deck. The current deck is 19 slides. Applied since: the subtitle (voice-first job and money register for electricians, mechanics and small service centres), Hands-free shown with its limits (switch on once, app open, background listening not built), the 5-second read-back with "nahi" and "hata do" as the safety net, "illustrative" and "seeded sample data, not a usage claim" labels, a sized who-is-it-for slide with the Round 1 numbers unchanged (70 lakh, 100 technicians, 70% / 85% / half, as targets, not results), a dependencies table with the fallback per row, a cost slide, a privacy slide, a launch plan with a week-eight go or no-go, a "what we know, what we do not" slide, and the repo and live link on the last slide. Not done: a competitor slide beyond the "how people cope" table, a moat slide, team names, a real user quote (none exists yet).

Reviewed: `KaamKosh-pitch-deck.pdf` (14 pages, 1440x810, 1.3 MB, about 800 words of real text), against the team brief (3.1 to 3.9) and the Round 1 idea and impact texts. Read-only; no files changed. Product glanced at only to check claims (localhost:5173 answered 200; Hands-free code and five-language list checked in `frontend/src`).

## Verdict

Clean, honest, well-designed deck for a hackathon, and the honesty is its best asset ("targets, not results", "seeded sample data", "No customers or revenue yet"). But as a pitch it is a product tour with a thin argument. It never proves the problem is painful, never names a competitor, never says why this wedge wins, and it quietly pivoted from the Round 1 story (service-centre handovers and machine history) to a solo-electrician money register, while the pilot slide still tests the old story. A YC partner would say "nice demo, I do not yet believe anyone pays or that voice beats Khatabook plus a notebook". A hackathon judge reading the text will tick the four required topics but find each one thin. Fixable in one evening with text and four slides; none of it needs new product.

| Score (out of 10) | |
|---|---|
| Convincing | 5 |
| Useful (would real people use it, value of the idea) | 6.5 |
| Clarity (10 seconds per slide) | 7.5 |
| Hackathon fit (theme, voice-first, four topics) | 7 |
| Design | 7.5 |

Why not higher: convincing loses points for zero user evidence and no competitor slide; fit loses points because "voice-first, no taps" is claimed but the one switch that makes it true is never shown and the required topics are labelled in our words, not the organisers'.

## What works

1. Slide 1 hook is excellent: "Say one sentence. The job is saved." One line, whole product, a real screenshot beside it.
2. Honest labelling everywhere (illustrative, seeded sample data, plan not results, targets not results). That protects against the "fake traction" disqualification risk and reads as mature.
3. The money framing is the strongest part: charge, cost, profit or loss, pending, on one card. The arithmetic on slide 5 checks out (1,200+450+900 = 2,550; costs 1,250; profit 1,300; received 1,500; due 1,050). Showing a real loss job (Mehta ji, -500) on slide 6 is a credible touch: the app tells the truth.
4. Slide 12 (dependencies) is the right shape: a table of part, used today, fallback. It answers "what if they stop" with a concrete fallback per row, which is exactly what the organisers asked for.
5. WhatsApp send is human-in-the-loop ("Nothing is sent until the worker taps WhatsApp"). Good trust choice, and WhatsApp is the right distribution surface.
6. Text is real text, extractable in reading order (checked with pdftotext raw), fonts embedded, 1.3 MB, well under 10 MB and 30 pages.
7. Visual system is consistent (dark/cream/teal rhythm, one accent, big type, real screenshots). The deck is calm and readable at a glance.
8. Round 1 numbers (70 lakh, 100 technicians, 70/85/half) are carried over unchanged, as the brief demands.

## What is weak or wrong, slide by slide (with exact fix wording)

### Slide 1, title
- The subtitle "A hands-free, voice-first job register for India's skilled workers and the businesses they work in" is category soup. "Skilled workers and the businesses" = two customers.
- Screenshot shows a Type button and a Speak button, no sign of the Hands-free switch, so the first image looks tap-first.
- Fix: "A voice-first job and money register for India's electricians and mechanics. Say what you did and what you charged; it is saved, with profit and who owes you." Move the team line to the footer; keep "Theme: Livelihoods and small business". Show the phone with Hands-free on ("Listening for Hey KaamKosh").

### Slide 2, problem
- "70 lakh" is a headcount of people in trades, not evidence of pain. It also includes factory workers (admitted only in the 9-pt footnote) and sits as the biggest number on the slide. A skeptic sees a stretched TAM stat in the Problem slot.
- "89 in 100 Indians do not speak English" (Census 2011, 15 years old) proves localisation, not voice. Khatabook and Vyapar already ship Hindi screens. This stat invites the retort "so give them a Hindi app".
- The right-hand card ("A notebook / A WhatsApp chat / Someone's memory") is unsourced, labelled Illustrative, and carries the entire claim of the problem. No frequency, no rupee loss, no quote.
- Insight is missing: the painful thing is not "no record", it is money you forget to chase and not knowing which jobs made a loss. That is in the product but not in the problem.
- Fix headline: "A job is done in minutes. The record, the bill and the chase take an evening, so they do not happen." Replace the middle card with one pain in rupees or hours with an honest label, e.g. "We have not measured this yet. Our first test: ask 10 electricians how much money from the last month they have not collected." If you have even three conversations, put one real line from one (with permission, no name). If you have none, say so on the slide in one line; do not invent a quote.
- Move the 70 lakh to the "who and how many" slide; keep this slide about pain.

### Slide 3, why voice
- Four cards say the same thing three ways ("hands busy", "no keyboard skill", "one sentence"). "Anyone who can talk can use it" is generic and overclaimed.
- No comparison with what they do now. A voice note on WhatsApp is free, voice, and already in their hand.
- "Kannada, Bengali and Tamil next" vs product: the app UI already lists five languages (hi, en, kn, bn, ta in `i18n`). Slide 8 says "Hindi and English today". Decide the truth and say it once: "Screens in 5 languages; speech and understanding tested in Hindi, English, Hinglish."
- Fix: make this the "voice vs what you use today" slide: a three-row table, Notebook / WhatsApp voice note / Khatabook-Vyapar-type app / KaamKosh, columns "Hands free? Structured (customer, work, charge, cost)? Profit and pending computed? Own language?" A voice note is hands-free but gives no total, no profit, no pending list; a ledger app gives pending but needs typing. That is the real wedge: voice input that outputs structured money, not just a transcript.

### Slide 4, how it works
- "Totally hands-free. Just talk." and "No tap" is the biggest overclaim in the deck. In the product, hands-free is a switch the user turns on, it needs the page open, the screen awake and mic permission, and it listens in a browser, not as an always-on assistant. Battery and noise are unmeasured.
- Step 3 says "Filed by itself": money is saved on a spoken read-back with no confirmation. Honest, but a skeptic hears "what if it mishears 450 as 4,500". Undo ("hata do") is the answer, and should be said as the safety net.
- Fix headline: "Switch Hands-free on once. Then speak: no tap, no typing." Step 1: "Say 'Hey KaamKosh' (phone open, Hands-free on)". Step 3: "Saved, then read back aloud. Wrong? Say 'hata do'." Add under the steps: "Needs the app open on screen. Always-on background listening is not built." That honesty protects the voice-first claim, which is what is judged.

### Slide 5, Proof 1 job card
- Labelled "Proof" but the card is drawn, not a screenshot (footnote: "Card drawn in the app's style"). A judge who opens the live app and sees a different card loses trust. Proof must be product.
- "One breath. Every task. Every rupee." sits above a 33-word, four-clause sentence nobody says in one breath. It contradicts slide 1's "one sentence".
- Sharma ji is a Rs 2,550 job here and a Rs 300 "fan regulator" job on slides 1 and 6. Same customer, different data. Small, but it is exactly what a careful reader catches.
- Fix: use a real screenshot of the job card from the app (seed a job that matches), or relabel "Illustration" and drop "Proof 1". Shorten the quote to what a person says: "Sharma ji ke yahan fan badla, 1,200, parts 700. Eight sau advance mila." Keep one task on the slide, with the profit line highlighted. Make the same job appear on slide 1, 5 and 6.

### Slide 6, Proof 2 money
- Good, but the screens are seeded data and the numbers undermine frequency: 83 jobs over about six months (Jun 2 to Nov 29) is about 3 jobs a week for a working electrician, and typical tickets are Rs 200 to 300. A skeptic will read that as "low job value, low frequency" even though it is seed data.
- Fix: either reseed to a realistic daily pace before screenshots (not for the deck only: the live demo should match), or add the label "Sample data, not a usage claim". Add the one number that matters: "Billed Rs 53,950, cost Rs 21,490, profit Rs 32,460 and Rs 3,800 still pending: this is what the worker sees without opening a notebook."

### Slide 7, Proof 3 pending money
- This is your strongest wedge slide and it is buried at position 7 behind two tours. "Know who owes you" is the thing Khatabook sells, so this is also where the competitor question arrives.
- Fix: headline "Rs 3,800 owed to you, and the bill is on WhatsApp in one tap." Add one line: "The WhatsApp bill carries the shop's name" (your growth loop; currently only on slide 12). Keep "Nothing is sent until the worker taps WhatsApp."

### Slide 8, ask in your language
- Demonstrates a feature, not value. "The answer comes as a picture and a spoken line" is untested in noise and in Hindi numerals; fine as a demo, not as a pillar.
- The screenshot shows the left phone English with Hindi example queries and the right phone Hindi UI: confusing which is "ask".
- Fix: fold into the product tour as one small panel; headline "Ask 'Kiska paisa baaki hai?' and hear the answer." Or cut, and use the page for competitors.

### Slide 9, Work passport
- Zero attested, 83 self-recorded. A self-recorded list is a diary, not proof. Slide title says "a record the worker owns", which is true, but "Prove work" on the final slide overclaims: nobody outside will trust self-recorded entries.
- The strongest trust mechanic, customer confirmation by a WhatsApp link, is in the Round 1 text (self recorded, customer-confirmed, employer attested) but is missing here.
- Privacy: "Share my work page" is a public URL carrying customer first names. No word on consent or what is shown.
- Fix: "Today every entry is self recorded. Next: the customer confirms by one tap on the WhatsApp bill, which makes the entry 'customer-confirmed'. Employer attestation after that." Replace "Prove work" on slide 14 with "Build a record you can show". Add "The shared page shows work type and date, not customer names or amounts" only if that is true; otherwise state what it does show.

### Slide 10 (shown as page 11), who it is for
- Three personas on one slide dilutes the wedge. The deck's own screens are all solo (Imran); the pilot is 70% service-centre (Meena). That is the contradiction a VC will pull on: "who do you sell to, the owner or the solo worker? Which one are you building the habit for?"
- The slide has the most important number, "About 70 lakh", as a footnote in small text and no segmentation (how many solo, how many shops, how many with smartphones).
- Fix: pick one beachhead and say it. Suggestion given your own pilot: "Beachhead: 2-person to 10-person service centres (electronics, two-wheeler, AC), owner plus technicians." Put solo workers as the second wave via the WhatsApp bill. Or the reverse, but then the pilot slide must change to match (see Slide 13). Add a three-row sizing panel (see Missing content).

### Slide 11 (page 12), dependencies
- Good structure, but four overclaims:
  - "Claude, then Groq, then Gemini" is listed as used today. State only what was exercised live. If Claude has not been run with a real key, write "configured" not "used today".
  - "A model can never save a rupee not said." "Never" is absolute. Speech-to-text can mishear "saadhe char sau" and the code will faithfully save the misheard number. Say: "Code rejects any amount the model adds that is not in the transcript. A mis-transcribed number is caught by the spoken read-back and 'hata do'."
  - "Hosting: Docker app and Postgres. Starts with one command, no secret keys" answers the hackathon rule, not the business question. Say what runs in production if you have a live link.
  - No answer on cost. The organisers asked "what if they get costly": give the number. "At about X seconds of audio and Y model calls per job, a job costs about Z paise; a worker logging 5 jobs a day costs about Rs W a month." Compute Z and W from the logs of your real runs (check current Sarvam, Groq and model prices; do not quote from memory). If the number is above the planned price, say what you would do (rules parser first, model only when ambiguous).
- Missing row: data and privacy (see Missing content).
- Lock-in: say Sarvam is swappable (Whisper fallback proves it) and no single vendor is required to save a job; that is your answer to "what if Sarvam changes pricing".

### Slide 12 (page 13), who pays and reach
- Three small cards with generic words ("trade groups and local associations") are the weakest slide. No name, no number, no first 10 customers, no price, no reason an association would forward you.
- "Idea: a small monthly fee" with no figure reads as not thought about. "Solo-worker terms and price: to be tested" is fine, but the shop price should be a hypothesis with a number.
- Fix: put a hypothesis table: "Price to test: Rs 299 to 499 per shop per month, all technicians included. Free for solo workers; they bring the WhatsApp bill to customers who become the next shops' customers. Break-even: 100 shops at Rs 399 = Rs 40,000 a month." (Use your own number; the structure matters, not the figure.) Say which channel for the first 25 centres: "We will start with centres in [your city/area]: a named locality, a named distributor or repair cluster, a named association, or the team's personal contacts." If you do not have any, say "Month 0 task: find 25 centres through X". Name the real channel, even if small.
- The viral loop is the best idea on the slide ("every WhatsApp bill carries the shop's name") but the target of that loop is a customer, not a shop owner; spell out the second-order effect or drop the claim.

### Slide 13 (page 14), launch plan
- Targets are fine and honestly labelled, but the pilot tests the Round 1 product (draft approval by managers, status calls halved), not what slides 5 to 9 demonstrate (solo money register, WhatsApp bill, passport). The deck never shows the manager approval flow or "machine history", yet it measures "managers' status calls".
- "1/2 of the baseline status calls" reads as a typographic fraction, not a result. "Half the baseline status calls by week eight".
- No week-by-week plan, no named first location, no owner, no go/no-go decision. "Tests with real technicians are still to come" is honest but it is the only mention of testing.
- Fix: a 3-row timeline: "Before the pilot (this week): 5 in-person tests with real technicians, success = completes a job by voice without help. Weeks 1 to 2: baseline status calls. Weeks 3 to 8: pilot. Decision at week 8: below 60% use on 4+ days, fix before adding centres." And adjust the three target cards so they cover the money flow too (e.g. "60% of jobs logged with a charge", "pending money chased on WhatsApp for 1 in 3 unpaid jobs").

### Slide 14, close
- "Manage work. Remember work. Prove work." is the Round 1 tagline for a platform; the deck now argues for a money register. Three promises, only one proven.
- No ask, no team, no next step.
- Fix: close on the wedge and the ask. "KaamKosh: the voice register that tells a tradesperson what they earned and who owes them. Next: 5 tests this week, a 100-technician pilot." Add team (names and roles, 1 line each), one contact, GitHub link, demo link. The deck currently never names a human being.

## Missing slides or content that would change a decision

1. Competition and alternatives (one slide, mandatory). Khatabook, OkCredit, Vyapar, Zoho Invoice, Urban Company's partner app, WhatsApp voice notes, notebooks. For each: what they do well, why a tradesperson still does not use them for jobs (typing, bookkeeping mindset, English invoices), and where KaamKosh differs (voice in, structured money out; per-job profit; passport). Mentors named "what do people do today instead" as the fifth question; the deck answers it in three icons.
2. Evidence slide: "What we know and what we do not". Left: what is built and verified (runs from one Docker command with no keys; voice loop tested with live providers; N automated tests; sample accounts). Right: what is unproven (accuracy in workshop noise, Hinglish, willingness to pay, retention). Then the plan: 5 in-person tests. This is how to present "no real users yet" honestly: say it in the first third of the deck, not in a grey footnote on slide 13. A VC trusts a team that names its biggest unknown.
3. Market sizing in rupees and a funnel, not a headcount: 70 lakh pool (source) → smartphone and income filter → reachable via service centres in the first 2 cities → price hypothesis. A bottom-up line like "If 100 shops pay Rs 400 a month, that is Rs 4.8 lakh a year; 10,000 shops, Rs 4.8 crore" is more credible than 70 lakh. Label as arithmetic, not forecast.
4. Why now (one slide or one strip): Indic speech-to-text (Sarvam, Whisper) became accurate and cheap enough for code-mixed speech; cheap fast LLMs turn a sentence into structured fields for paise; Chrome's built-in speech on Android means no app install; UPI and WhatsApp already train the user. Without this, "voice" looks like a 2017 idea.
5. Moat: honest answer is not the model. Candidates: structured per-job money data a worker owns; WhatsApp bill distribution; the Hinglish trade vocabulary ("MCB", "saadhe char sau") and corrections you collect; passport that gets more valuable over time. If you cannot name one, say "Our bet is speed of habit, not technology".
6. Data and privacy: where audio and customer names go (Sarvam, Groq, Anthropic or Google endpoints; some outside India), whether audio is stored, DPDP Act 2023 consent for customer data, who sees the passport page. Required by anyone who handles customer phone numbers.
7. Safety and trust of voice money: how a wrong amount is caught (read-back, undo, per-amount transcript check) and the measured error rate when you have it. Currently scattered across two slides.
8. Team and ask: names, roles, relevant background, what you need (pilot partners, intros to service-centre associations).
9. One real user voice, even if tiny. A single sentence from a real conversation outweighs ten stat cards. If none exists yet, get it before Monday night: ask three people you do not know and note what they said.
10. The manager flow screenshot (draft approval, Meena) with one sentence, if the pilot stays service-centre-led. Right now the Meena phone is on slide 11 and nothing explains "Waiting for your OK".

## Overclaims and risks (could cost trust or points)

| Claim | Where | Risk | Fix |
|---|---|---|---|
| "Totally hands-free", "No tap" | 4 | Hands-free needs a switch, open screen, mic permission; unmeasured in noise | "Switch on once, then speak"; state limits |
| "Proof 1" is a drawn card | 5 | Looks like fake evidence | Use real screenshot or call it illustration |
| "A model can never save a rupee not said" | 11 | Absolute; STT errors still save wrong amounts | Reword as above |
| "Claude, then Groq, then Gemini" used today | 11 | If any link not live-tested, it is a claim | Say "configured" for untested |
| "Prove work" | 14 | Self-recorded entries prove nothing to a third party | "Build a record you can show"; add customer confirmation |
| "70 lakh people" headline | 2, 10 | Includes factory workers; excludes plumbers and AC; headcount not market | Move, relabel, add funnel |
| "89 in 100 do not speak English" | 2 | 2011 data; argues for translation not voice | Replace with voice-specific evidence or drop |
| "Anyone who can talk can use it" | 3 | Untested | "We will test whether first-time users finish a job without help" |
| "Hindi and English today" vs five-language UI | 3, 8 | Inconsistent; judges open the app | State UI vs speech languages precisely |
| Seed data (83 jobs, Rs 200-300 tickets) | 6, 9 | Reads as low frequency | Label; reseed realistically |
| Pilot tests status calls but deck shows solo flow | 10, 13 | Story mismatch | Choose beachhead; align metrics |
| "Tests with real technicians are still to come" | 13 | Fine, but it is the only mention and it is last | Move up; add a dated test plan |

Disqualification risk: low. No fabricated traction, no fake logos, no invented quotes. Keep it that way. Do not add testimonials or "pilot partners" you do not have. Keep the "plan, not results" labels. Make sure the PDF stays public-safe: no phone numbers, API keys, or the Supabase pooler host (your own rule), no real customer names in screenshots.

## Top 10 prioritised changes (do in this order)

1. Add a competitor/alternatives slide (Khatabook, OkCredit, Vyapar, WhatsApp voice notes, notebook) with the exact wedge: voice in, structured per-job money out. (Largest gap for any VC.)
2. Add a "what we know / what we do not know yet" evidence slide near the front, plus a dated plan for 5 real-technician tests this week; if any test happens before Monday night, report only what happened, with one quote.
3. Rewrite the problem slide around pain in money and time, not headcount or English. Move 70 lakh to the who-and-how-many slide.
4. Pick one beachhead and make deck, demo and pilot agree (recommend: small service centres as payers with technicians as users, solo workers as wave two; or flip it and rewrite slide 13).
5. Fix the "hands-free" claim on slides 1, 4, 14 (switch on once, app open) and show the Hands-free listening state in a screenshot. This is the hackathon's judging definition, so make it exact and visible.
6. Replace the drawn job card on slide 5 with a real screenshot (or relabel as illustration), and make Sharma ji the same job everywhere.
7. Give the money numbers: price hypothesis with a rupee figure, cost per job from your logs, and a bottom-up size (shops x price), each labelled as hypothesis or arithmetic.
8. Tighten the dependencies slide: reword "never", mark untested providers as configured, add data/privacy and cost-per-job rows, state vendor swap-ability.
9. Add why-now and moat (one slide, five lines), and a team and ask on the closing slide with GitHub and demo links.
10. Use the organisers' own words as slide kickers for the four required topics: "Problem and solution", "Who it is for and how many", "What it depends on, and what if it costs more or stops", "Launch plan". Also fix small things: the "1/2" fraction, text-heavy footnotes at about 9 pt, the passport's customer-confirmation path, and the language statement.

## Proposed slide order and one-line headlines (target 13 to 14 slides)

1. Title: "Say one sentence. The job is saved. By voice, with profit and pending money." (screenshot with Hands-free on)
2. Problem: "The work takes minutes. The record, the bill and the chase never happen." (one real pain in rupees or hours; honest label)
3. Insight and today's alternatives: "Notebook, WhatsApp voice note, ledger app: none gives a hands-free job with profit and who owes you." (table)
4. Solution: "Switch Hands-free on once. Say what you did and what you charged. It is saved, read back, undoable." (the four steps, real screens)
5. Proof: the job card, real screenshot: "One sentence, one job: charge, cost, profit, pending."
6. Proof: money: "Per job and per month: billed, cost, profit or loss."
7. Proof: pending and WhatsApp: "Rs 3,800 owed. One tap sends the bill, with the shop's name on it."
8. Work passport and manager view: "Every job builds a record the worker owns; the manager approves by voice." (self-recorded today; customer-confirmed next)
9. Who it is for and how many: "Beachhead: small service centres and their technicians; pool 70 lakh, reachable first 25 centres." (funnel in rupees, hypothesis labels)
10. Why now and moat: "Indic speech, cheap models and Chrome on Android made this possible this year; our edge is the habit and the data."
11. What it depends on: "If a service costs more or stops, a job still saves; cost per job is about X paise." (table plus privacy row)
12. Evidence: "What we have built and verified; what we have not tested yet." (5-test plan, dated)
13. Business model and launch plan: "Rs X per shop per month; 100 technicians, 8 weeks, three targets and a go/no-go at week 8."
14. Team and ask: "Team Shard Spartans. We need X pilot centres and Y intros." (links to GitHub and demo)

Optional appendix: five-language UI and Ask-in-your-language screens (the current slide 8), since it is a demo flourish rather than an argument.

## Presenting "no real users yet" honestly

- Say it early, in the evidence slide, in one sentence: "No technician has used this beyond our own tests." Then show what you did instead (live-provider tests, sample accounts, a unit test count) and what you will do (5 in-person tests, success criterion "finishes a job by voice without help").
- Never present seeded data as usage. Keep the "sample data" labels; add "not a usage claim" where numbers look impressive (83 jobs, Rs 53,950).
- Targets should be framed as the questions the pilot answers, with the decision they trigger ("below 60% use, fix before adding centres" is the best line in the Round 1 text; bring it into the deck).
- If you do 3 to 5 conversations before submitting, record what they said verbatim, including the unflattering parts. A deck that shows one disconfirming finding is more credible than one that has none.
- Do not use family or friends as the test group (the masterclass advice); say who the testers are in a phrase ("two electricians from the next lane, one service-centre owner") only if true.

## Hackathon fit (organisers read the words)

- Theme: Livelihoods and small business is correct and stated on slide 1.
- Four required topics: present in substance, but not labelled in the organisers' words, and each is thin: problem and solution (no solution slide by that name), who and how many (headcount only, footnote), dependencies (strong format, missing cost and privacy), launch plan (pilot targets, no channel).
- Voice-first definition (finish the main flow by speaking without typing or tapping): the claim is in the deck, the proof is not. Show Hands-free on, wake phrase, one sentence, spoken read-back, "hata do", and state the single setup tap honestly. Also confirm in the demo video that the main flow is done without touching the screen.
- Length and size: 14 pages, 1.3 MB; there is room for 6 to 10 more text-bearing slides, well inside 30 pages and 10 MB. Prefer adding text on slides (competitors, evidence, sizing, privacy) over more screenshots, because the organisers read text, not pictures. Roughly 800 words today is light for a read-by-text review.
- Make sure every key claim has a text counterpart: the screenshots carry the proof of the profit and pending numbers but the text layer should repeat the key numbers (Rs 53,950 billed, Rs 32,460 profit, Rs 3,800 pending, 83 jobs) in a caption, since the pictures are not read.

## Design notes

- Strong: type scale, restrained palette, consistent phone frames, one accent colour, good contrast on dark and cream slides.
- Alternating dark and cream is a pleasant rhythm, but dependencies and who-pays both look like web pages, not decks; a little more structure (icons, numbers) would help.
- Footnotes (source lines, "illustrative") are about 9 to 10 pt on a 1440-pt slide: unreadable in a projected or half-screen PDF. Raise to 14 pt minimum, or promote the critical caveats (70 lakh includes factory workers) into the body line.
- Slides 12 and 13 have large empty lower thirds: use the space for the price hypothesis and the timeline.
- Phone screenshots are small; on slide 6 three phones leave each one hard to read. Use two phones or zoom to the money block with a callout.
- Slide 8 mixes an English screen and a Hindi screen with no labels; add "English" and "Hindi" captions.
- The logo and wordmark are fine; the closing slide's logo is black-on-teal while the opening is teal-on-dark: harmless, but consistent would be better.
- Consistency: "Rs" or the rupee sign is used consistently; keep "Hinglish" capitalised the same everywhere; unify "service centre" vs "service-centre".

## One-minute checklist before exporting the PDF

- No phone numbers (9000000001 etc.), keys, hosts, or real customer names in any screenshot or text.
- Re-run `pdftotext -raw` and read the whole output in order; confirm every claim is in text.
- Each slide passes the 10-second test: headline states the point as a sentence, not a topic.
- File name, page count (about 14 to 18) and size under 10 MB; open in a second viewer.
- Every number in the deck is traceable to the repo, a source line, or labelled as hypothesis.
