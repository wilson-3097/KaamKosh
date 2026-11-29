# Design against API: is every screen display-ready? (audit, 28 Nov 2026)

Read-only audit. Rule tested: the backend answer already carries every piece of data a screen shows, in display form, so the frontend only displays. No code or doc was changed.

**Sources.** Mobile `en-*` and `hi-*` and web `en-web-*` and `hi-web-*` designs (text and html, including the artifact files that are not in the local download: empty, signup, passport, login, mic-permission, meena-hisaab, raju-jobs and the mobile twins). `shared/types.ts`, `docs/architecture/api_completion.md`, `frontend/src`, and live calls to `http://127.0.0.1:8080` as Imran (solo), Meena (manager) and Raju (technician): `/api/me`, `/api/jobs`, `/api/jobs/:id`, `/api/summary`, `/api/hisaab`, `/api/me/work`, `/api/passport/:token`, `/api/customers/:id`, `/api/ask`, and four typed read questions on `/api/say`. Nothing was saved. The dev DB's numbers differ from the designs' sample numbers (for example Imran has 85 jobs, not 94); only the shapes are compared.

The Hindi twin of every screen carries the same data as its English one. Only the language differs, and every difference is listed in section 3, so each table below is one row per piece of data for both languages.

## 1. What the API sends today, in one paragraph

Money is a bare integer (`1500`). Dates are ISO strings (`at`, `completed_at`) or a `YYYY-MM-DD` day (`due`). Status is an enum (`in_progress`), payment an enum (`received|pending|partial`). Names have `_hi` twins and sentences have `{hi,en}` pairs, which is good. Nothing else is display-ready: **no money string, no date or time label, no status or payment label, no group header, no percentage, and counts only for four tiles.** Backend reply lines even word money unformatted (`"2 jobs unpaid, ₹3800 in all."`, `₹${total}` in `say/reply.ts`).

Gap codes used in the tables: **M** money, **D** date or time label, **S** status or payment label, **G** grouping, sort or counts, **P** percentage or bar, **T** composed sentence, **N** name, place, plate or identity, **X** missing data.

## 2. Screen tables

Column 3 says what the frontend must do today. "none" means it only shows the field.

### 2.1 Mobile

