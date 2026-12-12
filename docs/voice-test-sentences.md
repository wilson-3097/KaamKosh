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

The automated sets behind these checks (hundreds of rows, all five languages): `backend/src/say/paidDefault.test.ts`, `updateCorpus.test.ts`, `contextCarry.test.ts`, `setVsAdd.test.ts`.

Known gap: a bare "hazaar" ("liye hazaar") is not yet read as 1000; say "ek hazaar".
