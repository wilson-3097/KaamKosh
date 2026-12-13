# Round 2: 6-minute jury round (5:00-6:30 PM, top 15)

**Changed today:** Community added to the demo and to all four criteria. Demo is now one spoken job, Insights "Do this next", See rates, Community, a spoken Ask. Cut: Iqbal, "nahi, barah sau", "kiska paisa baaki hai?". Q&A is now 2:00.

6 minutes in all, Q&A included. Jury of 7 investors and founders. **A live demo is mandatory; a recorded video does not count.** Slides support the demo. Four criteria, 25% each, scored 0-10.

Slides are named by topic, because a teammate is building the deck. Match each topic to that deck's slide before rehearsal.

## Clock, mapped to the criteria

| Time | Slide topic | Criterion scored | Who | Beat |
|---|---|---|---|---|
| 0:00-0:20 | Title / hook | 1 Problem, 2 Edge | A | Hook plus the ownership line |
| 0:20-0:50 | Problem and user, market | 1 Problem and market | A | Who, the pain (dues, parts overpaid, work undercharged), the pool, the first 100 |
| 0:50-2:20 | Live demo | 3 Technical, 1 Problem (on-screen numbers) | B operates, A narrates | 5 beats, below |
| 2:20-2:50 | What we built beyond the APIs | 3 Technical depth | B | Rules first, pooled rates rule, rules-first Ask, tenancy |
| 2:50-3:20 | Owned, not a marketplace | 2 Edge and adoption | A | Urban Company vs KaamKosh, network effect, the moat |
| 3:20-3:50 | Risks, fallbacks, unknowns | 4 Risks | B | Each risk with its fallback; sample data, cold start, phone privacy |
| 3:50-4:00 | Pilot and ask | 2 Adoption, 1 Market | A | 100-technician pilot; the ask |
| 4:00-6:00 | Q&A (2:00) | all | both | `qa-prep.md` |

**Behind the clock?** Cut the spoken Ask in the demo, then merge "owned, not a marketplace" into one line. Never cut the risks beat: it is 25%.

## Script

**0:00 Hook (A).** "An electrician on a ladder cannot type. So the bill, the parts and who owes him wait for 'tonight', and tonight does not come. KaamKosh is a job and money register he runs by voice. Urban Company owns the customer. With KaamKosh the technician owns his customers, his record and his reputation. No commission, no job selling."

**0:20 Problem and market (A).**
- User: independent electricians, mechanics, AC and appliance repairers, and small service centres with an owner on the floor. Not chains.
- Pain: parts not written down make a losing job look good; dues are forgotten; he does not know the area price, so he overpays on parts and undercharges for work. Today: a notebook (no totals), a WhatsApp voice note (just sound), or a ledger app (typing first).
- Market: "About 70 lakh people work in electrical, electronic and vehicle-repair trades (ILO PLFS 2025, NCAER PLFS 2022-23). That is a pool, not a forecast. We start with 100."
- Honest line: "We have not yet measured the rupees lost. The pilot counts it. The numbers you will see are sample data."

**0:50 Live demo (B operates, A narrates).** Imran (solo), Hindi screen, tap the mic.

**Path A, data reseeded before the round (primary).**

| Time | Say or do | Expected on screen | A says |
|---|---|---|---|
| 0:50-1:20 | Tap the mic: **"Rathi ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile."** | Read-back, 2.5 s, saved: parts 1,000, bill 3,000, paid 1,500, due 1,500, profit 2,000 | "One breath: two tasks, parts, bill, payment. Code does the sum." |
| 1:20-1:35 | Tap **Insights** | "Do this next": customers due for service 1; you paid ₹250 over on parts; regulator replacement ₹100 under the area; 2 open jobs, 2 people are free | "Not a report. Four things to do today." |
| 1:35-1:55 | Tap **See rates** on "₹250 over" | Community, Rates near you: copper wire area ₹1,500-1,750, you paid ₹1,900, ₹150 over. Regulator replacement: you ₹300, area ₹400-600 | "Sample data for one area. He overpays on parts and undercharges for work. No names, only the range. No marketplace shows a worker this." |
| 1:55-2:20 | Tap the mic: **"MCB ka bhaav kya hai?"** | "MCB 32A: ₹280-₹340 near you" | "Answered by rules from the pooled rates. No model." |

**Path B, not reseeded (Round 1 already used Rathi).** Same clock; Insights and Community beats do not change.
- Spoken job: **"Bhalla ji ke yahan geyser lagaya, parts 1500, bill 2500, 1000 mile, baaki baad mein"**: bill 2,500, paid 1,000, due 1,500, cost 1,500, so profit 1,000. The checked row is the Devanagari form (Sarvam on the Hindi screen writes Devanagari); the spoken Latin form is **[not checked]**, so rehearse it once on a throwaway name.
- Simpler: **"Arora ji ka switch board badla, 350 liye"**: bill 350, paid 350.
- "Do this next" counts may differ from the list above if Round 1 took an open job. Read what is on screen.

A new name can still prompt "Did you mean ...?" for a similar customer. Tap the new-customer choice.

