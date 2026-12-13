# Voice test sentences

The sentences used to check the voice flow (12 Dec 2026). Log in as Imran (solo) unless a row says otherwise. Amounts said are taken as received unless a pending word is said (baaki, pending, udhaar, abhi nahi mila, later, baad mein).

## 1. Correct sentence: read back, 4 s countdown, saved, no mic reopen

| Say | Expected |
|---|---|
| Mehta ji ke yahan motor theek kiya 200 rupaye liye | Bill 200, paid 200 |
| Sharma ji fan lagaya 800 | Bill 800, paid 800 |
| Gupta ji fan lagaya 800 baaki | Bill 800, paid 0, due 800 |
| Mehta ji parts cost 300, my labour charge 800 | Bill 800, paid 800, cost 300, profit 500 |
| Mehta ji labour 500, parts 300, received 1000 | Bill 1000, paid 1000, cost 800, profit 200 |
| Mehta ji labour 500, parts 300, billed 2000, 500 pending | Bill 2000, paid 1500, due 500, cost 800, profit 1200 |
| Iqbal ji ka bill 3000, parts 1000, 2000 pending | Bill 3000, paid 1000, due 2000, cost 1000 |
| Rane ji bill 3000, 1500 mile | Paid 1500, due 1500 |
| Mehta ji mazdoori do sau, saman teen sau, ek hazaar liye | Bill 1000, paid 1000, cost 500 |
| मेहता जी मज़दूरी दो सौ, सामान तीन सौ, हज़ार लिए | Bill 1000, paid 1000, cost 500 |
| Verma ji fan 400, mixer 250, 2500 lunga | Bill 2500, paid 2500 |
| Verma ji fan 400, mixer 250, 2500 lunga, abhi nahi mila | Bill 2500, due 2500 |

## 2. Unclear: the voice screen stays open, asks, and listens by itself

| Say | App asks | Then say | Expected |
|---|---|---|---|
| Dubey ji ka tv theek kiya | Amount? | tv theek karne ke 500 | Dubey ji, bill 500, paid 500, no second question |
| दुबे जी का टीवी ठीक किया | Amount? | टीवी ठीक करने के 500 | Same, in Devanagari |
| Fixed the TV at Dubey ji's place | Amount? | 500 for the TV | Same, in English |
| unke yahan light lagayi 200 liye (just after a Mehta ji turn) | Nothing, or "Mehta ji ke liye?" | haan | Saved on Mehta ji, bill 200 |
| light lagayi 200 liye (no customer known) | Who is this job for? | Mehta ji | Saved on Mehta ji, bill 200 |
| asdf qwerty (gibberish) | Not understood | Mehta ji motor theek kiya 200 liye | Saved, bill 200 |
| Mehta ji ka kaam kiya (no amount) | Amount not understood | 1600 | That job's bill 1600, no new job |
| Mehtaa ji fan lagaya 500 (spelling off) | Did you mean Mehta ji? | haan | Saved on Mehta ji |
| Mehta ji fan lagaya 50000 (absurd amount) | Money check question | nahi, 500 | Bill 500 |
| Mehta ji bill 300, parts 900 (loss) | Loss check question | haan theek hai | Saved with the loss |

## 3. Updating an existing job (from the job page mic)

| Say | Expected |
|---|---|
| bill 900 kar do | Whole bill set to 900 (not added) |
| aur 100 | Bill 1000 |
| parts 400 the | Cost set to 400 |
| Gupta ji ka bill 500 kar do (from Home) | Gupta ji's job bill set to 500 |
| 500 aur mile | A payment of 500 on that job |
| nahi nahi 200 nahi 300 liye, 400 parts ke the (correcting a held read-back) | Bill 300, paid 300, cost 400 |

## 4. Hands-free

| Do | Expected |
|---|---|
| Turn on the Hands-free switch on Home | "Listening for Hey KaamKosh" shows |
| Say: Hey KaamKosh | Dark voice screen opens, "Yes, I am listening" |
| Then any sentence from section 1 | Same flow as a tap |

## 5. Ask (Insights)

| Ask | Shows |
|---|---|
| is mahine kitna kamaya | Total with a daily chart |
| kiska paisa baaki hai | Who owes, with Remind |
| sabse zyada kaam kisne kiya (Meena) | Jobs by technician |
| loss wale job | Loss jobs, tappable |
| last month vs this month | Two bars and the difference |

