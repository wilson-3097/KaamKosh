# Finale Q&A prep: the 23 likely questions

Each answer is 2-3 sentences to say aloud. Questions 16-23 (Community and positioning) are new today; 16 answers real jury feedback, so take it first. **[est]** marks an estimate or assumption; say the word "estimate" when you use it. Never invent users, revenue, quotes or traction: we have none, and we say so.

## The three named questions (Round 1)

**1. Which parts did you build yourselves?**
We use services for speech to text (Sarvam), the spoken reply voice, Chrome's wake-phrase recognition, SMS codes, hosting (Cloud Run, Supabase), and a model (Gemini, then Groq) only when our rules are unsure. We built the understanding and the money logic: the rules engine that reads most sentences in about 40 ms with no AI, the money check that refuses amounts not in your words, read-back with auto-save and Undo, the three roles enforced by the server, all the arithmetic, the pooled area rates and the rules that answer Ask with no model. We also built the accuracy sets: 205 multi-turn conversations, a 127-sentence rules check and a 33-step demo check.

**2. What happens if the voice or AI service fails?**
If the model fails, Gemini falls to Groq, and if both fail the rules engine reads the sentence alone. If speech fails, typing always saves through the same pipeline. A wrong word is caught by the spoken read-back, and "nahi" or Undo fixes it.

**3. Who is your user?**
An independent electrician, mechanic or AC and appliance repairer, and the small service centre where an owner works on the floor with a few technicians. His hands are busy, he speaks Hindi or Hinglish, and today his record is a notebook or his memory. Not large chains: they already have systems.

## Problem and market

**4. How big is the market?**
About 70 lakh people work in electrical, electronic and vehicle-repair trades (ILO PLFS 2025: 52 lakh; NCAER PLFS 2022-23: 18 lakh). That is a pool, not our forecast: it includes some factory workers and misses plumbers. We start with a 100-technician pilot.

**5. How do you know the pain is real?**
The gap is visible: the work happens away from a keyboard, so parts and dues are written later or never. We have not yet measured rupees lost or done published interviews. The pilot's first step is to count uncollected money per shop.

## Competitive edge and adoption

**6. Why not Khatabook, Vyapar or OkCredit?**
They are good once the entry is typed; we are the moment before. A worker says the job as it happens, in his own words, and gets the job, profit and dues back. We have not tested against them with users yet.

**7. Why not plain WhatsApp voice notes or a notebook?**
A voice note keeps the sound, not the money: no total, no profit, no list of who owes. A notebook has no totals and needs both hands. We keep voice as the input and return structured money.

**8. What stops a big player from copying you?**
The speech API is copyable, and we do not claim it as our moat. What is harder is the trade vocabulary in the rules, the money checks and correction flow, the job-to-money history each shop builds, and the area community those jobs feed. The model is replaceable; the workflow and data are not.

**9. How will you price it?**
Hypotheses, not validated prices: ₹99 a month for a solo professional, ₹399 for a service centre with all technicians. The pilot tests willingness to pay along with usage.

**10. How will you get users (distribution)?**
The shop is the unit: one owner conversation brings several technicians. Every WhatsApp bill carries the shop's name to its customers; nothing is sent without a tap. First we want introductions to service-centre owners and trade groups.

## Technical depth

**11. How accurate is it, and how do you measure it?**
We measure on fixed sets that run in code: 205 multi-turn conversations end to end (195 passed this morning, the rest are being fixed), a 127-sentence rules check, and a 33-step scripted demo in Latin and Devanagari. These are text-level tests, not field accuracy: accuracy in a noisy workshop is not measured yet. The pilot target is 85% of saves standing with no correction **[target]**.

## Risks and challenges

**12. What is the API cost per user per month?**
About ₹35 a month for a heavy speaker, at list prices **[est]**, against a ₹99-399 plan. Most sentences need no model call, because the rules read them; model cost per sentence is not measured yet.
- Assumptions **[est]**: 130 spoken sentences a month (about 5 a working day), 10 s each, a 60-character spoken reply. Sarvam list prices read on 8 Dec.
- Speech to text: 130 x 10 s = 21.7 min x ₹0.49 a min = about ₹11.
- Spoken reply: 130 x 60 = 7,800 characters x ₹30 per 10,000 = about ₹23.
- Total about ₹34. Typed sentences cost no speech. Hosting and SMS OTP are not included. Daily caps per provider are in code.

**13. Consent and voice data: what do you keep?**
The recording goes to the speech provider to be turned into text; we keep the words, not the recording. A sentence goes to a model only when the rules need help, and keys stay on the server. Consent and retention wording is not in the product yet **[gap]**; it ships before any public rollout. Community phone numbers: see question 20.

**14. What is your biggest risk?**
Not whether a demo sentence works, but whether it stays accurate in a noisy shop and whether a technician comes back every day. The read-back and Undo limit the damage of a wrong amount. The pilot measures correction rate and repeat use, and we fix the workflow before adding centres.

**15. What do you not know yet?**
Accuracy in real workshop noise, whether the daily habit sticks, whether technicians share prices, willingness to pay, and model cost per saved job. Speech in Kannada, Bengali and Tamil is a draft; the five languages are on screen. We have no users yet: the 100-technician pilot answers these first.

## Community and positioning (new today)

**16. How is this different from Urban Company or Snabbit? It feels like them with voice.**
Urban Company owns the customer. With KaamKosh the technician owns his customers, his record and his reputation: no commission, no job selling. Think Namma Yatri versus Uber. Voice is the wedge; the community is the moat.
- Never say: "We are a marketplace", "we send him jobs", "Urban Company for small shops".

**17. Is the community data real?**
No. It is seeded sample data for one area, Andheri East, and it is labelled as sample. The pilot fills it with real reports from real jobs.
- Never say: "Our users report", "live prices", any member count beyond the 6 sample members.

**18. Cold start: an area with no one in it shows nothing?**
Right. An area rate shows only when 3 or more people reported that item in that area. So we start with one area and one trade, and every spoken job adds a data point without extra work.
- Never say: "Network effects from day one", "all of India".

**19. Why would he share his prices?**
He gives one number and gets the whole area range back. No names are shown, only the pooled range. Whether enough people share is a pilot question **[unknown]**.
- Never say: "They want to share", "they love it".

**20. Privacy and DPDP for open profiles?**
Profiles are for members only. On first open he sees one visibility notice, and a switch hides his number. Customers are never shown in the community. Full consent and retention notices ship before the pilot **[gap]**.
- Never say: "We are DPDP compliant", "it is all anonymous" (profiles have names).

**21. What stops one technician poaching another's customer?**
An offered job shows the customer's name only to the one who takes it, and only after he taps "I can take it". The job stays in the giver's book. Other shops never see his customers.
- Never say: "Poaching is impossible".

**22. How does the community make money?**
Today it is retention and the network effect: the app gets more useful as the area fills. Group buying of parts is a later idea, not built **[later]**. Revenue is still the ₹99-399 plan hypothesis.
- Never say: "Commission", "lead fees", "group buying revenue" as if it exists.

**23. What if a marketplace copies it?**
They earn from the opposite: owning the customer and taking a cut. Giving the technician his customers and his prices undercuts their own model.
- Never say: "No one can copy it".

## Never say

Customers, users, revenue, traction, "accurate in the field", "always listening", "works offline", "zero cost", "marketplace", "commission". Seeded data is "sample data", including every Community number.
