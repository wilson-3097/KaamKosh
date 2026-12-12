# KaamKosh product spec: Round 2 build

Nov 27, 2026 · @Wilson Patro

## 1. Summary

KaamKosh Round 2 is one backend and one installable web app, with two kinds of account that share one voice loop. A person says one sentence. The app files it under the right job, saves it at once and says one line back. An independent electrician gets a spoken job history for every customer. A vehicle service centre gets spoken job cards that anyone in the shop can add to and ask about, with a manager who watches counts and gives one OK per finished job. A React Native app is planned on the same backend, and the team decides on it once the web app works.

| Workflow | Individuals (electrician) | Teams (vehicle service centre) | Tier |
| --- | --- | --- | --- |
| 1. Sign-up and sign-in | Log in with a mobile number and a mock OTP. Sign-up: name, mobile number, a pretend OTP | The same, for the manager and each technician. A team is joined with a code | Login for the sample users is P0. Live refresh across phones is P1.4. Sign-up is P1.9 |
| 2. Job management | Say a finished job. Ask what was done for a customer before | Say an update from any screen. Ask what was done on a vehicle before. Open a job card by voice | P0. Opening a job card is P1.1. Correction is P1.2 |
| 3. Approvals | Not applicable | Nothing waits. The manager gives one OK per finished job and answers cost requests | P1.3 and P1.6 |
| 4. Analytics, Hisaab, chat and Work Passport | Hisaab: six insights on money and work. A chat that answers any question about his own work and money. Money pending. "Mera kaam", the worker's own finished jobs | Four counts by tile and by voice, today's line, money pending. Hisaab and the chat for the manager. "Mera kaam" for each technician | P1.3, P1.5, P1.8, P1.10 (Hisaab) and P1.11 (chat) |

Ten decisions shape everything else. Wilson settled them on 27 Nov, and section 14 records each with what it replaces.

1. **Saved at once, with Undo.** One sentence in, one line back, saved. There is no confirm card. The app asks only when several jobs fit, nothing fits, or a duplicate would be made.
2. **Voice first, typing second.** Logging work, asking history and asking counts are spoken. A text box takes the same sentence. Touch is kept for Undo, for picking one of several, and for digits.
3. **The manager watches, and nothing waits.** Completion never waits. The manager gives one OK per finished job. A cost request never blocks work.
4. **One job shape.** Customer and vehicle are optional. On a solo account every work sentence saves a finished job.
5. **Anyone in the shop speaks from any screen.** The app finds the job from the words. Assignment is information, not a lock.
6. **A full app, with no demo mode.** Everyone logs in with a mobile number and a mock OTP, and all users share one database. With no key the same app runs: the mic is hidden, and a rules parser reads typed sentences like the sample lines.
7. **Fast rules, one model call, the device's own voice.** Sarvam transcribes. Fast rules answer a few whole-sentence commands. One model call returns the intent and the fields, and the rules parser is its fallback and checks every amount. Replies come from templates.
8. **Hindi, English and their mix.** The app writes its own Hindi in Devanagari. The screen shows one language at a time, Hindi or English, picked with a switch; every reply exists in both.
9. **One backend for every app.** The backend is an API with no UI code in it. The installable web app uses it now, and a React Native app would use the same calls. There are never two backends.
10. **A small P0, gated on Saturday night.** P0 is one sentence in, saved, one line back, for Imran and for Raju. Everything else is P1 in a fixed order.

The two sample accounts match the two halves of our Round 1 number: about 52 lakh people in electrical and electronic trades, and at least 18 lakh vehicle mechanics.

This document says **what** KaamKosh does and why. `kaamkosh-system-design.md` says how to build it; Wilson worked it out on 27 Nov with a five-reviewer check. Where the two seem to differ, this document decides what the product does and the design decides how it is built. This document replaces the first draft of the spec (Biswa's, 27 Nov) and keeps its layout. `kaamkosh-comparison.md` lists every difference between that draft and the design, and how three AI reviewers (reading as a contest judge, a delivery lead and a user's advocate) ruled on each. The version before this layout is kept as `kaamkosh-specs-v1.md`. Nothing has been built or run yet.

## 2. What winning requires

Ten rules and six pieces of advice decide how the product behaves. Rules are hard limits, as published. Advice comes from the organisers' suggested steps and the masterclass.

| Kind | What the organisers ask | What the product does |
| --- | --- | --- |
| Rule | A public GitHub repo whose `docker compose up` shows the main screen with no secret keys The full app (section 12). It opens on the login screen; the README gives the sample users' numbers and OTPs. CI starts a fresh clone on every push. The web app is what this rule tests, so the React Native app comes after the gate |
| Rule | A feature that needs a key may show "key not set" | Nothing says "key not set": with no speech key the mic is simply hidden and typing works. The README explains it |
| Rule | Voice-first: the main task in the product is done by speaking | Logging work, asking history and asking counts are spoken, from any screen. Typing the same sentence is the fallback, and touch is kept for what a tap does better |
| Rule | One core flow that works from start to finish is enough | P0 is one flow: a sentence in, saved, one line back, for Imran and for Raju. Nothing else may delay it |
| Rule | Our own code, written during the hackathon, about 300 lines or more | All of it is new |
| Rule | A YouTube demo of at most 3 minutes | Section 13 fixes one path. Published as Public |
| Rule | A pitch deck PDF, read as text, on four topics | Section 13 lists what the deck says on each |
| Rule | An optional live link (a small bonus if it works) | One HTTPS address, with the keys on its server |
| Rule | One submission, final | Submit by 6 pm on Monday. One named person presses Submit |
| Rule | Everything stays up until results | An uptime check, spending caps, and the sample data reloaded once, just before submitting, never during judging |
| Advice | Build with a coding tool and Wispr Flow | One honest line in the README and deck on how each was used, only if it was |
| Advice | Test with a few real users, without helping | Sunday midday: the technician test, filmed, with whatever works. The acceptance checks in sections 6 to 9 are written as tasks a tester can try |
| Advice | Explain the microphone permission. An unexplained one broke the masterclass demo | The app says why it needs the mic before the browser asks. With no mic, the text box is already there |
| Advice | Watch recording limits. A length cap also broke that demo | Recording stops on a tap, with a hard stop at 25 seconds and a visible countdown |
| Advice | Spoken output for feedback, text for what is faster to read | One spoken line per reply. Lists, history and counts are shown |
| Advice | Cut most features | Section 13 names what is cut, and in what order |

No scoring rubric was published (checked 27 Nov). If one arrives by email or on Discord, check this table against it before anything else. Round 1 carries over: the dashboard says the Round 1 score out of 100 is scaled to 10 points, and the page's code words that as 10% of the final Round 2 score. The deadline is **Mon 30 Nov 2026, 11:59 pm IST**.

## 3. Users and roles

Three people use the app, and their names carry over from Round 1. Imran works alone as an electrician. Meena runs Meena Service Centre, a vehicle service centre, and Raju is one of its three technicians, with Salim and Deepak.

| Person | Account and role | Where they use it | What we assume they need |
| --- | --- | --- | --- |
| Imran | Solo account. Independent electrician, a business of one | On a phone at customers' homes and shops, between jobs | Say what was done; it is saved as a finished job under the customer. Ask what was done before at a customer's place |
| Raju | Team account, technician role | On a phone at the vehicle, hands greasy, workshop noise | Add updates to job cards from any screen. Ask a vehicle's history. Build a work record of their own |
| Meena | Team account, manager role. Owner of the service centre | On a phone on the shop floor, or at the desk | See counts and today's work. Give one OK per finished job (P1) |

The sample users speak Hindi mixed with English. The needs are our assumptions until Sunday's test with real technicians.

| Action | Solo | Technician | Manager |
| --- | --- | --- | --- |
| Add an update to any job in the shop | Yes | Yes | Yes |
| Ask history | Yes | Yes | Yes |
| Undo their own last change | Yes | Yes | Yes |
| Open a new job by voice (P1) | Every sentence is one | Yes | Yes |
| Correct an update (P1) | Their own | Their own | Any |
| Give the OK (P1) | Not needed | No | Yes |
| Change a job after the OK | Not applicable | No, except to note a payment | Yes |
| Answer a cost request (P1) | Not applicable | No | Yes |

Data never crosses shops, as in Round 1. Assignment is information, not a lock: anyone in the shop can add to any job.

## 4. Product principles

Twelve rules govern every screen and every reply. They do not bend.

1. **One sentence in, one line back, saved.** No forms, and no job to open first. A sentence is saved at once. The reply names the job and what was saved.
2. **Ask only in doubt.** The app asks only when several jobs fit, nothing fits, or a duplicate would be made.
3. **Undo is always there.** The Undo button, "hata do" or "nahi" removes the speaker's last change. Trust comes from the reply and from Undo, not from a confirm step.
4. **Money is never guessed.** An amount is never dropped or guessed silently. An estimate never adds to a job's total. Nor does a payment said after the price.
5. **The speaker's words are kept.** They are stored as said, never translated. The full transcript is always kept.
6. **Nothing is erased.** A removed update and a corrected value stay visible on the job page, with who and when. A removed job is kept in the database and leaves the lists.
7. **Completion never waits for the manager.** Nor does any other update.
8. **Little to read.** Big numbers, spoken replies, one or two words per label. Status by colour and by word.
9. **Never a dead end.** A blocked mic, an unclear sentence, a lost network or a missing key each shows its reason and the next step. Typing is always one tap away, and with no mic the text box shows.
10. **Rules live in the backend, not in an app.** Every rule, every saved record and the wording of every reply come from the one API. An app records, shows and speaks. The one exception is the two lines an app must show when it cannot reach the API or has no microphone: they are kept once in `shared/`, and the API uses the same copy.
11. **Private by default.** No real customer details or phone numbers on the public link, Sunday's tests included. Keys live only on the live link's server. Data never crosses shops.
12. **Claim only what was tested.** Languages, speed and accuracy are claimed only from our own tests.

## 5. Voice: where it is used and how it works

Voice carries the main task: saying what was done, what was found and what is needed, and asking what happened before. A sentence is transcribed by Sarvam, understood by fast rules or one model call, saved at once, and answered in one line.

### Where voice is used, and where it is not

Voice is used where one sentence replaces several fields, where hands or eyes are busy, or where asking is faster than searching. Typing the same sentence is always the fallback.

| Action | How it is done | Why |
| --- | --- | --- |
| Log work, ask history, ask counts | Speak. Typing a sentence is the fallback | One sentence fills several fields, with hands still dirty |
| Undo | Say "hata do" or "nahi", or tap the Undo button | Whichever is nearer |
| Pick one of several matches | Tap. P1: say the name or "pehla" | A tap is surer than a second sentence |
| Open a job card (P1.1) | Speak one sentence | Faster than five fields with the customer waiting |
| Correct a value (P1.2) | Say the new value | Only the wrong field changes |
| Fix a misheard name (P1.2) | Tap the field and type | Typing wins when a name keeps being misheard |
| The manager's OK (P1.3) | Say "sab theek hai", or tap | Both are one step |
| Answer a cost request (P1.6) | Tap OK, or "Nahi" with one of three reasons | A tap is faster and surer than a sentence |
| Mark a payment received | One sentence, from P0. P1.5 adds one tap, and payments on old jobs | Both are one step |
| Log in, sign up | Touch. Digits are typed | A misheard digit costs more than typing it |
| Move around the app | Tap | A thumb is faster than a command |

The mic and the Type button (Likhein) are on the Jobs screen and on every job page. A sentence may be said from either: the app finds the job from the words (section 7.2).

### The loop

```mermaid
flowchart LR
  A[Tap the mic] --> B[Say one sentence]
  B --> C[Tap to stop]
  C --> D[Filed under the right job and saved]
  D --> E[One line back, spoken and shown]
  E -.->|only if wrong| F[Undo, or say hata do]
```

Nothing sits between speaking and saving. The main path has five steps.

1. **Tap.** The speaker taps the mic. It is tap to start and tap to stop, never press and hold.
2. **Speak.** One sentence, in Hindi, English or a mix. The screen shows that the app is listening and how much time is left.
3. **Stop.** A tap anywhere stops the recording. It stops by itself at 25 seconds.
4. **Saved.** The sentence is filed under the right job and saved.
5. **Hear.** One line comes back, spoken, in the language picked. A sheet shows the reply line, what was saved, and Undo.

**That is two taps per sentence.** Wilson asked for no buttons. Phone test T10 decides whether the taps can go: a home-screen shortcut that opens listening, and stopping on silence. Until it passes, the taps stay.

**The voice is P0.** The app speaks each reply on a phone-width screen and is silent on a wide one. Any tap stops it. A switch for the voice comes in P1.

