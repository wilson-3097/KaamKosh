import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Avatar } from "./Avatar.jsx";
import { Icon } from "./Icon.jsx";
import { ICON_NODES } from "./iconNodes.js";
import { Modal } from "./Modal.jsx";
import { Popover } from "./Popover.jsx";
import { SCRIM, TONE, TONE_DARK } from "./tokens.js";
import { VisuallyHidden } from "./VisuallyHidden.jsx";

afterEach(cleanup);

describe("Icon", () => {
  it("has the 42 icons the artboards draw, plus download, ear, filter and lightbulb", () => {
    expect(Object.keys(ICON_NODES)).toHaveLength(46);
  });

  it("draws an icon with the size, stroke and stroke width it is given", () => {
    const { container } = render(<Icon name="mic" size={20} stroke="#fff" strokeWidth={1.75} />);
    const svg = container.querySelector("svg");
    expect(svg.getAttribute("width")).toBe("20");
    expect(svg.getAttribute("stroke")).toBe("#fff");
    expect(svg.getAttribute("stroke-width")).toBe("1.75");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.querySelectorAll("path")).toHaveLength(ICON_NODES.mic.length);
  });

  it("draws nothing for an unknown name", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = render(<Icon name="nope" />);
    expect(container.querySelector("svg")).toBeNull();
    spy.mockRestore();
  });
});

describe("tones", () => {
  it("has the six tones, light and dark", () => {
    const names = ["success", "info", "warning", "danger", "primary", "neutral"];
    expect(Object.keys(TONE)).toEqual(names);
    expect(Object.keys(TONE_DARK)).toEqual(names);
    for (const tone of Object.values(TONE))
      expect(Object.keys(tone)).toEqual(["soft", "line", "text"]);
  });
});

describe("Avatar", () => {
  it("shows the first letter, Latin or Devanagari", () => {
    render(
      <>
        <Avatar name="imran" size={36} />
        <Avatar name="राजू" size={28} />
      </>,
    );
    expect(screen.getByText("I")).toBeTruthy();
    expect(screen.getByText("रा")).toBeTruthy();
  });

  it("is a button when asked and keeps its handler", () => {
    const onClick = vi.fn();
    render(
      <Avatar name="Imran" size={48} as="button" aria-label="Account menu" onClick={onClick} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("VisuallyHidden", () => {
  it("keeps its words in the page for assistive technology", () => {
    render(<VisuallyHidden>Question</VisuallyHidden>);
    expect(screen.getByText("Question")).toBeTruthy();
  });
});

// A tap: Radix finishes a press outside on the click that follows it.
function press(node) {
  fireEvent.pointerDown(node);
  fireEvent.mouseDown(node);
  fireEvent.pointerUp(node);
  fireEvent.mouseUp(node);
  fireEvent.click(node);
}

function ModalHarness({ scrimTap }) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <span data-testid="state">{open ? "open" : "closed"}</span>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        label="Demo"
        scrim={SCRIM}
        scrimTap={scrimTap}
      >
        <button type="button">Inside</button>
      </Modal>
    </>
  );
}

function Opener() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Opener
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label="Demo" scrim={SCRIM}>
        <button type="button">Inside</button>
      </Modal>
    </>
  );
}

describe("Modal", () => {
  it("is a dialog with a name and closes on Escape", () => {
    render(<ModalHarness />);
    expect(screen.getByRole("dialog", { name: "Demo" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.getByTestId("state").textContent).toBe("closed");
  });

  it("starts focus on the dialog itself, not on its first control", async () => {
    render(<ModalHarness />);
    const dialog = screen.getByRole("dialog");
    await waitFor(() => expect(document.activeElement).toBe(dialog));
    expect(dialog.getAttribute("tabindex")).toBe("-1");
  });

  it("closes on a press on the scrim, unless scrimTap is none", async () => {
    // Radix listens for outside presses from the next tick on.
    const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
    const { unmount } = render(<ModalHarness />);
    await settle();
    press(document.querySelector("[data-part='scrim']"));
    await waitFor(() => expect(screen.getByTestId("state").textContent).toBe("closed"));
    unmount();
    render(<ModalHarness scrimTap="none" />);
    await settle();
    press(document.querySelector("[data-part='scrim']"));
    await settle();
    expect(screen.getByTestId("state").textContent).toBe("open");
  });

  it("returns focus to the opener on Escape and on a scrim press", async () => {
    const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
    render(<Opener />);
    const opener = screen.getByText("Opener");
    for (const how of ["escape", "scrim"]) {
      opener.focus();
      fireEvent.click(opener);
      await settle();
      if (how === "escape") fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
      else press(document.querySelector("[data-part='scrim']"));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(document.activeElement).toBe(opener);
    }
  });

  it("draws into the host it is given", () => {
    const host = document.createElement("div");
    document.body.append(host);
    render(
      <Modal open onClose={() => {}} host={host} label="Demo" scrim={SCRIM}>
        <p>Hello</p>
      </Modal>,
    );
    expect(host.textContent).toContain("Hello");
    host.remove();
  });
});

function PopoverHarness() {
  const [open, setOpen] = useState(false);
  const anchor = useRef(null);
  return (
    <>
      <button ref={anchor} type="button" onClick={() => setOpen(true)}>
        Anchor
      </button>
      <span data-testid="outside">outside</span>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={anchor} aria-label="Menu">
        <button type="button">First</button>
        <button type="button">Main</button>
      </Popover>
    </>
  );
}

describe("Popover", () => {
  it("moves focus to its main button on open and gives it back to the anchor on Escape", () => {
    render(<PopoverHarness />);
    const anchor = screen.getByRole("button", { name: "Anchor" });
    anchor.focus();
    fireEvent.click(anchor);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Main" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull();
    expect(document.activeElement).toBe(anchor);
  });

  it("leaves no aria-modal on a menu, and focuses the first button when asked", () => {
    render(
      <Popover open onClose={() => {}} role="menu" initialFocus="first" aria-label="Menu">
        <button type="button">First</button>
        <button type="button">Main</button>
      </Popover>,
    );
    const menu = screen.getByRole("menu", { name: "Menu" });
    expect(menu.hasAttribute("aria-modal")).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "First" }));
  });

  it("closes on a press outside but not on its anchor", () => {
    render(<PopoverHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Anchor" }));
    expect(screen.getByRole("dialog", { name: "Menu" })).toBeTruthy();
    fireEvent.pointerDown(screen.getByRole("button", { name: "Anchor" }));
    expect(screen.getByRole("dialog", { name: "Menu" })).toBeTruthy();
    fireEvent.pointerDown(screen.getByTestId("outside"));
    expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull();
  });
});
