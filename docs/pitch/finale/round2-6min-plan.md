# Round 2: 6-minute jury round (5:00-6:30 PM, top 15)

6 minutes in all, Q&A included. Jury of 7 investors and founders. **A live demo is mandatory; a recorded video does not count.** Slides support the demo. Four criteria, 25% each, scored 0-10.

Slides are named by topic, because a teammate is building the deck. Match each topic to that deck's slide before rehearsal.

## Clock, mapped to the criteria

| Time | Slide topic | Criterion scored | Who | Beat |
|---|---|---|---|---|
| 0:00-0:20 | Title / hook | 1 Problem | A | "Hands busy. Just say it." Opener below. |
| 0:20-0:55 | Problem and user, market | 1 Problem and market | A | Who, the pain, the pool, the first 100 |
| 0:55-2:35 | Live demo | 3 Technical (live product, voice, Hinglish) | B operates, A narrates | 4 sentences, below |
| 2:35-3:10 | What we built beyond the APIs | 3 Technical depth | B | Pipeline, rules first, accuracy sets |
| 3:10-3:45 | Why they switch, what is hard to copy | 2 Edge and adoption | A | Comparison, the bill loop, the moat |
| 3:45-4:25 | Risks, fallbacks, unknowns | 4 Risks | B | Each risk with its fallback; what we do not know |
| 4:25-4:40 | Pilot and ask | 2 Adoption, 1 Market | A | 100-technician pilot; the ask |
| 4:40-6:00 | Q&A (80 s) | all | both | `qa-prep.md` |

**Behind the clock?** Cut the Ask question in the demo, then merge "why they switch" into one line. Never cut the risks beat: it is 25%.

## Script

**0:00 Hook (A).** "An electrician on a ladder cannot type. So the bill, the parts and who owes him wait for 'tonight', and tonight does not come. KaamKosh is a job and money register he runs by voice."

**0:20 Problem and market (A).**
- User: independent electricians, mechanics, AC and appliance repairers, and small service centres with an owner on the floor. Not chains.
- Pain: parts not written down make a losing job look good; dues are forgotten, so money is not chased. Today: a notebook (no totals), a WhatsApp voice note (just sound), or a ledger app (typed, mostly English).
- Market: "About 70 lakh people work in electrical, electronic and vehicle-repair trades (ILO PLFS 2025, NCAER PLFS 2022-23). That is a pool, not a forecast. We start with 100."
- Honest line: "We have not yet measured the rupees lost. The pilot counts it."

**0:55 Live demo (B operates, A narrates).** Imran (solo), Hindi screen, tap to talk.

**Path A, data reseeded before the round (primary).** Section 6 stage lines (`docs/voice-test-sentences.md`, scripted demo check). These match the profit numbers the deck likely shows.

| Time | Say | Expected on screen | A says |
|---|---|---|---|
| 0:55-1:15 | **"Iqbal ji ke ghar ceiling fan lagaya, 700 liye"** | Read-back, 2.5 s, saved: bill 700, paid 700 | "Speak, hear it back, saved. No form." |
| 1:15-1:45 | Tap the mic: **"nahi, barah sau"** | Bill 700 becomes 1,200 | "Wrong amount? Correct it by voice." |
| 1:45-2:15 | **"Rathi ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile."** | Parts 1,000, bill 3,000, paid 1,500, due 1,500, profit 2,000 | "One breath: two tasks, parts, bill, payment. Code does the sum." |
| 2:15-2:35 | **"kiska paisa baaki hai?"** | Who owes, with Remind | "And he asks by voice who owes him." |

**Path B, not reseeded (Round 1 already used Iqbal and Rathi).** Section 7 lines (Gemini batch, fresh seed). Same clock.
- **"Arora ji ka switch board badla, 350 liye"**: bill 350, paid 350.
- **"Ansari ji ka pump theek kiya, 700 liye"**; during the read-back tap **Edit** (stops the 2.5 s clock, opens the mic) and say **"nahi nahi 900 liye, 300 parts ke the"**: bill 900, paid 900, cost 300.
- **"Bhalla ji ke yahan geyser lagaya, parts 1500, bill 2500, 1000 mile, baaki baad mein"**: bill 2,500, paid 1,000, due 1,500, cost 1,500, so profit 1,000. The checked row is the Devanagari form (Sarvam on the Hindi screen writes Devanagari); the spoken Latin form is **[not checked]**, so rehearse it once on a throwaway name.
- **"kiska paisa baaki hai?"**

