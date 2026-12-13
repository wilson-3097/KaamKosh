// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import { CommunityCard } from "./CommunityCard.tsx";

afterEach(cleanup);
const show = (community: Parameters<typeof CommunityCard>[0]["community"]) =>
  render(
    <MemoryRouter>
      <LanguageProvider initial="en">
        <CommunityCard community={community} line={{ en: "The line.", hi: "लाइन" }} />
      </LanguageProvider>
    </MemoryRouter>,
  );
const href = () => screen.getByText("Open in Community").closest("a")?.getAttribute("href");

describe("Ask community cards", () => {
  it("a rate: range, reports, the caller's price over the usual, link to the parts rates", () => {
    const { container } = show({
      kind: "rate",
      group: "parts",
      rate: {
        item: "MCB 32A",
        low: 280,
        high: 340,
        reports: 14,
        yours: 380,
        verdict: "over",
        diff: 40,
      },
    });
    expect(screen.getByText("MCB 32A")).toBeTruthy();
    expect(screen.getByText("₹280–₹340")).toBeTruthy();
    expect(screen.getByText(/14 reports · You: ₹380, ₹40 over/)).toBeTruthy();
    expect(container.querySelector('[data-part="mark"]')).not.toBeNull();
    expect(href()).toBe("/community?s=rates&r=parts");
  });

  it("no rate: the line and the link only", () => {
    const { container } = show({ kind: "rate", group: "parts", rate: null });
    expect(screen.getByText("The line.")).toBeTruthy();
    expect(container.querySelector('[data-part="band"]')).toBeNull();
  });

  it("open jobs: rows with the day, no phone no Call", () => {
    show({
      kind: "jobs",
      rows: [
        {
          text: "Geyser not heating",
          by: "Salim Shaikh",
          area: "Marol",
          phone: null,
          extra: "today",
        },
      ],
    });
    expect(screen.getByText("Geyser not heating")).toBeTruthy();
    expect(screen.getByText(/Salim Shaikh · Marol · today/)).toBeTruthy();
    expect(screen.queryByText(/^Call/)).toBeNull();
    expect(href()).toBe("/community?s=work");
  });

  it("parts: price and a tel link when the phone is shown", () => {
    show({
      kind: "parts",
      rows: [
        {
          text: "1.5 ton compressor",
          by: "Ravi Kadam",
          area: "Saki Naka",
          phone: "9999900002",
          extra: "₹6,200",
        },
      ],
    });
    expect(screen.getByText("₹6,200")).toBeTruthy();
    expect(screen.getByText("Call Ravi Kadam").getAttribute("href")).toBe("tel:9999900002");
    expect(href()).toBe("/community?s=parts");
  });

  it("over and under: the amount beside each item, link to the matching rates", () => {
    show({
      kind: "over",
      rows: [{ item: "Copper wire", low: 1500, high: 1750, yours: 2000, diff: 250 }],
    });
    expect(screen.getByText("₹250 over")).toBeTruthy();
    expect(href()).toBe("/community?s=rates&r=parts");
    cleanup();
    show({
      kind: "under",
      rows: [{ item: "Fan repair", low: 300, high: 500, yours: 250, diff: 50 }],
    });
    expect(screen.getByText("₹50 under")).toBeTruthy();
    expect(href()).toBe("/community?s=rates&r=labour");
  });

  it("people: trade and area, link to people; mine: taken and waiting", () => {
    show({
      kind: "people",
      rows: [{ text: "Electrician", by: "Salim Shaikh", area: "Marol", phone: null, extra: null }],
    });
    expect(screen.getByText("Salim Shaikh · Marol")).toBeTruthy();
    expect(href()).toBe("/community?s=people");
    cleanup();
    show({
      kind: "mine",
      rows: [
        { text: "Fan fitting", by: "Meena", area: "Andheri East", phone: null, extra: "taken" },
        { text: "Geyser", by: "", area: "", phone: null, extra: "waiting" },
      ],
    });
    expect(screen.getByText("Taken")).toBeTruthy();
    expect(screen.getByText("Waiting")).toBeTruthy();
    expect(href()).toBe("/community?s=work");
  });
});
