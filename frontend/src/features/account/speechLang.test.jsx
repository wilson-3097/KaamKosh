// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileAccountMenu from "./MobileAccountMenu.jsx";
import WebAccountMenu from "./WebAccountMenu.jsx";

const state = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: state.me, logout: vi.fn() }),
}));
vi.mock("@/data/queries.js", () => ({ useTrade: () => ({ data: undefined }) }));

const FEATURES = ["my_work", "hisaab", "chat"];
function me(role, speech = "sarvam") {
  const solo = role === "solo";
  return {
    user: { id: 1, name: "Imran", role, shop_name: "Shop" },
    shop: { id: 1, name: "Shop", kind: solo ? "solo" : "team", team_code: null },
    mode: { speech, nlu: "rules", limited: false },
    features: FEATURES,
  };
}
function show(ui, person) {
  state.me = person;
  return render(
    <LanguageProvider initial="en">
      <MemoryRouter>{ui}</MemoryRouter>
    </LanguageProvider>,
  );
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe.each([
  ["phone", () => <MobileAccountMenu open onClose={vi.fn()} />],
  ["web", () => <WebAccountMenu open onClose={vi.fn()} anchorRef={{ current: null }} />],
])("the %s account menu, I speak in", (_name, menu) => {
  it("draws a dropdown of five languages in their own scripts with Hindi chosen, and saves a choice on the device", () => {
    show(menu(), me("solo"));
    for (const name of ["हिंदी", "English", "ಕನ್ನಡ", "বাংলা", "தமிழ்"]) {
      expect(screen.getAllByRole("option", { name: new RegExp(name) }).length).toBeGreaterThan(0);
    }
    expect(screen.getByText("I speak in")).toBeTruthy();
    const pick = screen.getByRole("combobox", { name: /I speak in/ });
    expect(pick.value).toBe("hi");
    fireEvent.change(pick, { target: { value: "kn" } });
    expect(localStorage.getItem("kk.speechLang")).toContain("kn");
    expect(screen.getByRole("combobox", { name: /I speak in/ }).value).toBe("kn");
  });

  it("is left out when the server has no speech", () => {
    show(menu(), me("solo", "none"));
    expect(screen.queryByText("I speak in")).toBeNull();
    expect(screen.queryAllByRole("combobox", { name: /I speak in/ })).toHaveLength(0);
  });

  it("offers Words I learned to a solo worker or a manager, never a technician", () => {
    show(menu(), me("solo"));
    expect(screen.getByRole("link", { name: /Words I learned/ }).getAttribute("href")).toBe(
      "/words",
    );
    cleanup();
    show(menu(), me("manager"));
    expect(screen.getByRole("link", { name: /Words I learned/ })).toBeTruthy();
    cleanup();
    show(menu(), me("technician"));
    expect(screen.queryByRole("link", { name: /Words I learned/ })).toBeNull();
  });
});
