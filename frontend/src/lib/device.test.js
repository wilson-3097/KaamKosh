import { beforeEach, describe, expect, it } from "vitest";
import { forgetMobile, readMobile, rememberMobile } from "./device.js";

describe("device", () => {
  beforeEach(() => localStorage.clear());

  it("keeps the ten digits of the number and forgets them at logout", () => {
    expect(readMobile()).toBe("");
    rememberMobile("+91 90000 00001");
    expect(readMobile()).toBe("9000000001");
    forgetMobile();
    expect(readMobile()).toBe("");
  });

  it("keeps nothing for a number that is not ten digits", () => {
    rememberMobile("123");
    expect(readMobile()).toBe("");
  });
});
