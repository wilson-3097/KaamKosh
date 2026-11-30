// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { rememberMobile } from "@/lib/device.js";
import MobileAccountMenu from "./MobileAccountMenu.jsx";

const state = vi.hoisted(() => ({ me: null, trade: undefined, logout: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: state.me, logout: state.logout }),
}));
vi.mock("@/data/queries.js", () => ({ useTrade: () => ({ data: state.trade }) }));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));

const MODE = { speech: "none", nlu: "rules", limited: false };
const ALL = [
  "new_job",
  "correct",
  "manager",
  "refresh",
  "money",
  "cost_request",
  "hands_free",
  "my_work",
  "signup",
  "hisaab",
  "chat",
];
const TECH = ALL.filter((feature) => feature !== "hisaab" && feature !== "chat");
const IMRAN = {
  user: { id: 1, name: "Imran", name_hi: "इमरान", role: "solo", shop_name: "Imran Electricals" },
  shop: { id: 1, name: "Imran Electricals", kind: "solo", team_code: null },
  mode: MODE,
  features: ALL,
};
const MEENA = {
  user: {
    id: 2,
    name: "Meena",
    name_hi: "मीना",
    role: "manager",
    shop_name: "Meena Service Centre",
  },
  shop: { id: 2, name: "Meena Service Centre", kind: "team", team_code: "4WKPRX" },
  mode: MODE,
  features: ALL,
};
const RAJU = {
  user: {
    id: 3,
    name: "Raju",
    name_hi: "राजू",
    role: "technician",
    shop_name: "Meena Service Centre",
  },
  shop: { id: 2, name: "Meena Service Centre", kind: "team", team_code: null },
  mode: MODE,
  features: TECH,
};
const TRADE = { label: { hi: "इलेक्ट्रीशियन", en: "Electrician" }, id: "electrician" };

function Where() {
  return <output data-testid="path">{useLocation().pathname}</output>;
}

