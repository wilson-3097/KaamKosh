# Sentence reader accuracy (rules path, no model)

N = 500000 generated sentences, seed 7, 417.1 s. Read as `decide()` reads a typed sentence: `moneyWords(devaEnglish(text))`, `parse`, `check` (solo shop). Generator: `scripts/accuracy/generate.ts`.

ALL is the share of sentences with every money field, the customer and the status right; ALL+work adds the work text (names each task, no amounts in it). Cells are % ok; a field is counted only where the sentence gives it.

## By all

| all | n      | ALL   | ALL+work | intent | customer | amount | pay   | paid  | parts_cost | cost_items | items | profit | status | work  |
| --- | ------ | ----- | -------- | ------ | -------- | ------ | ----- | ----- | ---------- | ---------- | ----- | ------ | ------ | ----- |
| all | 500000 | 98.92 | 96.89    | 100.00 | 99.60    | 99.53  | 99.64 | 99.53 | 99.70      | 99.36      | 97.14 | 99.21  | 99.99  | 97.27 |

## By lang

| lang | n      | ALL   | ALL+work | intent | customer | amount | pay    | paid  | parts_cost | cost_items | items | profit | status | work  |
| ---- | ------ | ----- | -------- | ------ | -------- | ------ | ------ | ----- | ---------- | ---------- | ----- | ------ | ------ | ----- |
| en   | 166218 | 98.06 | 96.71    | 100.00 | 99.47    | 98.79  | 99.38  | 99.10 | 99.14      | 98.09      | 93.33 | 97.72  | 100.00 | 97.31 |
| hi   | 167214 | 99.92 | 97.95    | 100.00 | 100.00   | 99.93  | 100.00 | 99.99 | 99.99      | 100.00     | 99.29 | 99.96  | 100.00 | 97.71 |
| hl   | 166568 | 98.76 | 96.01    | 100.00 | 99.34    | 99.87  | 99.53  | 99.50 | 99.98      | 100.00     | 98.77 | 99.94  | 99.97  | 96.80 |

## By family

| family         | n     | ALL   | ALL+work | intent | customer | amount | pay   | paid  | parts_cost | cost_items | items | profit | status | work  |
| -------------- | ----- | ----- | -------- | ------ | -------- | ------ | ----- | ----- | ---------- | ---------- | ----- | ------ | ------ | ----- |
| correction     | 83375 | 99.38 | 96.79    | 100.00 | 99.60    | 100.00 | 99.78 | 99.78 | 100.00     |            |       |        | 100.00 | 97.39 |
| finding_status | 83645 | 99.47 | 94.88    | 100.00 | 99.58    | 99.95  | 99.95 | 99.95 | 100.00     |            |       |        | 99.94  | 85.99 |
| task_costs     | 83066 | 99.06 | 96.60    | 100.00 | 99.59    | 99.63  | 99.60 | 99.59 | 99.60      | 99.36      |       | 99.59  | 100.00 | 97.19 |
| task_prices    | 83328 | 96.88 | 96.77    | 100.00 | 99.61    | 98.12  | 98.96 | 98.40 | 98.79      |            | 97.14 | 96.27  | 100.00 | 98.47 |
| total          | 83468 | 99.39 | 98.45    | 100.00 | 99.66    | 99.74  | 99.77 | 99.73 | 100.00     |            |       |        | 100.00 | 98.79 |
| total_cost     | 83118 | 99.30 | 97.86    | 100.00 | 99.58    | 99.74  | 99.75 | 99.73 | 99.83      |            |       | 99.72  | 100.00 | 98.30 |

## By noise

| noise | n      | ALL   | ALL+work | intent | customer | amount | pay   | paid  | parts_cost | cost_items | items | profit | status | work  |
| ----- | ------ | ----- | -------- | ------ | -------- | ------ | ----- | ----- | ---------- | ---------- | ----- | ------ | ------ | ----- |
| clean | 271617 | 99.59 | 98.40    | 100.00 | 100.00   | 99.77  | 99.81 | 99.74 | 99.79      | 99.74      | 98.09 | 99.49  | 99.99  | 98.43 |
| noisy | 228383 | 98.11 | 95.10    | 100.00 | 99.13    | 99.24  | 99.43 | 99.29 | 99.60      | 98.96      | 96.11 | 98.90  | 99.98  | 95.92 |