### Hands-free mode

Hands-free mode is P1 item 7. Each of the four no-tap parts below ships only if its phone test passes, so none of them is promised.

- **Start with no tap.** The installed shortcut opens the app already listening (T10).
- **Stop with no tap.** Recording stops by itself after a pause (T10). It stays off until T10 passes, because a cut at a pause would save half a sentence.
- **Cancel with no tap.** "Nahi" heard in the 5 seconds of the read-back removes the save (T9). Sound from that window counts only as an undo or a correction.
- **Answer with no tap.** A question is answered by voice, and the mic reopens by itself (T9).
- **Never in the background.** The mic opens only after a tap, the shortcut, or that window. The screen always shows when it is listening.

**Acceptance checks**

- [ ] **W14, P1.7.** Only what passes T9 and T10: the shortcut opens listening, "nahi" is heard after a reply, a question is answered by voice, recording stops on silence.

### What a follow-up does

What is said next is checked in this order. The order matters because a correction also starts with "nahi".

| Order | What is said | What happens | The app says |
| --- | --- | --- | --- |
| 1 | A new value, such as "nahi, amount barah sau hai" (P1.2) | Only that field changes, on the speaker's own newest update of that job. The old value stays visible | "Sharma ji, Swift: amount 1500 se 1200 kar diya." |
| 2 | "Hata do", or a tap on Undo | The speaker's last change is removed, once, at any time | "Sharma ji: update hata diya." |
| 3 | "Nahi" alone | The same, when the last change is under 30 seconds old. Otherwise nothing changes | When too old: "Samajh nahi aaya, dobara boliye." |
| 4 | Anything else | It is a new sentence | Its own reply |

Undo is refused once someone else has added to or changed the job ("… ke job mein baad mein badlav hua hai, naya update boliye."), or once the manager has given the OK. With nothing to remove the app says "Hatane ko kuch nahi hai."

### When the app asks

There is no confirm card and there are no tags. The reply itself says what was understood. The app stops short of saving only in these cases.

| Situation | P0: nothing is saved, and the reply says why | P1.1: a question, answered by a tap |
| --- | --- | --- |
| Several jobs fit | The matches are listed. "{n} job mile. Job khol kar boliye." | "Kaun sa job?", with up to three choices |
| A name with no active job, in a shop | "Is naam ka khula job nahi mila." | "Naya job banaoon?" |
| Nothing named, in a shop, away from a job page | "Kaun sa job? Job khol kar boliye, ya naam boliye." | Saved on the job the speaker touched in the last 2 minutes. If there is none: "Kaun sa job?", offering the three most recently active jobs |
| A new job for a vehicle whose job is still open | Not in P0: new job by voice is P1 | "… ka job pehle se khula hai. Usi mein jodoon?" |

An unclear amount is different: the rest is saved, and the reply says out loud what happened to the amount. If the amount cannot be checked against the words it is left out: "Amount samajh nahi aaya, dobara boliye." If two amounts were heard the first is kept: "Do amount sune, {first} rakha." On a solo account nothing has to fit: a new name creates the customer, and a sentence that names nobody is saved as a finished job with no customer.

### How a sentence is processed

This is the product view. The design's section 3 is the full version and decides.

| Step | What happens | Detail |
| --- | --- | --- |
| 1. Record | The app records until the speaker taps stop, or for 25 seconds at most | Small mono audio. The upload starts at the stop tap |
| 2. Transcribe | Sarvam returns the words. The shop's customer names, member names and vehicle models go with the request as key terms | Model saaras:v4, a Hindi hint, up to 50 key terms; `codemix` mode (Hindi words in Devanagari) or `translit` (all Latin letters), picked by phone test T1. Checked against Sarvam's documentation on 27 Nov (`docs/architecture/infra-setup.md`); unconfirmed until phone tests T1 and T4 pass |
| 3. Fast rules | A whole-sentence command needs no model: "hata do", "nahi", a history question on a job page. In P1 also the counts and "sab theek hai" | No model call |
| 4. Understand | One model call returns the intent, the fields and which job. With no key, or when the model fails, the rules parser does it | The model sits behind one adapter and is picked by a 20-sentence test (T5). Groq's `openai/gpt-oss-20b` is the default; T5 also tries `openai/gpt-oss-120b` and Sarvam's `sarvam-105b-conversations` |
| 5. Check | Code checks the result: the job it chose is named in the words said, the amount equals a number in the words said, each text field is made of words that were said | A failed check never saves a guess |
| 6. Find the job | The open job page, a job number, plate digits, or a name that fits one active job | Section 7.2 |
| 7. Save and reply | The change is saved, and the reply is built from a fixed template. The model never words a reply | The same request sent twice saves once |
| 8. Speak | The device's own Hindi voice reads the line. The text is always on screen | No extra call and no audio download |

**What the AI may do.** It only reads: a sentence into the fixed shape of a job update, or a question into a fixed query. It never writes to the database, never writes a query and never words a reply. Code checks its output against fixed lists and the words said before anything is saved; the shop and user come from the login, never from the AI; the database refuses any value outside its fixed lists; and every save can be undone. The chat only reads. Details: system design 4.6.

