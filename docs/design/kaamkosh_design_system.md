# KaamKosh design: the look, parts, words and screen map (v2, 27 Nov 2026)

## Canvas

**Newer canvas (29 Nov): "KaamKosh webapp design", https://claude.ai/artifact/8fbjnYfrVy2SffQxeP9Kaf, 54 English screens. What it still lacks is in [design-gap-for-biswa.md](../product/design-gap-for-biswa.md).**

**v2:** "KaamKosh · Final screens v2", https://claude.ai/artifact/PYgB6E14JRC2acNES5XkbE. Private to Biswa until he shares it. 150 artboards on four pages: Phone · हिंदी (57 screens and 2 app icons), Phone · English (57), Web · हिंदी (17), Web · English (17). Every screen is drawn once in each language. The main path plays as a click-through from the language screen.

**v1, the version before:** "KaamKosh · Final screens", https://claude.ai/artifact/AjZRJxVFFYDM94kPowmw1q. 62 screens on two pages. Biswa has shared it with the organisation. v2 was published as a separate canvas and did not change it, so v1 still shows the "before" column below.

**Older, for reference only:** "KaamKosh screens, revised spec" (https://claude.ai/artifact/NVBpEP28SD3CS4NHS8xcfA: demo mode, sample chips, Soft light look) and "KaamKosh prototype and screens" (https://claude.ai/artifact/2mFKndKtcc7mecWKZxBhPH, shared with the organisation: the first-draft product). Nothing is published to a shared canvas without Biswa's go-ahead.

Both versions follow the team's design brief (`kaamkosh-design-review.md`, 27 Nov) for colour, type sizes, marks and tap targets. v2 departs from the brief and the spec where Biswa asked for it; the list is under "Where v2 goes beyond the team's spec".

## What v2 changes from v1 (Biswa's decisions, 27 Nov evening)

| | v1 | v2 |
|---|---|---|
| Language on a screen | Hindi screens mix scripts: English words (job, MCB, brake pad) and customer names in Latin letters | One script per screen. Hindi screens are Devanagari only, loan words included (जॉब, ओटीपी, एमसीबी, ब्रेक पैड, स्विफ्ट). English screens are English only. Names, vehicles, work lines and the sentence as said are shown in the screen's language too. Digits are 0 to 9 in both |
| Languages | Hindi and English | The same two, nothing else |
| Picking the language | A switch in the account menu | The first screen, before login. The switch stays in the account menu |
| Listening and thinking | A full blue screen; thinking shown on the mic | One bottom sheet for the whole loop: listening, working it out, the reply |
| Bottom bar | A hint line, a small Type button, an 88 px round mic | Two pills, both 64 high: outlined लिखिए (Type) and blue बोलिए (Speak), which takes the rest of the width. No hint line |
| Header | Name, trade or shop line, account button | Section titles that work as tabs, and the account button. The name moved into the account sheet |
| Small print | Hint above the mic, speaker line on sheets, trade line, complaint line on shop rows, "tap anywhere to stop" | All removed. Sheets carry a speaker icon. Shop rows are two lines. A saved sheet shows the details box alone when the reply line would say the same |
| Numbers at a glance | Four tiles on the manager's home (P1.3) | A Summary section (हिसाब) for the manager and for a solo worker |
| Laptop | The phone column, centred | A web layout: top bar, list and text box on the left, the open job on the right |

## Rules

1. Voice first, balanced. Speak is the main control on every working screen. Every meaning that matters has a short word and an icon together: never an icon alone, never a paragraph.
2. One language and one script on a screen. The only exception is the two language names on the picker: हिंदी and English.
3. Flat colour. No gradients, glass or glow. One soft shadow, on sheets and pop-ups only.
4. Sizes 32, 28, 22, 18, 16 and nothing smaller. Regular and semibold only. No monospace, no capital-letter labels.
5. Tap targets 48 px or more. Main buttons 56. The Type and Speak pills 64.
6. No demo label, no sample chips, no user switch.
7. A second header tab appears only when its section is built (Summary with P1.3 or P1.5, My work with P1.8). With one section the header is a plain title.

## Tokens (unchanged from v1)

```css
:root {
  --paper: #FAF7F0;        /* page */
  --surface: #FFFFFF;      /* cards, sheets, fields, the web top bar */
  --sunken: #F1EDE3;       /* neutral marks, info boxes, avatars, the selected row on web */
  --line: #E8E2D5;         /* dividers, card borders */
  --line-strong: #8C8576;  /* borders of fields and the Type pill, the lighter chart bars */
  --ink: #1B1B18;          /* text, main buttons */
  --ink-2: #55524A;        /* second lines, times, the tab not selected */
  --voice: #2B3FB5;        /* ONLY Speak, Stop, the waveform, the thinking ring, the app mark, mic buttons */
  --voice-tint: #E7EAF9;   /* the thinking ring's track, the history badge */
  --rec: #FF6B5E;          /* the recording dot only */
  --ok: #176B3D;   --ok-tint: #E1F1E6;    /* paid, done, saved, confirmed */
  --wait: #8A4B00; --wait-tint: #FDEDC8;  /* pending, waiting for parts, estimate */
  --late: #B3261E; --late-tint: #FAE6E3;  /* late, removed, errors */
  --scrim: rgba(27,27,24,.28);
  --sheet-shadow: 0 -8px 32px rgba(27,27,24,.12);
  --popup-shadow: 0 12px 40px rgba(27,27,24,.16);   /* web pop-up and account menu */
  --font: 'Roboto','Noto Sans Devanagari',system-ui,-apple-system,'Segoe UI',sans-serif;
}
```

| Role | Size / line height | Weight | Used for |
|---|---|---|---|
| Large figure | 32 / 38 | 600 | Amount on a sheet, tile counts |
| Title | 28 / 34 | 600 | Login and OTP titles, the customer on a job page |
| Heading | 22 / 28 | 600, or 400 for the tab not selected | Header tabs, sheet titles, the listening line |
| Body strong | 18 / 24 | 600 | Customer on a row, amounts, buttons |
| Body | 18 / 26 | 400 | Reply lines, update text |
| Small | 16 / 22 | 400 or 600 | Work line, times, status words, labels |

- **Font.** Roboto and Noto Sans Devanagari, stock Android's faces, so the app can use `system-ui` with no font download. A phone maker's skin may substitute its own face; the spec's phone test T11 checks that. Tabular figures for amounts.
- **Spacing.** 4 px grid. Side margin 16 for lists, 20 for headers and sheets.
- **Radius.** 8 status marks, 14 cards, fields and boxes, 24 sheet tops and the web pop-up. Buttons are fully round.
- **Icons.** lucide, 2 px stroke, round ends. 16 in status marks, 20 in tiles, 22 to 24 in buttons, 28 in the Speak pill.

## Icons and marks

| Icon (lucide) | Means |
|---|---|
| mic | Speak |
| keyboard | Type |
| arrow-right, arrow-left | Send or next, back |
| circle-check | Paid, confirmed, to confirm |
| clock | Pending |
| circle-plus | New |
| wrench | In progress; "what" in the listening hints |
| package | Waiting for parts |
| check | Done, saved |
| triangle-alert | Late, errors |
| indian-rupee | Estimate; "how much" in the listening hints |
| list | Open jobs |
| history | Past work |
| undo-2 | Undo |
| volume-2 | The reply is being read out; a tap stops it |
| message-circle | The customer's complaint |
| user, users | "Who" in the hints, self recorded; alone or a team at sign-up |
| lock | Login |
| wifi-off, mic-off | No network, no mic |
| circle-help | A question or a doubt |
| refresh-cw, share-2, log-out | Retry, share, log out |

A status mark is an icon and a word on a tint, 16 semibold, 30 high, radius 8.

| Meaning | हिंदी | English | Colours |
|---|---|---|---|
| Paid | मिले | Paid | ok on ok-tint |
| Pending | बाकी | Pending | wait on wait-tint |
| New | नया | New | ink on sunken |
| In progress | काम चालू | In progress | ink on sunken |
| Waiting for parts | पार्ट्स का इंतज़ार | Waiting for parts | wait on wait-tint |
| Done | पूरा | Done | ok on ok-tint |
| Late | लेट | Late | late on late-tint |
| Estimate | खर्चा | Estimate | wait on wait-tint |
| Confirmed (P1.3) | पक्का | Confirmed | ok on ok-tint |
| Removed | हटाया | Removed | late text, the update struck through |
| Self recorded (P1.8) | खुद दर्ज किया | Self recorded | ink on sunken |
| Employer attested (P1.8) | मालिक ने पक्का किया | Employer attested | ok on ok-tint |

## Parts, phone

- **Header.** Left: the section titles at 22. The open one is semibold ink with a 3 px line under it; the other is regular ink-2. Solo and manager: काम · हिसाब. Technician: काम · मेरा काम. Right: a 48 px black round button with the person's initial; it opens the account sheet.
- **Day label.** आज, कल, then "मंगल, 24 नवंबर". 16 semibold, ink-2.
- **Job row, solo.** Customer (18 semibold) and a few words of work (16, ink-2) on the left. Amount (18 semibold) with the payment mark under it on the right. Rows of one day sit in one white card with 1 px lines between them.
- **Job row, shop.** Two lines. Job number in ink-2 and "शर्मा जी · स्विफ्ट" (18 semibold). Then "राजू · कल" (who, due day; 16, ink-2) on the left and the marks at the right end: Late first, then the status. A late job shows who only. The complaint is on the job page, not on the row.
- **Bottom bar.** A 1 px line, then two pills 64 high with 12 between them: लिखिए (white, 1.5 px line-strong border, keyboard icon 24, 18 semibold) and बोलिए (voice blue, white text, mic icon 28), which fills the rest of the width. The same on every screen that takes speech.
- **Bottom bar with no mic, or after लिखिए.** A 56 px field "यहाँ लिखिए…" (radius 14) and a 56 px round black send button. A long sentence grows the field to three lines. With no mic at all, a one-line note above it: "माइक यहाँ नहीं चलेगा, लिखिए।"
- **Sheet.** Slides up over the screen, which dims. Grab handle, radius 24 on top, one soft shadow. The whole voice loop happens in it:
  - Listening: the red dot, "सुन रहा हूँ…" (22), the time left on the right; a blue waveform; three hint marks (किसका काम · क्या किया · कितने पैसे); a 64 px blue रोकिए pill with a white square.
  - Working it out: a blue ring, "समझ रहा हूँ…", and the sentence as heard (18, ink-2).
  - Saved: green tick badge (48), "सेव हो गया" (22), a speaker icon at the right, the details box on paper (customer, work, amount at 32, the payment or status mark), then हटाओ (outlined, undo icon) and ठीक है (black). The new or changed row behind is tinted green. A line is added above the box only when it says something the box does not ("दो रकम सुनीं, 500 रखी।").
  - Past work: blue history badge, "शर्मा जी · पिछला काम", the earlier jobs (date, work, amount, mark), ठीक है.
  - Undo, nothing to undo: neutral undo badge, the line beside it, ठीक है.
  - Doubt: amber question badge, the line. ठीक है (outlined) and बोलिए (blue, mic). When several jobs fit, the matching rows to tap.
  - Error: red badge, the line, ठीक है and बोलिए. No network: ठीक है and दोबारा.
  - Mic permission: blue mic badge, the why line, a blue "माइक चालू करें" button.
  - Question (P1): amber question badge, the line, नहीं (outlined) and हाँ (black), or rows to tap.
- **Buttons.** 56 px, fully round, 18 semibold. Black for the main action. Outlined (1.5 px ink) for Undo, No and Log out. Blue only for mic actions. Green only for "सब ठीक है". A small outlined button (48 high, 16 semibold) for मिले on a money-pending row.
- **Job page.** Back button (48, outlined round). A "जॉब 141" tag. Customer (28). Vehicle and plate (18, ink-2). The status mark, then who and the due day. The complaint in a sunken box with a speech-bubble icon. Updates in one card: a 36 px avatar with the initial, "राजू · 11:40", the sentence (18), then the amount and its kind mark. A removed update stays, struck through, with हटाया in red.
- **Account sheet.** Avatar and name, a two-part switch (हिंदी · English), लॉग आउट.
- **Start.** Language: the app mark and two 64 px outlined buttons, हिंदी and English. Login: the app mark (blue rounded square, white mic), the name, the tagline, a 60 px field with +91. OTP: four 64 px boxes, the digits hidden. Wrong OTP: the boxes turn late with "ओटीपी गलत है" under them.
- **Tile.** White card, radius 14. The count at 32 on the left, the icon at 20 in its colour at the top right, the label under the count (16 semibold, same colour). Labels fit on one line in both languages.
- **Summary, manager (P1.3).** Four tiles, two by two: खुले जॉब, लेट, पार्ट्स का इंतज़ार, पक्का करना बाकी. Then "पक्का करना बाकी": the finished jobs waiting for the OK (number, customer, vehicle, amount) and a green "सब ठीक है" button. Then "किसके पास": one row per technician with a thin bar and the count of open jobs.
- **Summary, solo (P1.5).** The month as a label. Three tiles: मिले (full width), बाकी, काम. Then "पैसा बाकी": customer, day, amount and a मिले button on each row; one tap marks it paid and the saved sheet comes up with Undo. Then "हर हफ़्ते की कमाई": four bars, the current week in ink, the amount over each bar.

## Parts, web (drawn at 1440 × 900)

- **Top bar.** 64 high, white, a 1 px line under it. Left: the app mark (32) and the name. Then the section titles (18; the open one semibold with a 3 px line on the bar's edge). Right: avatar (40), name and a chevron; it opens the account menu, a 320 px card with the language switch and Log out.
- **Body.** One block up to 1064 wide, centred. Left column 480: the list, and under it the text box (56 px field, black send button, and a blue बोलिए pill when the browser has a mic). Right column 560: the open job in a white panel (radius 14, padding 24). The selected row is tinted sunken.
- **Pop-up.** The same sheets as the phone, drawn as a card (radius 24, soft shadow) that sits above the text box in the left column. The page does not dim and there is no speaker icon: a wide screen is silent.
- **Summary pages.** Use the full 1064: the tiles in one row, two cards side by side under them. The text box and Speak stay at the bottom left, where they are on the Jobs page.
- **Language and login.** One centred column, 360 to 400 wide.

## Words on screen

Controls and labels:

| हिंदी | English |
|---|---|
| कामकोश · बोलिए, काम लिख जाएगा | KaamKosh · Speak, and the work is written down |
| काम · हिसाब · मेरा काम | Jobs · Summary · My work |
| लिखिए · बोलिए · रोकिए | Type · Speak · Stop |
| यहाँ लिखिए… | Type here… |
| सुन रहा हूँ… · समझ रहा हूँ… | Listening… · Working it out… |
| किसका काम · क्या किया · कितने पैसे | Who · What · How much |
| सेव हो गया · हटाओ · ठीक है · दोबारा | Saved · Undo · OK · Retry |
| हाँ · नहीं · आगे · शुरू करें | Yes · No · Next · Start |
| मोबाइल नंबर · ओटीपी डालिए · ओटीपी गलत है | Mobile number · Enter the OTP · Wrong OTP |
| खुले जॉब · जॉब 141 · पिछला काम · ग्राहक | Open jobs · Job 141 · Past work · Customer |
| आज · कल · मंगल, 24 नवंबर | Today · Yesterday or Tomorrow · Tue, 24 Nov |
| पक्का करना बाकी · सब ठीक है · किसके पास | To confirm · All good · By technician |
| पैसा बाकी · हर हफ़्ते की कमाई | Money pending · Earned each week |
| लॉग आउट · शेयर करें · माइक चालू करें | Log out · Share · Allow mic |
| नया खाता · नाम · टीम कोड · अकेले · टीम के साथ | New account · Name · Team code · I work alone · I have a team |
| नकली ओटीपी · कोई भी 10 अंक डालिए, असली नंबर नहीं | Test OTP · Use any 10 digits, not a real number |
| खुद दर्ज किया · मालिक ने पक्का किया · काम पूरे किए | Self recorded · Employer attested · jobs finished |

Lines the app says:

| हिंदी | English |
|---|---|
| अभी कोई काम दर्ज नहीं · बोलिए: किसका काम, क्या किया, कितने पैसे | No jobs yet · Say who, what you did, and how much |
| शर्मा जी: अपडेट हटा दिया। | Removed the last change on Sharma ji. |
| हटाने को कुछ नहीं है। | Nothing to remove. |
| 2 जॉब मिले · जॉब खोलकर बोलिए। | 2 jobs match · Open one and say it again. |
| इस नाम का खुला जॉब नहीं मिला। | No open job by that name. |
| कौन सा जॉब? जॉब खोलकर बोलिए, या नाम बोलिए। | Which job? Open one, or say the customer's name. |
| रकम समझ नहीं आई, दोबारा बोलिए। | Amount not understood. Say it again. |
| दो रकम सुनीं, 500 रखी। | Two amounts heard. Kept ₹500. |
| समझ नहीं आया, दोबारा बोलिए। | Not understood. Nothing was saved. |
| आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए। | Nothing heard. Hold the phone closer. |
| नेटवर्क नहीं है। | No network. |
| बोलकर काम लिखने के लिए माइक चालू कीजिए | Allow the mic to log work by speaking |
| माइक यहाँ नहीं चलेगा, लिखिए। | No microphone here. Type instead. |
| नया जॉब बन गया | New job created |
| वर्मा जी की एक्टिवा का खुला जॉब नहीं है। नया जॉब बनाऊँ? | No open job for Verma ji's Activa. Start a new one? |
| वर्मा जी की एक्टिवा का जॉब पहले से खुला है। उसी में जोड़ूँ? | A job is already open for Verma ji's Activa. Add to it? |
| 2 जॉब पक्के हो गए। | 2 jobs confirmed. |
| क्यों नहीं? · ग्राहक ने मना किया · रकम गलत है · ज़रूरत नहीं | Why not? · Customer refused · Wrong amount · Not needed |

All of the Hindi was written by a language model. A Hindi reader on the team must read it before it goes into the strings files. The spellings of loan words in Devanagari (जॉब, ओटीपी, एमसीबी, लेट, पार्ट्स, शेयर, लॉग आउट, सेव) are choices, not standards.

## Where v2 goes beyond the team's spec (to settle with the team)

1. **Data in the screen's language.** The spec stores a sentence as said and writes Hindi with English words in Latin letters ("शर्मा जी की Swift, नए brake pad लगा दिए"). v2 shows names, vehicles, work lines and said sentences in the screen's language and script. For that the API has to return each of them in both forms, the way it already returns each reply in `hi` and `en`. In practice the model call that reads a sentence would also return a Devanagari-only Hindi version and an English version, and the reply templates in the system design's Appendix A need a Devanagari-only pass. If that does not fit before the gate, the fallback is: labels, marks and reply lines in the chosen language, names and said sentences shown as stored.
2. **Language before login.** The spec has the switch in the account menu only.
3. **Header tabs.** The spec says no tabs in P0 and puts the name and trade in the header. v2's header is the section title; a second title appears only when its section exists, so P0 still has one.
4. **Summary beyond the four tiles.** The spec lists charts, money earned by month and load per technician as not in this round. v2 draws open jobs by technician, and for a solo worker received, pending, the job count and earnings by week. The manager's tiles come from the summary call. The rest can be counted on the client from the jobs list, if each job in the list carries its amount, payment, date and assignee.
5. **A web layout.** The spec keeps one phone-width column on every screen size.
6. **Carried over from v1.** Shop rows put the marks on the second line. Doubt and error sheets carry two buttons. OTP digits are hidden. Amounts in lists use a thousands comma. The solo row shows a few words of work, which `JobSummary` in the system design does not carry yet.

The numbers on the Summary screens are sample figures for the drawing: 7 open, 2 late, 3 waiting for parts, 2 to confirm; Raju 3, Salim 2, Deepak 2; November received ₹3,300, pending ₹650, 8 jobs; weeks ₹1,250, ₹300, ₹550, ₹1,850. The real ones come from the seed.

## Screen map

Links: add `#artboard-<name>` to the canvas address for one screen, `#play-Main` to play the Hindi phone flow from the language screen, `#play-en-A0-Language` for English, `#page-phone-hi`, `#page-phone-en`, `#page-web-hi` or `#page-web-en` for a page. English artboards have the same names with `en-` in front; the Hindi language screen is `Main`, the English one `en-A0-Language`.

**Phone (390 × 844)**

- Start: Main, A1-Login, A2-OTP, A3-OTP-Wrong
- P0, Imran's loop: B1-Jobs, B2-Listening, B3-Thinking, B4-Saved, B5-Undo, B6-Past-Work, B7-Job
- P0, the service centre: C1-Jobs, C2-Saved-Estimate, C3-Job-141 (one update removed), C4-Saved-Complete, C5-Past-Vehicle, C6-Past-Colleague, C7-Job-141-New (as seeded)
- P0, doubts: D1-Several, D2-No-Job, D3-Which, D4-Amount, D5-Two-Amounts, D6-Nothing
- P0, failures: E1-Not-Understood, E2-Not-Heard, E3-Network, E4-Mic-Permission, E5-Mic-Blocked, E6-No-Mic
- P0, typing and other states: F1-Keyboard, F2-Typed, F3-Empty, F4-Small (360 × 640), F5-Account
- P1.1 and P1.2: G1-New-Job, G2-Which-Job, G3-Make-New, G4-Add-To-Open, G5-Correction, G6-Job-Corrected, G7-Fix-Name
- P1.3 and P1.5: H0-Jobs-Meena, H1-Summary, H2-OK-Given, H3-Job-Confirmed, H4-Summary-Solo, H5-Money-Pending (asked aloud), H6-Paid (one tap)
- P1.6: I1-Cost-Request, I2-Cost-Manager, I3-Cost-Reasons
- P1.8 and P1.9: J1-MyWork, J2-Passport, J3-Signup, J4-Signup-OTP, J5-Signup-Team
- Icon-512, Icon-192 (on the Hindi page)

**Web (1440 × 900)**

- Start: W1-Language, W2-Login, W3-OTP
- Jobs: W4-Jobs-No-Mic, W5-Typed, W6-Jobs
- Speaking: W7-Listening, W8-Thinking, W9-Saved, W10-Not-Understood
- The service centre: W11-Shop, W12-Past-Work, W13-Which-Job
- Summary and the rest: W14-Summary, W15-Summary-Solo, W16-Account, W17-MyWork

## Checked, and not

Checked on local renders of the same markup, all 150: no Latin letter on a Hindi screen and no Devanagari letter on an English one (the two language names aside); no Devanagari digit; no text under 16 px and no size off the scale; every control at least 48 px; text contrast at least 4.5 to 1 (3 to 1 for large text); nothing sticks out of a frame sideways; no sheet taller than its screen; both Summary pages fit above the bar in both languages; every link between screens resolves.

Not checked: the screens as they render on the canvas, a real phone, a browser at widths other than 1440, and the Hindi by a Hindi reader.

## Not drawn

Hands-free (P1.7, no screen of its own). Live refresh (P1.4, no screen). A question that timed out. A dark theme. The React Native app. Web versions of the P1 flows (new job, correction, cost request, sign-up): they use the pop-up card and the pages already drawn.
