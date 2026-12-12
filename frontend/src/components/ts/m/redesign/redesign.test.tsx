import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import {
  EmptyHint,
  HeroCard,
  IconRow,
  PayBar,
  SectionHead,
  SegSwitch,
  SplitBar,
  StatusIcon,
} from "./index.ts";

const speakMock = vi.fn(() => ({ done: new Promise<void>(() => {}), stop: vi.fn() }));
vi.mock("@/speech/speak.js", () => ({
  speak: (...a: unknown[]) => (speakMock as (...x: unknown[]) => unknown)(...a),
  unlockAudio: () => Promise.resolve(true),
}));

const renderEn = (ui: React.ReactElement) =>
  render(<LanguageProvider initial="en">{ui}</LanguageProvider>);
afterEach(cleanup);

function Harness() {
  const [v, setV] = useState("a");
  return (
    <SegSwitch
      value={v}
      onChange={setV}
      label="View"
      options={[
        { id: "a", label: "Grid" },
        { id: "b", label: "List" },
      ]}
    />
  );
}

describe("StatusIcon", () => {
  it("is an image named by label, sized by prop", () => {
    render(<StatusIcon kind="paid" size={48} label="Paid" />);
    const el = screen.getByRole("img", { name: "Paid" });
    expect(el.style.width).toBe("48px");
  });
});

describe("HeroCard", () => {
  it("renders title, big number, children and actions", () => {
    render(
      <HeroCard
        title="Ravi"
        subtitle="Job 12"
        big="₹1,200"
        bigLabel="Owed"
        actions={<button type="button">Go</button>}
      >
        <p>below</p>
      </HeroCard>,
    );
    expect(screen.getByText("Ravi")).toBeTruthy();
    expect(screen.getByText("₹1,200")).toBeTruthy();
    expect(screen.getByText("below")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Go" })).toBeTruthy();
  });
});

describe("PayBar", () => {
  const labels = { paid: "Paid ₹500", bill: "Bill ₹1,000" };
  it("fills paid/bill, clamped", () => {
    const { rerender } = render(<PayBar paid={500} bill={1000} labels={labels} />);
    expect(screen.getByTestId("pay-fill").style.transform).toBe("scaleX(0.5)");
    rerender(<PayBar paid={5000} bill={1000} labels={labels} />);
    expect(screen.getByTestId("pay-fill").style.transform).toBe("scaleX(1)");
    rerender(<PayBar paid={-5} bill={1000} labels={labels} />);
    expect(screen.getByTestId("pay-fill").style.transform).toBe("scaleX(0)");
  });
  it("renders nothing when bill is 0", () => {
    const { container } = render(<PayBar paid={0} bill={0} labels={labels} />);
    expect(container.firstChild).toBeNull();
  });
});

describe("SplitBar", () => {
  const labels = { parts: "Parts ₹300", profit: "Profit ₹700" };
  it("shows both labels", () => {
    render(<SplitBar parts={300} profit={700} labels={labels} />);
    expect(screen.getByText("Parts ₹300")).toBeTruthy();
    expect(screen.getByText("Profit ₹700")).toBeTruthy();
  });
  it("renders nothing for a zero total", () => {
    const { container } = render(<SplitBar parts={0} profit={0} labels={labels} />);
    expect(container.firstChild).toBeNull();
  });
});

describe("SectionHead + SpeakButton", () => {
  it("has no speak button without text", () => {
    renderEn(<SectionHead title="Jobs" />);
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("speaks on press and stops on the second press", () => {
    renderEn(<SectionHead title="Jobs" speakText="three jobs" speakLabel="Read aloud" />);
    const b = screen.getByRole("button", { name: "Read aloud" });
    expect(b.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(b);
    expect(speakMock).toHaveBeenCalled();
    expect(b.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(b);
    expect(b.getAttribute("aria-pressed")).toBe("false");
  });
  it("is a speech control, so the app's any-tap-stops-sound leaves it to its own click", () => {
    renderEn(<SectionHead title="Jobs" speakText="three jobs" speakLabel="Read aloud" />);
    const b = screen.getByRole("button", { name: "Read aloud" });
    expect(b.hasAttribute("data-speech-control")).toBe(true);
    expect(b.closest("[data-speech-control]")).toBe(b);
  });
});

describe("EmptyHint", () => {
  it("shows the phrase in quotes", () => {
    const { container } = renderEn(
      <EmptyHint icon={<i />} title="No parts" hint="Add some." sayPhrase="parts 500" />,
    );
    expect(container.querySelector("q")?.textContent).toBe("parts 500");
    expect(screen.getByText("No parts")).toBeTruthy();
  });
});

describe("SegSwitch", () => {
  it("is a radiogroup that moves with arrow keys and slides the pill", () => {
    renderEn(<Harness />);
    expect(screen.getByRole("radiogroup", { name: "View" })).toBeTruthy();
    const [grid, list] = screen.getAllByRole("radio");
    expect(grid.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("seg-pill").style.transform).toBe("translateX(0%)");
    fireEvent.keyDown(grid, { key: "ArrowRight" });
    expect(list.getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(list);
    expect(screen.getByTestId("seg-pill").style.transform).toBe("translateX(100%)");
    fireEvent.keyDown(list, { key: "ArrowLeft" });
    expect(grid.getAttribute("aria-checked")).toBe("true");
  });
});

describe("IconRow", () => {
  it("is a button with onClick, a link with href, else plain", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <IconRow
        icon={<i />}
        title="Ravi"
        subtitle="Job 1"
        value="₹5"
        valueSub="due"
        onClick={onClick}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalled();
    rerender(<IconRow icon={<i />} title="Ravi" href="/j/1" />);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/j/1");
    rerender(<IconRow icon={<i />} title="Ravi" />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