## Wrong saves vs asks (all sentences)

| field      | ok     | missed (asks) | wrong (bad save) |
| ---------- | ------ | ------------- | ---------------- |
| ALL        | 494577 | 2956          | 2467             |
| intent     | 500000 | 0             | 0                |
| customer   | 498022 | 1959          | 19               |
| amount     | 497652 | 1397          | 951              |
| pay        | 498184 | 1682          | 134              |
| paid       | 497658 | 2014          | 328              |
| parts_cost | 498516 | 1328          | 156              |
| cost_items | 55241  | 262           | 92               |
| items      | 53911  | 1575          | 10               |
| profit     | 189670 | 1339          | 166              |
| status     | 499947 | 53            | 0                |
| work       | 432205 | 2068          | 10057            |

## Top failure clusters

A cluster is one slot phrasing or noise kind; its rate is the share of sentences with it whose field failed. Support at least 0.2% of N.

- **work** on `pay_part:en.3`: 18.7% of 4290
  - [en/finding_status] Went to Saxena's house problem was in the fridge achha repaired his fridge and job done and you know charged two thousand nine hundred received 700 balance two thousand two hundred => work: want ["fridge"], got "problem was in the fridge achha repaired his fridge and job done and you know charged 2900 received 700"
  - [en/task_costs] Tiwari bhai's fan fan job I fixed his fan it cost me nine hundred and charged one thousand received 500 balance 500 => work: want ["fan"], got "fan job I fixed his fan it cost me 900 and charged 1000 received 500 balance 500"
- **work** on `status_completed:hl.1`: 18.0% of 11459
  - [hl/finding_status] bhai, Mehta sahab ke ghar gaya tha bike awaaz kar raha tha bike badla aur kaam kaam pura ho gaya => work: want ["bike"], got null
  - [hl/correction] Gupta ji ke yahan gaya aur motor badla, scooter repair kiya, Gupta ji se saat sau nahi, 800 liye, kaam pura ho gaya. => work: want ["motor","scooter"], got "gaya aur motor badla, scooter repair kiya, Gupta ji se 700 nahi, 800 liye, kaam pura ho gaya"
- **work** on `status_completed:hi.1`: 16.2% of 11547
  - [hi/correction] भाई, कविता के घर गया था, कूलर बदल दिया. कंप्रेसर बदला, 3000 नहीं, 3,400 लिए और काम पूरा हो गया. => work: want ["cooler","compressor"], got "गया था, कूलर बदल दिया. कंप्रेसर बदला, 3000 नहीं, 3,400 लिए और काम पूरा हो गया"
  - [hi/finding_status] TV खराब था और TV ठीक किया. काम पूरा हो गया. => work: want ["tv"], got "काम पूरा हो गया"
- **paid** on `pay_part:en.3`: 14.1% of 4290
  - [en/finding_status] Went to Saxena's house problem was in the fridge achha repaired his fridge and job done and you know charged two thousand nine hundred received 700 balance two thousand two hundred => paid: want 700, got null
  - [en/task_costs] Tiwari bhai's fan fan job I fixed his fan it cost me nine hundred and charged one thousand received 500 balance 500 => paid: want 500, got null
- **amount** on `pay_part:en.3`: 14.0% of 4290
  - [en/finding_status] Went to Saxena's house problem was in the fridge achha repaired his fridge and job done and you know charged two thousand nine hundred received 700 balance two thousand two hundred => amount: want 2900, got 2200
  - [en/task_costs] Tiwari bhai's fan fan job I fixed his fan it cost me nine hundred and charged one thousand received 500 balance 500 => amount: want 1000, got null
- **work** on `task_cost:en.4`: 13.4% of 9953
  - [en/task_costs] Verma ji's mixer job, chain cost me 400. charged 500 rs, he paid 250, Rs. 250 is pending, then work is done. => work: want ["chain"], got "mixer job, then work is done"
  - [en/task_costs] At Sunita's place today, repaired his switch, it cost redmi 650 and I fixed his clutch plate, it cost me 450, inverter cost me 2000. charged three thousand eight hundred, he paid two thousand, 1,800 is pending. => work: want ["switch","clutch plate","inverter"], got "At today, repaired his switch, and I fixed his clutch plate"