A new name can still prompt "Did you mean ...?" for a similar customer. Tap the new-customer choice.

**2:35 What we built beyond the APIs (B).**
- "We use Sarvam for speech to text, a voice service for the spoken reply, Chrome's recognition for the wake phrase, an SMS provider, Cloud Run and Supabase. The understanding, the money logic and the checks are ours."
- Rules engine first: reads most sentences in about 40 ms with no model. A model only when it is unsure: Gemini flash-lite first, Groq as fallback, about 2 s.
- A money check refuses any amount that is not in your words; it asks instead of guessing.
- Read-back, auto-save after 2.5 s, Undo. Arithmetic (profit, dues, insights) by code, never by the model.
- Three roles enforced by the server: a technician never sees shop money.
- Accuracy sets: 205 multi-turn conversations end to end (195 passing this morning, being fixed), a 127-sentence rules check, a 33-step demo check in Latin and Devanagari.
- Real SMS OTP login, five screen languages, PWA on Cloud Run in Mumbai with Supabase Postgres. Lighthouse 100/100/100 on the login page.

**3:10 Why they switch, what is hard to copy (A).**
- Switch: capture while working, in his own words, and get profit and dues back. A ledger app starts after the work and needs typing.
- Adoption: the shop is the unit (one owner brings several technicians). Every WhatsApp bill carries the shop's name; nothing is sent without a tap.
- Hard to copy: not the speech API. The trade vocabulary in the rules, the money checks, the correction flow, and the job-to-money history. The model is replaceable.

**3:45 Risks (B).** One line each, risk then fallback:
- Speech fails or mishears: read-back plus "nahi" or Undo; typing always saves.
- Model down or costly: rules engine reads most sentences alone; Gemini then Groq.
- API cost: about ₹35 a month for a heavy speaker at list prices (estimate; arithmetic in `qa-prep.md`) against a ₹99-399 plan hypothesis. Daily caps per provider in code.
- Consent and voice data: we keep the words, not the recording. Consent and retention wording must ship before a public rollout.
- What we do not know yet: accuracy in a noisy workshop, whether the habit sticks, willingness to pay. The pilot measures all three.

**4:25 Pilot and ask (A).** "Next: a 100-technician pilot, 70 in 25 service centres and 30 independents. Targets, not results: 85% of saves stand with no correction; 60% log by voice on four days of week eight. Our ask: introductions to service-centre owners and trade groups." Fill the capital ask, or say "no capital ask today".

## If something fails (the demo is mandatory, so recover live)

| Failure | Do this | Say |
|---|---|---|
| Mic or speech | Type the same sentence, Enter. Same pipeline. | "Typing is the built-in fallback." |
| Wrong amount heard | "nahi" plus the amount, or Edit before 2.5 s | "That is why it reads back." |
| Model slow | Wait 3 s: Gemini, then Groq, then rules alone | "Rules read it even with no model." |
| Network | Backup hotspot, reload, tap once for sound | "Speech needs the network." |
| App asks "Did you mean ...?" | Tap the new-customer choice | "It asks instead of guessing." |
| Still down after 20 s | Keep going with typed input on the backup phone (already logged in). Never switch to a video. | |

## Operator checklist (before 5:00 PM)

- [ ] Two phones in Chrome, both logged in as **Imran**: main and backup. Backup on a different network (hotspot).
- [ ] `https://kaamkosh.cloud.run/api/health` answers (`"speech":"sarvam"`).
- [ ] Hindi screen. Tap once after every reload for sound. Microphone allowed.
- [ ] Tap to talk on stage. Hands-free ("Hey KaamKosh") only if the hall is quiet; say it once, never type it.
- [ ] Ask Wilson: reseed before Round 2? We do not reseed on our own. Reseeded: path A. Not reseeded: path B.
- [ ] Confirm today's parser changes (uncommitted at 10:50 AM) are deployed to the live link, or that the sentences above still pass on what is live. Rehearse on the live link with throwaway names (for example Kapoor ji, Chauhan ji), never the stage names.
- [ ] Phone mirrored to the projector at a readable zoom; deck on the laptop with the demo slide showing the exact sentences.
- [ ] Teammate's deck has slides for all four criteria; risks has its own slide.
- [ ] Fill the presenter names (A, B) and the capital ask before 5:00 PM.
