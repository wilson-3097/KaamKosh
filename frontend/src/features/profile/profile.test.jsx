// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import ProfilePage from "./ProfilePage.jsx";

const world = vi.hoisted(() => ({ me: null, setProfile: vi.fn() }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({
    status: "in",
    me: world.me,
    logout: vi.fn(),
    setMode: vi.fn(),
    setProfile: world.setProfile,
  }),
}));
vi.mock("@/layouts/useIsWide.js", async (original) => ({
  ...(await original()),
  useIsWide: () => true,
}));

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial="en">
        <MemoryRouter>
          <StaticVoice name="idle">
            <ProfilePage />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("ProfilePage", () => {
  it("opens with empty fields, the name and the mobile filled, and saves what is typed", async () => {
    show();
    const areas = await screen.findByLabelText("Areas you work in");
    expect(areas.value).toBe("");
    expect(screen.getByLabelText("Name").value).toBe("Imran");
    fireEvent.change(areas, { target: { value: "Rohini" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Saved.")).toBeTruthy();
    expect((await api.profile()).areas).toBe("Rohini");
    expect(world.setProfile).toHaveBeenCalled();
  });

  it("after a failed read, a save sends only what was typed, so the saved profile is not wiped", async () => {
    vi.spyOn(api, "profile").mockRejectedValue(new Error("down"));
    const save = vi
      .spyOn(api, "saveProfile")
      .mockResolvedValue({ name: "Imran", mobile: null, address: "Rohini", areas: "Pitampura" });
    show();
    fireEvent.change(await screen.findByLabelText("Address"), { target: { value: "Rohini" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Saved.")).toBeTruthy();
    expect(save).toHaveBeenCalledWith({ address: "Rohini" });
    // the saved profile the server answers with is now what the form shows
    expect(screen.getByLabelText("Areas you work in").value).toBe("Pitampura");
  });

  it("still shows the form when the read fails, or comes back with nothing", async () => {
    vi.spyOn(api, "profile").mockRejectedValue(new Error("down"));
    show();
    expect((await screen.findByLabelText("Profession")).value).toBe("");
    expect(screen.getByLabelText("Name").value).toBe("Imran");
    cleanup();
    vi.spyOn(api, "profile").mockResolvedValue({ name: "Imran", mobile: null, address: null });
    show();
    await waitFor(() => expect(screen.getByLabelText("Address").value).toBe(""));
  });
});
