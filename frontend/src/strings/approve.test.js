import { describe, expect, it } from "vitest";
import { STRINGS } from "./index.js";

// A manager approves the jobs a technician has finished. "Awaiting OK" never said what for, so no tab, tile, title,
// filter or empty text may say it again. The OK buttons themselves (okAll) stay.
const KEYS = Object.keys(STRINGS.en).filter(
  (key) =>
    !/okAll/.test(key) && /awaiting|waitingOk|confirmed\.no|\.confirmed$|selfHelp/i.test(key),
);

describe("the approval wording", () => {
  it("finds the keys", () => {
    expect(KEYS.length).toBeGreaterThanOrEqual(12);
  });

  it("never says Awaiting OK or Waiting for your OK", () => {
    for (const key of KEYS) expect(STRINGS.en[key], key).not.toMatch(/\bOK\b/);
  });

  it("names the approval in English and Hindi", () => {
    expect(STRINGS.en["m.home.tile.awaiting"]).toBe("To approve");
    expect(STRINGS.en["gap.home.awaiting.title"]).toBe("Finished jobs to approve");
    expect(STRINGS.en["w.home.awaiting.empty"]).toBe(
      "No finished jobs are waiting for your approval.",
    );
    expect(STRINGS.hi["m.home.tile.awaiting"]).toBe("मंज़ूरी बाकी");
    expect(STRINGS.hi["gap.home.awaiting.title"]).toBe("मंज़ूरी के लिए पूरे हुए काम");
    for (const lang of ["kn", "bn", "ta"])
      for (const key of KEYS) expect(STRINGS[lang][key], `${lang} ${key}`).toBeTruthy();
  });
});