| Screen | Data shown | Field that carries it | Frontend must process |
|---|---|---|---|
| Login, OTP (`login`, `otp`) | "For +91 90000 00001", wrong-OTP line | typed input; `LOGIN_BAD` Line in `shared/strings.ts` (error body is only `{error}`) | formats the typed mobile (`start/parts.jsx`), looks up the wrong-OTP line by code (own strings) |
| Sign-up name, OTP, kind (`signup-*`) | pretend OTP "4827", trade choices, "Step 3 of 3", team code box | `SignupResponse.otp`; trades are frontend strings | none for the data; trade names are frontend chrome |
| Empty jobs (`empty-jobs`) | "No jobs yet", greeting | `Me.user.name`; fixed text | none |
| Header chip on every screen | Name, "Electrician", shop name, avatar letter | `Me.user.name/name_hi/shop_name`. **Trade: MISSING (N).** Letter: computed | computes the avatar initial (`lib/format.js initial`), no trade to show |
| Account menu (`imran-menu`) | name, "Electrician · works alone", "+91 90000 00001", team code | `Me.user`, `Me.shop.team_code`. **Phone MISSING, trade/kind label MISSING (N)** | cannot show phone or trade at all |
| Imran Jobs (`imran-jobs`, `laptop`) | "Pending money ₹1,450 · 2 jobs" banner | `GET /api/summary` (solo) `pending`, `pending_jobs.length`. Needs a second call. **M, X** | formats money, counts `pending_jobs`, builds "N jobs" |
| | Day headers "Today · Sat, Nov 28", "Yesterday · Fri, Nov 27", "Wed, Nov 25" | **MISSING.** Only `jobs[].at` ISO (**D, G**) | sorts by `at`, groups by India day (`JobList.byDay`), builds the header (`dayLabel`) |
| | Row: customer, work, amount, Paid/Pending mark | `customer(_hi)`, `work{hi,en}`, `total`, `payment`. **Place ("Sharma ji · Sector 12") MISSING from JobSummary (N)**; "No customer" fallback text is frontend | formats `total`, maps `payment` to a mark (`PAYMENT_MARK`), chooses the fallback name |
| Reply sheet saved (`imran-saved`, `reply-saved`) | "Saved", one-line reply, Customer, Finding, Work, Amount ₹450, Payment Paid | `reply{hi,en}`, `card.job`, `card.line`, `card.changes[]`. Heading: **MISSING (S)** (no `title`) | invents the heading from `is_new`, digs amount, kind, payment and status out of `changes[]` (`normalizeSavedCard`), formats money, maps payment to a label |
| | Team: "Job 141 · Sharma ji · Swift", "Estimate ₹1,500 · not added to total", Status "In progress" | `job.number/customer/vehicle`, `changes[]` | same, plus builds "not added to total" and the status label (**T, S**) |
| History answer (`imran-history`) | "Sharma ji · Sector 12", "Visited 2 times. Last time: pankhe ka regulator badla." | `about{customer,customer_hi,place,count}`, `reply{hi,en}`; `place_hi` MISSING on `about`. English reply differs: "2 earlier jobs. The last one is read out." (**T**) | joins customer · place |
| | rows: Oct 14, work, ₹250 | `list[].at`, `text{hi,en}`, `amount`; `title`/`subtitle` are English-only strings ("Imran · 22 Nov") (**D, M**) | formats date (`dueLabel`) and money, builds the author line (`AnswerView`) |
| Imran job page (`imran-job`) | "Sharma ji · Sector 12", "Sat, Nov 28, 11:40", Completed, Paid, As said (quote), Finding, Work, Amount, Payment "Received" | `job.customer`, `job.place(_hi)`, `job.at`, `status`, `payment`, `timeline[].transcript(_t)/diagnosis_t/work_done_t`, `total`. Labels MISSING (**D, S, M**) | builds "place · date, time", status/payment labels, money; finds live updates and the corrected one (`JobPanel`) |
| | Earlier here · 2: Oct 14, work, ₹250 | `earlier[]{at, work, amount}`; **`work` is a bare string, not `{hi,en}`** (N) | formats date and money; Hindi screen would show Latin |
| Pending money (`imran-pending`) | "₹1,450 from 2 jobs", rows: customer, work, "Fri, Nov 27", ₹650, "Mark received" | `summary.pending`, `pending_jobs[]` (`customer`, `work`, `due_amount`, `completed_at`). Date label **D**, total label **M** | formats money and date (`dueLabel(completed_at ?? at)`), counts jobs |
| Imran Hisaab (`imran-hisaab`) | "Nov 1 – 28, 2026" | **MISSING** (D) `GET /api/hisaab` has only `month: "2026-11"` | none possible without building the range |
| | Earned ₹14,250, "21 jobs · ₹679 per job", "October ₹16,900" | `earned{value,jobs,average,last_month}` raw. No sentence (**M, T**) | formats 3 money values, builds the sentence, month name |
| | Spent ₹3,150, Kept ₹11,100, Pending ₹1,450 "2 jobs" | `spent{value,kept}`, `pending{value,jobs}` raw (**M**) | formats money |
| | Month by month, 6 months, two bars each: Jun ₹12,400 / ₹2,900 | `months[]{month:"2026-06",earned,spent}`. Month name **MISSING (D)**, bar % **MISSING (P)** (Hindi mobile shows full month names, web Hindi shows "सितं", "अक्टू") | month name, max, percent, money |
| | Work by type: Wiring, 6 jobs, ₹4,800, bar | `work_types[]{type:"fan",jobs,value}`. **Label MISSING on the wire** (ids only; labels sit in `shared/workTypes.ts`) (S); bar **P**; "6 jobs"/"6 job" **T** | maps id to label, formats, percent |
| | Regular customers: Bansal ji 7 jobs ₹6,200, "Sharma ji · Sector 12" | `people.rows[]{id,name,jobs,value}`. **No `name_hi`, no place (N)**; bar **P** | all of it |
| Imran Ask / chat (`imran-chat`) | user question, app reply, Earned/Spent/Kept tiles, "Oct 1 – 31 · 26 completed jobs", ranked rows | `GET /api/ask` `messages[]{reply{hi,en},result}`. `result.period{label_en,label_hi}` exists (good). `figures[].value`, `rows[].label` (raw id or name), `value` raw (**M, S, P, N**). Reply text has ungrouped money ("₹3800") | formats every value, maps work-type ids, percent bars, "N jobs" |
| Meena home (`meena-home`) | "Today · Sat, Nov 28", "2 jobs completed, 6 updates, 1 new job." | `summary.today.line{hi,en}` exists but says "7 open, 3 waiting for parts, 2 completed today." **Different sentence; updates today and new jobs today MISSING (X)** | cannot show the designed line |
| | Tiles Open 7, Late 2, Parts wait 3, Awaiting OK 2 | `counts{open,overdue,waiting_parts,to_confirm}` | none (labels are chrome) |
| | Awaiting your OK · 2: "134 Reddy ji · i20", "Salim · ₹2,800", OK, OK all | `to_confirm[]` (`number`, `customer`, `vehicle`, `assignee`, `total`) | joins customer · vehicle (`who`), formats money |
| | Cost request: 137, quote, "Deepak · estimate ₹350 · work is not waiting", No/OK | **MISSING (X).** No list of pending cost requests anywhere in `/api/summary`; only `timeline[].decision == "pending"` inside each job | would have to open every job |
| | Pending money ₹9,300 · 4 jobs | **MISSING for a manager (X, M).** `pending` exists only in the solo summary and Hisaab | none possible |
| Meena job 137 cost, say no (`meena-job137`) | Job 137, Fernandes · Pulsar, "Waiting for parts", Deepak 11:20, quote, "Cost request", reasons | `job.*`, `timeline[]{author, at, text, amount, decision, kind}`; reasons from `REASONS` Lines in `shared/strings.ts` | status label, time (24 h "11:20"; frontend gives "11:20" only for the 12 h form), estimate sentence (**S, D, T, M**) |
| Meena late (`meena-overdue`) | "Late · 2", rows with "Due Nov 26", status Waiting for parts, Late | `tiles.overdue[]` (`due`, `status`, `overdue`, `assignee`, `work`) | due label, status label, Late mark (**D, S**) |
| Meena Hisaab (`meena-hisaab`) | ₹1,42,600 (lakh grouping), 58 jobs, ₹2,459 per job; Spent, Kept, Pending ₹9,300 4 jobs; 6 months; work types; Jobs by technician | `GET /api/hisaab`, same shapes as Imran with `people.kind:"technicians"`. Same gaps: **M (Indian grouping), D, S, P; technician `name_hi` MISSING (N)** | same |
| Raju Jobs (`raju-jobs`, `mic-permission`, `network`, `no-mic`, `listening`, `thinking`, `type-mode`) | "Open jobs · 7", rows "141 Sharma ji · Swift", work, "Raju", "Due tomorrow", status, Late | `GET /api/jobs` rows | splits open from finished (`filter`), counts "· 7", builds `whoWhen` (`dueLabel`), maps status and overdue to marks; weekday labels ("Due Mon") not produced by `dueLabel` (**G, D, S**) |
| | "Chain set, estimate ₹1,800" | `work{hi,en}` only. Estimate is not in the summary (**X, M**) | cannot show it |
| Raju job 141 (`raju-job141`) | plate "DL 3C AB 1234", Completed, Confirmed, Repeat, Assigned, Due "Sun, Nov 29" | `job.plate_last4` only ("1234"). **Full plate MISSING (N).** `confirmed`, `is_repeat`, `assignee`, `due` raw (**D, S**) | maps booleans to chips and enum to label, formats due |
| | Complaint, Total ₹1,200, Payment Paid | `complaint_t`, `total`, `payment` (**M, S**) | format and map |
| | Timeline row: "Meena 10:05 Opened the job card New", "Raju 10:42 quote, Estimate ₹1,500 · not added to total, In progress", "Cost request · OK by Meena, 10:50" | `author(_hi)`, `at`, `text{hi,en}`, `amount`, `amount_kind`, `status`, `decision`, `decided_by(_hi)`, `decided_at` | `stamp()` (name · time), amount marks (`amountMark`), builds "Estimate … · not added to total" and "Cost request · OK by …, 10:50" (**T, M, D, S**) |
| | "Amount changed by Raju, 12:11", struck ₹1,500 then ₹1,200 | `old_amount`, `changed_by(_hi)`; no timestamp for the change except the job's `changes[]` (**T, D**) | builds the sentence, finds the corrected row |
| | "Removed by Salim, 12:16" | `deleted_by(_hi)`, `deleted_at` (**T, D**) | builds sentence |
| | "Payment note · total stays ₹1,200", Confirmed, "Employer attested", footer "Only Meena can change this job now…" | `amount_kind:"payment"`, `confirmed_by(_hi)`, `confirmed_at`. Sentences **MISSING (T)** | builds the captions, role-aware text (names the manager) |
| Raju Mera kaam (`raju-mera-kaam`) | Completed 38, Attested 31, Self 7, rows: 141 Swift Today, work, stamp | `MyWork.count`, `counts{employer,self,since}`, `rows[]{job_id,at,customer,vehicle,work,stamp}`. Row has **no job number (X)**; date label **D**; stamp label **S** | `dueLabel`, stamp mark |
| Raju passport (`raju-passport`) | "Raju", "Vehicle technician · since Jun 2026", Completed 38, Employer attested 31, Work by type with bars, Recent work rows "Swift · Nov 2026", stamp | `Passport{name,name_hi,trade,count,rows[{at,work,stamp}]}`. **MISSING (X): employer count, since, shop name, vehicle per row, work-by-type list, bars, month label** | would have to build or drop |
| Replies sheet (`replies`) | every reply line, 14 states | `reply{hi,en}`, `receipt.what/next/reason`. Wording gaps in section 3 | money inside lines; "late" vs "overdue" |
| | Which job?: "141 Sharma ji · Swift", "Raju · 2 min ago" | `question.choices[]{title,subtitle,job}`, `title`/`subtitle` English only; "2 min ago" needs `at` of the latest update **MISSING (D, X)** | builds the line and the relative time |
| | New job (Job 142 made): Vehicle, Complaint, With, Due | `card.job`, `changes[]` | due label, joins |
| | Parts wait · 3 list: "139 Khan sahab · Splendor", "Chain set" | `answer.list[].job` | joins, `work` |

