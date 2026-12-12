import { describe, expect, it } from "vitest";
import { parsePart } from "./parsePart.ts";

describe("parsePart", () => {
  it("reads name, amount", () => {
    expect(parsePart("Capacitor, 150")).toEqual({
      ok: true,
      description: "Capacitor",
      amount: 150,
    });
    expect(parsePart("Fuse ₹1,200")).toEqual({ ok: true, description: "Fuse", amount: 1200 });
  });
  it("multiplies quantity and keeps it in the text", () => {
    expect(parsePart("Capacitor 2 x 150")).toEqual({
      ok: true,
      description: "Capacitor 2 x 150",
      amount: 300,
    });
    expect(parsePart("Fan belt, 3×₹100")).toMatchObject({ ok: true, amount: 300 });
  });
  it("rejects junk", () => {
    for (const bad of ["", "capacitor", "150", "Fuse, 0", "Fuse, 9999999999", "Fuse, abc"])
      expect(parsePart(bad).ok, bad).toBe(false);
  });
  it("rejects a quantity it cannot read, rather than save the wrong cost", () => {
    for (const bad of ["Wire 2.5 x 100", "Cable 2 kg x 40", "MCB 32A x 2"])
      expect(parsePart(bad).ok, bad).toBe(false);
    for (const bad of [
      "Capacitor 2 into 150",
      "2 गुणा 150",
      "Capacitor 2 by 150",
      "Capacitor 2 times 150",
      "Capacitor 2 * 150",
    ])
      expect(parsePart(bad).ok, bad).toBe(false);
    for (const good of ["Box 150", "iPhone X 150", "Model X, 150", "Redmi 5x 150"])
      expect(parsePart(good).ok, good).toBe(true);
  });
  it("reads heard text: Devanagari digits, a trailing full stop or danda, rupees after the amount", () => {
    expect(parsePart("Capacitor १५०")).toMatchObject({ ok: true, amount: 150 });
    expect(parsePart("Capacitor 150.")).toMatchObject({ ok: true, amount: 150 });
    expect(parsePart("Capacitor 150।")).toMatchObject({ ok: true, amount: 150 });
    expect(parsePart("Capacitor 150 rupees")).toMatchObject({ ok: true, amount: 150 });
    expect(parsePart("Capacitor 150 रुपये")).toMatchObject({ ok: true, amount: 150 });
    expect(parsePart("Capacitor 150 रुपए.")).toMatchObject({ ok: true, amount: 150 });
    expect(parsePart("Capacitor 150₹")).toMatchObject({ ok: true, amount: 150 });
    expect(parsePart("Capacitor 150 rs")).toMatchObject({ ok: true, amount: 150 });
  });
  it("rejects a description over 80 characters, as the server does", () => {
    expect(parsePart(`${"a".repeat(80)} 150`).ok).toBe(true);
    expect(parsePart(`${"a".repeat(81)} 150`).ok).toBe(false);
  });
});