- **work** on `status_completed:hl.0`: 13.1% of 11652
  - [hl/finding_status] aaj Sunita ke ghar gaya, motor kharab tha aur motor badla, kaam ho gaya => work: want ["motor"], got "aaj gaya"
  - [hl/finding_status] bhai, aaj kapoorji ke ghar gaya aur inverter awaaz kar raha tha aur inverter theek kar diya, kaam ho gaya aur saat hazaar do sau charge kiya => work: want ["inverter"], got "kaam ho gaya aur"
- **pay** on `pay_part:en.3`: 13.1% of 4290
  - [en/finding_status] Went to Saxena's house problem was in the fridge achha repaired his fridge and job done and you know charged two thousand nine hundred received 700 balance two thousand two hundred => pay: want "part", got "none"
  - [en/task_costs] Tiwari bhai's fan fan job I fixed his fan it cost me nine hundred and charged one thousand received 500 balance 500 => pay: want "part", got "none"
- **work** on `finding:hi.0`: 11.8% of 14128
  - [hi/finding_status] चौहान के घर गया था वायरिंग खराब था वायरिंग रिपेयर किया काम हो गया => work: want ["wiring"], got null
  - [hi/finding_status] TV खराब था और TV ठीक किया. काम पूरा हो गया. => work: want ["tv"], got "काम पूरा हो गया"
- **work** on `finding:hl.2`: 11.6% of 9238
  - [hl/finding_status] bhai, Mehta sahab ke ghar gaya tha bike awaaz kar raha tha bike badla aur kaam kaam pura ho gaya => work: want ["bike"], got null
  - [hl/finding_status] bhai, aaj kapoorji ke ghar gaya aur inverter awaaz kar raha tha aur inverter theek kar diya, kaam ho gaya aur saat hazaar do sau charge kiya => work: want ["inverter"], got "kaam ho gaya aur"
- **customer** on `noise:jis`: 11.5% of 5857
  - [en/task_prices] bhai, Kavita jis fan job and replaced the switch for 2000. um changed the cooler, charged 600 for that and it costed me 600. you know bill is 2600. => customer: want "kavitaji", got null
  - [en/task_prices] um Kavita jis motor job, achha I fixed his battery for 3250, then serviced the bike, charged 700 for that, serviced the pipe, charged 1900 for that and charged him 5850, paid in full => customer: want "kavitaji", got null
- **work** on `finding:hl.0`: 11.3% of 9263
  - [hl/finding_status] aaj Sunita ke ghar gaya, motor kharab tha aur motor badla, kaam ho gaya => work: want ["motor"], got "aaj gaya"
  - [hl/finding_status] compressor kharab tha aur compressor theek kar diya, kaam ho gaya. => work: want ["compressor"], got null
- **work** on `pay_full:en.4`: 11.1% of 7275
  - [en/total] i fixed his battery then serviced the cooler charged him 5800 paid in full => work: want ["battery","cooler"], got "i fixed his battery then serviced the cooler charged him"
  - [en/finding_status] I went to Khan ji house to fix his geyser the geyser was faulty uh serviced the geyser work is done and charged him five thousand four hundred paid in full => work: want ["geyser"], got "to fix his geyser the geyser was faulty uh serviced the geyser work is done and charged him"
- **work** on `status_completed:hi.0`: 10.5% of 11542
  - [hi/finding_status] चौहान के घर गया था वायरिंग खराब था वायरिंग रिपेयर किया काम हो गया => work: want ["wiring"], got null
  - [hi/correction] आज मेहता जी के घर गया. हाँ तो scooter रिपेयर किया, capacitor रिपेयर किया, compressor ठीक किया. टोटल 13100 नहीं, 11500 और काम हो गया। => work: want ["scooter","capacitor","compressor"], got "आज मेहता जी के घर गया. हाँ तो scooter repair किया, capacitor repair किया, compressor ठीक किया. total 13100 नहीं, 11500 और काम हो गया"
- **work** on `pay_pending:hl.2`: 10.4% of 7285
  - [hl/task_costs] dekho Kavitaji ke yahan gaya. AC repair kiya, Rs 2700 ka part laga aur 4200 ka bill, abhi paise nahi diye. um kaam ho gaya. => work: want ["ac"], got "dekho Kavita ji ke yahan gaya. AC repair kiya, Rs 2700 ka part laga aur 4200 ka bill, abhi paise nahi diye. um kaam ho gaya"
  - [hl/finding_status] Chauhan bhai ka inverter theek karne gaya ji inverter awaaz kar raha tha inverter change kiya aur kaam pura ho gaya 2850 ka bill abhi paise nahi diye => work: want ["inverter"], got null