### 2.2 Web

| Screen | Data shown | Field that carries it | Frontend must process |
|---|---|---|---|
| Login, sign-up (`web-login`, `web-signup`), empty (`web-empty`), mic permission (`web-mic-permission`) | Welcome name, three steps, team code, wrong OTP | `Me.user.name`, `SignupResponse.otp`; chrome | none. Header trade chip missing as above (N) |
| Imran jobs (`web-imran-jobs`, `web-listening`, `web-imran-menu`) | "94 finished jobs · Sat, Nov 28", tabs All 94, Pending 2, This week 9, search | **MISSING (G, X).** No counts, no documented filter params (`?payment=pending` returned 200; I did not check whether it filtered); the doc says to filter on the client | counts jobs, filters by `payment`, by week, searches text |
| | table: Today header, time "11:40" (24 h, zero-padded "09:15"), customer · place, work, amount, payment | `at`, `customer`, `work`, `total`, `payment`. Place MISSING (N); `timeLabel` produces 12 h "9:15" or "6:05" (**D**) | groups by day, formats, maps |
| | "Just saved" chip | frontend state (saved job id) | none |
| | right column: Pending money ₹1,450 · 2 jobs, two rows with "Nov 27 · geyser…", Received; This month Earned ₹14,250, Jobs 21 | `summary.pending`, `pending_jobs`; Earned comes from **Hisaab** (`earned.value`), not from `summary.received` (that is received money, a different number) (**M, X**) | two extra calls, formats, joins |
| | Export | `GET /api/jobs/export.csv` | none |
| Imran customer (`web-imran-customer`) | "Sharma ji · Sector 12", "Customer since Aug 2026", selected job panel, "All jobs here · 3 jobs", From Sharma ji: Jobs 3, Earned ₹1,050, Pending ₹0 | `CustomerPage{customer{name,name_hi,place,place_hi,since ISO}, jobs[], stats{jobs,earned,paid,pending}, latest}` | "since" label from an ISO date (**D**), money (**M**), the "3 jobs" string, per-row date label; **Parts cost "Not said" MISSING (X)** (job detail has no parts cost) |
| | "Visited 2 times. Last time:…" in the voice panel | `say` reply | none |
| Imran Hisaab (`web-imran-hisaab`) | same as mobile plus a month picker "November 2026 / October 2026", a Pending money side list with "Received" buttons | `GET /api/hisaab?month=`. **Available months list MISSING (X).** All mobile gaps (**M, D, S, P, N**) | all formatting and percentages |
| Imran Ask (`web-imran-ask`) | 50 kept messages, tiles, tables, bar chart "Jun 1 – Nov 28 · 94 jobs · Nov runs to today", "Not available yet" reply, "What I can answer" panel | `GET /api/ask` `messages[]` | per-message result drawing: `figures` to tiles, `table` to rows with labels, `series` to bars; chart month labels, percent, "94 jobs" total **MISSING (G, P, X)** |
| Meena home (`web-meena-home`, `web-meena-cost`) | "Meena Service Centre · Sat, Nov 28", Today line, 4 tiles with small captions, Awaiting your OK table (number, customer · vehicle, Done by + time "14:40", Total, Payment, OK), OK all (2) | `summary` (`counts`, `to_confirm[]`: `completed_at`, `assignee`, `total`, `payment`) | time label (**D**), payment label (**S**), money (**M**); `today.line` wrong content (**X**) |
| | Cost requests table | **MISSING (X)** as above | none |
| | Team today: Raju 2 open, 0 done today | `by_technician[]{name,name_hi,open,done_today}` | avatar letter, "2 open"/"0 done today" strings (**T**), no bars here |
| | Pending money ₹9,300 · 4 jobs, rows "134 Reddy ji · i20 ₹2,800" | **MISSING for a manager (X, M)** | none possible |
| | Voice panel: "Kitne job parts ke wait mein hain?", "Waiting for parts · 3" list | `say` answer `list[].job`, `reply` | joins |
| Meena board (`web-meena-board`) | "8 open", columns New 2 / In progress 3 / Waiting for parts 3 / Completed today 2, cards with number, customer · vehicle, complaint, avatar, assignee, due, Late, Repeat, Just made; Completed cards "Total ₹2,800", Awaiting OK, Pending/Paid | `GET /api/jobs` flat list: `status`, `overdue`, `is_repeat`, `due`, `assignee`, `work`, `total`, `confirmed`, `payment`. **Column counts and "Completed today" membership MISSING (G)** | groups by status, counts, decides "completed today" (needs India-day compare), card sort order, due label, marks |
| Meena late (`web-meena-late`, `web-salim-history`, `web-raju-jobs`) | tabs Open 7, New 1, In progress 3, Waiting 3, Late 2, Completed today 2; table: No., customer · vehicle, **full plate "UP 16 BT 0907"**, complaint or latest, With, Due, Status, Late | `counts` has only open, overdue, waiting_parts, to_confirm. **new, in_progress, completed_today counts MISSING (G)**; **full plate MISSING (N)** | counts, filters, due label ("Tomorrow", "Mon", "Nov 26" (**D**)), status label |
| | Search name, plate or number | client side only | filters |
| | "With you" side panel (Raju): his own open jobs | **MISSING (G).** no "mine" filter or list; `assignee` string match | filters by name |
| | Salim vehicle history answer: "Raju said: aage ke brake pad… Status: in progress. 2 visits before." + "Earlier visits · Swift" table | `say` reply and `earlier[]` (bare string `work`, **D, M, N**) | date and money |
| Meena Hisaab (`web-meena-hisaab`) | like Imran's, ₹1,42,600, Jobs by technician | `GET /api/hisaab` | as Imran |
| Raju job 141 (`web-raju-job141`) | all of mobile job 141 plus Previous/Next, "3rd visit", Money block (Estimate, Charged, Payment, Total, Confirmed, "Meena gave the OK, Sat 18:05"), "Show removed" toggle, Earlier visits | `neighbors{prev_id,next_id}`, `job.visit_number` (integer), `timeline[]`, `items[]`, `earlier[]` | ordinal "3rd"/"तीसरी" (**T**), the whole Money block is assembled from `timeline[]` amounts (**M, T**), "OK given" sentence from `confirmed_by`, `confirmed_at` (**D, T**), filters removed rows |
| Raju My work (`web-raju-mywork`) | tiles 38 / 31 / 7, since "Jun 2026", table with vehicle, work, "Nov 28", stamp, Public work page `…/w/r7Qx2mPa9`, Copy link, Open page | `MyWork{count,counts,rows,passport_url,passport_token}`. Design link is `/w/<token>`; API gives `/p/<token>` (mismatch, **N**) | date labels, "since" label, stamp label, builds the display URL |
| Passport (`web-passport`) | "31 jobs confirmed by the employer", Jobs completed, Employer attested, Working since "Jun 2026", Work by type with bars (Brakes 12 … Other work 4), Recent work table (work, vehicle, month "Nov 2026", stamp) | `Passport{name,name_hi,trade,count,rows[{at,work,stamp}]}`. **MISSING (X): employer count, since, shop name, work-by-type, bar %, vehicle, month label.** Note: the design's "Money" column shows a job count, not rupees, and the public page must carry no prices | cannot show most of the page |
| Voice panel states (`web-voice-states`) | ready, saved, no job, correction, no mic, undo, duplicate, not understood, locked, listening 0:18 "18 s left · stops by itself at 25 s", several jobs, amount unclear, nothing heard, sab theek hai, heard, which job, two amounts, no network, not yet | `reply`, `receipt{status,what,reason,warnings,next}`, `card` | "Which job" relative time ("you, 2 min ago") needs `at` + author **MISSING (D)**; countdown text is chrome; "Amount changed from ₹1,500 to ₹1,200" comes inside `reply` unformatted ("₹1500") (**M**) |