## 6. Demo script batch (checked by `npm run demo:check`, Latin and Devanagari)

Run in this order on a fresh seed. Imran first, then Raju, then Meena.

| Step | Login | Say (Latin) | Say (Devanagari) |
|---|---|---|---|
| I-2 new customer | Imran | Iqbal ji ke ghar ceiling fan lagaya, 700 liye | इकबाल जी के घर सीलिंग फैन लगाया 700 लिए |
| I-3 correct | Imran | nahi, barah sau | नहीं बारह सौ |
| I-3b edit on the job page | Imran | parts cost 300 | पार्ट्स कॉस्ट 300 |
| I-4 delete | Imran | yeh job galti se bana, hata do | यह जॉब गलती से बना हटा दो |
| I-5 undo | Imran | undo | अनडू |
| I-6 part payment | Imran | Rane ji ne 1500 aur de diye | राणे जी ने 1500 और दे दिए |
| I-7 who owes | Imran | kiska paisa baaki hai? | किसका पैसा बाकी है |
| I-7 who owes (Ask) | Imran | kiska paisa baaki hai? | किसका पैसा बाकी है |
| I-8 last month | Imran | Pichhle mahine kitna kamaya? | पिछले महीने कितना कमाया |
| I-8 this month | Imran | is mahine ka profit kitna hai? | इस महीने का प्रॉफिट कितना है |
| I-0 deck sentence | Imran | Rathi ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile. | राठी जी के यहां फैन बदला पार्ट्स 700 एमसीबी लगाया पार्ट्स 300 3000 का बिल 1500 मिले |
| I-0b context part payment inside job | Imran | Rathi ji ne bache 1500 bhi de diye MCB ke | राठी जी ने बचे 1500 भी दे दिए एमसीबी के |
| I-1 hero | Imran | Verma ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, geyser ke 900 lage, 2500 lunga, baaki | वर्मा जी के यहां फैन के 400 लगे मिक्सर के 250 लगे स्विच के 60 लगे गीजर के 900 लगे 2500 लूंगा बाकी |
| I-7b who owes (after the complex lines) | Imran | kiska paisa baaki hai? | किसका पैसा बाकी है |
| I-7b who owes (Ask, after the complex lines) | Imran | kiska paisa baaki hai? | किसका पैसा बाकी है |
| I-10 history | Imran | Sharma ji ke yahan pehle kya kiya tha? | शर्मा जी के यहां पहले क्या किया था |
| I-11 waiting parts | Imran | Hira ji ke yahan parts ka wait hai | हीरा जी के यहां पार्ट्स का वेट है |
| R-1 my work | Raju | mera aaj ka kaam | मेरा आज का काम |
| R-2 cost request | Raju | Kohli ji ki XUV700, steering rack kharab hai, naya lagana padega, saadhe teen hazaar ka kharcha hai | कोहली जी की XUV700 स्टीयरिंग रैक खराब है नया लगाना पड़ेगा साढ़े तीन हजार का खर्चा है |
| M-2 approve | Meena | Kohli ji ka 3500 manzoor hai, kar do | कोहली जी का 3500 मंजूर है कर दो |
| M-3 assign new | Meena | Rathod ji ki Ecosport Salim ko do | राठौड़ जी की इकोस्पोर्ट सलीम को दे दो |
| M-4 assign running | Meena | Singh ji ki Bolero Deepak ko do | सिंह जी की बोलेरो दीपक को दे दो |
| M-5 new job | Meena | Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai | नया जॉब वर्मा जी की एक्टिवा सेल्फ स्टार्ट नहीं हो रहा राजू को दो कल तक देनी है |
| M-6 phone edit | Meena | Singh ji ka number 9876543210 hai | सिंह जी का नंबर 9876543210 है |
| M-7 delete | Meena | Verma ji ki Activa ka job galti se bana, hata do | वर्मा जी की एक्टिवा का जॉब गलती से बना हटा दो |
| M-7 undo | Meena | undo | अनडू |
| M-8 confirm all | Meena | Sab theek hai | सब ठीक है |
| M-9 earned | Meena | Is mahine kitna kamaya? | इस महीने कितना कमाया |
| M-9 by technician | Meena | Is mahine kisne kitne job kiye? | इस महीने किसने कितने जॉब किए |
| M-9 who owes | Meena | Kiska paisa baaki hai? | किसका पैसा बाकी है |
| M-9 who owes (Jobs mic) | Meena | Kiska paisa baaki hai? | किसका पैसा बाकी है |