- **profit** on `pay_part:en.3`: 8.5% of 4290
  - [en/task_costs] Tiwari bhai's fan fan job I fixed his fan it cost me nine hundred and charged one thousand received 500 balance 500 => profit: want 100, got null
  - [en/task_costs] bhai, visited mishra sahab then fixed the bike spent 2200 on it then charged 2900 received 2000 balance 900 => profit: want 700, got null
- **work** on `pay_pending:hi.2`: 8.2% of 7522
  - [hi/finding_status] मेहता का इन्वर्टर ठीक करने गया, क्लच प्लेट खराब था और क्लच प्लेट बदल दिया और काम हो गया, 7200 का बिल, अभी पैसे नहीं दिए => work: want ["clutch plate"], got "inverter ठीक करने गया, अभी"
  - [hi/total_cost] एसी रिपेयर किया. 8800 का बिल, अभी पैसे नहीं दिए. पार्ट्स में 5350 लगे, अच्छा काम हो गया. => work: want ["ac"], got "AC repair किया. 8800 का bill, अभी पैसे नहीं दिए. parts में 5350 लगे, अच्छा काम हो गया"
- **amount** on `paid_words_full:en.1`: 8.2% of 2732
  - [en/task_prices] changed the washing machine charged 500 rs for that serviced the brake for 2100 rupees got the money and job done => amount: want 2600, got 500
  - [en/task_prices] Reddy sahab's washing machine job, then changed the washing machine for 3100, serviced the fan for three thousand three hundred fifty. parts cost me 4800, got the money => amount: want 6450, got null
- **paid** on `paid_words_full:en.1`: 8.2% of 2732
  - [en/task_prices] changed the washing machine charged 500 rs for that serviced the brake for 2100 rupees got the money and job done => paid: want 2600, got 500
  - [en/task_prices] Reddy sahab's washing machine job, then changed the washing machine for 3100, serviced the fan for three thousand three hundred fifty. parts cost me 4800, got the money => paid: want 6450, got null
- **items** on `paid_words_full:en.1`: 8.2% of 2732
  - [en/task_prices] changed the washing machine charged 500 rs for that serviced the brake for 2100 rupees got the money and job done => items: want [500,2100], got null
  - [en/task_prices] Reddy sahab's washing machine job, then changed the washing machine for 3100, serviced the fan for three thousand three hundred fifty. parts cost me 4800, got the money => items: want [3100,3350], got null
- **amount** on `paid_words_full:en.0`: 7.9% of 2763
  - [en/task_prices] Went to Sharma ji's house and fixed the pipe, charged 600 rupees for that, I fixed his geyser for 2700. I fixed his fan, charged three thousand three hundred for that, repaired his TV, charged 2600 for that. parts cost me 4,200, he paid => amount: want 9200, got null
  - [en/task_prices] serviced the wiring, charged 2,050 for that, uh fixed the capacitor for one thousand two hundred and fifty and fixed the cooler for 600, he paid. => amount: want 3900, got 2050
- **paid** on `paid_words_full:en.0`: 7.9% of 2763
  - [en/task_prices] Went to Sharma ji's house and fixed the pipe, charged 600 rupees for that, I fixed his geyser for 2700. I fixed his fan, charged three thousand three hundred for that, repaired his TV, charged 2600 for that. parts cost me 4,200, he paid => paid: want 9200, got null
  - [en/task_prices] serviced the wiring, charged 2,050 for that, uh fixed the capacitor for one thousand two hundred and fifty and fixed the cooler for 600, he paid. => paid: want 3900, got 2050
- **items** on `paid_words_full:en.0`: 7.9% of 2763
  - [en/task_prices] Went to Sharma ji's house and fixed the pipe, charged 600 rupees for that, I fixed his geyser for 2700. I fixed his fan, charged three thousand three hundred for that, repaired his TV, charged 2600 for that. parts cost me 4,200, he paid => items: want [600,2700,3300,2600], got null
  - [en/task_prices] serviced the wiring, charged 2,050 for that, uh fixed the capacitor for one thousand two hundred and fifty and fixed the cooler for 600, he paid. => items: want [2050,1250,600], got null
