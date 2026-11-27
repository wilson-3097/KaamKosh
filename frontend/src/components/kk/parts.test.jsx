// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Lock } from "lucide-react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import {
  BottomBar,
  Button,
  HintMarks,
  OtpBoxes,
  Sheet,
  SheetActions,
  SheetHead,
  StatusMark,
  TextBar,
  Waveform,
} from "./index.js";

afterEach(cleanup);

function inLang(lang, node) {
  return render(<LanguageProvider initial={lang}>{node}</LanguageProvider>);
}

describe("Button", () => {
  it("is a real button with its word and icon, and takes a tap", () => {
    const onClick = vi.fn();
    render(
      <Button icon={Lock} full onClick={onClick}>
        Start
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Start" });
    expect(button.getAttribute("type")).toBe("button");
    expect(button.className).toContain("h-[56px]");
    expect(button.className).toContain("w-full");
    expect(button.className).toContain("text-strong");
    expect(button.className).toContain("text-white");
    expect(button.querySelector("svg")).not.toBeNull();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("draws the variants and sizes", () => {
    render(
      <>
        <Button variant="voice" size="pill">
          Speak
        </Button>
        <Button variant="outline" size="small">
          Paid
        </Button>
        <Button variant="ok" disabled>
          All good
        </Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Speak" }).className).toContain("bg-voice");
    expect(screen.getByRole("button", { name: "Speak" }).className).toContain("h-[64px]");
    expect(screen.getByRole("button", { name: "Paid" }).className).toContain("h-[48px]");
    expect(screen.getByRole("button", { name: "All good" }).disabled).toBe(true);
  });
});

describe("StatusMark", () => {
  it("writes the word in English with an icon", () => {
    const { container } = inLang(
      "en",
      <>
        <StatusMark kind="paid" />
        <StatusMark kind="waiting_parts" />
        <StatusMark kind="employer" />
      </>,
    );
    expect(screen.getByText("Paid")).toBeTruthy();
    expect(screen.getByText("Waiting for parts")).toBeTruthy();
    expect(screen.getByText("Employer attested")).toBeTruthy();
    expect(container.querySelectorAll("svg")).toHaveLength(3);
    expect(screen.getByText("Paid").className).toContain("bg-ok-tint");
  });

  it("writes the word in Hindi", () => {
    inLang(
      "hi",
      <>
        <StatusMark kind="paid" />
        <StatusMark kind="late" />
        <StatusMark kind="in_progress" />
      </>,
    );
    expect(screen.getByText("मिले")).toBeTruthy();
    expect(screen.getByText("लेट").className).toContain("text-late");
    expect(screen.getByText("काम चालू")).toBeTruthy();
    expect(screen.queryByText("Paid")).toBeNull();
  });

  it("draws nothing for a kind it does not know", () => {
    const { container } = inLang("en", <StatusMark kind="nope" />);
    expect(container.textContent).toBe("");
  });
});

function Otp({ onComplete, error }) {
  const [value, setValue] = useState("");
  return (
    <>
      <OtpBoxes value={value} onChange={setValue} onComplete={onComplete} error={error} />
      <output data-testid="otp">{value}</output>
    </>
  );
}

describe("OtpBoxes", () => {
  it("has four masked boxes that fill one digit at a time and move on", () => {
    const onComplete = vi.fn();
    inLang("en", <Otp onComplete={onComplete} />);
    const boxes = screen.getAllByLabelText(/Enter the OTP \d/);
    expect(boxes).toHaveLength(4);
    expect(boxes[0].getAttribute("type")).toBe("password");

    fireEvent.change(boxes[0], { target: { value: "1" } });
    expect(screen.getByTestId("otp").textContent).toBe("1");
    expect(document.activeElement).toBe(boxes[1]);

    fireEvent.change(boxes[1], { target: { value: "x" } });
    expect(screen.getByTestId("otp").textContent).toBe("1");

    fireEvent.change(boxes[1], { target: { value: "2" } });
    fireEvent.change(boxes[2], { target: { value: "3" } });
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.change(boxes[3], { target: { value: "4" } });
    expect(screen.getByTestId("otp").textContent).toBe("1234");
    expect(onComplete).toHaveBeenCalledWith("1234");
  });

  it("steps back on Backspace and takes a pasted code", () => {
    inLang("en", <Otp />);
    const boxes = screen.getAllByLabelText(/Enter the OTP \d/);
    fireEvent.change(boxes[0], { target: { value: "1" } });
    fireEvent.change(boxes[1], { target: { value: "2" } });
    fireEvent.keyDown(boxes[2], { key: "Backspace" });
    expect(screen.getByTestId("otp").textContent).toBe("1");
    expect(document.activeElement).toBe(boxes[1]);

    fireEvent.paste(boxes[0], { clipboardData: { getData: () => "98 76" } });
    expect(screen.getByTestId("otp").textContent).toBe("9876");
  });

  it("turns red and says why when the code is wrong", () => {
    inLang("hi", <Otp error="ओटीपी गलत है" />);
    const boxes = screen.getAllByLabelText(/ओटीपी डालिए \d/);
    expect(boxes[0].className).toContain("border-late");
    expect(boxes[0].getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe("ओटीपी गलत है");
  });
});

function Bar({ onSubmit }) {
  const [text, setText] = useState("");
  return <TextBar value={text} onChange={setText} onSubmit={onSubmit} />;
}

describe("the bars", () => {
  it("BottomBar offers Type and Speak", () => {
    const onType = vi.fn();
    const onSpeak = vi.fn();
    inLang("hi", <BottomBar onType={onType} onSpeak={onSpeak} />);
    fireEvent.click(screen.getByRole("button", { name: "लिखिए" }));
    fireEvent.click(screen.getByRole("button", { name: "बोलिए" }));
    expect(onType).toHaveBeenCalledTimes(1);
    expect(onSpeak).toHaveBeenCalledTimes(1);
  });

  it("TextBar sends on Enter and on the send button, not on Shift+Enter or when empty", () => {
    const onSubmit = vi.fn();
    inLang("en", <Bar onSubmit={onSubmit} />);
    const box = screen.getByLabelText("Type here…");
    const send = screen.getByRole("button", { name: "Send" });

    fireEvent.click(send);
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(box, { target: { value: "  Sharma ji 450  " } });
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSubmit).toHaveBeenLastCalledWith("Sharma ji 450");
    fireEvent.click(send);
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
});

describe("the voice parts", () => {
  it("Waveform always has 38 bars", () => {
    const { container, rerender } = render(<Waveform />);
    const bars = () => container.querySelectorAll("[data-part=waveform] > span");
    expect(bars()).toHaveLength(38);
    expect(bars()[0].style.height).toBe("20px");
    rerender(<Waveform levels={[1, 0]} />);
    expect(bars()).toHaveLength(38);
    expect(bars()[0].style.height).toBe("56px");
    expect(bars()[1].style.height).toBe("6px");
  });

  it("HintMarks says who, what and how much", () => {
    inLang("en", <HintMarks />);
    expect(screen.getByText("Who")).toBeTruthy();
    expect(screen.getByText("What")).toBeTruthy();
    expect(screen.getByText("How much")).toBeTruthy();
  });
});

describe("Sheet", () => {
  it("is a named dialog that closes on Escape", () => {
    const onClose = vi.fn();
    const onStop = vi.fn();
    inLang(
      "en",
      <Sheet open onClose={onClose} labelledBy="head">
        <SheetHead badge="saved" title="Saved" id="head" onStopVoice={onStop} />
        <SheetActions>
          <Button variant="outline">Undo</Button>
          <Button>OK</Button>
        </SheetActions>
      </Sheet>,
    );
    const dialog = screen.getByRole("dialog", { name: "Saved" });
    expect(dialog).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Stop the voice" }));
    expect(onStop).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("draws nothing while closed", () => {
    inLang(
      "en",
      <Sheet open={false} onClose={() => {}}>
        <p>hidden</p>
      </Sheet>,
    );
    expect(screen.queryByText("hidden")).toBeNull();
  });
});
