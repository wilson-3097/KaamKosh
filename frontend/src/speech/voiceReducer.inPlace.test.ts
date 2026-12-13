import { expect, test } from "vitest";
// @ts-expect-error a JS module with JSDoc types
import { initialVoiceState, voiceReducer } from "./voiceReducer.js";

const HELD = { held: { id: "h1", line: { en: "Sharma ji, ₹500." }, commit_after_ms: 2500 } };

test("a spoken change keeps the read-back card on screen while it is read", () => {
  const held = voiceReducer(initialVoiceState, { type: "hold", response: HELD, now: 0 });
  const changing = voiceReducer(held, { type: "think", heard: "nahi 1200", inPlace: true });
  expect(changing.phase).toBe("held");
  expect(changing.held?.status).toBe("saving");
  expect(changing.heard).toBe("nahi 1200");
  const next = voiceReducer(changing, {
    type: "hold",
    response: { held: { id: "h2", line: { en: "Sharma ji, ₹1,200." }, commit_after_ms: 2500 } },
    now: 10,
  });
  expect(next.phase).toBe("held");
  expect(next.held?.id).toBe("h2");
  expect(next.held?.status).toBe("waiting");
});

test("without inPlace a new sentence leaves the card, as before", () => {
  const held = voiceReducer(initialVoiceState, { type: "hold", response: HELD, now: 0 });
  const thinking = voiceReducer(held, { type: "think", heard: "x" });
  expect(thinking.phase).toBe("thinking");
  expect(thinking.held).toBeNull();
});