- **work** on `task_cost:hl.1`: 7.8% of 11947
  - [hl/task_costs] dekho Kavitaji ke yahan gaya. AC repair kiya, Rs 2700 ka part laga aur 4200 ka bill, abhi paise nahi diye. um kaam ho gaya. => work: want ["ac"], got "dekho Kavita ji ke yahan gaya. AC repair kiya, Rs 2700 ka part laga aur 4200 ka bill, abhi paise nahi diye. um kaam ho gaya"
  - [hl/task_costs] sunita ji ka kaam kiya um wiring change kiya 2200 ka part laga scooter theek kiya 1600 lage chain mein 200 lage aur 3900 le liye => work: want ["wiring","scooter","chain"], got "kaam kiya um wiring change kiya laga scooter theek kiya chain"
- **work** on `noise:nopunct`: 7.7% of 74611
  - [hl/finding_status] bhai, Mehta sahab ke ghar gaya tha bike awaaz kar raha tha bike badla aur kaam kaam pura ho gaya => work: want ["bike"], got null
  - [hi/finding_status] चौहान के घर गया था वायरिंग खराब था वायरिंग रिपेयर किया काम हो गया => work: want ["wiring"], got null
- **items** on `task_price:en.0`: 7.6% of 30042
  - [en/task_prices] I went to Gupta ji house to fix his inverter, I fixed his switch, charged 1000 rupees for that. replaced the chain for thirty eight hundred and replaced the mixer for 2450, serviced the tyre, charged 3950 for that and the part cost one thousand three hundred. => items: want [1000,3800,2450,3950], got null
  - [en/task_prices] I went to Gupta ji house to fix his inverter, I fixed his switch, charged 1000 rupees for that. replaced the chain for thirty eight hundred and replaced the mixer for 2450, serviced the tyre, charged 3950 for that and the part cost one thousand three hundred. => items: want [1000,3800,2450,3950], got null
- **amount** on `task_price:en.0`: 7.6% of 30042
  - [en/task_prices] I went to Gupta ji house to fix his inverter, I fixed his switch, charged 1000 rupees for that. replaced the chain for thirty eight hundred and replaced the mixer for 2450, serviced the tyre, charged 3950 for that and the part cost one thousand three hundred. => amount: want 11200, got null
  - [en/task_prices] I went to Gupta ji house to fix his inverter, I fixed his switch, charged 1000 rupees for that. replaced the chain for thirty eight hundred and replaced the mixer for 2450, serviced the tyre, charged 3950 for that and the part cost one thousand three hundred. => amount: want 11200, got null
- **work** on `pay_pending:en.2`: 7.3% of 7151
  - [en/total] Visited Suresh bhai bhai uh changed the TV bill 10900 not paid yet => work: want ["tv"], got "uh changed the TV bill"
  - [en/total] Went to Mishra sahab's house serviced the compressor bill nine thousand not paid yet => work: want ["compressor"], got "serviced the compressor bill"
- **work** on `correct:hi.1`: 6.7% of 13972
  - [hi/correction] भाई, कविता के घर गया था, कूलर बदल दिया. कंप्रेसर बदला, 3000 नहीं, 3,400 लिए और काम पूरा हो गया. => work: want ["cooler","compressor"], got "गया था, कूलर बदल दिया. कंप्रेसर बदला, 3000 नहीं, 3,400 लिए और काम पूरा हो गया"
  - [hi/correction] अच्छा यादव के घर गया था, अच्छा chain बदला, ₹10500 नहीं, 10400 का बिल बना. काम पूरा हो गया. => work: want ["chain"], got "अच्छा यादव के घर गया था, अच्छा chain बदला, ₹10500 नहीं, 10400 का bill बना. काम पूरा हो गया"
- **amount** on `paid_words_pending:en.1`: 6.6% of 2816
  - [en/task_prices] Reddy ji called his motor was not working then you know replaced replaced the chain for fifteen hundred serviced the bike for 2450 replaced the fan for ₹3650 and the part cost 4800 um he will pay later => amount: want 7600, got null
  - [en/task_prices] Sunita's scooter job, changed the tyre for two thousand seven hundred and fifty, changed the AC for one thousand five hundred and he will pay later. parts cost me 1400. => amount: want 4250, got null
