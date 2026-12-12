import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { demoAvatar } from "@/lib/demoAvatar.ts";
import { Avatar } from "./Avatar.jsx";
import { Icon } from "./Icon.jsx";
import { ICON_NODES } from "./iconNodes.js";

const NEW = [
  "bell",
  "play",
  "file-text",
  "globe",
  "check-check",
  "undo-2",
  "x-circle",
  "wifi-off",
  "minus",
];

describe("F2 icons", () => {
  it.each(NEW)("draws %s", (name) => {
    expect(ICON_NODES[name].length).toBeGreaterThan(0);
    const { container } = render(<Icon name={name} />);
    expect(container.querySelector("svg").children.length).toBe(ICON_NODES[name].length);
  });
});

describe("Avatar", () => {
  it("shows the photo first", () => {
    const { container } = render(
      <Avatar name="Imran" photo="data:image/png;base64,AA" phone="9000000001" />,
    );
    expect(container.querySelector("img").getAttribute("src")).toBe("data:image/png;base64,AA");
  });
  it("falls back to the demo avatar by phone", () => {
    const { container } = render(<Avatar name="Meena" phone="9000000002" />);
    expect(container.querySelector("img").getAttribute("src")).toBe(demoAvatar("9000000002"));
    expect(demoAvatar("+91 90000 00003")).toBe(demoAvatar("9000000003"));
    expect(demoAvatar("9000000003")).not.toBe(demoAvatar("9000000001"));
  });
  it("falls back to the initial", () => {
    const { container, getByText } = render(<Avatar name="Zed" phone="9123456789" />);
    expect(container.querySelector("img")).toBeNull();
    expect(getByText("Z")).toBeTruthy();
  });
});