## 3. Wording differences between design and API (not just missing fields)

| Where | Design | API today |
|---|---|---|
| Late count reply | "2 jobs are late." | "2 jobs are overdue." (`reply.en`) |
| History reply (en) | "Visited 2 times. Last time: pankhe ka regulator badla." | "2 earlier jobs. The last one is read out." (the Hindi reply matches the design) |
| Money in any reply | `₹1,500`, Hindi "450 रुपये", lakh grouping `₹1,42,600` | `₹1500`, `₹3800`; `lib/format.js money()` groups in thousands ("₹142,600"), which contradicts the design |
| Time of day | 24 h "09:15", "18:05" | frontend `timeLabel` gives 12 h "9:15", "6:05" |
| Due words | "Tomorrow", "Today", "Mon", "Nov 26" (web hi "26 नवं") | frontend `dueLabel` has no weekday case and no short Hindi month |
| Status Completed | "Completed" (hi "Complete") | frontend strings "Done" / "पूरा" |
| Manager Today line | "2 jobs completed, 6 updates, 1 new job." | "7 open, 3 waiting for parts, 2 completed today." |
| Other-work label | "दूसरे काम" | `OTHER_WORK_LABEL` "बाकी काम" |
| Passport link | `…/w/<token>` | `/p/<token>` |

