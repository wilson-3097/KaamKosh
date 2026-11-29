# The golden set (Phase 8)

`backend/src/say/golden.ts` holds sentences a shop says, in Hinglish, English and Devanagari, from a mechanic, an electrician, a plumber, an AC repairer and a mobile repairer, each with what it means (the intent, the customer or vehicle, the amount and its kind, the payment, the status, the due day, an advance or a discount). They are written from what the speaker means, not from what the parser answers.

`backend/src/say/golden.test.ts` reads every sentence with the rules (`parse` then `check`) in every `npm run check`, and keeps a ratchet against `golden.baseline.json`:
- a sentence that is read as meant must never fail;
- a known miss that starts passing fails the check until it is removed from the baseline (`UPDATE_GOLDEN=1 node --test src/say/golden.test.ts` rewrites it);
- known misses do not block a push, so a new sentence can be added before its fix.

Written on 28 Nov: 124 sentences, 122 read as meant. The first run of 84 found eight wrong readings (a number said in words after a vehicle name was not money; "job 141 hata do" was no removal; "waiting for parts" and "पार्ट्स का इंतज़ार" were no status; "bill 1000 tha, 100 kam kiye" was no discount); a second batch of 40 natural sentences found five more. All were fixed. Known misses: "Mehta ji ke 1200 aaye" (money received) and "pichhle hafte kya kya kiya tha ... mein" (a history question).

The model path is not in the check (it needs keys and spends quota); the real-model run of this set, with wrong rupees saved which must be zero, is for the final pass with real keys.

## 29 Nov: 474 sentences

`golden.more.ts` adds 130 hand-written sentences (amounts said many ways, payment words, statuses, due days, speech-to-text noise on names, questions, corrections, an electrician's day, Kannada, Bengali and Tamil) and 220 generated ones: every customer and vehicle of the two sample shops against 15 (team) or 10 (solo) fixed sentence shapes. The first run found 13 misses; seven were fixed (gpay and phonepe payments, "paise kal denge", "is ready", pending counts, a name the speech service spelled badly beside an exact vehicle, a discount said before the bill). Six stay on the baseline: "will be ready by tomorrow" (English due day), "Sarma ji" and "Splender" typos, "aaj kitne job hain", "2 fan ... 900 each", and "Swiftt".