## 7. Gemini batch (13 Dec 2026, checked by `LLM_ORDER=gemini npm run acc:e2e`)

New customers, Imran, fresh seed. "Did you mean" rows: tap the new-customer choice.

### Simple

| Say | Expected |
|---|---|
| Arora ji ka switch board badla, 350 liye | Bill 350, paid 350 |
| Kapoor ji ke yahan geyser theek kiya, 900 baaki | Bill 900, due 900 |
| Changed the MCB at Sethi ji's house, got 450 | Bill 450, paid 450 |
| ग्रोवर जी का कूलर ठीक किया, छह सौ मिले | Bill 600, paid 600 |
| Ghosh ji ka motor rewinding kiya, do hazaar paanch sau liye | Bill 2500, paid 2500 |
| Sinha ji ka AC service kiya, 1200 payment done | Did you mean Singh ji? Tap new: bill 1200, paid 1200 |
| Pandey ji ka pankha theek kiya, 500 kal dega | Bill 500, due 500 |
| नेगी जी का इन्वर्टर ठीक किया, 1800 उधार | Bill 1800, due 1800 |
| Bhosle ji, ceiling fan installed, 700, he'll pay tomorrow | Bill 700, due 700 |

### Complex

| Say | Expected |
|---|---|
| Mishra ji ke yahan wiring ki, saman 1200 ka laga, mazdoori 800, 2000 mile | Bill 2000, paid 2000, cost 2000 (labour counts as cost when a received amount is said) |
| Yadav ji inverter battery replaced, battery cost 4000, charged 5500, got 3000, rest next week | Bill 5500, paid 3000, due 2500, cost 4000 |
| Chauhan ji ke yahan fan 300, light 150, switch 50, sab mil gaye | Bill 500, paid 500 |
| भल्ला जी के यहाँ गीज़र लगाया, पार्ट्स 1500, बिल 2500, 1000 मिले बाकी बाद में | Bill 2500, paid 1000, due 1500, cost 1500 |
| Ahuja ji ke ghar poori wiring ka kaam shuru kiya, 5000 advance liya | Paid 5000, in progress |
| Bajaj ji ka 3000 ka kaam kiya, aadha mila | Bill 3000, paid 1500, due 1500 |
| Goyal ji, installed 4 lights at 250 each, paid in full | Bill 1000, paid 1000 |
| Rawat ji ka MCB aur 2 socket lagaye, 650 ka bill, 400 mile, 250 baaki | Bill 650, paid 400, due 250 |
| Shetty ji ke office mein 6 tube light lagayi aur 2 fan regulator, total 1500, payment baad mein | Did you mean Sethi ji? Tap new: bill 1500, due 1500 |
| Mathur ji ka bill 1500 tha, 100 kam kiye, 1400 mile | Bill 1400, paid 1400 |

### Corrections, follow-ups, "he/unhone"

| Say | Then say | Expected |
|---|---|---|
| Ansari ji ka pump theek kiya, 700 liye | nahi nahi 900 liye, 300 parts ke the (while it reads back) | Bill 900, paid 900, cost 300 |
| Fernandes ji fridge repair, 1500 pending | no, he paid 1000, 500 pending (while it reads back) | Bill 1500, paid 1000, due 500 |
| Fixed the doorbell at Lobo ji's place | 250 | Asks amount, then bill 250, paid 250 |
| कामत जी के यहाँ मोटर ठीक की | आठ सौ मिले | Asks amount, then Kamat ji, bill 800 |
| Bedi ji ka geyser lagaya, 2000 ka bill, 1000 mile (tap new on Did you mean) | unhone baaki 1000 bhi de diye | One job, bill 2000, paid 2000 |
| Rewired the hall for Saini ji, 3000 bill, 3000 pending (tap new on Did you mean) | he paid 2000 today | One job, bill 3000, paid 2000, due 1000 |

The automated sets behind these checks (hundreds of rows, all five languages): `backend/src/say/paidDefault.test.ts`, `updateCorpus.test.ts`, `contextCarry.test.ts`, `setVsAdd.test.ts`.

Known gap: a bare "hazaar" ("liye hazaar") is not yet read as 1000; say "ek hazaar".

## 8. Updates, edits and stage variants (13 Dec 2026, rows in `backend/scripts/accuracy/e2e-rows-updates.ts` and `e2e-rows-stage.ts`)

