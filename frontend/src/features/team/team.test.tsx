// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileTeam from "./mobile/MobileTeam.tsx";
import WebTeamLanes from "./web/TeamLanes.tsx";

const world = vi.hoisted(() => ({ me: null as unknown }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));

beforeEach(async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("meena");
  world.me = me;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function show(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial="en">
        <MemoryRouter initialEntries={["/team"]}>
          <StaticVoice name="idle" value={undefined}>
            {ui}
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("Team", () => {
  it("web: one lane per technician, cost-asked chip on the slip, nothing stretched", async () => {
    show(<WebTeamLanes />);
    const lanes = await waitFor(() => {
      const found = [...document.querySelectorAll<HTMLElement>("[data-lane]")];
      expect(found.length).toBeGreaterThan(1);
      return found;
    });
    expect(lanes.every((lane) => lane.style.alignSelf === "start")).toBe(true);
    await waitFor(() => expect(document.querySelector("[data-job='138']")).toBeTruthy());
    expect(
      within(document.querySelector("[data-job='138']") as HTMLElement).getByText(/asked/),
    ).toBeTruthy();
  });

  it("web: the select hands a job over (api.assignJob)", async () => {
    const spy = vi.spyOn(api, "assignJob");
    show(<WebTeamLanes />);
    const slip = await waitFor(() => {
      const found = document.querySelector<HTMLElement>("[data-job='138']");
      expect(found).toBeTruthy();
      return found as HTMLElement;
    });
    const select = within(slip).getByRole("combobox") as HTMLSelectElement;
    await waitFor(() => expect(select.options.length).toBeGreaterThan(2));
    const other = [...select.options].find((o) => o.value !== "" && o.value !== select.value);
    fireEvent.change(select, { target: { value: other?.value } });
    await waitFor(() => expect(spy).toHaveBeenCalledWith(138, Number(other?.value)));
  });

  it("web: the check approves a cost request in one tap", async () => {
    const spy = vi.spyOn(api, "decide");
    show(<WebTeamLanes />);
    const row = await waitFor(() => {
      const found = document.querySelector<HTMLElement>("[data-request]");
      expect(found).toBeTruthy();
      return found as HTMLElement;
    });
    const id = Number(row.dataset.request);
    fireEvent.click(within(row).getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(id, { decision: "yes", reason: undefined }),
    );
  });

  it("phone: the segmented control switches the lane", async () => {
    show(<MobileTeam />);
    const group = await screen.findByRole("group", { name: "Show lane" });
    const buttons = within(group).getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(1);
    const first = document.querySelector("[data-lane]")?.getAttribute("data-lane");
    fireEvent.click(buttons[1] as HTMLElement);
    await waitFor(() =>
      expect(document.querySelector("[data-lane]")?.getAttribute("data-lane")).not.toBe(first),
    );
    expect(document.querySelectorAll("[data-lane]").length).toBe(1);
  });
});
