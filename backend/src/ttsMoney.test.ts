// Money in the spoken copy of a line (tts.ts spokenMoney): "500 rupees", never the letters "R S". The screen keeps ₹.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Deps } from "./app.ts";
import { spokenMoney, synthesize } from "./tts.ts";

const cases: [string, Parameters<typeof spokenMoney>[1], string][] = [
  [
    "Saved for Mehta ji: work done, ₹500 charged.",
    "en",
    "Saved for Mehta ji: work done, 500 rupees charged.",
  ],
  ["Rs 500 received", "en", "500 rupees received"],
  ["Rs. 1,500 received", "en", "1500 rupees received"],
  ["INR 2000 due", "en", "2000 rupees due"],
  ["got 500 Rs.", "en", "got 500 rupees."],
  ["got 500 rs today", "en", "got 500 rupees today"],
  ["₹1 off", "en", "1 rupee off"],
  ["₹1,50,000 bill", "en", "150000 rupees bill"],
  ["₹1,500.50 paid", "en", "1500.50 rupees paid"],
  ["usual ₹500-₹800", "en", "usual 500 to 800 rupees"],
  ["usual ₹500–800", "en", "usual 500 to 800 rupees"],
  ["usual 500-800 Rs", "en", "usual 500 to 800 rupees"],
  ["loss -₹500", "en", "loss minus 500 rupees"],
  ["loss ₹-500", "en", "loss minus 500 rupees"],
  ["loss −₹500", "en", "loss minus 500 rupees"],
  ["amount ₹2,400 to ₹3,000.", "en", "amount 2400 rupees to 3000 rupees."],
  ["₹500, complete", "en", "500 rupees, complete"],
  ["Rs 500 rupaye liye", "hi", "500 rupaye liye"],
  ["Mehta ji ke ₹500 liye", "hi", "Mehta ji ke 500 rupaye liye"],
  ["मेहता जी: ₹500 लिए", "hi", "मेहता जी: 500 रुपये लिए"],
  ["मेहता जी: Rs 1 लिया", "hi", "मेहता जी: 1 रुपया लिया"],
  ["₹500–₹800 बिल", "hi", "500 से 800 रुपये बिल"],
  ["₹500 ಪಡೆದಿದೆ", "kn", "500 ರೂಪಾಯಿ ಪಡೆದಿದೆ"],
  ["₹500 পেয়েছি", "bn", "500 টাকা পেয়েছি"],
  ["₹500 கிடைத்தது", "ta", "500 ரூபாய் கிடைத்தது"],
  // not money: left as said
  ["Mrs 5 jobs, 3 hours 5 min", "en", "Mrs 5 jobs, 3 hours 5 min"],
  ["Job 8: 500 rupees", "en", "Job 8: 500 rupees"],
  ["पैसा बाक़ी: 1450 रुपये।", "hi", "पैसा बाक़ी: 1450 रुपये।"],
];
for (const [line, lang, want] of cases)
  test(`spoken money (${lang}): ${line}`, () => assert.equal(spokenMoney(line, lang), want));

test("the provider is sent the spoken copy, not the ₹ or Rs letters", async () => {
  const bodies: string[] = [];
  const deps = {
    db: undefined as never,
    now: () => new Date(),
    env: { SARVAM_API_KEY: "k", TTS_PROVIDER_ORDER: "sarvam" },
    fetch: (async (_u: string, init: RequestInit) => {
      bodies.push(String(init.body));
      return new Response(JSON.stringify({ audios: [Buffer.from([1]).toString("base64")] }));
    }) as typeof fetch,
  } as Deps;
  await synthesize("Saved for Mehta ji: Rs 500 received.", "en", deps);
  assert.equal(JSON.parse(bodies[0] ?? "{}").text, "Saved for Mehta ji: 500 rupees received.");
});
