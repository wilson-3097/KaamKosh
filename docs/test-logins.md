# Test logins (no sign-up needed)

Give these to testers and judges. Log in with the mobile number and the OTP; no SMS is sent. They exist in the seeded
database (`backend/src/config.ts`, `TEAM_LOGINS` and `JUDGE_KITS`). Their OTPs are published by design, so the
per-number wrong-OTP limit skips them.

## The demo team

| Name | Role | Mobile | OTP | What they see |
|---|---|---|---|---|
| Imran | Works alone (solo) | 9000000001 | 1111 | Own jobs, own money |
| Meena | Manager of the garage team | 9000000002 | 2222 | The team's jobs, cost requests, Hisaab, pending money, customers |
| Raju | Technician | 9000000003 | 3333 | Own jobs only, no money screens |
| Salim | Technician | 9000000004 | 4444 | Same as Raju |
| Deepak | Technician | 9000000005 | 5555 | Same as Raju |

Meena, Raju, Salim and Deepak share one shop. Imran has his own.

## Judge kits (one private shop each, so judges do not overwrite each other)

| Kit | Imran (solo) | Raju (technician) | Meena (manager) |
|---|---|---|---|
| 1 | 9000010001 / 7101 | 9000020001 / 7201 | 9000030001 / 7301 |
| 2 | 9000010002 / 7102 | 9000020002 / 7202 | 9000030002 / 7302 |
| 3 | 9000010003 / 7103 | 9000020003 / 7203 | 9000030003 / 7303 |
| 4 | 9000010004 / 7104 | 9000020004 / 7204 | 9000030004 / 7304 |

Raju and Meena of one kit share a shop; Imran's is separate.

## Things to try

- Type or speak: "Sharma ji ki Swift ka brake pad badla 1800, 500 mile" (Hindi or English).
- Meena: Jobs, Pending, Hisaab, the Filter sheet (when drawn), "kaun se job late hain".
- Raju: "mera aaj ka kaam", then a sentence with an amount (he can ask for a cost; Meena approves).
- Imran: "Mehta ji ka bill 3000 tha, galti se 2400 likha" (edits the old job), "Gupta ji ka hata do" (removes it, then "undo").

Sign-up is left for later: new accounts need a code delivered by SMS, which is not built. The sign-up code goes to the
server log only (`docs/api_completion.md` section 33).
