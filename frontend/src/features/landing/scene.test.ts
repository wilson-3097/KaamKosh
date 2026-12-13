// @vitest-environment jsdom

import { render, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import LandingPage from "./LandingPage.tsx";
import { startLanding } from "./scene.ts";

afterEach(() => vi.restoreAllMocks());

function page() {
  const { container } = render(createElement(MemoryRouter, null, createElement(LandingPage)));
  return container.querySelector<HTMLElement>(".lp") as HTMLElement;
}

describe("startLanding", () => {
  it("fills the caption after a scroll and cleans up its listeners", async () => {
    const root = page();
    const remove = vi.spyOn(window, "removeEventListener");
    const stop = startLanding(root);
    window.dispatchEvent(new Event("scroll"));
    const h2 = root.querySelector("#cap h2");
    await waitFor(() => expect(h2?.textContent).toBe("He just says it."));
    stop();
    const removed = remove.mock.calls.map((c) => c[0]);
    expect(removed).toEqual(expect.arrayContaining(["scroll", "resize", "pointermove"]));
  });

  it("does nothing on a root without the page markup", () => {
    const stop = startLanding(document.createElement("div"));
    expect(() => stop()).not.toThrow();
  });
});
