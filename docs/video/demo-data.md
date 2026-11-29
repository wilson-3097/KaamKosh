# Demo data for the video

What the seed puts in the two demo shops, job by job, and what each one is there for. Seeded by
`backend/src/seed.ts` (the recent jobs) and `backend/src/seedHistory.ts` (the six months behind them).
Everything below was read from a seed at the test clock, **28 Nov 2026 12:00 India time**; "days ago" counts
from the seed day. Each job moves with the seed day, so after a reseed on another day open the Insights page
once and check the numbers before you film (a job that crosses a month end changes that month's bar).

## Logins

| Who | Phone | OTP | Screen |
|---|---|---|---|
| Imran (solo electrician) | 9000000001 | 1111 | **mobile** |
| Meena (manager, service centre) | 9000000002 | 2222 | **web** |
| Raju (technician) | 9000000003 | 3333 | mobile |
| Salim (technician) | 9000000004 | 4444 | mobile |
| Deepak (technician) | 9000000005 | 5555 | mobile |

The four judge kits (Imran 9000010001..4 / 710x, Raju 9000020001..4 / 720x, Meena 9000030001..4 / 730x) carry
the same data in their own shops. They were not changed apart from sharing this seed.

## Reseed (one line each)

Local database:

```bash
cd backend && node --env-file-if-exists=../.env src/seed.ts --reset
```

Live (Supabase). It reads the URL from `.env` and never prints it:

```bash
set -a; . ./.env; set +a; DATABASE_URL="$SUPABASE_DATABASE_URL" node backend/src/seed.ts --reset
```

`--reset` wipes every shop and sessions first, so log in again afterwards.

---

## Imran (solo, mobile): 40 jobs

37 finished, 3 open. Six months of history (jobs 1 to 27) and the staged recent jobs (28 to 40).

### The jobs to use on screen

| # | Customer | Work | Status | Billed | Cost | Paid | Days ago | Why it is there / scenario |
|---|---|---|---|---|---|---|---|---|
| 39 | Deshmukh ji | naye flat ki wiring chalu hai | in progress | no bill yet | 0 | 0 | 2 | **An open job to update by voice** ("Deshmukh ji ka kaam ho gaya, 3000 liye") |
| 35 | Rane ji | ghar ki wiring shuru ki | in progress | ₹7,500 | 0 | ₹2,000 | 5 | **Advance** ("do hazaar advance mile"), part paid, open job; ₹5,500 still due |
| 40 | Patil ji | inverter | waiting parts | estimate ₹5,500 (not billed) | 0 | 0 | 1 | **An estimate waiting** for the customer's yes |
| 32 | Bose ji | do fan lagaye | done | ₹1,400 | ₹500 | 0 | 9 | **Completed, unpaid**: "Bose ji ne 1400 de diye" |
| 29 | Mehta ji | kitchen ki wiring badli | done | ₹2,400 | ₹2,900 | 0 | 21 | **Loss job** and unpaid (cost is more than the bill) |
| 36 | Joglekar ji | DB box aur wiring badli | done | ₹3,500 | ₹1,600 | ₹2,000 | 4 | **Part paid**: ₹1,500 left ("Joglekar ji ne 1500 de diye") |
| 33 | Kapadia ji | inverter aur battery lagayi | done | ₹7,800 | ₹5,400 | ₹7,800 | 8 | **Big ticket, thin margin** (₹2,400 kept) |
| 34 | Sharma ji | pankhe ka regulator badla | done | ₹300 | ₹450 | ₹300 | 6 | **Small loss job**; **repeat customer** with an older job (#25), "Sharma ji ka pehle kya hua tha?" |
| 38 | Mehra ji | switch board ki wiring theek ki | done | ₹1,100 | 0 | ₹1,100 | 2 | **Sound-alike of Mehta ji** (see note 2) |
| 26 | Bose ji | inverter and battery (Oct) | done | ₹600 | ₹5,200 | ₹600 | 37 | **The October loss month** (the cost is not a typo: a battery bought for the job) |
| 23, 29 | Mehta ji | Oct and Nov | done | ₹850, ₹2,400 | ₹300, ₹2,900 | | 53, 21 | **Repeat customer**: "Mehta ji ka pehle kya hua tha?" reads back the October job (#23) before the unpaid wiring job |

Other recent finished jobs (all paid): #28 Rao ji MCB ₹450 (cost 180), #30 Yadav ji tube light ₹150,
#31 Gupta ji shop meter board ₹1,800, #37 Nair ji socket ₹200.

Older loss jobs in the history: #9 Saxena ji (24 Jul, ₹1,050 billed, ₹1,260 cost) and #18 Pandey ji
(1 Sep, ₹600 billed, ₹720 cost).

### Insights headline numbers (Imran)

- **Whole period** (2 Jun to 28 Nov): 37 jobs, **billed ₹41,350, cost ₹23,740, profit ₹17,610, pending ₹10,800 on 4 jobs**.
- **This month** (1 to 28 Nov): billed ₹19,100 on 10 jobs (₹1,910 a job), spent ₹11,030, kept ₹8,070. Last October to the same day: ₹4,150.
- **Loss month: October**. Billed ₹4,150, cost ₹5,970, **loss ₹1,820**.
- Bars (billed / cost): Jun 3,900 / 900; Jul 2,550 / 1,320; Aug 9,600 / 3,190; Sep 2,050 / 1,330; **Oct 4,150 / 5,970**; Nov 19,100 / 11,030.
- Pending money (4): Rane ji ₹5,500, Mehta ji ₹2,400, Joglekar ji ₹1,500, Bose ji ₹1,400.
- Biggest work this month: inverter and battery ₹7,800, wiring ₹7,000 (3 jobs), switches and sockets ₹2,000, fans ₹1,700.

---

## Meena (service centre, web): 45 jobs

Jobs 97 to 141. Raju, Salim and Deepak are her technicians. 38 finished, 7 open.

### The jobs to use on screen

| # | Customer | Vehicle / work | Status | Who | Billed | Cost | Paid | Why it is there / scenario |
|---|---|---|---|---|---|---|---|---|
| 133 | Dubey ji | Dzire, service aur wash | done, not confirmed | Salim | ₹1,500 | 0 | 0 | **Awaiting the manager's OK** (confirm it), money still due |
| 134 | Thomas ji | Access, brake oil badla | done, not confirmed | Deepak | ₹600 | 0 | 0 | **Awaiting the manager's OK**, money still due |
| 138 | Iyer ji | i20, battery (start nahi hoti) | waiting parts | Raju | estimate ₹4,500 | | | **Pending cost request**: the technician asks for the manager's yes on a ₹4,500 battery |
| 139 | Khan sahab | Splendor, chain set | waiting parts | Deepak | estimate ₹1,800 | | | **Second cost request**, and **late** (due 27 Nov) |
| 136 | Patel ji | Alto, AC thanda nahi karta | in progress | Deepak | | | | **Late job** (due 26 Nov, gas leak found) |
| 135 | Singh ji | Bolero, gaadi bandh ho jaati hai | in progress | nobody | | | | **Unassigned**, due today: "Singh ji ki Bolero Salim ko do" |
| 137 | Joshi ji | Pulsar, chain se awaaz | waiting parts | nobody | | | | **Unassigned** too, due 30 Nov |
| 140 | Sharma ji | WagonR, service due | in progress | Salim | | | | Open job of Salim |
| 141 | Sharma ji | Swift, brake se awaaz | new | Raju | | | | Open job of Raju, today. **Repeat vehicle**: the Swift has jobs #120 (oil, ₹1,100) and #128 (clutch plate, ₹3,600) before this one |
| 130 | Naik ji | Platina, silencer theek kiya | done | Salim | ₹700 | ₹1,400 | 0 | **Loss job** and unpaid (marked pending) |
| 119 | Chopra ji | Creta, battery badli | done | Deepak | ₹3,200 | ₹9,500 | ₹3,200 | **The October loss month** (parts cost far above the bill) |
| 123 | Hegde ji | Tiago, tyre badle | done | Raju | ₹2,400 | ₹1,500 | ₹2,400 | Thin margin |
| 128 | Sharma ji | Swift, clutch plate | done | Deepak | ₹3,600 | 0 | ₹3,600 | Large job, repeat vehicle |
| 125, 131, 134 | Jain ji, Pillai ji, Thomas ji | AC gas ₹1,800, headlight ₹600, brake oil ₹600 | done | Deepak | | | | Deepak's four November jobs (with 128) |

Other recent finished jobs (confirmed, paid): #117 to #127, #129, #131, #132 in the ₹350 to ₹2,400 range.
Older loss jobs: #99 Shetty ji (Jun, ₹1,550 billed, ₹1,860 cost) and #108 Tripathi ji (Aug, ₹2,050 billed, ₹2,460 cost).

### Insights headline numbers (Meena)

- **Whole period** (1 Jun to 28 Nov): 38 jobs, **billed ₹54,700, cost ₹27,580, profit ₹27,120, pending ₹2,800 on 3 jobs** (Dubey ji ₹1,500, Naik ji ₹700, Thomas ji ₹600).
- **This month**: billed ₹11,950 on 10 jobs (₹1,195 a job), spent ₹2,770, kept ₹9,180. October to the same day: ₹10,050.
- **Loss month: October**. Billed ₹10,800, cost ₹11,600, **loss ₹800** (job 119 alone cost ₹9,500).
- Bars (billed / cost): Jun 9,000 / 3,910; Jul 7,600 / 3,520; Aug 7,100 / 4,840; Sep 8,250 / 940; **Oct 10,800 / 11,600**; Nov 11,950 / 2,770.
- **Who did most work this month: Deepak**, 4 jobs, ₹6,600. Then Raju 3 jobs ₹2,800, Salim 3 jobs ₹2,550.
- Work this month: engine oil ₹3,800 (3 jobs), clutch and gears ₹3,600, brakes ₹600, other ₹3,950 (5 jobs).

---

## Notes and what is not staged

1. **A discount is not staged.** There is no seeded job with a bill below its estimate. Say one on camera
   ("kaam ho gaya, 3000 liye, 500 chhod diye") and read the receipt; I did not test that sentence.
2. **Mehta ji and Mehra ji** are two customers one letter apart. A sentence naming either goes to the right
   customer (tested: "Mehra ji ne 500 de diye" and "Mehta ji ne 2400 de diye" each save on their own). The app does
   **not** ask "which one?" for them. In a solo shop an unknown name simply starts a new customer.
3. **The "New job" choice** appears in a team shop when a customer has two open jobs: Raju says
   "Sharma ji ki gaadi, kaam ho gaya" and gets "Which job?" with the Swift job, the WagonR job and New job. Imran
   has no customer with two open jobs, so it does not appear in his shop. Use Meena's side (Raju's phone) for it.
4. **Imran's older months are small** (₹2,000 to ₹9,600 billed a month) next to November's ₹19,100 (Kapadia ji's
   ₹7,800 and Joglekar ji's ₹3,500 are in it). The October loss bar is clear; the other bars are low but visible.
5. The Rane ji advance reads as a ₹7,500 job with ₹2,000 paid because a "total" update is seeded before the advance. An
   advance with no bill at all would read as total = ₹2,000 (known limit of how a job's total is derived).
6. Judge kits were not touched; they get the same Imran and Meena shops as above.
