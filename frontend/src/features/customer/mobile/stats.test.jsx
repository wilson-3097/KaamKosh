// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Stats } from "./MobileCustomer.jsx";

const cell = (id, value, big = 0) => ({ id, label: id, value, big });
const columns = (container) =>
  Number(/repeat\((\d)/.exec(container.firstChild.style.gridTemplateColumns)?.[1]);

describe("the customer's figures", () => {
  it("sit three across while the amounts are short", () => {
    const { container } = render(
      <Stats
        cells={[cell("jobs", 4), cell("earned", "₹12,500", 12500), cell("due", "₹800", 800)]}
      />,
    );
    expect(columns(container)).toBe(3);
  });

  it("go two by two when there are four, so a fourth never wraps under the first", () => {
    const { container } = render(
      <Stats
        cells={[
          cell("jobs", 4),
          cell("earned", "₹1,500", 1500),
          cell("due", "₹0"),
          cell("kept", "₹900", 900),
        ]}
      />,
    );
    expect(columns(container)).toBe(2);
  });

  it("go two by two for an amount in lakhs, and the odd last cell takes the whole row", () => {
    const { container } = render(
      <Stats
        cells={[
          cell("jobs", 9),
          cell("earned", "₹1,25,000", 125000),
          cell("due", "₹3,40,000", 340000),
        ]}
      />,
    );
    expect(columns(container)).toBe(2);
    expect(container.firstChild.lastChild.style.gridColumn).toBe("1 / -1");
  });
});