## 4. Where the frontend processes data today (to delete once the backend sends it)

| File | What it does |
|---|---|
| `frontend/src/lib/format.js` | `money` (thousands comma), `dateLabel`, `shortDate`, `monthLabel`, `dayLabel`, `dueLabel`, `timeLabel`, `istDay`, `dayDiff`, `initial` |
| `features/jobs/JobList.jsx` | sorts by `at`, groups by India day, builds the day header, splits open and finished, counts "Open · n" |
| `features/jobs/rows.jsx` | `PAYMENT_MARK`, fallback name, formats `total` |
| `features/job/meta.js` | `whoWhen`, `customerVehicle`, `whenLabel`, `stamp`, `amountMark` (status and payment to mark) |
| `features/job/JobPanel.jsx` | hides removed rows, finds the corrected row, "place · day", `PAYMENT_MARK`, splits cost requests from updates, parts-cost text |
| `features/job/Timeline.jsx`, `CostRequest.jsx` | money formatting, "changed by" text, removed text |
| `features/summary/SoloSummary.jsx` | `weekRange` (slices ISO strings), bar heights (`Math.max`, `Math.round`), month name, money, pending date |
| `features/summary/ManagerSummary.jsx` | `who` join, bar share percent per technician, money |
| `features/mywork/WorkList.jsx` | date label, joins customer and vehicle |
| `features/voice/SavedView.jsx`, `AnswerView.jsx`, `JobChoiceRow.jsx`, `shared.js` | digs amount, kind, payment, status out of `changes[]`; builds titles, due labels, author lines, money |
| `api/live/normalize.js` | `normalizeSavedCard` (heading, amount from changes), `normalizeSummary` (recounts tiles), `normalizeQuestionCard` (infers yes/no form), token from URL |
| `components/kk/Avatar.jsx` | initial letter |
| `features/start/parts.jsx` | formats the typed mobile (input formatting; acceptable) |

