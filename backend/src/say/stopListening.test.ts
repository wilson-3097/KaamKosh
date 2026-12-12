import assert from "node:assert/strict";
import { test } from "node:test";
import { isStopListening, startsWithStop } from "./stopListening.ts";

const YES = [
  "stop",
  "Stop.",
  "stop listening",
  "Stop listening!",
  "stop recording",
  "stop it",
  "cancel listening",
  "band karo",
  "band kar do",
  "bas",
  "bas karo",
  "ruko",
  "Ruko!",
  "ruk jao",
  "mic band",
  "mic band karo",
  "sunna band",
  "sunna band karo",
  "स्टॉप",
  "स्टाप",
  "स्टॉप लिसनिंग",
  "स्टाप लिसनिंग",
  "stop लिसनिंग",
  "बंद करो",
  "बंद कर दो",
  "बस",
  "बस।",
  "बस करो",
  "रुको",
  "रुक जाओ",
  "माइक बंद",
  "mic बंद",
  "माइक बंद करो",
  "सुनना बंद",
  "सुनना बंद करो",
  "stop listening please",
  "stop listening, please.",
  "bas karo na",
  "बस करो प्लीज़",
  "रुको ना",
  "ok stop",
  "okay stop listening",
  "अच्छा बस",
  "  STOP   LISTENING  ",
];
const NO = [
  "",
  "stop listening, save 500 for Raju",
  "bas 500 diye",
  "stop 500",
  "bas karo 500 diye",
  "ruko Raju ka kaam",
  "stop the car now please ok",
  "बस 500 दिए",
  "hello",
  "save 500 for Raju",
  "undo",
];

test("a whole stop phrase is a stop", () => {
  for (const t of YES) assert.equal(isStopListening(t), true, t);
});

test("a longer sentence or a digit is not a stop", () => {
  for (const t of NO) assert.equal(isStopListening(t), false, t);
});

test("startsWithStop: a stop phrase first and more words after", () => {
  assert.equal(startsWithStop("stop listening, save 500 for Raju"), true);
  assert.equal(startsWithStop("स्टॉप लिसनिंग Raju ke 500 save karo"), true);
  assert.equal(startsWithStop("bas 500 diye"), false);
  assert.equal(startsWithStop("बस 500 दिए"), false);
  assert.equal(startsWithStop("bas itna hi kaam tha"), false);
  assert.equal(startsWithStop("bas karo Raju ke 500 save karo"), true);
  assert.equal(startsWithStop("stop listening"), false);
  assert.equal(startsWithStop("stop"), false);
  assert.equal(startsWithStop("save 500 for Raju"), false);
  assert.equal(startsWithStop(""), false);
});

test("the same phrase in another written form, or with unseen joiners, still matches", () => {
  assert.equal(isStopListening("stop प्लीज़".normalize("NFD")), true);
  assert.equal(isStopListening("stop प्लीज़".normalize("NFC")), true);
  assert.equal(isStopListening("स्टॉप\u200d लिसनिंग"), true);
  assert.equal(isStopListening("बंद\u200b करो।"), true);
});
