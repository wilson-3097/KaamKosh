# Design decisions

Deviations from the agreed docs, with the reason. Newest first.

## 28 Nov: Gupta ji's English place stays "dukaan" (gap doc section 2, Seed)

The gap doc asks for place pairs "Shop"/"दुकान". The Hindi side is seeded (`customer.place_spoken` =
"दुकान", served as `JobDetail.job.place_hi`). The English side stays the stored `customer.place`, "dukaan".

Why: `customer.place` is also what a said place is matched against (`say/parser.ts`, `say/checks.ts`). Seeded
as "Shop", "Gupta ji dukaan wale, ..." read by the model no longer matched him, and a second Gupta ji was
made. The test "Gupta ji's place reads dukaan / दुकान ..." in `backend/src/routes/say.test.ts` guards this.

To show "Shop" on the English screens: add an English place beside the stored one (for example
`customer.place_en`, served as a new field), or match a said place against `place_spoken` as well.
