# Money words: sentences and what is saved

Each sentence below is a test (`backend/src/say/moneyCorpus.test.ts`, data in `moneyCorpus.json`). The rules reader and a stubbed model reading are both checked against the same expected figures.

How the words are read: costs (`lage`, `laga`, `lagi`, `ka aaya`, `ki aayi`, `kharida`, `kharch hua`, `cost me`, `spent`, `bought`) are what the worker spent, one line each and added up. The bill (`lunga`, `lungi`, `total`, `kul`, `bill`, `charged`, `bana`) is what the customer pays. Received (`liye`, `mile`, `mil gaye`, `le liye`, `cash mila`, `advance mila`, `jama kiya`, `paid`, `got`, `received`) is money in so far. Due (`baaki`, `dena hai`, `bakaya`, `balance`, `pending`, `udhaar`) is bill minus received. Profit is bill minus costs; a bill below the costs is a loss.

Rules path: all but four read exactly. The four marked **model** (a bill lowered by a discount said, and a number taken back with an English "no no") are left to the model, which reads them in the stubbed check.

| # | Sentence | Bill | Received | Due | Costs (each) | Costs total |
|---|---|---|---|---|---|---|
| 1 | haan toh Gupta ji ka fan, capacitor ke 90 lage, bearing ka 120 aaya, switch ke 60 lage, 770 lunga | 770 | 0 | 770 | capacitor 90; bearing 120; switch 60 | 270 |
| 2 | So Sharma ji's fan, bill is 1900, received 950, I bought the motor for 400, I bought the capacitor for 90, regulator cost 250, bearing cost me 120 | 1900 | 950 | 950 | motor 400; capacitor 90; regulator 250; bearing 120 | 860 |
| 3 | देखो वर्मा जी का पंखा, टोटल 1450, पूरा मिल गया, स्विच के 60 लगे, बेयरिंग 120 खरीदा, मोटर 400 खरीदा | 1450 | 1450 | 0 | switch 60; bearing 120; motor 400 | 580 |
| 4 | haan toh Gupta ji ka AC, stand pe 500 kharch hua, gas pe 800 kharch hua, total 2800 | 2800 | 0 | 2800 | stand 500; gas 800 | 1300 |
| 5 | Khan sahab's AC, the filter cost me 150, I bought the stand for 500, gas cost me 800, I charged 4100, 2050 received in cash, 2050 pending | 4100 | 2050 | 2050 | filter 150; stand 500; gas 800 | 1450 |
| 6 | हाँ तो मेहता जी का एसी, फिल्टर 150 का लगा, पाइप 1200 खरीदा, स्टैंड 500 का लगा, 3450 लूँगा, 2050 मिल गए, 1400 बकाया | 3450 | 2050 | 1400 | filter 150; pipe 1200; stand 500 | 1850 |
| 7 | Gupta ji ka bike, total 2450, 1200 le liye, 1250 udhaar, chain ke 450 lage, brake shoe pe 300 kharch hua | 2450 | 1200 | 1250 | chain 450; brake shoe 300 | 750 |
| 8 | So Sharma ji's bike, spent 450 on the chain, clutch plate cost 700, plug cost 80, I bought the oil for 400, total 3450, she paid 1700, 1750 pending | 3450 | 1700 | 1750 | chain 450; clutch plate 700; plug 80; oil 400 | 1630 |
| 9 | वर्मा जी का बाइक, प्लग के 80 लगे, ब्रेक शू 300 का लगा, तेल 400 खरीदा, टोटल 2350, 950 एडवांस मिला, 1400 बकाया | 2350 | 950 | 1400 | plug 80; brake shoe 300; oil 400 | 780 |
| 10 | haan toh Sharma ji ka car, bill 9800 bana, wiper pe 250 kharch hua, battery 3500 kharida, filter 180 kharida | 9800 | 0 | 9800 | wiper 250; battery 3500; filter 180 | 3930 |
| 11 | Gupta ji's car, I bought the wiper for 250, filter cost me 180, I charged 930, received 450, 480 still due | 930 | 450 | 480 | wiper 250; filter 180 | 430 |
| 12 | हाँ तो वर्मा जी का गाड़ी, बैटरी 3500 की आई, ब्रेक पैड 900 की आई, कुल 7050 | 7050 | 0 | 7050 | battery 3500; brake pad 900 | 4400 |
| 13 | haan toh Sharma ji ka phone, screen ki 2200 lagi, battery 650 ka laga, 8750 charge kiya, unhone 4400 de diye, 4350 pending | 8750 | 4400 | 4350 | screen 2200; battery 650 | 2850 |
| 14 | Mehta ji's phone, the battery cost me 650, charging port cost me 300, the screen cost me 2200, I bought the speaker for 180, total 8300 | 8300 | 0 | 8300 | battery 650; charging port 300; screen 2200; speaker 180 | 3330 |
| 15 | वर्मा जी का फोन, कुल 2750, 1400 जमा किए, बैटरी 650 का आया, चार्जिंग पोर्ट 300 खरीदा, स्पीकर 180 का लगा | 2750 | 1400 | 1350 | battery 650; charging port 300; speaker 180 | 1130 |
| 16 | Khan sahab ka plumbing, valve ke 90 lagey, seat ke 600 lagey, 1700 lunga | 1700 | 0 | 1700 | valve 90; seat 600 | 690 |
| 17 | Okay so Sharma ji's plumbing, I charged 1850, received 1500, pipe cost 220, the seat cost me 600 | 1850 | 1500 | 350 | pipe 220; seat 600 | 820 |
| 18 | देखो खान साहब का प्लंबिंग, सीट के 600 लगे, पाइप 220 का आया, मोटर 1800 का आया, टोटल 6550, 3300 मिल गए, 3250 बाकी | 6550 | 3300 | 3250 | seat 600; pipe 220; motor 1800 | 2620 |
| 19 | Sharma ji ka fridge, gas ke 600 lage, relay 250 ka laga, thermostat ki 300 lagi, compressor 1500 kharida, 5800 ka bill diya | 5800 | 0 | 5800 | gas 600; relay 250; thermostat 300; compressor 1500 | 2650 |
| 20 | So Verma ji's fridge, compressor cost me 1500, the gas cost me 600, thermostat cost 300, charged him 6500, 3900 received in cash, balance 2600 | 6500 | 3900 | 2600 | compressor 1500; gas 600; thermostat 300 | 2400 |
| 21 | शर्मा जी का फ्रिज, बिल 3850 बना, 1900 मिल गए, 1950 देना है, कंप्रेसर 1500 खरीदा, गैस के 600 लगे, थर्मोस्टैट 300 की आई | 3850 | 1900 | 1950 | compressor 1500; gas 600; thermostat 300 | 2400 |
| 22 | dekho Sharma ji ka TV, kul 7000, 3500 liye, 3500 udhaar, board 900 ka laga, remote pe 150 kharch hua, panel ke 3000 lagey | 7000 | 3500 | 3500 | board 900; remote 150; panel 3000 | 4050 |
| 23 | Mehta ji's TV, spent 700 on the backlight, board cost 900, spent 150 on the remote, charged him 4000 | 4000 | 0 | 4000 | backlight 700; board 900; remote 150 | 1750 |
| 24 | गुप्ता जी का टीवी, रिमोट 150 का आया, बोर्ड 900 की आई, पैनल 3000 का आया, बैकलाइट 700 का लगा, टोटल 14250, 8550 जमा किए | 14250 | 8550 | 5700 | remote 150; board 900; panel 3000; backlight 700 | 4750 |
| 25 | haan toh Khan sahab ka fan, total 1850, 900 mil gaye, 950 pending, bearing ke 120 lagey, capacitor 90 kharida, switch ka 60 aaya, motor ke 400 lagey | 1850 | 900 | 950 | bearing 120; capacitor 90; switch 60; motor 400 | 670 |
| 26 | Gupta ji's fan, I charged 1050, she paid 850, balance 200, I bought the switch for 60, bearing cost me 120 | 1050 | 850 | 200 | switch 60; bearing 120 | 180 |
| 27 | गुप्ता जी का पंखा, बिल 1450 बना, 700 जमा किए, 750 बकाया, स्विच 60 का लगा, मोटर 400 का आया, बेयरिंग 120 खरीदा | 1450 | 700 | 750 | switch 60; motor 400; bearing 120 | 580 |
| 28 | haan toh Mehta ji ka AC, gas ka 800 aaya, filter 150 ka laga, pipe 1200 ki aayi, 3650 ka bill diya, 1450 mil gaye | 3650 | 1450 | 2200 | gas 800; filter 150; pipe 1200 | 2150 |
| 29 | Sharma ji's AC, spent 350 on the capacitor, the pipe cost me 1200, I charged 4400, she paid 1750 | 4400 | 1750 | 2650 | capacitor 350; pipe 1200 | 1550 |
| 30 | गुप्ता जी का एसी, कैपेसिटर के 350 लगे, फिल्टर के 150 लगे, पाइप के 1200 लगे, टोटल 5600, उन्होंने 3350 दे दिए, 2250 बकाया | 5600 | 3350 | 2250 | capacitor 350; filter 150; pipe 1200 | 1700 |
| 31 | Verma ji ka bike, bill 5100 bana, 5100 mile, chain ka 450 aaya, plug ke 80 lagey, brake shoe ka 300 aaya, clutch plate ki 700 lagi | 5100 | 5100 | 0 | chain 450; plug 80; brake shoe 300; clutch plate 700 | 1530 |
| 32 | Mehta ji's bike, the chain cost me 450, I bought the brake shoe for 300, bill is 2250, got 900 | 2250 | 900 | 1350 | chain 450; brake shoe 300 | 750 |
| 33 | मेहता जी का बाइक, क्लच प्लेट 700 की आई, तेल 400 का आया, प्लग के 80 लगे, ब्रेक शू 300 की आई, टोटल 2550, पूरा मिल गया | 2550 | 2550 | 0 | clutch plate 700; oil 400; plug 80; brake shoe 300 | 1480 |
| 34 | haan toh Sharma ji ka car, wiper 250 ki aayi, brake pad 900 ka laga, tyre ki 3200 lagi, bill 11400 bana, 5700 mile | 11400 | 5700 | 5700 | wiper 250; brake pad 900; tyre 3200 | 4350 |
| 35 | So Verma ji's car, total 7350, I bought the battery for 3500, filter cost 180 | 7350 | 0 | 7350 | battery 3500; filter 180 | 3680 |
| 36 | देखो खान साहब का गाड़ी, 13050 लूँगा, टायर 3200 खरीदा, बैटरी 3500 का आया, वाइपर 250 खरीदा, ब्रेक पैड 900 खरीदा | 13050 | 0 | 13050 | tyre 3200; battery 3500; wiper 250; brake pad 900 | 7850 |
| 37 | haan toh Khan sahab ka phone, screen pe 2200 kharch hua, speaker ke 180 lage, charging port ke 300 lage, 5850 charge kiya, 5850 cash mila | 5850 | 5850 | 0 | screen 2200; speaker 180; charging port 300 | 2680 |
| 38 | So Khan sahab's phone, the screen cost me 2200, battery cost me 650, the speaker cost me 180, bill is 5350 | 5350 | 0 | 5350 | screen 2200; battery 650; speaker 180 | 3030 |
| 39 | हाँ तो शर्मा जी का फोन, बैटरी 650 खरीदा, चार्जिंग पोर्ट 300 का आया, स्पीकर के 180 लगे, टोटल 3600, 2900 एडवांस मिला | 3600 | 2900 | 700 | battery 650; charging port 300; speaker 180 | 1130 |
| 40 | haan toh Sharma ji ka plumbing, motor ka 1800 aaya, pipe pe 220 kharch hua, tap 150 ki aayi, 6500 charge kiya, 3250 liye, 3250 bakaya | 6500 | 3250 | 3250 | motor 1800; pipe 220; tap 150 | 2170 |
| 41 | Gupta ji's plumbing, seat cost 600, tap cost me 150, I bought the valve for 90, motor cost 1800, total 6600, he gave me 3300, balance 3300 | 6600 | 3300 | 3300 | seat 600; tap 150; valve 90; motor 1800 | 2640 |
| 42 | गुप्ता जी का प्लंबिंग, मोटर 1800 का आया, नल 150 खरीदा, कुल 4400 | 4400 | 0 | 4400 | motor 1800; tap 150 | 1950 |
| 43 | haan toh Khan sahab ka fridge, bill 3450 bana, unhone 1400 de diye, gas 600 kharida, thermostat 300 ki aayi, relay ki 250 lagi | 3450 | 1400 | 2050 | gas 600; thermostat 300; relay 250 | 1150 |
| 44 | Okay so Verma ji's fridge, compressor cost me 1500, the gas cost me 600, the thermostat cost me 300, total 6200, received 3100, 3100 pending | 6200 | 3100 | 3100 | compressor 1500; gas 600; thermostat 300 | 2400 |
| 45 | देखो शर्मा जी का फ्रिज, रिले 250 की आई, गैस 600 का आया, टोटल 2100, 2100 ले लिए | 2100 | 2100 | 0 | relay 250; gas 600 | 850 |
| 46 | dekho Mehta ji ka TV, 3300 charge kiya, 1650 jama kiya, balance 1650, board ka 900 aaya, remote 150 ka laga, backlight ke 700 lage | 3300 | 1650 | 1650 | board 900; remote 150; backlight 700 | 1750 |
| 47 | Gupta ji's TV, the backlight cost me 700, the board cost me 900, the panel cost me 3000, total 9200, he gave me 4600, 4600 still due | 9200 | 4600 | 4600 | backlight 700; board 900; panel 3000 | 4600 |
| 48 | देखो मेहता जी का टीवी, रिमोट 150 का आया, बैकलाइट 700 का लगा, बोर्ड 900 की आई, बिल 2800 बना, 1100 ले लिए, 1700 बाकी | 2800 | 1100 | 1700 | remote 150; backlight 700; board 900 | 1750 |
| 49 | dekho Mehta ji ka fan, capacitor ka 90 aaya, motor ke 400 lage, bearing 120 kharida, bill 2000 bana, 1200 jama kiya, 800 pending | 2000 | 1200 | 800 | capacitor 90; motor 400; bearing 120 | 610 |
| 50 | Okay so Gupta ji's fan, bill is 770, received 770, spent 120 on the bearing, I bought the switch for 60, I bought the capacitor for 90 | 770 | 770 | 0 | bearing 120; switch 60; capacitor 90 | 270 |
| 51 | हाँ तो वर्मा जी का पंखा, बेयरिंग के 120 लगे, रेगुलेटर 250 का लगा, स्विच 60 का लगा, बिल 1500 बना, पूरा मिल गया | 1500 | 1500 | 0 | bearing 120; regulator 250; switch 60 | 430 |
| 52 | Sharma ji ka AC, 5000 ka bill diya, pipe pe 1200 kharch hua, filter 150 ka laga, gas ke 800 lage, capacitor ke 350 lage | 5000 | 0 | 5000 | pipe 1200; filter 150; gas 800; capacitor 350 | 2500 |
| 53 | So Khan sahab's AC, total 4100, 4100 received in cash, stand cost me 500, gas cost me 800, capacitor cost me 350 | 4100 | 4100 | 0 | stand 500; gas 800; capacitor 350 | 1650 |
| 54 | देखो खान साहब का एसी, पाइप 1200 की आई, कैपेसिटर 350 की आई, गैस 800 का आया, बिल 3750 बना | 3750 | 0 | 3750 | pipe 1200; capacitor 350; gas 800 | 2350 |
| 55 | dekho Sharma ji ka bike, oil ka 400 aaya, clutch plate pe 700 kharch hua, chain 450 kharida, 5150 lunga, poora mil gaya | 5150 | 5150 | 0 | oil 400; clutch plate 700; chain 450 | 1550 |
| 56 | Khan sahab's bike, spent 300 on the brake shoe, clutch plate cost me 700, the plug cost me 80, I bought the chain for 450, I charged 4300, she paid 2150, 2150 pending | 4300 | 2150 | 2150 | brake shoe 300; clutch plate 700; plug 80; chain 450 | 1530 |
| 57 | मेहता जी का बाइक, क्लच प्लेट 700 का लगा, तेल 400 खरीदा, प्लग 80 का आया, टोटल 2550, 2550 जमा किए | 2550 | 2550 | 0 | clutch plate 700; oil 400; plug 80 | 1180 |
| 58 | Verma ji ka car, wiper 250 kharida, brake pad pe 900 kharch hua, filter ke 180 lagey, 2650 charge kiya, 2100 mil gaye, 550 baaki | 2650 | 2100 | 550 | wiper 250; brake pad 900; filter 180 | 1330 |
| 59 | Khan sahab's car, bill is 20650, received 20650, the tyre cost me 3200, the filter cost me 180, battery cost 3500 | 20650 | 20650 | 0 | tyre 3200; filter 180; battery 3500 | 6880 |
| 60 | देखो खान साहब का गाड़ी, बैटरी के 3500 लगे, ब्रेक पैड के 900 लगे, बिल 11200 बना, 5600 मिले, 5600 बकाया | 11200 | 5600 | 5600 | battery 3500; brake pad 900 | 4400 |
| 61 | Khan sahab ka phone, battery ke 650 lage, speaker 180 kharida, charging port ke 300 lage, screen pe 2200 kharch hua, 5850 lunga, 2900 mile, 2950 bakaya | 5850 | 2900 | 2950 | battery 650; speaker 180; charging port 300; screen 2200 | 3330 |
| 62 | Gupta ji's phone, the charging port cost me 300, the battery cost me 650, total 2600 | 2600 | 0 | 2600 | charging port 300; battery 650 | 950 |
| 63 | गुप्ता जी का फोन, स्क्रीन 2200 का लगा, स्पीकर 180 का लगा, टोटल 4000, 2000 ले लिए, 2000 बाकी | 4000 | 2000 | 2000 | screen 2200; speaker 180 | 2380 |
| 64 | haan toh Sharma ji ka plumbing, 6750 lungi, 6750 mile, pipe ka 220 aaya, motor 1800 kharida, seat ki 600 lagi | 6750 | 6750 | 0 | pipe 220; motor 1800; seat 600 | 2620 |
| 65 | Verma ji's plumbing, pipe cost me 220, seat cost 600, tap cost 150, charged him 1750 | 1750 | 0 | 1750 | pipe 220; seat 600; tap 150 | 970 |
| 66 | हाँ तो शर्मा जी का प्लंबिंग, कुल 5750, पाइप 220 की आई, सीट 600 की आई, मोटर 1800 की आई | 5750 | 0 | 5750 | pipe 220; seat 600; motor 1800 | 2620 |
| 67 | dekho Verma ji ka fridge, total 4700, 2350 cash mila, 2350 udhaar, relay ke 250 lagey, compressor 1500 ka laga, gas 600 kharida | 4700 | 2350 | 2350 | relay 250; compressor 1500; gas 600 | 2350 |
| 68 | Khan sahab's fridge, the compressor cost me 1500, relay cost me 250, the gas cost me 600, bill is 3750, received 3000 | 3750 | 3000 | 750 | compressor 1500; relay 250; gas 600 | 2350 |
| 69 | शर्मा जी का फ्रिज, गैस के 600 लगे, कंप्रेसर 1500 खरीदा, थर्मोस्टैट 300 खरीदा, कुल 5000 | 5000 | 0 | 5000 | gas 600; compressor 1500; thermostat 300 | 2400 |
| 70 | dekho Verma ji ka TV, bill 3200 bana, unhone 1900 de diye, 1300 dena hai, backlight ke 700 lage, board ke 900 lagey | 3200 | 1900 | 1300 | backlight 700; board 900 | 1600 |
| 71 | So Khan sahab's TV, panel cost me 3000, remote cost 150, I bought the backlight for 700, bill is 12050, 6000 received in cash, balance 6050 | 12050 | 6000 | 6050 | panel 3000; remote 150; backlight 700 | 3850 |
| 72 | देखो शर्मा जी का टीवी, रिमोट 150 की आई, बैकलाइट 700 खरीदा, बोर्ड 900 की आई, बिल 5450 बना, 5450 एडवांस मिला | 5450 | 5450 | 0 | remote 150; backlight 700; board 900 | 1750 |
| 73 | dekho Khan sahab ka fan, bearing ke 120 lagey, regulator pe 250 kharch hua, motor ki 400 lagi, 1450 lungi, 1150 mile, 300 baaki | 1450 | 1150 | 300 | bearing 120; regulator 250; motor 400 | 770 |
| 74 | Verma ji's fan, the bearing cost me 120, the motor cost me 400, spent 60 on the switch, bill is 1950 | 1950 | 0 | 1950 | bearing 120; motor 400; switch 60 | 580 |
| 75 | देखो गुप्ता जी का पंखा, बेयरिंग के 120 लगे, रेगुलेटर 250 खरीदा, बिल 950 बना, 400 मिल गए | 950 | 400 | 550 | bearing 120; regulator 250 | 370 |
| 76 | Verma ji ka AC, 3600 lungi, 1800 cash mila, 1800 pending, filter 150 kharida, pipe ke 1200 lagey, capacitor 350 ka laga | 3600 | 1800 | 1800 | filter 150; pipe 1200; capacitor 350 | 1700 |
| 77 | Khan sahab's AC, charged him 3250, got 1600, 1650 still due, I bought the stand for 500, the gas cost me 800 | 3250 | 1600 | 1650 | stand 500; gas 800 | 1300 |
| 78 | हाँ तो मेहता जी का एसी, पाइप 1200 का लगा, कैपेसिटर 350 का आया, फिल्टर 150 का लगा, स्टैंड 500 का लगा, 4400 लूँगा, 3500 मिल गए, 900 बाकी | 4400 | 3500 | 900 | pipe 1200; capacitor 350; filter 150; stand 500 | 2200 |
| 79 | dekho Mehta ji ka bike, brake shoe 300 ka laga, chain ke 450 lage, clutch plate 700 kharida, plug ki 80 lagi, 2950 lunga, 1200 mil gaye | 2950 | 1200 | 1750 | brake shoe 300; chain 450; clutch plate 700; plug 80 | 1530 |
| 80 | Okay so Mehta ji's bike, the clutch plate cost me 700, spent 400 on the oil, total 3500, 1750 received in cash, 1750 pending | 3500 | 1750 | 1750 | clutch plate 700; oil 400 | 1100 |
| 81 | हाँ तो गुप्ता जी का बाइक, ब्रेक शू 300 की आई, प्लग के 80 लगे, चेन 450 का आया, टोटल 2600 | 2600 | 0 | 2600 | brake shoe 300; plug 80; chain 450 | 830 |
| 82 | haan toh Khan sahab ka car, battery 3500 ka laga, filter 180 ki aayi, tyre 3200 kharida, 13950 charge kiya, unhone 5600 de diye | 13950 | 5600 | 8350 | battery 3500; filter 180; tyre 3200 | 6880 |
| 83 | So Gupta ji's car, I bought the battery for 3500, the tyre cost me 3200, the wiper cost me 250, I bought the filter for 180, total 11600, received 5800 | 11600 | 5800 | 5800 | battery 3500; tyre 3200; wiper 250; filter 180 | 7130 |
| 84 | देखो मेहता जी का गाड़ी, टायर 3200 की आई, फिल्टर के 180 लगे, टोटल 8950, 4500 ले लिए, 4450 बाकी | 8950 | 4500 | 4450 | tyre 3200; filter 180 | 3380 |
| 85 | Sharma ji ka phone, screen ke 2200 lagey, speaker ka 180 aaya, bill 4300 bana, 4300 le liye | 4300 | 4300 | 0 | screen 2200; speaker 180 | 2380 |
| 86 | So Verma ji's phone, I charged 4300, received 3450, 850 still due, the speaker cost me 180, screen cost 2200, the charging port cost me 300 | 4300 | 3450 | 850 | speaker 180; screen 2200; charging port 300 | 2680 |
| 87 | देखो खान साहब का फोन, स्पीकर 180 का आया, चार्जिंग पोर्ट 300 का आया, बैटरी 650 का आया, 2250 लूँगा, 900 मिल गए, 1350 बाकी | 2250 | 900 | 1350 | speaker 180; charging port 300; battery 650 | 1130 |
| 88 | haan toh Sharma ji ka plumbing, 3400 ka bill diya, 2050 jama kiya, 1350 pending, pipe pe 220 kharch hua, seat ke 600 lage, tap 150 kharida | 3400 | 2050 | 1350 | pipe 220; seat 600; tap 150 | 970 |
| 89 | Okay so Sharma ji's plumbing, seat cost me 600, the pipe cost me 220, total 1650, received 1650 | 1650 | 1650 | 0 | seat 600; pipe 220 | 820 |
| 90 | हाँ तो वर्मा जी का प्लंबिंग, मोटर 1800 का आया, वाल्व 90 की आई, पाइप 220 का आया, नल 150 का लगा, कुल 4100, उन्होंने 2050 दे दिए, 2050 बाकी | 4100 | 2050 | 2050 | motor 1800; valve 90; pipe 220; tap 150 | 2260 |
| 91 | Mehta ji ka fridge, thermostat 300 ka laga, relay ki 250 lagi, compressor ki 1500 lagi, gas ke 600 lage, 8450 lunga, 5050 mil gaye | 8450 | 5050 | 3400 | thermostat 300; relay 250; compressor 1500; gas 600 | 2650 |
| 92 | So Sharma ji's fridge, bill is 3300, 1300 received in cash, relay cost me 250, I bought the compressor for 1500, the thermostat cost me 300 | 3300 | 1300 | 2000 | relay 250; compressor 1500; thermostat 300 | 2050 |
| 93 | देखो शर्मा जी का फ्रिज, 3600 लूँगा, 1450 मिले, 2150 बाकी, थर्मोस्टैट 300 की आई, कंप्रेसर 1500 का लगा | 3600 | 1450 | 2150 | thermostat 300; compressor 1500 | 1800 |
| 94 | dekho Sharma ji ka TV, backlight ke 700 lagey, board ke 900 lagey, remote pe 150 kharch hua, 5450 ka bill diya, 3250 advance mila, 2200 udhaar | 5450 | 3250 | 2200 | backlight 700; board 900; remote 150 | 1750 |
| 95 | Mehta ji's TV, I bought the remote for 150, spent 3000 on the panel, I charged 9950, 5950 received in cash, 4000 pending | 9950 | 5950 | 4000 | remote 150; panel 3000 | 3150 |
| 96 | हाँ तो शर्मा जी का टीवी, पैनल 3000 का लगा, बैकलाइट 700 का आया, रिमोट 150 का लगा, बोर्ड 900 खरीदा, कुल 7600, उन्होंने 7600 दे दिए | 7600 | 7600 | 0 | panel 3000; backlight 700; remote 150; board 900 | 4750 |
| 97 | Tiwari ji ke yahan geyser ka element 650 ka laga, thermostat 300 ka laga, bill 2200 banta tha par 200 kam kiye, 2000 le liye **model** | 2000 (bill 2200, discount 200) | 2000 | 0 | element 650; thermostat 300 | 950 |
| 98 | Pooja ji ki washing machine, belt cost me 300, pump cost me 700, the bill was 3000 but I gave 200 discount, she paid 2800 **model** | 2800 (bill 3000, discount 200) | 2800 | 0 | belt 300; pump 700 | 1000 |
| 99 | अमित जी का गीजर, एलिमेंट 700 का लगा, थर्मोस्टैट 300 का लगा, बिल 2500 था, 300 की छूट दी, 2200 मिल गए **model** | 2200 (bill 2500, discount 300) | 2200 | 0 | एलिमेंट 700; थर्मोस्टैट 300 | 1000 |
| 100 | Rekha ji ka AC theek kiya, gas 800 lagi, nahi nahi gas 900 lagi, filter 150, bill 2500, 2000 mile | 2500 | 2000 | 500 | gas 900; filter 150 | 1050 |
| 101 | Bhumika ji's fridge, gas cost 700, no no, gas cost 800, compressor cost 2000, I charged 4500 and she paid 3000 **model** | 4500 | 3000 | 1500 | gas 800; compressor 2000 | 2800 |
| 102 | I fixed Anita ji's brake, which cost me 200. I fixed her brake pad, which cost me 300. I fixed her tires, which cost me 400. I charged 3,000, and I have only received 2,500. | 3000 | 2500 | 500 | brake 200; brake pad 300; tires 400 | 900 |
| 103 | Verma ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, geyser ke 900 lage, 2500 lunga, 1000 advance mila | 2500 | 1000 | 1500 | fan 400; mixer 250; switch 60; geyser 900 | 1610 |
| 104 | मैं क़मर जी के घर गया, उनका टीवी ठीक किया जिसके 500 लगे, पंखा ठीक किया जिसके 200 लगे, कूलर ठीक किया जिसके 300 लगे, टोटल 2000 लेने थे जिसमें से 1500 मिल गए | 2000 | 1500 | 500 | टीवी 500; पंखा 200; कूलर 300 | 1000 |
| 105 | Gupta ji ka cooler, pump 300 ka laga, motor 700 ka laga, pad 200 ka laga, 2500 lunga, abhi kuch nahi diya, poora baaki hai | 2500 | 0 | 2500 | pump 300; motor 700; pad 200 | 1200 |
| 106 | Khan sahab ki bike, chain 450 ki, clutch plate 700 ki, brake shoe 300 ki laga, 2000 liye, poora mil gaya | 2000 | 2000 | 0 | chain 450; clutch plate 700; brake shoe 300 | 1450 |