Not built yet in the frontend (no feature folder): Hisaab, Ask, Customer page, Board, public web Passport.

## 5. Ranked backend changes (concrete, minimal, additive; fields are only added)

Add one small formatter module in `shared/` (`fmtMoney`, `dayLabel`, `timeLabel`, `dueLabel`, `monthLabel`, `ordinal`) used by the routes and by `say/reply.ts`. The backend already has India-day logic (`time.ts`) and `{hi,en}` Lines, so this is a mapper layer, not new logic.

1. **Money, everywhere.** For every rupee field `X` add `X_label: string` with Indian grouping and the rupee sign: `total_label` ("₹1,42,600"), `paid_label`, `due_amount_label`, `amount_label`, `old_amount_label`, `earned.value_label`, `average_label`, `last_month_label`, `spent`, `kept`, `pending`, `months[].earned_label/spent_label`, `work_types[].value_label`, `people.rows[].value_label`, `stats.*_label`, `received_label`, `weeks[].earned_label`, insight `figures[].label` and `rows[].value_label`. English `₹1,500`; for Hindi sentences ("450 रुपये") send the Line. Fix `say/reply.ts` and `replyAsk.ts` to use the same formatter so `reply` never says `₹3800`.
2. **Date, time and due labels as `{hi,en}`.** On `JobSummary`: `day_label` (group header: "Today · Sat, Nov 28", "Yesterday · Fri, Nov 27", "Wed, Nov 25"; hi "आज · शनि, 28 नवंबर"), `time_label` ("11:40", 24 h), `due_label` ("Today", "Tomorrow", "Mon", "Nov 26"; hi "आज", "कल", "सोम", "26 नवं"), `completed_time_label`. On `TimelineItem`: `time_label`, and `at_label` ("Yesterday · 11:40"); plus `decided_time_label`, `deleted_time_label`, `changed_time_label`. On `earlier[]`, `list[]`, `MyWork.rows[]`, `Passport.rows[]` (`month_label` "Nov 2026"): `date_label` ("Oct 14"). On `counts.since`, `customer.since`: `since_label` ("Jun 2026"). On Hisaab `months[]` and `Money.weeks[]`: `label` ("Jun", "2–8 Nov"). Add `period_label` ("Nov 1 – 28, 2026") to `Hisaab`. Add `Hisaab.available_months[{month,label}]` for the picker.
3. **Status, payment and stamp labels.** `JobSummary.status_label: Line` ("Completed"), `payment_label: Line|null` ("Paid", "Pending", "Part paid") and `payment_text: Line|null` ("Received", job page), `late_label`, `TimelineItem.status_label`, `amount_kind_label` ("Estimate", "Charged", "Payment note", "Parts cost"), `MyWork.rows[].stamp_label`, `Passport.rows[].stamp_label`. Send `mark` as the enum the badge colour needs; the label is text.
4. **Grouped, sorted, counted jobs list.** `GET /api/jobs` adds `groups: [{key, label: Line, count, job_ids}]` (solo: day groups newest first; team: "Open · 7" then "Finished"), `view=board` returns the status columns (New, In progress, Waiting for parts, Completed today) with counts, and `tabs: {all, pending, this_week}` plus `finished_label` ("94 finished jobs"). Add `?q=` search server-side. Sort stays server side (latest activity first). Also add `counts.new`, `counts.in_progress`, `counts.completed_today` to `/api/summary`, and a `mine` filter (`?assignee=me`).
5. **Hisaab and chat in display form.** `work_types[].label: Line`, `bar` (0 to 100), `jobs_label` ("6 jobs"/"6 job"); `months[].bar_earned`, `bar_spent`; `people.rows[]` gain `name_hi`, `place`, `place_hi`, `bar`, `jobs_label`; `earned.line: Line` ("21 jobs · ₹679 per job · Oct ₹16,900"), `pending.line`; `InsightResult` rows gain `label_t: Line`, `value_label`, `bar`; `series` rows get month labels. Fix Hindi/English parity of the reply text.
6. **Manager home data that does not exist.** `summary.today` adds `updates` and `new_jobs` and a `home_line: Line` ("2 jobs completed, 6 updates, 1 new job."); new `summary.cost_requests[]` (`job`, `update_id`, `text: Line`, `amount`, `amount_label`, `by`, `by_hi`, `time_label`, `caption: Line` "Deepak · estimate ₹350 · work is not waiting"); new `summary.pending {value, label, count, count_label, jobs[]}` for the manager (the solo summary already has it, as `pending` and `pending_jobs`); `by_technician[]` adds `bar`, `open_label`, `done_label`, `initial`.
7. **Job page: ledger, captions, identity of the job.** `JobDetail.money_ledger: {estimate_label, charged_label, payment_label, total_label, struck_label, confirmed_line: Line}` (the "Meena gave the OK, Sat 18:05" line); each `TimelineItem.caption: Line | null` for the grey lines ("Estimate ₹1,500 · not added to total", "Cost request · OK by Meena, 10:50", "Amount changed by Raju, 12:11", "Removed by Salim, 12:16", "Payment note · total stays ₹1,200"); `job.plate` (full number) and `job.plate_label`; `job.place`, `job.place_hi` also on `JobSummary` (rows show "Sharma ji · Sector 12"); `job.visit_label: Line` ("3rd visit", "तीसरी visit"); `job.parts_cost` and `parts_cost_label` (the customer page shows "Not said"); `earlier[].work` becomes `Line`, add `date_label`, `amount_label`; `ago_label` on `question.choices` ("2 min ago").
8. **Passport, My work, and the person.** `Passport` adds `shop_name`, `counts{employer, self}`, `since_label`, `employer_line: Line` ("31 jobs confirmed by the employer"), `work_types[{label, jobs, jobs_label, bar}]`, and per row `vehicle`, `vehicle_hi`, `month_label`. `MyWork.rows[]` adds `number` (job number), `date_label`, `stamp_label`; `MyWork` adds `display_url` (design shows `/w/<token>`; the API gives `/p/<token>`; pick one). `Me.user` adds `phone`, `phone_label` ("+91 90000 00001"), `trade: Line`, `kind_label: Line` ("Electrician · works alone"), `initial`. Also give answer-row `title`/`subtitle` in both scripts (`title_t`, `subtitle_t`) in place of the English-only strings.

## 6. Open decisions for Wilson

- Hindi money: one rupee sign everywhere (`₹450`), or "450 रुपये" in sentences as the design's Hindi reply does. The tables assume both: `X_label` is `₹…` and `reply.hi` uses रुपये.
- The design's "Earned this month" (completed jobs, paid or not) differs from `summary.received` (paid only). Web Jobs and Hisaab use "Earned"; keep `received` for the Paid tile.
- Static screen chrome ("Earned", "Pending money", "Month by month") stays in frontend strings; only values that depend on data move to the backend.
- Hindi short months differ by screen: full on mobile ("सितंबर"), truncated on web ("सितं"). Send the label from `lang` plus a `wide` flag, or send both forms in the Line.

## 7. Not checked

The design's `hi-*` mobile files not in the local download were read only for the screens in section 2 (jobs, home, job 141, Hisaab, passport and the web job, Hisaab, My work, board and customer). The remaining Hindi twins were assumed to mirror their English ones. The dev DB lacks the designs' demo rows (job 141 has no timeline in the dev data), so timeline field presence was checked on job 128 and on the type definition. Cost-request and payment calls were not run, because they save data.