Each row first makes its own job (base A: bill 1000 pending; B: bill 1000 received; C: advance 2000, work running; D: bill 2000, parts 800, 1000 received), then says the sentence. Imran unless noted.

### Bill: set, add work, discount
| Say | Expected |
|---|---|
| (B) Anand ji ka bill 1500 kar do | Bill 1500 (said with the bill word, it is billed and received: paid 1500) |
| (A) Trivedi ji ka bill ab 1200 ho gaya, woh kal denge | Bill 1200, due 1200 |
| (B) Dwivedi ji ke yahan 500 ka aur kaam kiya | Bill 1500, paid 1500 |
| (A) Mittal ji ke 500 kam karo / Kashyap ji ka bill 200 kam kar do | Bill 500 / 800 |
| (A) Thakur ji ko 200 ka discount diya / Gave Vyas ji a discount of 300 | Bill 800 / 700 |
| (A) bill 1800 kar do (job page), aur 400 (job page) | Bill 1800 / 1400 |

### Payments
| Say | Expected |
|---|---|
| (A) Sawant ji ne 400 diye / Qureshi ji paid 600 today | Paid 400 / 600, rest due |
| (A) Narang ji ka poora paisa mil gaya / Bagchi ji ne baaki bhi de diya / Luthra ji settled the full amount / Dongre ji ne paise diye | Paid in full |
| (A) Zaveri ji ne aaj subah 700 rupaye de diye / haan toh Barot ji ke 250 rs aaye / Talwar G ne 400 diye | Payment note, bill unchanged |
| (D) Kakkar ji ne baaki 1000 bhi de diye | Paid 2000, due 0 |
| (C) Oberoi ji ne 1000 aur diye | Paid 3000 |

### Costs
| Say | Expected |
|---|---|
| (D) Lakhani ji ke parts 800 nahi 600 the / parts 800 nahi 600 the (job page) | Cost 600 |
| (A) Srivastava ji ke parts ke 400 lage / Venkat ji ke yahan kharcha 350 hua | Cost added, bill unchanged |
| (A) Bakshi ji ke job mein 500 ka material aur laga, bill wahi hai | Cost 500, bill 1000 |

### Status, undo, corrections, pronouns
| Say | Expected |
|---|---|
| (C) kaam ho gaya / kaam khatam / parts ka wait hai / kaam chalu hai | completed / completed / waiting parts / in progress |
| (A) Jindal ji ne 500 diye, then undo | Paid 0 |
| (A) Garg ji ne 500 diye, then (held) nahi 600 diye | Paid 600 |
| (A) unhone 500 diye / he paid 400 / उन्होंने 500 दे दिए | Paid 500 / 400 / 500 |
| Two customers alternating (payments, bills, parts, statuses) | Each job changes only its own figures |

### Manager and technician (Meena, Raju)
| Say | Expected |
|---|---|
| Naya job, Brar ji ki Swift, brake kharab, Raju ko do | New job given to Raju |
| Rathod ji ki Ecosport Salim ko do / Assign Singh ji's Bolero to Deepak | Assigned |
| Raju: Kohli ji ... saadhe teen hazaar ka kharcha hai; Meena: Kohli ji ka 3500 manzoor hai, kar do | Cost request, then approved |

### Stage sentences, said other ways (all expect the same result as section 6)
Iqbal: "matlab Imtiaz ji ke yahan ceiling fan lagaya, saat sau rupaye mile", Devanagari, English, "700 rs". Correction: "nahi nahi bara sau", "galat tha, 1200 hai", "no, twelve hundred". Deck sentence: "teen hazaar ka bil, dedh hazaar mile", Devanagari, English, "haan toh ... total bill 3000 rupaye". Hero: Devanagari, English, "woh Yogesh ji ke yahan ...". Waiting parts: "parts ka intezaar hai ...". Delete: "galti se ban gaya, delete kar do", "this job was a mistake, remove this job".

### Known gaps and rules to know
- A "naya kaam" said for a customer with a job of today is more work on that job (same-day rule); only "naya job" / "alag job" opens a second one.
- "Aadha de diya" with no amount, "parts cost hata do" (remove a cost), "Cyrus ji gave another 1500" (English, same day) and a bill set on a job with only an advance (paid moves with the bill) are not right yet. Say the amount, or edit on the job page.