**2:20 What we built beyond the APIs (B).**
- "We use Sarvam for speech to text, a voice service for the spoken reply, Chrome's recognition for the wake phrase, an SMS provider, Cloud Run and Supabase. The understanding, the money logic, the pooled rates and the checks are ours."
- Rules engine first: reads most sentences in about 40 ms with no model. A model only when it is unsure: Gemini flash-lite first, Groq as fallback, about 2 s.
- A money check refuses any amount that is not in your words. Read-back, auto-save after 2.5 s, Undo. Arithmetic by code, never by the model.
- Pooled rates: an area range shows only when 3 or more people reported that item in that area. No names.
- Ask answers price, open-job and who-has-a-part questions by rules over that data. No model.
- Tenancy: customer names never cross shops. The only exception is the technician who takes an offered job, and only after he takes it. Three roles enforced by the server: a technician never sees shop money.
- Accuracy sets (typed text, not audio): 205 multi-turn conversations end to end, a 127-sentence rules check, a 33-step demo check in Latin and Devanagari.

**2:50 Owned, not a marketplace (A).**
- Concede first: "A work log is not new. Ledger apps have one, and a marketplace partner app logs the platform's jobs. What none of them gives the worker is a community: area rates, shared work, parts."
- "Urban Company and Snabbit own the customer and take a commission. KaamKosh is Namma Yatri, not Uber: the technician keeps his customers, his record and his reputation. No commission, no job selling."
- Voice is the wedge; the community is the moat. Every spoken job is a data point; pooled, it is a local price list and a work-sharing network.
- Network effect: each new member in an area adds rates and free hands; the area gets more useful for everyone in it.
- Adoption: the shop is the unit (one owner brings several technicians). Every WhatsApp bill carries the shop's name; nothing is sent without a tap.
- A marketplace cannot copy this without giving up what it earns from: owning the customer. A job passed between two workers is a job the platform does not bill.
- He does not have to leave a marketplace. KaamKosh is for the customers that are already his.

**3:20 Risks (B).** One line each, risk then fallback:
- Speech fails or mishears: read-back, Edit, Undo; typing always saves. Community is plain taps and works without the mic.
- Model down: rules read most sentences alone; Gemini then Groq. Ask uses no model.
- Sample data: Community today is seeded sample data for one area. The pilot fills it with real reports.
- Cold start: rates need 3 or more reporters per item per area. We start with one area and one trade.
- Phone privacy: one visibility notice on first open, a hide-number switch, members only, customers never shown.
- API cost: about ₹35 a month for a heavy speaker at list prices (estimate; arithmetic in `qa-prep.md`).
- What we do not know yet: accuracy in a noisy workshop, whether the habit sticks, whether people share prices, willingness to pay. The pilot measures them.

**3:50 Pilot and ask (A).** "Next: a 100-technician pilot, 70 in 25 service centres and 30 independents, in one area first. Targets, not results: 85% of saves stand with no correction; 60% log by voice on four days of week eight. Our ask: introductions to service-centre owners and trade groups." Fill the capital ask, or say "no capital ask today".

## If something fails (the demo is mandatory, so recover live)

| Failure | Do this | Say |
|---|---|---|
| Mic or speech | Type the same sentence, Enter. Same pipeline. | "Typing is the built-in fallback." |
| Voice fails twice | Go straight to Insights and Community: taps only, no mic. Type the Ask question. | "Voice is the input; this is what the data gives back." |
| Wrong amount heard | Tap Edit before 2.5 s, or let it save and say "nahi" plus the amount | "That is why it reads back." |
| Model slow | Wait 3 s: Gemini, then Groq, then rules alone | "Rules read it even with no model." |
| Network | Backup hotspot, reload, tap once for sound | "Speech needs the network." |
| App asks "Did you mean ...?" | Tap the new-customer choice | "It asks instead of guessing." |
| Still down after 20 s | Keep going with typed input on the backup phone (already logged in). Never switch to a video. | |

## Operator checklist (before 5:00 PM)

- [ ] Ask Wilson: reseed before Round 2? We do not reseed on our own. Reseeded: path A. Not reseeded: path B.
- [ ] Two phones in Chrome, both logged in as **Imran**: main and backup. Backup on a different network (hotspot). Community shows for owners only; sample members cannot log in.
- [ ] `https://kaamkosh.cloud.run/api/health` answers (`"speech":"sarvam"`).
- [ ] Hindi screen. Tap once after every reload for sound. Microphone allowed.
- [ ] Tab bar: Home, Jobs, mic, Community, Insights. Ask is the button at the top of Insights (and in the web nav). "MCB ka bhaav kya hai?" also works from the main mic.
- [ ] Community visibility notice dismissed on both phones in rehearsal.
- [ ] **Tap the mic on stage.** No hands-free, no "Hey KaamKosh" in the hall. Corrections after the save, not "haan"/"nahi" during the read-back.
- [ ] Rehearse on the live link with throwaway names (for example Kapoor ji, Chauhan ji), never the stage names.
- [ ] Phone mirrored to the projector at a readable zoom; deck on the laptop with the demo slide showing the exact sentences.
- [ ] Teammate's deck has slides for all four criteria; risks has its own slide; "Owned, not a marketplace" slide added.
- [ ] Fill the presenter names (A, B) and the capital ask before 5:00 PM.
