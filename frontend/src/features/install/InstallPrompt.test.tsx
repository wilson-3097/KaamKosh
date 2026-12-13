import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import InstallPrompt from "./InstallPrompt.tsx";
import { DISMISS_KEY } from "./useInstallPrompt.ts";

let standalone = false;
let wide = false;
const DAY = 864e5;

function offer(outcome: "accepted" | "dismissed" = "accepted") {
  const e = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt: ReturnType<typeof vi.fn>;
    userChoice: Promise<{ outcome: string }>;
  };
  e.prompt = vi.fn(async () => {});
  e.userChoice = Promise.resolve({ outcome });
  act(() => {
    window.dispatchEvent(e);
  });
  return e;
}
const wait = (ms = 3000) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const mount = () =>
  render(
    <MemoryRouter initialEntries={["/home"]}>
      <LanguageProvider initial="en">
        <InstallPrompt />
      </LanguageProvider>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.useFakeTimers();
  standalone = false;
  wide = false;
  localStorage.clear();
  window.matchMedia = ((q: string) => ({
    matches: q.includes("display-mode") ? standalone : q.includes("max-width") ? !wide : wide,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("InstallPrompt", () => {
  it("shows after the delay, not before", () => {
    mount();
    offer();
    wait(2000);
    expect(screen.queryByText("Install KaamKosh")).toBeNull();
    wait(1000);
    expect(screen.getByText("Install KaamKosh")).toBeTruthy();
  });

  it("is hidden when already installed", () => {
    standalone = true;
    mount();
    offer();
    wait();
    expect(screen.queryByText("Install KaamKosh")).toBeNull();
  });

  it("is hidden on the wide layout", () => {
    wide = true;
    mount();
    offer();
    wait();
    expect(screen.queryByText("Install KaamKosh")).toBeNull();
  });

  it("stays hidden within 14 days of a dismissal and shows after", () => {
    localStorage.setItem(DISMISS_KEY, JSON.stringify(Date.now() - 13 * DAY));
    mount();
    offer();
    wait();
    expect(screen.queryByText("Install KaamKosh")).toBeNull();
    cleanup();
    localStorage.setItem(DISMISS_KEY, JSON.stringify(Date.now() - 15 * DAY));
    mount();
    offer();
    wait();
    expect(screen.getByText("Install KaamKosh")).toBeTruthy();
  });

  it("Not now hides and remembers", () => {
    mount();
    offer();
    wait();
    fireEvent.click(screen.getByText("Not now"));
    expect(screen.queryByText("Install KaamKosh")).toBeNull();
    expect(localStorage.getItem(DISMISS_KEY)).not.toBeNull();
  });

  it("Install calls prompt and hides", async () => {
    mount();
    const e = offer();
    wait();
    await act(async () => {
      fireEvent.click(screen.getByText("Install"));
    });
    expect(e.prompt).toHaveBeenCalledOnce();
    expect(screen.queryByText("Install KaamKosh")).toBeNull();
  });

  it("a declined prompt is remembered", async () => {
    mount();
    offer("dismissed");
    wait();
    await act(async () => {
      fireEvent.click(screen.getByText("Install"));
    });
    expect(localStorage.getItem(DISMISS_KEY)).not.toBeNull();
  });

  it("appinstalled hides it", () => {
    mount();
    offer();
    wait();
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(screen.queryByText("Install KaamKosh")).toBeNull();
  });

  it("works when localStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    mount();
    offer();
    wait();
    fireEvent.click(screen.getByText("Not now"));
    expect(screen.queryByText("Install KaamKosh")).toBeNull();
  });
});