- **items** on `paid_words_pending:en.1`: 6.6% of 2816
  - [en/task_prices] Reddy ji called his motor was not working then you know replaced replaced the chain for fifteen hundred serviced the bike for 2450 replaced the fan for ₹3650 and the part cost 4800 um he will pay later => items: want [1500,2450,3650], got null
  - [en/task_prices] Sunita's scooter job, changed the tyre for two thousand seven hundred and fifty, changed the AC for one thousand five hundred and he will pay later. parts cost me 1400. => items: want [2750,1500], got null
- **work** on `correct:hl.1`: 6.6% of 13914
  - [hl/correction] Gupta ji ke yahan gaya aur motor badla, scooter repair kiya, Gupta ji se saat sau nahi, 800 liye, kaam pura ho gaya. => work: want ["motor","scooter"], got "gaya aur motor badla, scooter repair kiya, Gupta ji se 700 nahi, 800 liye, kaam pura ho gaya"
  - [hl/correction] pandey ka kaam kiya aur ac theek kiya total 3400 nahi chaar hazaar aath sau aur kaam pura ho gaya => work: want ["ac"], got "pandey ka kaam kiya aur ac theek kiya total 3400 nahi 4800 aur kaam pura ho gaya"
- **parts_cost** on `pay_part:en.3`: 6.5% of 4290
  - [en/task_costs] Tiwari bhai's fan fan job I fixed his fan it cost me nine hundred and charged one thousand received 500 balance 500 => parts_cost: want 900, got null
  - [en/task_costs] bhai, visited mishra sahab then fixed the bike spent 2200 on it then charged 2900 received 2000 balance 900 => parts_cost: want 2200, got null
- **amount** on `paid_words_pending:en.0`: 6.5% of 2719
  - [en/task_prices] At Verma ji's place today and replaced the fridge, charged three hundred fifty for that and serviced the scooter for one thousand five hundred fifty, replaced the mixer, charged 2350 for that, changed the battery for 3,400, then it costed me 11450 rupees, then payment pending. => amount: want 7650, got null
  - [en/task_prices] Yadav bhai called, his inverter was not working. I fixed his inverter for 2700, changed the cooler for 2200. payment pending, parts cost me 3750. => amount: want 4900, got null
- **items** on `paid_words_pending:en.0`: 6.5% of 2719
  - [en/task_prices] At Verma ji's place today and replaced the fridge, charged three hundred fifty for that and serviced the scooter for one thousand five hundred fifty, replaced the mixer, charged 2350 for that, changed the battery for 3,400, then it costed me 11450 rupees, then payment pending. => items: want [350,1550,2350,3400], got null
  - [en/task_prices] Yadav bhai called, his inverter was not working. I fixed his inverter for 2700, changed the cooler for 2200. payment pending, parts cost me 3750. => items: want [2700,2200], got null
- **work** on `task_price:en.0`: 6.0% of 30042
  - [en/task_prices] I went to Gupta ji house to fix his inverter, I fixed his switch, charged 1000 rupees for that. replaced the chain for thirty eight hundred and replaced the mixer for 2450, serviced the tyre, charged 3950 for that and the part cost one thousand three hundred. => work: want ["switch","chain","mixer","tyre"], got "to fix his inverter, I fixed his switch, charged 1000 rupees for that, replaced the chain for 3800 and replaced the mixer for 2450, serviced the tyre, charged 3950 for that and the part cost 1300"
  - [en/task_prices] I went to Gupta ji house to fix his inverter, I fixed his switch, charged 1000 rupees for that. replaced the chain for thirty eight hundred and replaced the mixer for 2450, serviced the tyre, charged 3950 for that and the part cost one thousand three hundred. => work: want ["switch","chain","mixer","tyre"], got "to fix his inverter, I fixed his switch, charged 1000 rupees for that, replaced the chain for 3800 and replaced the mixer for 2450, serviced the tyre, charged 3950 for that and the part cost 1300"
- **work** on `paid_words_pending:en.1`: 6.0% of 2816
  - [en/task_prices] Reddy ji called his motor was not working then you know replaced replaced the chain for fifteen hundred serviced the bike for 2450 replaced the fan for ₹3650 and the part cost 4800 um he will pay later => work: want ["chain","bike","fan"], got "called his motor was not working then you know replaced the chain for 1500 serviced the bike for 2450 replaced the fan for ₹3650 and the part cost 4800 um"
  - [en/task_prices] Sunita's scooter job, changed the tyre for two thousand seven hundred and fifty, changed the AC for one thousand five hundred and he will pay later. parts cost me 1400. => work: want ["tyre","ac"], got "scooter job, changed the tyre for 2750, changed the AC for 1500, parts cost me 1400"