function show(ui, { me = IMRAN, lang = "en" } = {}) {
  state.me = me;
  state.trade = TRADE;
  return render(
    <LanguageProvider initial={lang}>
      <MemoryRouter initialEntries={["/jobs"]}>
        <Routes>
          <Route
            path="*"
            element={
              <>
                {ui}
                <Where />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </LanguageProvider>,
  );
}

const path = () => screen.getByTestId("path").textContent;

beforeEach(() => {
  localStorage.clear();
  state.logout = vi.fn(async () => {});
});
afterEach(() => {
  cleanup();
  document.documentElement.lang = "";
});

describe("the phone account menu", () => {
  it("names who is signed in", () => {
    rememberMobile("9000000001");
    show(<MobileAccountMenu open onClose={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: "Imran" })).toBeTruthy();
    expect(screen.getByText("Electrician · works alone")).toBeTruthy();
    expect(screen.getByText("+91 90000 00001")).toBeTruthy();
  });

  it("speaks Hindi", () => {
    show(<MobileAccountMenu open onClose={vi.fn()} />, { lang: "hi" });
    expect(screen.getByText("इलेक्ट्रीशियन · अकेले")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Logout करें" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "मेरा काम" })).toBeTruthy();
  });

  it("leaves the phone line out when no mobile is remembered", () => {
    show(<MobileAccountMenu open onClose={vi.fn()} />);
    expect(screen.queryByText(/\+91/)).toBeNull();
  });

  it("lists the five languages by their full names, not 'हिं' and 'EN'", () => {
    show(<MobileAccountMenu open onClose={vi.fn()} />);
    const pick = screen.getByRole("combobox", { name: "Screen Language" });
    expect([...pick.options].map((o) => o.textContent)).toEqual([
      "हिंदी",
      "English",
      "ಕನ್ನಡ",
      "বাংলা",
      "தமிழ்",
    ]);
  });

  it("switches the language and stays open", () => {
    const onClose = vi.fn();
    show(<MobileAccountMenu open onClose={onClose} />);
    const pick = screen.getByRole("combobox", { name: "Screen language" });
    expect(pick.value).toBe("en");
    fireEvent.change(pick, { target: { value: "hi" } });
    expect(document.documentElement.lang).toBe("hi");
    expect(screen.getByRole("button", { name: "Logout करें" })).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("logs out once, forgets the mobile and lands on /login", async () => {
    rememberMobile("9000000001");
    let finish;
    state.logout = vi.fn(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const onClose = vi.fn();
    show(<MobileAccountMenu open onClose={onClose} />);
    const button = screen.getByRole("button", { name: "Log out" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(state.logout).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    await waitFor(() => expect(path()).toBe("/login"));
    expect(onClose).toHaveBeenCalled();
    expect(localStorage.getItem("kk.mobile")).toBeNull();
  });

  it("shows the team code of a manager only", () => {
    const { container } = show(<MobileAccountMenu open onClose={vi.fn()} />, { me: MEENA });
    const line = document.querySelector('[data-part="team-code"]');
    expect(line.textContent).toContain("Team code");
    expect(line.textContent).toContain("4WKPRX");
    cleanup();
    for (const me of [RAJU, IMRAN]) {
      show(<MobileAccountMenu open onClose={vi.fn()} />, { me });
      expect(document.querySelector('[data-part="team-code"]')).toBeNull();
      cleanup();
    }
    expect(container).toBeTruthy();
  });

  it("links to My work, and only for someone who has it", () => {
    const onClose = vi.fn();
    show(<MobileAccountMenu open onClose={onClose} />);
    const link = screen.getByRole("link", { name: "My work" });
    expect(link.getAttribute("href")).toBe("/my-work");
    fireEvent.click(link);
    expect(onClose).toHaveBeenCalled();
    expect(path()).toBe("/my-work");
    cleanup();
    show(<MobileAccountMenu open onClose={vi.fn()} />, { me: { ...IMRAN, features: ["new_job"] } });
    expect(screen.queryByRole("link", { name: "My work" })).toBeNull();
  });

  it("closes on Escape", () => {
    const onClose = vi.fn();
    show(<MobileAccountMenu open onClose={onClose} />);
    fireEvent.keyDown(document.activeElement, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("closes from the scrim", () => {
    const onClose = vi.fn();
    show(<MobileAccountMenu open onClose={onClose} />);
    fireEvent.click(screen.getByLabelText("Close"));
    expect(onClose).toHaveBeenCalled();
  });

  it("moves focus in on open and back to the avatar on close", async () => {
    show(
      <MobileShell body={{ padding: "20px", gap: "12px" }}>
        <p>body</p>
      </MobileShell>,
    );
    const avatar = screen.getByRole("button", { name: "Account menu" });
    avatar.focus();
    fireEvent.click(avatar);
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document.activeElement, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Account menu" })),
    );
  });
});

const web = () => (
  <WebShell>
    <p>page</p>
  </WebShell>
);

describe("the web account menu", () => {
  it("opens with who is signed in and puts focus on the first button", async () => {
    rememberMobile("9000000001");
    show(web());
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    const menu = screen.getByRole("dialog", { name: "Account menu" });
    expect(within(menu).getByText("Imran")).toBeTruthy();
    expect(within(menu).getByText("Electrician · works alone · +91 90000 00001")).toBeTruthy();
    expect(within(menu).getByRole("combobox", { name: "Screen language" })).toBeTruthy();
    expect(within(menu).getByRole("link", { name: "My work" })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: "Log out" })).toBeTruthy();
    await waitFor(() => expect(document.activeElement.tagName).toBe("SELECT"));
  });

  it("closes on Escape and gives focus back to the pill", () => {
    show(web());
    const pill = screen.getByRole("button", { name: "Account menu" });
    fireEvent.click(pill);
    fireEvent.keyDown(document.activeElement, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(pill);
  });

  it("closes on a press outside, not inside", () => {
    show(web());
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    fireEvent.pointerDown(screen.getByRole("dialog"));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.pointerDown(screen.getByRole("main"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("toggles from the pill", () => {
    show(web());
    const pill = screen.getByRole("button", { name: "Account menu" });
    fireEvent.pointerDown(pill);
    fireEvent.click(pill);
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.pointerDown(pill);
    fireEvent.click(pill);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("logs out to /login", async () => {
    show(web());
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(path()).toBe("/login"));
    expect(state.logout).toHaveBeenCalledTimes(1);
  });

  it("shows the team code of a manager only", () => {
    show(web(), { me: MEENA });
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    expect(document.querySelector('[data-part="team-code"]').textContent).toContain("4WKPRX");
    cleanup();
    show(web());
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    expect(document.querySelector('[data-part="team-code"]')).toBeNull();
  });

  it("switches the language and stays open", () => {
    show(web());
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    const menu = screen.getByRole("dialog");
    fireEvent.change(within(menu).getByRole("combobox", { name: "Screen language" }), {
      target: { value: "hi" },
    });
    expect(document.documentElement.lang).toBe("hi");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
