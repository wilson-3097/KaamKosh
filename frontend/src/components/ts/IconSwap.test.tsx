// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { IconSwap } from "./IconSwap.tsx";

afterEach(cleanup);

it("stacks two icons and flips data-on with active", () => {
  const { container, rerender } = render(<IconSwap icon="mic" activeIcon="x" active={false} />);
  const box = container.querySelector(".kk-icon-swap") as HTMLElement;
  expect(box.dataset.on).toBe("false");
  expect(box.querySelectorAll("svg")).toHaveLength(2);
  rerender(<IconSwap icon="mic" activeIcon="x" active />);
  expect(box.dataset.on).toBe("true");
});