The first draft's source is Sarvam's [speech-to-text](https://docs.sarvam.ai/api/getting-started/models/saaras.md) documentation. The link was not reopened for this version.

### Languages

Two languages in this round, not the first draft's five. As in the first draft, any other comes only after a native speaker's test.

| Language | Recognised by | Spoken replies | Round 2 |
| --- | --- | --- | --- |
| Hindi, and Hindi mixed with English | Sarvam and the model, with keys. The rules parser, for the sample lines and close variants | The device's Hindi voice | P0 |
| English | Sarvam and the model, with keys. Not the rules parser: with no key a sentence in plain English is not understood | In English when EN is picked | With keys only, and claimed only once tested |
| Gujarati, Kannada, Bihari and others | Not in this round | None | Later, each after a native speaker's test |

- **Mixed speech is normal.** "Naya MCB lagaya" and "MCB change kiya" are both fine.
- **The app writes its own Hindi in Devanagari.** Labels and replies, with English words such as job, brake pad and complete in Latin letters. So the no-key parser reads two scripts. If the Devanagari sample lines are not passing the parser's tests by Saturday midday, the README gives them in Latin letters, and only the replies stay in Devanagari.
- **Names are kept in Latin letters,** with the spoken form beside them, so one customer is one record.
- **What stays in the speaker's words.** The finding, the work done and the need, as the speech service returned them or as typed.
- **Both languages behind every reply, one on screen.** The API returns each reply in Hindi and English, from templates, not from the model. The app shows the one the user picked with the हिं · EN switch, never both.
- **Who has read the Hindi.** The Devanagari lines and word lists (the design's two appendices) were written and proofread by language models only. One Hindi reader must read them.

This spec writes Hindi lines in Latin letters so the whole team can read them. The design's Appendix A has the Devanagari.

### With keys and without

|  | Keys set | No key |
| --- | --- | --- |
| Where it runs | The live link, the video, and any clone with keys | The Docker build the organisers start |
| Input | A recording sent to Sarvam. The text box still works | The text box |
| Understood by | Fast rules, then the model, with the rules parser behind it | Fast rules, then the rules parser |
| Saving | At once | The same |
| The mic | Shown wherever the browser can record | Hidden, unless the browser's own speech recognition passes test T7 |
| What the user is told | Nothing | Nothing |

Section 12 covers the build with no key.

### When it goes wrong

| Situation | What the user sees and hears | Next step |
| --- | --- | --- |
| The mic has never been allowed | A short screen saying why KaamKosh needs the mic, shown before the browser's own prompt | Allow, then listening starts |
| No microphone here: blocked, missing, or the page was opened by IP address over plain HTTP | "Mic yahan nahi chalega, likhiye." | The text box |
| Nothing was heard | "Awaaz nahi aayi, phone munh ke paas laakar boliye." | Speak again |
| Not understood | "Samajh nahi aaya, dobara boliye." Nothing is saved | Speak again, or type |
| The speech call failed, or there is no network | "Network nahi hai." The screen stays as it is | Retry sends the same recording again. The text box |
| The model failed or was slow | Nothing different: the rules parser answers | None needed |
| A provider's quota or the user's daily cap ran out | The mic is hidden until the next day | Typing still saves |
| The feature is not built yet | "Ye abhi nahi aata." | None |
| A question the app cannot answer | "Iska jawab abhi nahi hai." | None |
| A name or a number was saved wrong | The reply sheet shows what was saved | Undo. In P1.2, say the right value, or tap the field and type |

### Targets to design and test against

These are targets, not measurements. Time runs from the tap that stops the recording to the reply on screen.

- The screen reacts to every tap within 0.1 seconds. A save shows a large tick.
- A reply about 2 seconds after the stop tap: about 1.3 seconds when a fast rule answers, and 2 to 2.5 seconds for an update or a named history question.
- Worst case: the speech call is given up after 6 seconds, with "Network nahi hai". The model call is given up after 4 seconds, and then the rules parser answers.
- Phone test T6 passes at a median within 3 seconds on mobile data.
- Phone test T8 passes when 8 of 10 sentences said beside a running engine are saved to the right job with the right amount.

## 6. Workflow 1: Sign-up and sign-in

KaamKosh is a full app with no demo mode. Everyone logs in with a mobile number and an OTP. The sample people are real accounts in the database, and a demo shows them by logging in as each in turn. Judges get their own logins and their own copy of the sample data (below).

### Logging in

1. **Mobile number.** Ten digits, typed.
2. **OTP.** No SMS is sent in this round. Each sample user has a fixed mock OTP. The login screen never shows it. The team and judge logins are kept privately and are not published.
3. **Home.** Imran lands on his Jobs screen. Raju, Salim, Deepak and Meena land on Meena Service Centre's job cards.

| User | Mobile number | Mock OTP | Account |
| --- | --- | --- | --- |
| Imran | (seeded) | (private) | Solo electrician |
| Meena | (seeded) | (private) | Manager, Meena Service Centre |
| Raju | (seeded) | (private) | Technician, Meena Service Centre |
| Salim | (seeded) | (private) | Technician, Meena Service Centre |
| Deepak | (seeded) | (private) | Technician, Meena Service Centre |

The numbers and OTPs are a proposal; Wilson may change them. They are not real numbers.

### Judges' logins

Each judge gets a kit: three logins on their own copy of the sample data. Judges never see each other's saves, and the team's data stays clean for the video. The people, jobs and sample lines are the same as above; only the numbers and OTPs differ.

| Kit | Imran, solo | Raju, technician | Meena, manager |
| --- | --- | --- | --- |
| Judge 1 | (private) | (private) | (private) |
| Judge 2 | (private) | (private) | (private) |
| Judge 3 | (private) | (private) | (private) |
| Judge 4 | (private) | (private) | (private) |

- Salim and Deepak are in each kit's service centre, with no login there.
- Meena's login shows the job cards, like Raju's, until the manager home (P1.3) is in.
- The kits are listed in the deck and the submission notes, not the README. The numbers are in the public seed code, so this keeps them to judges in practice, not by security.
- These numbers and OTPs are a proposal too.

- A wrong OTP is refused. After 5 wrong tries in a minute for one number from one device, that device is asked to wait a minute. Other devices trying the same number are not blocked.
- The app keeps the login until Logout. Logout and the हिं · EN switch sit in a small account menu.
- A second phone simply logs in as another user. Because everyone shares one database, an update made on one phone shows on the other.
- There is no user switch inside the app. To show Raju after Imran, log out and log in as Raju.

### Shared data

> Update 12 Dec 2026: the sample data is now the team's world only. Judge-kit logins are not seeded (no data, no account); only the test suite builds kit copies. Read the judge-kit text below as history.

- There is one database. It holds five copies of the sample data: the team's, and one per judge kit. Within a copy, everyone logged in as Imran sees the same jobs, as in a real app.
- The sample data is written once, when the database is empty. Nothing in the app resets it. The team reloads it once, just before submitting, with one command run inside the container: never from the app, and never during judging.
- Dates are counted from that day, so "due tomorrow" and the late jobs age a little during judging. The deck and the README promise no exact counts on the live link.
- Two people on one login see each other's saves, as in a real shop. Judges each have their own kit, so they never do.

### Teams and roles

- The person who starts a team is its manager. Whoever joins it with the team code is a technician (P1.9).
- **No real details.** Testers use made-up customer names and no phone numbers.

### Sign-up (P1 item 9)

Four short steps by touch, built last and cut first: name and mobile number, with the note to use any ten digits; a pretend OTP shown on the same screen and labelled as pretend; alone or team, where a teammate types the team code; then an empty Jobs screen. The pretend OTP means anyone who types a number gets into that account, so a team is joined with a code and never by a mobile number.

### Why the OTP is mocked

Sending real SMS needs a provider and a registration that takes days (the first draft's finding, from [Exotel's DLT guide](https://developer.exotel.com/docs/sms-support/dlt-registration), not rechecked).

### Acceptance checks

- [ ] **W0, P0.** After `docker compose up` with no keys, the address shows the login screen. Imran's number and OTP open his Jobs screen. A wrong OTP is refused.
- [ ] Each of the five sample users can log in with their number and OTP, and lands on their own screen.
- [ ] Each judge kit's three logins land on that kit's own copy of the sample data. A save in one kit shows in no other kit and not in the team's data.
- [ ] Logout returns to the login screen, and the app keeps the login across a reload until then.
- [ ] A save made as Raju on one phone shows for Salim on another (P1.4: within 5 seconds with no reload).
- [ ] **W16, P1.9.** Name, number, alone or team; a pretend OTP shown on screen; a team is joined with its code. The form says to use any ten digits, not a real number.

### Tier

Login for the five sample users and the four judge kits, Logout and the sample data are P0. Live refresh across phones is P1 item 4. Sign-up is P1 item 9. Real OTP by SMS is later.

## 7. Workflow 2: Job management

There is one job shape. A job belongs to a shop, its customer and vehicle are both optional, and it collects updates. On a solo account every work sentence saves a finished job. In a team shop a sentence is filed under the right open job card.

### 7.1 Individuals: a finished job for every visit

Imran taps the mic after a job and says what was done, for whom and for how much. It is saved as a finished job under the customer, and the customer's history is one question away.

| Field | Example | Rule |
| --- | --- | --- |
| Customer | Sharma ji, Sector 12 | Matched to a saved customer by name, and by place when one is said. A new name creates the customer. Optional |
| Finding | MCB baar baar trip ho raha tha | Optional. Kept in the speaker's words |
| Work done | Naya MCB lagaya | Kept in the speaker's words |
| Amount | ₹450 | Checked against the number words said. Charged, unless the sentence says estimate or total. A parts cost, as in "MCB 180 ka aaya", is saved beside it (P1.10) |
| Payment | Received | Received when the money was taken, as in "liye" or "mile". Pending when it is owed, as in "baaki" or "udhaar". Otherwise not set |
| Status | Completed | Completed, unless the sentence says otherwise |

| They say | What is saved | The app says |
| --- | --- | --- |
| "Sharma ji ke yahan pehle kya kiya tha?" | Nothing. The two earlier jobs for Sharma ji are listed, newest first | "2 baar gaye the, pichhli baar pankhe ka regulator badla." |
| "Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye." | A finished job under Sharma ji: the finding, the work, ₹450, received | "Sharma ji: naya MCB lagaya, 450 rupaye mile. Save ho gaya." |
| "Hata do." | That job is removed, and the history count is back to 2 | "Sharma ji: update hata diya." |

All three are sample lines (section 12).

**Screens**

- **Jobs.** Finished jobs by day, one card per day: customer, a few words of work, amount, and the payment mark (Mile or Baaki, a word with an icon). The bottom bar: a hint line, the Type button and the mic; the text box alone when there is no speech path.
- **Job page.** Opened from a row: the customer, the date, the sentence as said, the amount and the payment mark. No number, vehicle or assignee. A sentence said here with no name is saved as a new job for this customer.
- **Reply sheet.** Slides up over the current screen: a badge (a tick for a save), a short title, the reply line, what was saved (customer, work, amount, and the payment or status mark), then Undo and OK. The line is also spoken on a phone; a wide screen is silent.

**Rules**

- A work sentence always saves a new finished job, from any screen. On a job page with no customer named, the open job supplies only the customer.
- A sentence that names a new customer creates the customer. One that names nobody is saved with no customer.
- Two customers with one name are told apart by place. This is a known limit.
- Undo removes the job together with its update.
- In P1.5 a payment said with no work goes to that customer's newest job with payment pending.

**Acceptance checks**

- [ ] **W1, P0.** Imran's work line saves a finished job under Sharma ji with the finding, the work, ₹450 and "received". The reply names the customer and the amount.
- [ ] Imran's history question, asked on fresh sample data, counts the two earlier jobs and gives the last work. Asked after the work line, it counts 3.
- [ ] "Hata do" after the work line removes that job, and the history count is back to 2.
- [ ] With no key these pass by typing. With keys they pass by voice on a phone on the live link.
- [ ] The saved job survives a reload.
- [ ] On Sunday a tester logs one job of their own without help.

**Tier.** Logging a finished job, the history question, Undo and the reply sheet are P0. Correction is P1 item 2. Money pending and marking a payment received are P1 item 5. "Mera kaam" is P1 item 8.

### 7.2 Teams: a job card for every vehicle visit

Raju says an update at the vehicle, from any screen, and the app files it under the right job card. The card keeps every update in order with who said it, so whoever takes over can ask what was found.

**Adding an update (anyone in the shop)**

| Field | Example | Rule |
| --- | --- | --- |
| Finding | Aage ke brake pad ghis gaye hain | What was found |
| Work done | Naye brake pad laga diye | What was done |
| Need | Naye lagane padenge | A part or extra work that is needed. It never blocks. In P1.6 a need with an estimate also shows to the manager as a cost request |
| Amount | ₹1,500 | Charged, estimate or total. An estimate, as in "ka kharcha", is shown and never added to the total. A parts cost, as in "battery 3200 ki aayi", is saved beside it (P1.10) |
| Payment | Received | As said. An amount said with a payment word and with no finding, work or need is a payment note: it sets the payment and never adds to the total |
| Status | Completed | As said: in progress, waiting for parts or completed. A first update that says none makes the job In progress. "Gaadi de di" means completed |

An update needs at least one of these.

**Finding the job**

Nobody has to open a job first. The app looks for the job in this order.

| The speaker | Example | Result |
| --- | --- | --- |
| Names nothing, on a job page | "Naye brake pad laga diye", said on job 141's page | That job |
| Says a job number | "Job 139, chain set order kar diya" | That job, whatever its age |
| Says the last four digits of a plate | "1234 wali Swift" | The active job of that vehicle |
| Names a customer or a vehicle that fits one active job | "Sharma ji ki Swift" | That job |
| Says a name that fits several | "Sharma ji ki gaadi" fits jobs 140 and 141 | The matches are listed, and nothing is saved |
| Says a name with no active job, or names nothing away from a job page | Any | Nothing is saved, and the reply says so. P1.1 turns these into questions answered by a tap. An update that names nothing first tries the 2-minute rule below |

A job is active while it is not completed, or was completed in the last 48 hours, so "1500 liye" said after "complete" still lands on it. A spoken name beats the open page, unless it names the open page's own customer or vehicle.

**Opening a job card (P1 item 1)**

| Field | Example | Rule |
| --- | --- | --- |
| Customer | Verma ji | Matched to a saved customer, or created |
| Vehicle | Activa | Matched by customer and model, or by the last four digits of the plate |
| Complaint | Self start nahi ho raha | As said |
| Assigned to | Raju | "Raju ko do". Matched to a member of the shop |
| Due | Tomorrow | "Kal tak deni hai" |

On save the card gets the next number and the status New. It gets a Repeat flag when the vehicle's earlier jobs are all completed. A second "naya job" for a vehicle with an open job asks before making a duplicate. With P1 item 1 an update that fits no job asks "Naya job banaoon?", and an update that names nothing goes to the job the speaker touched in the last 2 minutes.

**Spoken examples**

| Who and where | They say | What is saved | The app says |
| --- | --- | --- | --- |
| Raju, any screen | "Sharma ji ki Swift mein pehle kya hua tha?" | Nothing. The Swift's earlier visits are listed | "2 baar aayi thi, pichhli baar clutch plate badli." |
| Raju, any screen | "Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai." | On job 141: the finding, the need, and an estimate of ₹1,500. The job moves to In progress | "Sharma ji, Swift: aage ke brake pad ghis gaye hain, naye lagane padenge, kharcha 1500 rupaye. Save ho gaya." |
| Salim, any screen | "Sharma ji ki Swift mein pehle kya hua tha?" | Nothing | "Raju ne bataya: aage ke brake pad ghis gaye hain, naye lagane padenge. Status: kaam chalu. Pehle 2 baar aayi thi." |
| Raju, any screen | "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di." | On job 141: the work, ₹1,500 charged, Completed. The total is ₹1,500 | "Sharma ji, Swift: naye brake pad laga diye, 1500 rupaye, complete. Save ho gaya." |
| Raju, on job 141's page | "1500 rupaye liye." | A payment note: received. The total stays ₹1,500 | "Sharma ji, Swift: 1500 rupaye mile. Save ho gaya." |
| Anyone | "Hata do." | The speaker's last change is removed | "Sharma ji: update hata diya." |
| Meena, any screen (P1.1) | "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai." | Job 142: Verma ji, Activa, the complaint, with Raju, due tomorrow | "Verma ji ka naya job ban gaya, number 142." |
| Raju (P1.2) | "Nahi, amount barah sau hai." | ₹1,500 becomes ₹1,200 on Raju's last update. The job page shows the old value and who changed it | "Sharma ji, Swift: amount 1500 se 1200 kar diya." |

Job 141 is a sample job card: Sharma ji's Swift, complaint "brake se awaaz aa rahi hai", with Raju, and no updates yet.

**Statuses and flags**

| Status | Set when |
| --- | --- |
| New | The card is opened and has no update |
| In progress | The first update is saved, or someone says so |
| Waiting for parts | Someone says so, for example "parts ka wait hai". It saves at once |
| Completed | Someone says the work is done or the vehicle is handed over. It never waits for the manager |

A job's status is the status of its newest update that carries one. A job that has updates and no said status is In progress. Three marks sit beside it: Overdue, Repeat, and in P1.3 Confirmed, which is the manager's OK.

**Money**

- **Charged** adds to the job's total. **Estimate** is shown and never added. **Total**, as in "total", "kul" or "bill", replaces what came before it.
- So "1500 ka kharcha", then "1500 rupaye, gaadi de di", gives a total of ₹1,500, not ₹3,000.
- **A payment note** such as "1500 rupaye liye" sets the payment and never adds. Said before any price, its amount stands as the total until a price is said.
- **Payment** is received or pending, as last said.
- **A parts cost** (P1.10), as in "MCB 180 ka aaya" or "saamaan 300 ka laga", is what the technician paid. It never adds to the total and is never earned; it is the "spent" of Hisaab. One sentence may carry both: "naya MCB lagaya, MCB 180 ka aaya, saadhe char sau liye" saves ₹450 charged and received, and ₹180 parts cost.
- Part payments are not read in this round. "500 liye, 200 baaki" keeps the first amount and says so.

**Screens**

- **Jobs.** "Khule job" with the count, then job cards: number, customer and vehicle, the complaint or need in a few words, who has it and the due day, and the status mark; a late job also carries a Late mark. Jobs that are not completed come first. The same bottom bar as on the solo screen.
- **Job page.** The number, customer, vehicle and plate, status, who has it and the due day, and the complaint. Then the timeline: each update with its author, time, words as said, amount and status. Removed updates struck through, marked Hataya. The same bottom bar; a sentence needs no name here.
- **Reply sheet.** Slides up over the current screen: a badge (a tick for a save), a short title, the reply line, what was saved (customer, work, amount, and the payment or status mark), then Undo and OK. The line is also spoken on a phone; a wide screen is silent.

Section 11 has a sketch of the Jobs screen.

**Acceptance checks**

- [ ] **W2, P0.** Asked before any update, the answer counts the earlier visits and gives the last work. Asked after a colleague's update, it leads with that update and its author.
- [ ] **W3, P0.** The update lands on the right job when said from the job's page with no name, by job number, by plate digits, or by a name that fits one job. The job's status and total follow.
- [ ] **W4, P0.** "1500 ka kharcha", then "1500 rupaye, gaadi de di", gives a total of ₹1,500, not ₹3,000. "1500 rupaye liye" said after that leaves the total at ₹1,500 and marks it received.
- [ ] **W5, P0.** The Undo button or "hata do" at any time, or "nahi" within 30 seconds, removes the speaker's last change and says so. It is refused once someone else has changed the job.
- [ ] **W6, P0.** Several jobs fit: the matches are listed and nothing is saved. Nothing fits in a shop: the reply says so and nothing is saved. An amount that is unclear is said out loud, never saved or dropped silently. With no keys the test is a sentence with two amounts: the first is kept and the reply says so.
- [ ] **W8, P1.1.** The Verma ji line makes job 142 with its complaint, assignee and due day. A second "naya job" for a vehicle with an open job asks before making a duplicate. An update that fits no job now asks "Naya job banaoon?", answered by a tap.
- [ ] **W9, P1.2.** "Nahi, amount barah sau hai" changes ₹1,500 to ₹1,200, and the job page shows the old value and who changed it. A misheard name can be fixed by typing.
- [ ] With no key W2 to W6 pass by typing (W7). With keys they pass by voice on a phone on the live link.
- [ ] Each of these survives a reload.
- [ ] On Sunday a real mechanic records one update without help.

**Tier.** The Jobs list, the job page, updates filed under the right job, statuses, money, the history question, Undo and the doubt replies are P0, on the sample job cards. Opening a job card by voice, the questions answered by a tap, the duplicate guard, the Repeat flag, the assignee and the 2-minute rule are P1 item 1. Correction is P1 item 2.

## 8. Workflow 3: Approvals

Nothing a technician says waits for approval. The manager decides two things, and neither blocks work: one OK on a finished job, and a cost request.

```mermaid
sequenceDiagram
  participant R as Raju
  participant K as KaamKosh
  participant S as Salim
  participant M as Meena
  R->>K: Sharma ji ki Swift, brake pad ghis gaye hain, pandrah sau ka kharcha hai
  K-->>R: Saved on job 141, one line back
  S->>K: Sharma ji ki Swift mein pehle kya hua tha?
  K-->>S: Raju ne bataya, aage ke brake pad ghis gaye hain
  R->>K: Naye brake pad laga diye, pandrah sau rupaye, gaadi de di
  K-->>R: Saved, completed, total 1500
  M->>K: Sab theek hai
  K-->>M: Confirmed. Only Meena can change the job now
```

The finding, the work, the price and the completion all go straight in. The OK comes after, and only then is the job locked.

### What needs a decision

| Kind | The update | The OK | Saying no |
| --- | --- | --- | --- |
| A finished job (P1.3) | Any job in a team shop that is completed and not yet confirmed | Marks the job Confirmed, with who and when. After it only the manager can change the job, and anyone can still note a payment. The worker's entry is stamped "Employer attested" | There is nothing to refuse. The manager corrects the job, or leaves it. If its status stops being completed, the mark is cleared |
| A cost request (P1.6) | An update with a need and an estimate | Marks the request approved | "Nahi", with one of three reasons: Customer ne mana kiya, Amount galat hai, Zaroorat nahi |

Work never waits for either answer.

This changes Round 1, where a technician's update was a draft for the manager, and the first draft of this spec, where an extra part, extra work and completion waited. The reasoning is that the manager mostly watches, and a manager asked to approve every note is likely to stop reading them. Sunday's test should check it.

### How the manager decides

| Meena | What happens | The app says |
| --- | --- | --- |
| Says "Sab theek hai", or taps "OK all" | Every job awaiting the OK is confirmed | "2 job confirm ho gaye." |
| Says "Sharma ji wala theek hai" | Every awaiting job of that customer is confirmed | "1 job confirm ho gaya." |
| Says "hata do" straight after | The OK is withdrawn from every job that sentence confirmed | "2 job ka confirm hata diya." |
| Says "Sab theek hai" when no job is awaiting the OK | Nothing changes | "Koi job baaki nahi hai." |
| Taps OK or "Nahi" on a cost request | The request is marked, with the reason for a no | Shown on the job page |

### Screens

- **Manager home (P1.3).** Four tiles (open, overdue, waiting for parts, awaiting the OK), each opening its list. Today's line. "OK all".
- **Job page.** A confirmed job shows who confirmed it and when. A cost request shows as the need with its estimate and the manager's answer.

### Rules

- Only a manager of the same shop can give the OK or answer a cost request. Anyone else hears "Ye sirf manager kar sakte hain."
- Completion never waits, and a solo job needs no OK.
- After the OK a technician who names that job hears "Ye job band hai, manager se kahiye.", unless the sentence is a payment note.
- The manager can undo their own OK.
- A technician's screen shows a decision within 5 seconds with no reload, once P1 item 4 is in.

### Acceptance checks

- [ ] **W10, P1.3.** Four tiles match the lists behind them. The spoken counts match the tiles. "Sab theek hai" confirms every job awaiting the OK; after it a technician cannot change the job, except to note a payment.
- [ ] **W13, P1.6.** A need with an estimate shows for the manager as a request: OK, or "Nahi" with one of three reasons (Customer ne mana kiya, Amount galat hai, Zaroorat nahi). Work never waits for it.
- [ ] A plain update, a completion and a payment never wait for anyone.
- [ ] All of this works with no key, by typing and taps.

### Tier

Nothing in P0 needs an approval, so nothing here can delay the gate. The OK, the lock and the manager's home are P1 item 3. Until then the confirmed sample jobs (117 to 132) can be changed like any other. Cost requests are P1 item 6.

## 9. Workflow 4: Analytics and Work Passport

Code counts every number: four tiles for the manager and the same counts by voice (P1.3), money pending (P1.5), the Hisaab screen of six insights (P1.10), and a chat that answers any question about one's own work and money (P1.11). A worker's finished jobs are their own record, "Mera kaam".

### What each role sees

| Screen | Who | Private numbers | Passport |
| --- | --- | --- | --- |
| Jobs | Imran, solo | Finished jobs by date, with customer and amount. P1.5: "paisa baaki" lists the jobs with payment pending and their sum. P1.10: Hisaab. P1.11: the chat | P1.8: Mera kaam. Every entry is "Self recorded" |
| Jobs | Raju, technician | The shop's job cards. No Hisaab or chat: the shop's money is the manager's | P1.8: Mera kaam. Raju's completed jobs, "Employer attested" once Meena has given the OK and "Self recorded" until then |
| Manager home | Meena, manager | P1.3: four counts (open, overdue, waiting for parts, awaiting the OK) and today's line. P1.5: money pending. P1.10: Hisaab for the shop. P1.11: the chat | None in Round 2 |

Tapping a tile lists the jobs behind it. The spoken questions are fixed in kind: a count for each of the four tiles, such as "Kitne job parts ke wait mein hain?", then "Aaj kya hua?", and in P1.5 "Paisa baaki". Any other question about the numbers gets "Iska jawab abhi nahi hai.", and from P1.11 it opens the chat.

### Hisaab: the basic dashboard (P1.10)

Hisaab ("the accounts") is one screen of six insights about money and work. Imran sees his own. Meena sees her shop's. Technicians do not see the shop's money; they have "Mera kaam" (P1.8). It opens from a Hisaab button in the header. Code counts everything on it from saved data, with no AI.

| # | Insight | Imran (solo) | Meena (shop) | Why it is there |
| --- | --- | --- | --- | --- |
| 1 | Earned this month | The total of jobs completed this month, the number of jobs and the average per job. Last month's total under it | The same, for the shop | The first question an owner asks |
| 2 | Spent on parts this month, and kept | Parts costs said this month, and earned minus spent | The same, for the shop | What is really left |
| 3 | Money pending | The sum and the number of jobs with payment pending, from any month. A tap opens those jobs (the P1.5 list once it is built) | The same | Money to collect |
| 4 | Month by month | Earned and spent for the last six months: two plain bars per month, with the earned figure beside them | The same | A good month, a bad month, a trend |
| 5 | Work by type, this month | Jobs and money per type (Wiring, MCB and fuse, Fan, Geyser…), largest first: the top four, then "other work" | By vehicle job type (Brakes, Clutch, Battery…) | Which work pays |
| 6 | People | Regular customers: the three with the most jobs in six months, with jobs and money | Jobs completed per technician this month, with money | Who to look after; who did what |

- Months are calendar months in India time. "This month" runs to today.
- The bars are plain boxes, not a chart library, and each has its figure beside it.
- At the bottom, a Poochhiye ("Ask") button opens the chat and starts listening (P1.11). Once the chat is in, a tap on a month, a type, a customer or a technician opens the chat with that question asked.
- With no jobs yet: "Abhi koi hisaab nahi. Kaam boliye, yahan dikhega."

### Chat: ask about your own work (P1.11)

Poochhiye is a chat for any question about one's own work and money, asked by voice or by typing. Each answer is one line, spoken on a phone in the language picked, with a view that code draws from the count: totals as number tiles, a table with a bar per row, a bar chart by month or week, or two figures compared. It always names the period it covers. It is lower priority than Hisaab.

| Kind of question | Example | Answer |
| --- | --- | --- |
| A total for a period | "Pichhle mahine kitna kamaya?" | "October mein ₹16,900 ki kamaai, 26 job. Saamaan par ₹3,800 kharch, ₹13,100 bache." |
| Spent | "Is mahine saamaan pe kitna laga?" | The parts cost and the jobs it was on |
| Grouped | "Kis kaam se sabse zyada kamaai hui?" | Jobs and money per work type, largest first |
| Month by month | "Har mahine kitna kamaya?" | A bar chart, earned and spent |
| One customer or type | "Gupta ji se is saal kitna mila?", "Pankhe ke kitne job kiye?" | The figure, with the jobs counted |
| Money pending | "Kiska paisa baaki hai?" | Pending money by customer |
| A comparison | "Is mahine pichhle mahine se zyada kamaya?" | Both figures and the difference |
| The manager | "Is mahine kisne kitne job kiye?" | Jobs and money per technician |

- **Only the user's own data.** Imran's jobs; for Meena, the shop's. Technicians do not get the chat, as with Hisaab.
- **It never saves or changes anything.** A work sentence said in the chat gets "Yahan hisaab poochhiye. Kaam likhne ke liye Jobs par boliye."
- **Code counts every number.** The AI only works out what is asked: the measure, the period, the grouping, and any customer, type or technician named. Code checks each of those against fixed lists and the shop's own names, counts, and words the line from a template. So the chat and Hisaab always agree on the same question.
- **Simple questions only.** Totals, counts, averages and comparisons over a period, grouped at most one way. Anything harder gets the "unavailable" reply below.
- **Never a made-up number.** Every number shown or spoken comes from the count, and code checks this before sending. When data is missing the answer says so plainly, never as "X is not Y": the information is unavailable (outside what is counted), absent ("No records for October"), or insufficient ("Too few records for a comparison"). A month before the user's first record is never shown as ₹0.
- **Follow-ups work.** "Aur usse pehle wale mahine?" reuses the last question with a new period.
- **Every answer names its period** ("1–31 Oct") and what it counted.
- **Out of scope:** advice, forecasts, market prices, anyone else's data. The reply: "Yeh jaankari abhi anuplabdh hai. Aise poochhiye: pichhle mahine kitna kamaya?"
- **With no key** the rules parser reads the plain forms: a measure word (kamaya, kamaai, kharcha or saamaan, bacha, baaki, kitne job, ausat) with a period word (aaj, kal, is hafte, pichhle hafte, is mahine, pichhle mahine, a month's name, is saal) and an optional grouping (har mahine, kis kaam, kis customer, kisne). Anything else gets the out-of-scope reply.
- **From the Jobs screen.** A hisaab question said on the Jobs mic opens the chat with it asked. Before the chat is built, it keeps "Iska jawab abhi nahi hai."
- The chat keeps each user's last 50 messages.

### The Work Passport

- **Mera kaam (P1.8).** A worker's completed jobs, each stamped "Self recorded" or "Employer attested".
- **The public page comes last,** and only if hours remain: an unguessable link to a page with no customer details and no prices.
- **Two stamps, not three.** Round 1's "Customer confirmed" is not in this round.
- **The worker owns the record.** It is theirs, not the shop's.

### How the numbers are counted

| Number | Definition |
| --- | --- |
| Open | Not completed |
| Waiting for parts | That status |
| Overdue | The due day is before today, and the job is not completed |
| Awaiting the OK | Completed and not confirmed, in a team shop |
| Completed today | The completed time is today |
| Payment pending | The job's payment is pending |
| A job's total | The newest total amount, if any, plus the charged amounts after it. Otherwise the sum of the charged amounts. With no total and no charged amount, the newest payment note's amount stands as the total. An estimate never adds |
| Earlier visits | The vehicle's or the customer's other jobs, not the active one |
| Earned (P1.10) | The totals of jobs completed in the period, by completed date, paid or not. Money pending is shown apart |
| Spent (P1.10) | The parts costs said in the period, by the date of the update |
| Kept (P1.10) | Earned minus spent |
| Average per job (P1.10) | Earned divided by the jobs completed |
| Work type (P1.10) | One per job, set by code from the words of its complaint and updates, from a fixed list per trade. "Other work" when nothing matches |
| Regular customers (P1.10) | The most jobs completed in the last six months; ties go to more money |
| A month (P1.10) | A calendar month in India time. "This month" runs to today. Removed jobs and updates never count |

Days use India time. On fresh sample data the counts are 7 open, 3 waiting for parts, 2 overdue and 2 awaiting the OK.

### Not in this round

Charts from a chart library. Forecasts and advice. Part payments. Customer-confirmed passport entries. Hisaab and the chat for technicians.

### Acceptance checks

- [ ] Each of the four tiles matches the jobs listed when it is tapped, and the spoken counts match the tiles (W10).
- [ ] **W12, P1.5.** "Paisa baaki" lists the jobs with payment pending and their sum. One tap or one sentence marks a job received. A payment said for an old or a confirmed job still lands on it.
- [ ] **W15, P1.8.** A worker's completed jobs, each stamped "Self recorded" or "Employer attested". Then a public page with no customer details or prices, if hours remain.
- [ ] The public page, if built, opens in a signed-out browser and shows no customer name, place, phone number or amount.
- [ ] **W17, P1.10.** Hisaab shows the six insights for Imran and for Meena, and each figure equals a count made by hand from the sample data. "Naya MCB lagaya, MCB 180 ka aaya, saadhe char sau liye" adds ₹450 to earned and ₹180 to spent. Raju has no Hisaab button.
- [ ] **W18, P1.11.** "Pichhle mahine kitna kamaya?", "Kis kaam se sabse zyada kamaai hui?", then "Aur usse pehle wale mahine?", and Meena's "Is mahine kisne kitne job kiye?" answer with the same numbers as Hisaab, name their period and save nothing. With no key the first two work by typing. A question about anything else gets the out-of-scope reply.

### Tier

Nothing here is P0. The tiles, the spoken counts and today's line are P1 item 3. Money is P1 item 5. "Mera kaam", and then the public page, are P1 item 8. Hisaab, with parts costs and work types, is P1 item 10. The chat is P1 item 11, after Hisaab.

## 10. Data model

One shape serves both kinds of account: a shop has customers, machines and jobs, and a job collects updates. This is the product view. The design's section 7 has the tables and decides.

```mermaid
erDiagram
  USER ||--o{ SESSION : has
  SHOP ||--o{ USER : has
  SHOP ||--o{ CUSTOMER : has
  CUSTOMER ||--o{ MACHINE : owns
  CUSTOMER ||--o{ JOB : has
  MACHINE ||--o{ JOB : has
  JOB ||--o{ UPDATE : has
  JOB ||--o{ JOB_ITEM : lists
  USER ||--o{ UPDATE : writes
```

A machine is a vehicle or an appliance.

### Why one shape

|  | Solo account | Team account |
| --- | --- | --- |
| What a job is | Work already done | Work still to do, until someone says it is done |
| Made from | One sentence: the job and its one update together | A job card, then any number of updates |
| Filed under | A customer, optional | A vehicle and its customer, both optional |
| Who writes | One person | Anyone in the shop |
| Status | Completed on save, unless the sentence says otherwise | New, In progress, Waiting for parts, Completed |
| Money | An amount, received, pending or partly paid. Several priced tasks are kept as line items and the total is their sum | Estimates, charged amounts, a total, a payment |
| The OK | None | One per finished job (P1.3) |
| History question | By customer | By vehicle |
| Passport stamp | Self recorded | Employer attested, after the OK |

The first draft had two shapes, a job record and a job card. One shape means one code path for saving, history, undo and money.

**Future professions.** Each trade has an entry in one list: its word for a machine (vehicle, appliance, or none), the extra fields of its job cards and machines (an AC's brand and tonnage, a vehicle's odometer), and its work types. Those extra fields are stored as trade fields beside the shared ones. A new profession is a new entry in that list, not a new table, and money, status, history, Hisaab and the chat work for it unchanged.

### Entities

| Entity | Key fields | Used by |
| --- | --- | --- |
| Shop | Name, kind (solo or team), trade, team code (P1) | Both. A solo account is a shop of one |
| User | Name, name as spoken, role (manager, technician, solo), mobile number, mock OTP | Both |
| Customer | Name in Latin letters, name as spoken, place | Both. Belongs to one shop |
| Machine | Label, label as spoken, plate, its last four digits, trade fields | Mostly teams |
| Job | Number, customer, machine, complaint, due day, assigned to, Repeat, status, total, payment (received, pending, partly paid), paid, advance, due amount, visit time (not read from speech yet), work type (P1.10), trade fields, completed, confirmed by and when | Both |
| Job item (28 Nov night) | Job, the update that said it, description, amount, minutes (later) | Both. The job form's task table: every job is kept as listed items, so the app can show where, when, a summary, each task with its price, the total, the advance, what is paid and what is pending |
| Update | Job, speaker, words as said, finding, work done, parts, need, amount and its kind (charged, estimate, total, payment, parts cost from P1.10), payment, status, how the job was chosen, the decision on a cost request | Both |
| Change log | What was changed, the old and the new value, who and when | Both (P1.2) |
| Session | A token from login, the user, that user's last change | Every app |
| Chat message (P1.11) | The user, the question, what it was read as, the answer, when | Solo and manager |

Inside a shop nothing is deleted: a removed job or update is marked, with who removed it and when. The database is Postgres: Supabase's free Postgres in Mumbai on the live link, and a Postgres container in `docker compose`.

### Intents

These are the intents a sentence can have, from the model or from the rules parser.

| Intent | Who | Example | What it does | Tier |
| --- | --- | --- | --- | --- |
| Update a job | Anyone | "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di" | Shop: adds an update to the job found. Solo: saves a finished job under the customer | P0 |
| Ask history | Anyone | "Sharma ji ki Swift mein pehle kya hua tha?" | Answers from the earlier jobs | P0 |
| Undo | Anyone | "Hata do" | Removes the speaker's last change | P0 |
| Unknown | Anyone | Anything else | Nothing is saved | P0 |
| New job | Anyone in a shop | "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai" | Opens a job card | P1.1 |
| Correct | The speaker. A manager, for any update | "Nahi, amount barah sau hai" | Changes one field | P1.2 |
| Ask a count | Anyone | "Kitne job parts ke wait mein hain?" | Answers a count. "Paisa baaki" is P1.5 | P1.3 |
| Ask today | Anyone | "Aaj kya hua?" | Answers today's line | P1.3 |
| Confirm jobs | Manager | "Sab theek hai" | The OK | P1.3 |
| Ask hisaab | Solo, manager | "Pichhle mahine kitna kamaya?" | Opens the chat with the question asked | P1.11 |

An intent whose feature is not built yet gets "Ye abhi nahi aata." and saves nothing. A sentence that starts with "nahi" and carries a value is a correction, never an undo.

### What the model must get right

| What is said | Becomes | How it is held to it |
| --- | --- | --- |
| A name: "Sharma ji", "Sector 12 wale Sharma ji" | A customer | The model picks from a list of the shop's own entries. Code checks that the name it picked is in the words said. If not, it is only an alternative |
| A vehicle: "Sharma ji ki Swift", "1234 wali Swift" | A vehicle and its active job | The same check, on the customer, the vehicle or the plate digits |
| A team member: "Raju ko do" (P1.1) | Assigned to | Matched against members of the same shop |
| Number words: "pandrah sau", "saadhe char sau", "paune do sau" | 1500, 450, 175 | The amount must equal a number the rules parser finds in the words said. If not, the amount is left out, the rest is saved, and the reply says so |
| Two amounts in one sentence | The first | The reply says "Do amount sune, … rakha." |
| Cost words: "ka kharcha" | An estimate | Never added to the total |
| Parts words after an amount: "ka aaya", "ki aayi", "ka laga", "mein lage", "kharida" (P1.10) | A parts cost | Never added to the total, never earned; counted as spent. "Kharcha" alone stays an estimate |
| A hisaab question (P1.11) | A measure, a period, a grouping, and any customer, type or technician named | Code checks each against fixed lists and the shop's own names, then counts. The model never sees an amount |
| Money words: "liye", "mile", "baaki" | Payment received or pending | A payment word counts only after an amount, or with paise, paisa or payment. "Nahi" just before it cancels it |
| Status words: "parts ka wait", "gaadi de di" | Waiting for parts, Completed | Only the three statuses that can be said are accepted: in progress, waiting for parts, completed. "Kaam complete nahi hua" sets In progress |
| A day: "aaj", "kal tak" (P1.1) | A due day | Only with tak, deni hai or dena hai. India time |
| The rest of the sentence | The finding, the work done, the need | Each must be made of words that were said. If not, the whole sentence is stored as the work done |
| Anything unclear | Left as said | Never guessed, never translated |

The model never writes to the database and never words a reply. The design's sections 4 and 5 are the full version.

### What stays private

- Customer names, places and amounts stay inside the shop. A chat question goes to the model with the shop's customer, member and work-type names, as an update does; no amount ever does.
- Data never crosses shops. Every query passes one filter by shop, and ids from the model pass it too.
- Every request needs a login token, except login itself and the public passport page.
- The public passport page, if built, shows no customer details and no prices.
- No real customer details or phone numbers on the public link, Sunday's tests included.
- Keys never reach the repo or an app.

## 11. Screens and platform

KaamKosh is one backend and, for now, one app: an installable web app in a single phone-width column. A React Native app would be a second app on the same backend. Five screens are P0.

### Screen inventory

| Screen | Who | What the mic does | Tier |
| --- | --- | --- | --- |
| Jobs | Everyone | Solo: logs a finished job, answers a customer's history. Shop: adds an update to the job the words name, answers a vehicle's history | P0 |
| Job page | Everyone | The same, and it needs no name here | P0 |
| Reply sheet | Everyone | No mic. Badge, title, the reply line, what was saved, Undo and OK; the line is also spoken on a phone | P0 |
| Mic states and permission | Everyone | Why the mic is needed, before the browser asks. Ready, listening with a countdown, thinking, speaking, error with Retry | P0 |
| Manager home | Manager | Counts and the OK by voice | P1.3 |
| Hisaab | Solo, manager | The Poochhiye button opens the chat, listening | P1.10 |
| Chat (Poochhiye) | Solo, manager | Asks a hisaab question; never saves | P1.11 |
| Login | Everyone | No mic. Mobile number, then OTP | P0 |
| Mera kaam, passport | Workers | No mic. Completed jobs with their stamps | P1.8 |
| Sign-up | New users | No mic. Four short steps by touch | P1.9 |

Where there is a mic it is the centre of the bottom bar, with the Type button beside it that opens the text box, and one hint line above it: "Boliye: kiska kaam, kya kiya, kitne paise". With no speech path, the text box shows instead. Every meaning that matters has a short word and an icon together, never an icon alone. The design brief, `kaamkosh-design-review.md`, has the colours, type, icons, every screen and the mockups.

```
┌────────────────────────────────────────────────┐
│ Raju                                       (R) │
│ [car] Meena Service Centre                     │
├────────────────────────────────────────────────┤
│ Khule job · 7                                  │
│ 141 Sharma ji · Swift                 [+] Naya │
│     Brake se awaaz aa rahi hai                 │
│     [person] Raju · [cal] kal                  │
│ 139 Khan sahab · Splendor  [box] Parts ka wait │
│     Chain set, kharcha 1,800          [!] Late │
│     [person] Deepak                            │
├────────────────────────────────────────────────┤
│   Boliye: kiska kaam, kya kiya, kitne paise    │
│                                                │
│      [kb]               (( MIC ))              │
│     Likhein               Boliye               │
└────────────────────────────────────────────────┘
```

### Navigation

There are no tabs in P0. There is the Jobs list, a job page behind each row, and the reply sheet over either. Questions are asked from any screen, so they need no tab of their own. The header holds the user's name, their trade or shop with its icon, and a round account button with their initial. It opens the account menu: name, shop, the हिं · EN switch, Logout. From P1.10, the solo and manager headers also hold a Hisaab button.

| Role | Screens |
| --- | --- |
| Solo | Jobs, job page. P1.8: Mera kaam. P1.10: Hisaab. P1.11: chat |
| Technician | Jobs, job page. P1.8: Mera kaam |
| Manager | Jobs, job page. P1.3: Manager home. P1.10: Hisaab. P1.11: chat |

### Phone and laptop

|  | Phone | Laptop |
| --- | --- | --- |
| Used first by | Imran, Raju and Meena | The reviewer |
| Layout | One column | The same phone-width column, centred |
| The voice | Speaks each reply | Silent. The reply is on screen |
| The mic | Shown when a speech path exists | The same |

A reviewer most likely opens the app on a laptop first; the README explains it. One layout is built and tested, not two.

### One backend for every app

The backend is an API with no screens in it, and every app talks to it the same way. So the installable web app and a React Native app share one backend, and nothing is built twice.

```mermaid
flowchart LR
  WEB[Installable web app] -- the same calls --> API
  RN[React Native app, planned] -. the same calls .-> API
  API[One backend: rules, replies, data] --> DB[(Database)]
  API -. audio .-> STT[Speech to text]
  API -. one call .-> LLM[Model]
```

| The backend does | An app does |
| --- | --- |
| Understands the sentence, finds the job, saves, and words the reply in Hindi and English | Records the audio, or takes typed text |
| Holds every rule: totals, the lock, undo, limits | Holds no rule. It lays out screens and shows the card it is given |
| Returns the reply as text | Speaks it with the device's own voice |
| Keeps logins and all data | Keeps one token and sends it with every call |

- **One repository, four folders, plus a throwaway `spike/`.** `backend/` is the backend, and it imports nothing from an app. `frontend/` is the installable web app. `mobile/` would be the React Native app. `shared/` holds what every app uses: the types, the labels, and the sample lines for the tests and the README.
- **The same calls for every app.** JSON over HTTP with a token (HTTPS on the live link, plain HTTP on a laptop running Docker), and audio as a file. No call depends on a browser cookie.
- **The backend says what is switched on.** Each app asks the backend which mode and which features are on, and shows only the screens that work. So a feature hidden at the freeze is hidden in every app.
- **Audio in the form each recorder makes.** WebM with Opus from most browsers, MP4 with AAC from an iPhone or a React Native app, or WAV. Phone test T1 checks WebM and M4A against Sarvam, and T11 an iPhone's recording. WAV is the fallback if one fails.
- **One command still starts everything.** `docker compose up` starts the backend, and the same container hands out the built web app, so the organisers see the main screen on one address. The web app's files can be hosted anywhere else by changing two settings (the API's address in the web build, and the allowed origin on the API), with no code change. This is the one place where the backend and the web app share a container. Section 14 records why, and the alternative.
- **Proved by the tests.** The workflow tests send the sample lines straight to the API with a token, as a second app would.

The design's sections 8 and 9 have the calls, the errors and what each app must set.

### The React Native app

The team decides on Saturday, once the web app passes its gate. It is not part of P0, because the organisers' Docker check opens the web app.

| Question | Answer |
| --- | --- |
| What it reuses | The whole backend, unchanged. From `shared/`: the types and the labels |
| What is new work | Its screens, the recorder, the phone's text-to-speech, keeping the token, and a setting for the backend's address |
| How the organisers would run it | Not settled. The least work for them is an Android build linked from the README that talks to the live link. It cannot be started by `docker compose up` |
| What it must not do | Take hours from the P0 gate, or hold a rule or a reply of its own, beyond the two shared lines of principle 10 |
| Done when | The P0 sample lines pass from it against the live link, with no change to the backend |

### Constraints for the shop floor

- Touch targets at least 48 px, main buttons 56 px, the mic 88 px, text at least 16 px, contrast to WCAG AA.
- One or two words per label, with an icon beside it where it helps; never an icon alone where the meaning matters. Large numbers. Status by colour, icon and word.
- The screen reacts within 0.1 seconds of a tap.
- The design brief, `kaamkosh-design-review.md`, sets the colours, type, icons and screens. The font is the system font, checked to show Devanagari clearly on the test phone.
- P1 polish: a vibration on save, keeping the screen awake, and a switch for the voice.

### Language

The app writes its own Hindi in Devanagari, with English words in Latin letters. Each screen shows one language, the one picked with the हिं · EN switch; the README is in English. This document writes Hindi in Latin letters so that anyone can read it; the design's Appendix A has the Devanagari.

### Installable app

- **What makes it installable.** HTTPS and a web app manifest with a name, icons and a start address ([Chrome's install criteria](https://web.dev/articles/install-criteria), as the first draft cites them). The manifest and icons come with the screens and are not part of the P0 gate.
- **Why it matters.** The installed icon is what lets P1 item 7 open the app already listening (T10).
- **Android first.** The tests in the design's section 15 run on a real Android phone. An iPhone gets one recording test (T11), and the deck says what was tested.
- **The mic needs HTTPS or localhost.** Opened by IP address over plain HTTP, the browser offers no mic, and the text box is there.
- **Offline.** Nothing is saved offline in this round. With no network the app says "Network nahi hai" and keeps the recording for Retry.
- **Notifications.** None in Round 2.

## 12. Running with no API key

This is what the organisers run, so it decides pass or fail. With no key it is the same full app: the login screen, the sample accounts, every screen. Nothing on screen says a key is missing.

### What a reviewer meets

1. After `docker compose up`, the address shows the login screen.
2. The README gives the five sample numbers and OTPs, and the lines to try.
3. Logged in as Imran, the reviewer sees his Jobs screen. With no speech key the mic is hidden and the text box shows.
4. A typed sentence like the sample lines, in Latin or Devanagari letters, is understood by the rules parser and really saved. The reply sheet shows the reply line, what was saved and Undo; a laptop is silent.
5. Logging out and in as Raju or Meena shows the service centre.

### What needs the keys

Two things need keys: recording through Sarvam, and free speech in any wording. A sentence in plain English is not understood with no key. Everything else works without them: the sample data, every screen, typing a sentence like the samples, Undo, and each P1 item that is built. Maybe the browser's own speech recognition too, if test T7 passes; the README does not promise it. The README says exactly this, in English.

There are two keys, one for speech and one for the model. With only the speech key, speech goes to the rules parser. With only the model key, typed text goes to the model and the mic is hidden.

### The rules parser

The first draft played recorded runs of the real pipeline. This build reads the sentence instead, so a reviewer can type a sentence of their own, with another name or amount, and see it saved.

- It understands the sample lines and close variants, in the Hindi-English mix people speak.
- Whole words are matched in both scripts. Number words become digits: "saadhe char sau" is 450.
- It returns the same shape as the model, and everything after it is the same code.
- It is also the model's fallback and the check on every amount, so it is used with keys too.
- What it cannot read gets an honest answer: "Samajh nahi aaya, dobara boliye."
- Round 1 promised keyword rules and a text box with no keys. This keeps that promise.

### Sample lines

These lines are the test set. Each must pass with no key by typing, and with keys by voice on the live link. They are also the README's lines to try, the video script and Sunday's tasks. They are not shown in the app.

| Who | Line | In English | Reply, on fresh sample data unless it says otherwise | Tier |
| --- | --- | --- | --- | --- |
| Imran | "Sharma ji ke yahan pehle kya kiya tha?" | What did I do at Sharma ji's place before? | "2 baar gaye the, pichhli baar pankhe ka regulator badla." | P0 |
| Imran | "Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye." | At Sharma ji's house the MCB kept tripping. Fitted a new one. Took ₹450. | "Sharma ji: naya MCB lagaya, 450 rupaye mile. Save ho gaya." | P0 |
| Raju | "Sharma ji ki Swift mein pehle kya hua tha?" | What happened to Sharma ji's Swift before? | "2 baar aayi thi, pichhli baar clutch plate badli." | P0 |
| Raju | "Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai." | Front brake pads are worn. New ones needed. It will cost ₹1,500. | "Sharma ji, Swift: aage ke brake pad ghis gaye hain, naye lagane padenge, kharcha 1500 rupaye. Save ho gaya." | P0 |
| Raju | "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di." | Fitted new brake pads, ₹1,500, car handed over. | "Sharma ji, Swift: naye brake pad laga diye, 1500 rupaye, complete. Save ho gaya." | P0 |
| anyone | "Hata do." | Remove my last entry. | After Raju's work line: "Sharma ji: update hata diya." With nothing to remove: "Hatane ko kuch nahi hai." | P0 |
| Meena | "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai." | New job: Verma ji's Activa, self start not working, give it to Raju, due tomorrow. | "Verma ji ka naya job ban gaya, number 142." | P1.1 |
| Raju | "Nahi, amount barah sau hai." | No, the amount is ₹1,200. | After Raju's work line: "Sharma ji, Swift: amount 1500 se 1200 kar diya." | P1.2 |
| Meena | "Kitne job parts ke wait mein hain?" | How many jobs are waiting for parts? | "3 job parts ke wait mein hain." | P1.3 |
| Meena | "Sab theek hai." | All good: confirm the finished jobs. | "2 job confirm ho gaye." | P1.3 |
| Imran | "Gupta ji ke yahan tubelight lagayi, tubelight 250 ki aayi, chaar sau rupaye liye." | Fitted a tubelight at Gupta ji's; the tubelight cost 250; took 400. | "Gupta ji: tubelight lagayi, 400 rupaye mile, saamaan 250 rupaye. Save ho gaya." | P1.10 |
| Imran | "Pichhle mahine kitna kamaya?" | How much did I earn last month? | "{month} mein ₹{earned} ki kamaai, {n} job. Saamaan par ₹{spent} kharch, ₹{kept} bache." Figures as on Hisaab | P1.11 |
| Meena | "Is mahine kisne kitne job kiye?" | Who did how many jobs this month? | Jobs and money per technician, as on Hisaab | P1.11 |

- Every line except "Hata do" and "Nahi, amount barah sau hai" names its own customer or vehicle, so they work in any order. Those two act on the speaker's last change.
- Because the data in a copy is shared, a reply depends on what was saved before in that copy. On fresh sample data the replies are as in the table. History replies change once a work line is saved: Raju's then leads with "Raju ne bataya: …", and Imran's counts 3.

### Sample data

| Account | Contents |
| --- | --- |
| Imran, electrician (solo) | About 90 finished jobs over six months, about half with a parts cost, so Hisaab has six months to show. The newest twelve, over eight weeks, are the ones the lines use: two with payment pending; Sharma ji (Sector 12) has two, the last "pankhe ka regulator badla" |
| Meena Service Centre (team) | Meena as manager, and Raju, Salim and Deepak as technicians. Job cards 117 to 141, and 61 to 116 completed and confirmed two to six months back, with parts costs |
| Its job cards | 141 is Sharma ji's Swift: new, with Raju, no updates yet. 140 is Sharma ji's WagonR, so "Sharma ji ki gaadi" fits two. Three are waiting for parts, two are overdue, and two were completed today and await the OK. The Swift has two earlier visits, the last "clutch plate badli" |
| Its saved customers | Verma ji's Activa is saved with no open job, so the new-job line makes job 142 |
| Judge kits | Four more copies of all of the above, one per judge kit, each with its own logins (section 6). A judge's saves never show in another kit or in the team's data |

Every name is made up. The numbers 117 to 141 and the three waiting for parts come from Round 1. The full seed is in the design, section 10.

### Rules

- The sample data needs no manual step: it is written when the database is empty.
- Data survives a reload and a restart.
- No key is read at start, so a missing key cannot stop the app from starting.
- The live link is the same app with the keys set on its server. The same sample accounts log in there, and the mic is live.
- On the live link each provider has a spending cap and each user a daily cap of 100 spoken sentences (a proposal: generous, because the providers' daily caps are the real spending guard). Nothing limits a judge: judge-kit users have no voice cap, the keys must be on paid tiers with enough balance (a cost the team approves before the link is shared), and judges' sentences do not count toward the providers' daily caps. Above it that user's mic is hidden until the next day, and typing still saves. When a provider's daily cap is reached, the mic is hidden for everyone until the next day.

### Acceptance checks

- [ ] On a fresh clone with no keys, the address serves the web app and shows the login screen; logged in as Imran, the API returns his sample jobs. CI checks this on every push.
- [ ] **W7, P0.** A fresh clone with no keys completes W1 to W6 by typing.
- [ ] Every P0 sample line, typed on fresh sample data, gives the reply in the table above.
- [ ] A sample line typed with a different amount saves that amount.
- [ ] Nothing on screen mentions a missing key.
- [ ] On the live link the same lines pass by voice.

## 13. Scope and build order

P0 must pass both ways by 9 pm on Saturday 28 Nov. P1 is added in a fixed order until the freeze at 9 pm on Sunday 29 Nov. Nothing new starts on Monday 30 Nov, and we submit by 6 pm.

```mermaid
flowchart LR
  A["Fri 27 Nov, night: a fresh clone shows Imran's jobs"] --> B["Sat 28 Nov, midday: phone tests T1 to T6"]
  B --> C{{"Sat 28 Nov, 9 pm: P0 gate"}}
  C --> D["Sun 29 Nov, midday: technician test"]
  D --> E{{"Sun 29 Nov, 9 pm: feature freeze"}}
  E --> F{{"Mon 30 Nov, 6 pm: submit"}}
```

| When | Gate |
| --- | --- |
| Fri 27 Nov, night | A fresh clone shows Imran's jobs with no keys. The voice spike page is on the live link |
| Sat 28 Nov, midday | Phone tests T1 to T6 each have a yes or a written fallback |
| Sat 28 Nov, 9 pm | P0 passes both ways. A backup video take is recorded. The deck has its four topics as text |
| Sun 29 Nov, midday | The technician test, with whatever works |
| Sun 29 Nov, 9 pm | Feature freeze. Anything not passing is hidden |
| Mon 30 Nov | No new features. Video, deck, README, link checks. Submit by 6 pm |

The P0 gate on Saturday night decides whether any P1 work starts.

### Tiers

| Tier | What is in it | Done when |
| --- | --- | --- |
| P0 | The nine items below: one sentence in, saved, one line back, for Imran and for Raju, with history, Undo and doubt | It passes both ways: with no keys by typing, and with keys by voice on a phone |
| P1, in this order | The eleven items below, from a new job by voice to sign-up | Each item is hidden until it passes its check. Cut from the bottom |
| After the gate, if the team says yes | The React Native app, on the same backend | The P0 sample lines pass from it against the live link, with no change to the backend |
| Not in this round | Other languages. A custom wake word or a voice device. Real OTP by SMS. Photos and bills. Charts from a chart library. Working offline. Customer-confirmed passport entries. A key pasted into the browser | In the deck only, as what is next |

**P0: must pass both ways by Saturday 9 pm**

| # | P0 |
| --- | --- |
| 1 | A fresh clone starts with no keys on the login screen; the team's five sample users and the four judge kits log in with their numbers and mock OTPs; the team shares one copy of the sample data and each kit has its own |
| 2 | One sentence in: by typing with no keys, by voice on the live link |
| 3 | Solo: the sentence is saved as a finished job under the customer |
| 4 | Shop: the sentence is filed under the right job, from its page, by job number, by plate, or by a name that fits one job |
| 5 | Fields: finding, work done, need, amount as charged or estimate, payment as said, status |
| 6 | A one-line reply, spoken, in the language picked |
| 7 | The history question, for a vehicle and for a customer |
| 8 | The Undo button, "hata do", "nahi" |
| 9 | Doubt: matches are listed and nothing is saved; an unclear amount is said out loud |

**P1, in this order**

| Order | Item | Check |
| --- | --- | --- |
| 1 | New job by voice in a shop: the three questions with tap answers, the duplicate guard, the Repeat flag, the assignee, the 2-minute last-job rule | W8 |
| 2 | Correction by voice; tap a field and type | W9 |
| 3 | Manager: tiles, spoken counts, today, the OK, the lock | W10 |
| 10 | Hisaab: the six insights, parts costs, work types | W17 |
| 4 | Second phone: an update on one phone shows on another within 5 seconds | W11 |
|  | Sunday midday: the technician test, filmed; then fixes |  |
| 5 | Money: the baaki list, mark received, payments on old jobs | W12 |
| 6 | Cost requests | W13 |
| 11 | Chat: hisaab questions by voice and typing | W18 |
| 7 | Hands-free: shortcut, "nahi" window, spoken answers, auto-stop | W14 |
| 8 | Mera kaam, then the public passport page | W15 |
| 9 | Sign-up | W16 |

The W numbers are the acceptance checks in sections 5 to 9 and 12.

Items 10 and 11 were added on 27 Nov night, so the rows are in build order, not number order. By rough estimate Hisaab is about 5 hours and the chat about 10. The chat is cut before Hisaab.

### Rules for cutting

"Both ways" means with no keys by typing, and with keys by voice on a phone. By rough estimate P0 is about 64 hours of work against about 50 available, so the cuts are decided now.

| If behind at 7 pm on Saturday | Moves to Sunday morning | P0 work then left in the gate, of about 64 hours |
| --- | --- | --- |
| First cut | The model. Voice is then understood by the rules parser | About 56 hours |
| Second cut | The shop path. The gate is taken on Imran's lines | About 48 hours |

- The gate never goes below Imran's lines passing with no keys and by voice on the live link.
- If P0 is not passing on Saturday night, nothing from P1 starts until it is.
- The React Native app is decided after the gate. It never starts while P0 is failing, and it needs no backend work before then.
- At the freeze on Sunday 9 pm, anything not passing is hidden.
- Monday is for the video, the deck, the README, link checks and the submission.
- If a provider is unreachable or out of credit during the build, work continues with the rules parser.

### The video path

The video follows one path. It may run 3 minutes at most; aim for 2:45.

| Time | What is shown | Needs |
| --- | --- | --- |
| 0:00 to 0:15 | The problem in one line: the work gets done, nothing gets written down | Nothing |
| 0:15 to 0:45 | Raju on a phone asks the Swift's history, then says the brake-pad finding with its estimate. The reply is heard. Label on screen: live link, with keys | P0 |
| 0:45 to 1:05 | Salim asks the same history and hears "Raju ne bataya…". On a second phone logged in as Salim. Label: live link, with keys | P0 |
| 1:05 to 1:30 | Raju: work done, ₹1,500, car handed over. Then "hata do" and the redo, to show the cancel. Label: live link, with keys | P0 |
| 1:30 to 1:50 | Imran: one sentence saves a finished job; then "pehle kya kiya tha?" Label: live link, with keys | P0 |
| 1:50 to 2:10 | Meena: a count by voice, then "Sab theek hai". Label: live link, with keys | Only if P1.3 is in |
| 2:10 to 2:30 | A laptop: `docker compose up`, log in as Imran, type one sample line. Label: Docker, no keys | P0 |
| 2:30 to 2:45 | A clip from the technician test; what was measured; what is next | Sunday's test |

- A backup take is recorded on Saturday night.
- Film during Sunday's test, with the tester's consent.
- One stopwatch figure appears on screen.
- If the React Native app is built, it gets one short shot of a sentence saved from it, inside the Imran or Raju rows.
- If Hisaab is in, Imran's segment ends on two seconds of it. If the chat is in, one spoken question replaces those two seconds.

### The deck and the README

| Required topic | What the deck says | Needs |
| --- | --- | --- |
| Problem and solution | The summary of section 1 and the loop of section 5, with one before and after | Nothing more |
| Who, and how many | About 52 lakh people in electrical and electronic trades (ILO, PLFS 2025) and at least 18 lakh vehicle mechanics (NCAER, PLFS 2022-23). The 70 lakh is our own sum | The sources, as in the team brief, section 9 |
| Dependencies, and what happens if they fail | The table below | Nothing more |
| Launch plan | An eight-week pilot with 100 technicians: 70 in 25 service centres and 30 independents. These are our own targets from Round 1 | One owner, and five lines from real conversations with shops. Nothing here may be invented |

| Depends on | If it fails |
| --- | --- |
| Sarvam speech-to-text | Retry resends the recording. Typing still saves |
| The language model | The rules parser answers |
| The host | The same image runs anywhere with `docker compose up` |
| The phone's Hindi voice | The reply is on screen |
| Mobile data | The recording is kept and resent on Retry |
| Cost | Biswa's arithmetic gives about 30 paise per spoken save at list prices, most of it Sarvam's voice, which we do not use. Work the sum out again from the speech and model prices before the deck, and quote no figure until then. Spending caps at each provider |

- The deck says what was tested and what was not. It gives speed as measured for voice requests only: the median, the count, and that it is server time.
- Round 1's accuracy targets were that "85% of read backs are saved uncorrected" and that "managers send back under 10% of drafts". With no confirm step and no drafts, the measure becomes "saves that stand with no Undo and no correction".
- The README covers: what it is, the commands to run, what works with no keys, the live link, how to sign up (the sign-up screen shows a pretend OTP), the sample lines with English, how keys are set, and what was tested. The judge kits are not in the README: they go in the deck and the submission notes.

## 14. Risks and open decisions

The largest risk is time: by rough estimate P0 is about 64 hours of work against about 50 available, before any React Native work. The second is that nothing has been run on a phone yet.

### Risks

| Risk | Why it matters | What this spec does about it |
| --- | --- | --- |
| P0 slips past Saturday | A half-working app fails the first check and the video | The gate has a fallback: voice through the rules parser, the model on Sunday morning, then the shop path. P1 is cut from the bottom. The first screen is the solo path, which is ready first |
| The React Native app takes hours from the web app | The organisers' Docker check and the live link open the web app. A second app adds nothing to that check | It is decided only after the gate. The backend needs no change for it, so nothing is spent on it before then |
| Two apps drift apart | A rule fixed in one app and not in the other gives two answers to one sentence | No rule lives in an app. Replies, totals and limits come from the backend, labels from `shared/`, and the backend tells each app which features are switched on |
| The Docker start fails for the organisers | It is the pass-or-fail check | CI on a fresh clone at every push. No key is read at start |
| Speech is wrong in a noisy workshop | A wrong word is saved at once | Test T8 before any claim. The transcript is always shown. Undo |
| An update is filed under the wrong job | With no confirm step, a wrong job is a wrong record | Code checks the model's choice against the words said. The reply names the job. Undo |
| A wrong amount | A wrong amount destroys trust | Checked against the number words. Never saved silently |
| No person has read the app's Hindi | The Devanagari replies and labels are on every screen | One Hindi reader reads the design's two appendices |
| A provider's limit or quota runs out | The live link is the only place a reviewer can speak | Counters and caps. Over a cap the mic is hidden and typing still works |
| The live link goes down before results | It must work until results are out | An uptime check every 5 minutes. A `pg_dump` before a risky change; a reseed rebuilds the sample data |
| The first sentence after a quiet spell is slow | A sleeping server or database adds seconds | AWS keeps one task running, Supabase's free database does not sleep, and the uptime check keeps both active. Measure it on the live link |
| The sample dates age | "Due tomorrow" and the late jobs drift during judging | Reload once, just before submitting. The deck and README promise no exact counts on the live link |
| The chat gives a wrong number | A wrong figure about someone's own money breaks trust at once | Code counts and the AI only reads the question. Every answer names its period and what it counted. Tests check that the chat and Hisaab agree |
| "Kharcha" means two things | In a shop it is a price quoted to the customer; a person may also say it for what they spent | "Kharcha" stays an estimate, and spending is said with parts words. The reply says which was saved, so a wrong reading is seen and undone |
| No real users by Sunday | The organisers and the masterclass both ask for tests with real users | Book tonight. If none, say so in the deck and show the team's own test |
| Listening after the app speaks misfires | A bystander's word could cancel a save | Off unless T9 passes |
| A reviewer has no Hindi | They cannot follow a Hindi reply | The हिं · EN switch, English replies, and the README |
| Saving at once differs from Round 1 | The build is submitted as an extension of the Round 1 idea | Section 15 lists every change. Round 1 already saved a new job at once with Undo |
| The token sits in the browser's storage | A script on the page could read it. That is acceptable for sample data, not for real customers | Before real customer data the web app moves to a cookie that scripts cannot read, which the same API accepts beside the header. A native app keeps its token in the phone's secure storage |

### Decisions made

These settle the main differences between the first draft of this spec and the system design worked out the same day, and add a few rules that neither had. Wilson settled them on 27 Nov without waiting for a team call. This table is the note to send to Biswa. It is a note, not a gate: work starts tonight either way. `kaamkosh-comparison.md` has the reasoning behind each difference.

| Decision | First draft | What was decided | Why |
| --- | --- | --- | --- |
| Confirming | A confirm card before every spoken save; "Haan" said or tapped | Saved at once, with Undo. A question only when several jobs fit, nothing fits, or a duplicate would be made | Fewest steps for people who read little. All three reviewers chose it |
| Voice or touch | Voice where it beats touch. Approving, sign-up, number plates and sharing are done by touch | Voice first, typing second. Any sentence can also be typed. The manager's OK and a correction can be spoken. Touch is kept for Undo, for picking one of several, and for digits | Wilson: everything by voice, with as little typing and back-and-forth as possible |
| Approval | The manager approves extra parts, extra work and completion | Completion never waits. One OK per finished job (P1). A cost request never blocks work (P1) | The manager mostly watches |
| Job shape | Two job shapes: electrician records and vehicle job cards | One job shape. Customer and vehicle are optional. On a solo account every work sentence saves a finished job | One code path. All three reviewers chose it |
| Who adds to a job | A technician adds updates only to jobs assigned to them | Anyone in the shop speaks from any screen. Assignment is information, not a lock | Handover is the point of a shared log |
| The build with no key | No keys: recorded runs of the real pipeline, plus touch forms | The same full app: a rules parser reads typed sentences, and the mic is hidden. No demo label | The organisers can try a sentence of their own. Round 1 promised keyword rules and a text box |
| How speech is processed | Every spoken input goes through Sarvam and a language model; no keyword rules | Fast rules answer a few whole-sentence commands. The rules parser is the fallback and checks every amount. The model sits behind one adapter and is picked by a 20-sentence test. The phone's own voice speaks | Speed, and something still works when a provider fails |
| Languages | Five languages. Hindi and English in P0. Gujarati, Kannada and Bihari in P1, each switched on only once a native speaker has checked it | Hindi, English and their mix. The other three leave this round, and still need a native speaker's test first | Claim nothing untested |
| Analytics | My Work and Insights screens: four manager counts that open their job lists, a worker's monthly numbers, and charts. No spoken questions about the numbers | Four count tiles, with "awaiting the OK" in place of "approvals pending", the same counts by voice, and "aaj kya hua". No charts and no monthly numbers | Smaller, and readable at a glance |
| Sign-up and joining | Sign-up in four screens; the manager adds members by mobile number | Built last, cut first. A team is joined with a code | With a pretend OTP, anyone who types that number gets in |
| Layout | A phone layout and a laptop layout | One phone-width column, centred on a wide screen | One layout to build and test |
| Work Passport | Public Work Passport page in P1 | "Mera kaam" list first. The public page last, under the first draft's privacy rules | Hours |
| When recording stops | A tap stops it, with a 25-second cap | The same: a tap stops it, with a hard stop at 25 s. Auto-stop only after a workshop test | It is saved at once, so a cut at a pause would save half a sentence |
| Cancelling | "Nahi" on the confirm card | The Undo button always. "Hata do" or "nahi" after a mic tap. Hands-free "nahi" only if the phone test passes | Listening straight after the app speaks is untested, and a bystander's word could cancel |
| First screen | Imran | The login screen; Imran's seeded login is the first one the team tries | The solo path is the least code, so it is the safest thing the organisers will run. One constant changes it |
| Scope | Two hero paths in P0, with approvals. Opening a job card was already P1 | A smaller P0 (section 13), with no approval in it. Correction by voice and the manager's screen move to P1. New job by voice in a shop stays in P1, and live refresh across phones is new there. The P1 order is new job, correction, manager, second phone | By rough estimate P0 is about 64 hours of work, and three people have about 50 before Saturday 9 pm. Section 13 names what is cut first |
| Example trades | An electrician and a vehicle service centre | The same, in place of Round 1's washing machine lines | The first draft's sample world is fuller and matches the impact numbers |
| Script | Speech is shown in the script Sarvam returns. What the app says and the sample lines are in the user's script, Devanagari for Hindi. Labels are short English words with icons | The same for replies and sample lines. Labels are in Hindi too. Typed sentences may come in either script, so the parser reads two | A Hindi voice reads it properly. The risk is in the table above |
| A payment said alone | Not covered | A payment said with no work ("1500 rupaye liye") is a payment note and never adds to the total | Otherwise the total doubles |
| The English line | One on each record, from the language model | Every reply exists in English too, from a template; the screen shows the language picked (see "Language on screen") | A reviewer with no Hindi can follow |
| Language on screen | Five languages, labels in English | One language at a time, picked with a हिं · EN switch in the account menu. No second line in the other language. The README is in English | Less to read; Wilson, 27 Nov evening |
| Text on screen | Forms and full lines on screen | Voice first, balanced: short words and clear icons together, never a paragraph and never an icon alone. Rows show customer, a few words of work, amount and a status mark (icon and word: Mile, Baaki, Naya, Kaam chalu…). The reply sheet shows the reply line, what was saved, Undo and OK; the line is also spoken | The people who use it read little, and icons alone were not clear; Wilson, 27 Nov evening |
| Typing | A text box always on screen | With a mic, the Type button (Likhein) beside it opens the text box. With no mic, the text box shows. No sample chips on screen | A clean screen with the mic at its centre; Wilson, 27 Nov evening |
| Demo mode | Recorded runs with no key | No demo mode, no user switch, no Reset, no private copies. A full app: login with a mobile number and a mock OTP per user, one shared database. With no key the mic is hidden and typing works | Wilson, 27 Nov evening: the demo shows each user by logging in as them |
| Hisaab | My Work and Insights screens, with charts | One Hisaab screen of six insights for the solo owner and the manager, counted by code, with plain bars | Earnings and spend at a glance; Wilson, 27 Nov night |
| Chat | No spoken questions about the numbers beyond fixed counts | A chat that answers any question about one's own work and money. The AI reads the question; code counts; a template words the answer. Rules answer the plain forms with no key. Lower priority than Hisaab | A wrong number about someone's own money breaks trust; Wilson, 27 Nov night |
| Parts cost | Not covered | A new kind of amount, said like "MCB 180 ka aaya": spent, never added to the total | Spend cannot be shown otherwise |
| Work types | Not covered | One per job, from a fixed list per trade, set by code from the words | Grouping that needs no AI |
| Judges' logins | Not covered | Four judge kits, each its own copy of the sample data with Imran, Raju and Meena logins, listed in the deck and the submission notes, not the README | Judges never collide or see each other's saves, and the team's data stays clean for the video; Wilson, 27 Nov night |
| Reloading and limits | Not covered | Reload once, just before submitting, never during judging. Login tries are counted per number and device. A generous daily voice cap per user, none for judge kits; the providers' daily caps guard spending and sit above what judging can reach | One judge cannot lock out or silence another, and nothing limits a judge; Wilson, 27 Nov night |
| Stack and database | Open | TypeScript. Node with Fastify, Postgres, React with Vite. Shared fields are relational; trade fields are JSON | Wilson's choice, 27 Nov night: Postgres instead of a SQLite file, so the backend can run serverless with its data apart from it, and future professions fit without new tables |
| Hosting | Open | The same Docker image on AWS (Amazon ECS Express Mode) in Mumbai, one task kept running; the database on Supabase's Postgres in Mumbai; the AI model on Groq, with Gemini as the fallback (and Claude first on a developer's own machine); speech on Sarvam (`docs/architecture/infra-setup.md`). Neon was dropped: no Mumbai region, and its free plan sleeps after 5 idle minutes. Firebase was considered and dropped: its Functions need the paid Blaze plan, and a Firebase backend would not start with `docker compose up` and no keys | Free or nearly so, no server to look after, and the organisers' Docker rule still holds; Wilson, 27 Nov night. The host moved to AWS and Gemini joined as the fallback on 28 Nov (`docs/product/design-decisions.md`) |
| Backend and apps | One installable web app | One backend with no UI code in it. The installable web app uses it now, and a React Native app would use the same calls. Never two backends | Wilson, 27 Nov: both apps must share one backend |
| How the web app is served | Not covered | The backend's container also hands out the built web app. The alternative is two services in the compose file, which is a change of configuration and not of code | The organisers' check is one command and one address |

Six of these also differ from what Wilson had accepted in the system design earlier on 27 Nov. Recording had been set to stop by itself after a pause. Cancelling had been "nahi" said in the seconds after the reply, with no tap. The first screen had been Raju. The first target had been the wider floor, F1 to F14. The example trades had been Round 1's washing machine lines. Idle demo copies had been deleted after 48 hours. Joining a shop with a code is what the team first agreed; the comparison had first sided with "the manager adds a mobile number". One more replaces an earlier team decision with Wilson's latest: "no native app" is now "a React Native app on the same backend, decided on Saturday".

**Kept from the first draft as written:** tap to stop with a 25-second cap; the sample world (Imran, Meena Service Centre, job cards 117 to 141); key terms sent with the speech call; touch sizes and contrast; dated gates.

**Kept in part:** payment received or pending, now on team jobs too; the three quick reasons for saying no to a cost request, though the request no longer waits and the spoken reason is gone; the rule that the public passport page shows no customer details and no amounts, without the option to hide an entry; one timed video path of 2 minutes 45 seconds, with its scenes reordered (Raju and Salim first, then Imran, the Docker start near the end) and without the confirm, second-language, one-tap approval and passport scenes.

**Also changed, with no row above:** the first draft gave every record a work type from a starter list, and this spec has no work type. `kaamkosh-comparison.md` has the full list of differences.

**In neither document before today, so no reviewer has ruled on them:** the payment note; the no-key parser reading two scripts; a reply in both languages from a template, shown one at a time; and the last two rows of the table, on the backend and on how the web app is served.

### Still open

Only people can close these.

- [ ] React Native: go or no-go, on Saturday once the web app passes its gate. If yes: how the organisers get it, and which P1 items give up their hours.
- [ ] Name one owner each for: the repo and submission, the deck, the user tests.
- [ ] Who presses Submit, and what goes in the form's State field.
- [ ] Who pays for the keys, and the caps.
- [ ] Sunday's testers: who, when, consent to film, made-up customer names. The three questions to answer are in the design, step 7.
- [ ] One Hindi reader for the app's Devanagari lines and the parser's word lists.
- [ ] The model by phone test T5 (Groq's `openai/gpt-oss-20b` or `-120b`, or Sarvam's model), and Sarvam's `codemix` or `translit` mode by T1. Whether Supabase's free plan offers Mumbai (if not, Singapore for both the app and the database).
- [ ] Whether the two taps can go: phone test T10. Whether "nahi" and spoken answers work with no tap: phone test T9.
- [ ] Was Wispr Flow used? If yes, how, in one line.
- [ ] Email and Discord: any rubric or Docker template from the organisers.
- [ ] The cost of one spoken save, worked out again before the deck.
- [ ] The form's other answers: project name KaamKosh; an extension of the Round 1 idea; theme Livelihoods and small business.

## 15. What changed from Round 1

The product, its three pillars and its people are unchanged, so the build is still an extension of the Round 1 idea. Twelve things change.

### Kept

- The name, the line beside it (Manage Work, Remember Work, Prove Work) and the three pillars behind it: work management, operational intelligence and the Work Passport.
- A mobile web prototype first, as the Round 1 prompt asked. The Round 1 idea spoke of a full mobile app, which is where the React Native plan points.
- The people: Imran, Meena, Raju, Meena Service Centre and the customer Sharma ji. Job cards 117 to 141, with 142 as the next one opened.
- The languages: Hindi, English and their mix.
- A new job is saved at once, with Undo. This build extends that to every sentence.
- Tap to start and stop, never on silence unless test T10 passes.
- Sarvam transcribes and a model returns only intent and fields.
- With no keys, keyword rules and a text box.
- Whole words matched in both scripts; number words become digits.
- Replies come from templates and are spoken in Hindi by the browser.
- "Network nahi hai", with Retry resending the recording.
- The four statuses, and "Iska jawab abhi nahi hai." for a question with no answer.
- Data never crosses businesses.

### Changed

|  | Round 1 | This spec | Why |
| --- | --- | --- | --- |
| Saving an update | A read back, then "haan", before any update saves | Saved at once, with Undo | Fewest steps for people who read little |
| Tags | Fields tagged Heard, Needs confirmation or Not said on a confirm card | No tags. The reply says what was saved, and an unclear amount is said out loud | There is no confirm card to carry them |
| Approval | A technician's update is a draft the manager approves | No drafts. One OK per finished job | The manager mostly watches |
| Trades in the examples | Sharma ji's Samsung washing machine | Sharma ji's Swift at a vehicle service centre, and an electrician. The same people and job numbers | The sample world matches the impact numbers |
| An individual's jobs | Imran had jobs 1 to 3, one completed | About 90 finished jobs over six months, the newest twelve used by the sample lines. Every work sentence saves a finished job | An independent logs work after doing it |
| Tabs | Tabs: Jobs, Ask, Passport, Approvals | Jobs and the job page. Questions are asked from any screen | Fewer screens to learn |
| Counts | Four counts answered by voice on the Ask tab (waiting for parts, open, overdue, pending drafts), with a bar chart by technician | The same kind of counts, as four tiles and by voice, with "awaiting the OK" in place of "pending drafts". No chart | Readable at a glance |
| Sharing the passport | A share link to the Passport | "Mera kaam" list. The public page if hours remain | Hours |
| Passport labels | Three passport labels, one of them "Customer confirmed" | "Self recorded" and "Employer attested" | Nothing in this round lets a customer confirm |
| Recording limit | A 30-second recording limit | 25 seconds | A margin inside the speech service's limit |
| Name and extras | "KaamSaathi" in places; an optional voice device; photos | KaamKosh. No device. No photos | One name. The rest is later |
| Accuracy measure | Read backs saved uncorrected (85%) and drafts the manager sends back (under 10%) | Saves that stand with no Undo and no correction | With no confirm step and no drafts, the old measures have nothing to count |
