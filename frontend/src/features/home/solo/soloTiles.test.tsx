// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import { monthDay } from "@/lib/format.js";
import type { SoloHome } from "./soloShared.tsx";
import { SoloTiles } from "./soloTiles.tsx";

afterEach(cleanup);

describe("SoloTiles chase tile", () => {
  it("shows the day the job was logged, not its last update", () => {
    const oldest = {
      id: 4,
      customer: "Sharma",
      work: { hi: "x", en: "Fan repair" },
      completed_at: null,
      created_at: "2026-11-02T06:00:00Z",
      at: "2026-12-19T10:00:00Z",
    };
    const home = { total: 500, count: 1, oldest, month: null, openCount: 1 } as unknown as SoloHome;
    const { container } = render(
      <MemoryRouter>
        <LanguageProvider initial="en">
          <SoloTiles home={home} columns="1fr 1fr" />
        </LanguageProvider>
      </MemoryRouter>,
    );
    const text = container.textContent ?? "";
    expect(text).toContain(monthDay("en", oldest.created_at));
    expect(text).not.toContain(monthDay("en", oldest.at));
  });
});
