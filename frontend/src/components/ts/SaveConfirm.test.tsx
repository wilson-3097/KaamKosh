// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import { SaveButton } from "./SaveConfirm.tsx";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const mount = (ui: React.ReactNode) =>
  render(<LanguageProvider initial="en">{ui}</LanguageProvider>);

describe("SaveButton", () => {
  it("runs the action once, turns done with a tick and a toast, then resets after 2.4 s", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue("ok");
    mount(<SaveButton onSave={save}>Save</SaveButton>);
    const btn = screen.getByRole("button", { name: "Save" });
    await act(async () => {
      fireEvent.click(btn);
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(btn.dataset.state).toBe("done");
    expect(btn.querySelector(".kk-tick")).not.toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Saved");
    await act(async () => {
      vi.advanceTimersByTime(2400);
    });
    expect(btn.dataset.state).toBe("idle");
    expect(screen.queryByRole("status")).toBeNull();
  });
  it("shows Undo only with onUndo, and calls it", async () => {
    const undo = vi.fn();
    mount(
      <SaveButton onSave={() => {}} onUndo={undo}>
        Save
      </SaveButton>,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("status")).toBeNull();
  });
  it("goes back to idle with no toast when the action fails", async () => {
    mount(
      <SaveButton
        onSave={() => {
          throw new Error("no");
        }}
      >
        Save
      </SaveButton>,
    );
    const btn = screen.getByRole("button", { name: "Save" });
    await act(async () => {
      fireEvent.click(btn);
    });
    expect(btn.dataset.state).toBe("idle");
    expect(screen.queryByRole("status")).toBeNull();
  });
});
