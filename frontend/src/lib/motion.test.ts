import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTween } from "./motion.ts";

describe("useTween", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows the target at once on first render and with reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const { result, rerender } = renderHook(({ n }) => useTween(n), { initialProps: { n: 100 } });
    expect(result.current).toBe(100);
    rerender({ n: 500 });
    expect(result.current).toBe(500);
  });
});
