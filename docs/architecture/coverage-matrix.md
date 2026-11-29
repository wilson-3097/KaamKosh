# The coverage matrix (Phase 7)

Every action, said by every role that has it, in each script it is commonly said in, run against a fresh sample world. The source of truth is [`backend/src/routes/matrix.test.ts`](../../backend/src/routes/matrix.test.ts): 70 cells, all passing in every `npm run check`. A cell is one sentence, an optional sentence said first, and what the reply must be (`receipt.status`, and for a refusal the words). Solo is Imran's one-person shop, manager is Meena, technician is Raju.

| Action | Example sentence (Hinglish) | Solo | Manager | Technician | Scripts tested |
|---|---|---|---|---|---|
| New job | "naya job Verma ji ki Activa, brake kharab hai" | saves | saves | saves | Hinglish, English, Devanagari |
| Update with money | "Sharma ji ki Swift, brake pad badle, 1500 liye" | saves | saves | saves | all three |
| Complete | "Sharma ji ki Swift ka kaam ho gaya" | saves | saves | saves | all three |
| Ask where a job stands | "Sharma ji ki Swift ka kya hua" | answers | answers | answers | all three |
| Undo | "undo" (after a save) | done | done | done | Hinglish |
| Correct the amount | "nahi, barah sau" (after a save) | saves | saves | saves | Hinglish |
| Count, today, own work, history | "kitne job baaki hain", "aaj kya hua", "mera aaj ka kaam", "... ka history dikhao" | answers | answers | answers | Hinglish |
| Due day | "Sharma ji ki Swift kal tak deni hai" | saves | saves | saves | Hinglish |
| Give a job to someone | "Sharma ji ki Swift Raju ko do" | n/a | saves | n/a | Hinglish |
| Take a job myself | "Sharma ji ki Swift mujhe do" | n/a | n/a | saves | Hinglish |
| Edit a phone or a place | "Sharma ji ka number 9876543210 hai", "Sharma ji ki jagah Rohini hai" | saves | saves | refused: "Only the manager can do this." | Hinglish |
| Remove a job | "Sharma ji ki Swift ka job galti se bana, hata do" | done (undoable) | done (undoable) | refused: "Only the manager can do this." | Hinglish |
| Accounts question | "is mahine kitna kamaya" | answers | answers | refused: "Only the manager can do this." | Hinglish |

Also tested elsewhere: a manager's "sab theek hai" and the OK (`routes/say.test.ts`, `workflows.test.ts`), a cost request and its answer (W13), read back then save (`hold=true`), a payment said twice, a payment for several unpaid jobs (`routes/phase3.test.ts`), the Whisper backup (`stt.test.ts`).

The sample solo shop has no open job, so its due-day and removal cells first open one ("naya job Mehta ji ke ghar, fan kharab hai").

What the matrix does not cover: the model path (it needs keys), tapping instead of saying (the tap routes have their own tests: `workflows.test.ts` W9 to W13), and languages other than Hindi, Hinglish and English.
