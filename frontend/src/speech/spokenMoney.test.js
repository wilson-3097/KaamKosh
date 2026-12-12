import { describe, expect, it } from "vitest";
import { spokenMoney } from "./spokenMoney.js";

describe("spokenMoney (device voice)", () => {
  it("says rupees for every way of writing money, English", () => {
    expect(spokenMoney("Charged ₹500, complete.", "en")).toBe("Charged 500 rupees, complete.");
    expect(spokenMoney("Rs 1,500 and Rs. 2,50,000", "en")).toBe("1500 rupees and 250000 rupees");
    expect(spokenMoney("INR 500 or 500 Rs", "en")).toBe("500 rupees or 500 rupees");
    expect(spokenMoney("₹1", "en")).toBe("1 rupee");
  });
  it("says rupaye in Hindi (Latin) and रुपये in Devanagari", () => {
    expect(spokenMoney("Rs 500 mile", "hi")).toBe("500 rupaye mile");
    expect(spokenMoney("₹1 मिला", "hi")).toBe("1 रुपया मिला");
    expect(spokenMoney("₹1,500 मिले", "hi")).toBe("1500 रुपये मिले");
  });
  it("does not say it twice, does not touch Mrs or plain numbers", () => {
    expect(spokenMoney("Rs 500 rupaye", "hi")).toBe("500 rupaye");
    expect(spokenMoney("Mrs Rao took 3 hours", "en")).toBe("Mrs Rao took 3 hours");
  });
});
