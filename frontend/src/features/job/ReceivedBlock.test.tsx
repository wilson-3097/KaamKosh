// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/api";
import { LanguageProvider } from "@/i18n/index.jsx";
import { ReceivedBlock } from "./ReceivedBlock.tsx";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const show = (props: Partial<Parameters<typeof ReceivedBlock>[0]> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LanguageProvider initial="en">
        <ReceivedBlock jobId={17} due={5500} total={7500} canMark {...props} />
      </LanguageProvider>
    </QueryClientProvider>,
  );

describe("ReceivedBlock", () => {
  it("marks the rest received, counts 10 s with an Undo, then lets go", async () => {
    const mark = vi.spyOn(api, "markPaid").mockResolvedValue({ intent: "other" } as never);
    show();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Mark ₹5,500 received" }));
    });
    expect(mark).toHaveBeenCalledWith(17);
    expect(screen.getByText("Marked ₹5,500 received")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("10");
    await act(async () => {
      vi.advanceTimersByTime(10_500);
    });
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("Undo calls the server's undo and ends the window", async () => {
    vi.spyOn(api, "markPaid").mockResolvedValue({ intent: "other" } as never);
    const undo = vi.spyOn(api, "undo").mockResolvedValue({ intent: "undo" } as never);
    show();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Mark/ }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(undo).toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("withdraws the Undo offer when another write starts", async () => {
    vi.spyOn(api, "markPaid").mockResolvedValue({ intent: "other" } as never);
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <LanguageProvider initial="en">
          <ReceivedBlock jobId={17} due={5500} total={7500} canMark />
        </LanguageProvider>
      </QueryClientProvider>,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Mark/ }));
    });
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
    await act(async () => {
      client.getMutationCache().build(client, { mutationFn: async () => 1 });
    });
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("draws the server's words when the payment is refused", async () => {
    vi.spyOn(api, "markPaid").mockResolvedValue({
      refused: { code: "not_allowed", text: { en: "Already paid.", hi: "x" } },
    } as never);
    show();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Mark/ }));
    });
    expect(screen.getByRole("alert").textContent).toBe("Already paid.");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("offers no button when nothing can be marked, and says Received in full when paid", () => {
    const none = show({ canMark: false });
    expect(screen.queryByRole("button")).toBeNull();
    none.unmount();
    show({ due: 0, canMark: false });
    expect(screen.getByText("Received in full")).toBeTruthy();
  });
});
