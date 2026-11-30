import { describe, expect, it } from "vitest";
import { findingFromWork } from "./finding.js";

describe("findingFromWork: a finding written from the work when none was said", () => {
  it("turns the work round in the language it was said", () => {
    expect(findingFromWork("iPhone ठीक किया")).toBe("iPhone खराब था");
    expect(findingFromWork("TV ठीक किया mixer ठीक किया")).toBe("TV खराब था, mixer खराब था");
    expect(findingFromWork("fan theek kiya")).toBe("fan kharab tha");
    expect(findingFromWork("fixed his fan")).toBe("Fan was not working");
    expect(findingFromWork("Replaced the socket, fixed the switchboard wiring")).toBe(
      "Socket was not working, Switchboard wiring was not working",
    );
  });
  it("shows other work as it is, and nothing for no work", () => {
    expect(findingFromWork("Wiring of the new flat is in progress")).toBe(
      "Wiring of the new flat is in progress",
    );
    expect(findingFromWork("")).toBe("");
    expect(findingFromWork(null)).toBe("");
  });
});