- **parts_cost** on `paid_words_pending:en.0`: 5.9% of 2719
  - [en/task_prices] At Verma ji's place today and replaced the fridge, charged three hundred fifty for that and serviced the scooter for one thousand five hundred fifty, replaced the mixer, charged 2350 for that, changed the battery for 3,400, then it costed me 11450 rupees, then payment pending. => parts_cost: want 11450, got null
  - [en/task_prices] Yadav bhai called, his inverter was not working. I fixed his inverter for 2700, changed the cooler for 2200. payment pending, parts cost me 3750. => parts_cost: want 3750, got null
- **parts_cost** on `task_price:en.0`: 5.9% of 30042
  - [en/task_prices] I went to Gupta ji house to fix his inverter, I fixed his switch, charged 1000 rupees for that. replaced the chain for thirty eight hundred and replaced the mixer for 2450, serviced the tyre, charged 3950 for that and the part cost one thousand three hundred. => parts_cost: want 1300, got null
  - [en/task_prices] I went to Gupta ji house to fix his inverter, I fixed his switch, charged 1000 rupees for that. replaced the chain for thirty eight hundred and replaced the mixer for 2450, serviced the tyre, charged 3950 for that and the part cost one thousand three hundred. => parts_cost: want 1300, got null
- **parts_cost** on `paid_words_pending:en.1`: 5.7% of 2816
  - [en/task_prices] Reddy ji called his motor was not working then you know replaced replaced the chain for fifteen hundred serviced the bike for 2450 replaced the fan for ₹3650 and the part cost 4800 um he will pay later => parts_cost: want 4800, got null
  - [en/task_prices] Sunita's scooter job, changed the tyre for two thousand seven hundred and fifty, changed the AC for one thousand five hundred and he will pay later. parts cost me 1400. => parts_cost: want 1400, got null

## Before this work (30 Nov 2026)

The same run (N = 500000, seed 7) on the reader as it was before the accuracy work (`run.ts` is regenerated, so this section is kept by hand):

|             | ALL   | ALL+work | intent | customer | amount | pay   | paid  | parts_cost | cost_items | items | profit | status | work  |
| ----------- | ----- | -------- | ------ | -------- | ------ | ----- | ----- | ---------- | ---------- | ----- | ------ | ------ | ----- |
| before, all | 27.78 | 20.59    | 92.54  | 63.77    | 66.78  | 65.22 | 64.86 | 76.49      | 56.20      | 27.51 | 42.27  | 95.99  | 44.33 |
| before, en  | 19.71 | 10.46    | 96.23  | 58.27    | 59.06  | 54.35 | 50.58 | 78.76      | 60.15      | 26.79 | 44.88  | 95.30  | 30.06 |
| before, hi  | 27.89 | 20.60    | 90.25  | 63.26    | 65.88  | 71.08 | 70.82 | 68.68      | 37.47      | 27.19 | 25.62  | 95.37  | 40.27 |
| before, hl  | 35.73 | 30.68    | 91.15  | 70.08    | 75.80  | 70.84 | 73.99 | 81.88      | 70.83      | 28.53 | 56.29  | 97.33  | 64.15 |
| after, all  | 98.92 | 96.89    | 100.00 | 99.60    | 99.53  | 99.64 | 99.53 | 99.70      | 99.36      | 97.14 | 99.21  | 99.99  | 97.27 |

Wrong saves (a different value saved, not an ask) of all fields together: 271,687 before, 2,467 after.

## Left to ask on purpose (ambiguous, not counted as bugs to fix)

- One task "for N" with a different amount taken: a price or a cost?
- "fan ke 500 lage, TV ke 1000" with no bill: costs or prices?
- "charge him 2000, paid 1000 cash": paid by whom?
- A bare "kharcha N" with nothing else: an estimate or a cost?
- "pehle 3000 bola tha par 4000 lage": a quote changed; the older readers weigh it.
- A lowercase "x ka kaam" name: missed (asked) rather than guessed.
