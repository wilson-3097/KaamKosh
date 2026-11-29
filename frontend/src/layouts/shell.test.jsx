// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileShell, { useColumnHost } from "@/layouts/MobileShell.jsx";
import { DESK_QUERY, isDeskNow, isWebNow, WEB_QUERY } from "@/layouts/useIsWide.js";
import { useLayoutMode } from "@/layouts/useLayoutMode.js";
import WebShell from "@/layouts/WebShell.jsx";

const state = vi.hoisted(() => ({ me: null, trade: undefined }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: state.me, logout: vi.fn() }),
}));
vi.mock("@/data/queries.js", () => ({ useTrade: () => ({ data: state.trade }) }));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));
vi.mock("@/features/account/MobileAccountMenu.jsx", () => ({
  default: ({ open }) => (open ? "MobileAccountMenu open" : null),
}));
vi.mock("@/features/account/WebAccountMenu.jsx", () => ({
  default: ({ open }) => (open ? "WebAccountMenu open" : null),
}));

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

function show(ui, { me, lang = "en", path = "/jobs", trade } = {}) {
  state.me = me;
  state.trade = trade;
  return render(
    <LanguageProvider initial={lang}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </LanguageProvider>,
  );
}

const BODY = { padding: "20px", gap: "12px" };
const phone = (props) => (
  <MobileShell body={BODY} footer={<div>footer</div>} overlay={<div>overlay</div>} {...props}>
    <p>body</p>
  </MobileShell>
);

afterEach(() => {
  cleanup();
  delete window.matchMedia;
  document.documentElement.lang = "";
});

describe("MobileShell", () => {
  it("draws the name, the Hisaab pill and the trade of a solo worker", () => {
    show(phone(), { me: IMRAN, trade: TRADE });
    expect(screen.getByText("Imran")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Hisaab" }).getAttribute("href")).toBe("/hisaab");
    expect(screen.getByText("Electrician")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Account menu" })).toBeTruthy();
  });

  it("draws the same in Hindi, the name staying Latin", () => {
    show(phone(), { me: IMRAN, trade: TRADE, lang: "hi" });
    expect(screen.getByRole("link", { name: "हिसाब" })).toBeTruthy();
    expect(screen.getByText("इलेक्ट्रीशियन")).toBeTruthy();
    expect(screen.getByText("Imran")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Account menu" })).toBeTruthy();
  });

  it("falls back to the shop name while the trade is unknown", () => {
    show(phone(), { me: IMRAN });
    expect(screen.getByText("Imran Electricals")).toBeTruthy();
  });

  it("gives a technician the My work pill and the shop line", () => {
    show(phone(), { me: RAJU });
    expect(screen.getByRole("link", { name: "My work" }).getAttribute("href")).toBe("/my-work");
    expect(screen.getByText("Meena Service Centre")).toBeTruthy();
    cleanup();
    show(phone(), { me: RAJU, lang: "hi" });
    expect(screen.getByRole("link", { name: "मेरा काम" })).toBeTruthy();
  });

  it("gives a manager the Hisaab pill", () => {
    show(phone(), { me: MEENA });
    expect(screen.getByRole("link", { name: "Hisaab" })).toBeTruthy();
    expect(screen.getByText("Meena Service Centre")).toBeTruthy();
  });

  it("draws no pill when the person has no such section", () => {
    show(phone(), { me: { ...RAJU, features: ["new_job"] } });
    expect(screen.queryByRole("link", { name: "My work" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Hisaab" })).toBeNull();
  });

  it("turns the pill into the current page's button on its own page", () => {
    show(phone(), { me: IMRAN, path: "/hisaab" });
    const pill = screen.getByRole("button", { name: "Hisaab" });
    expect(pill.getAttribute("aria-current")).toBe("page");
    expect(screen.queryByRole("link", { name: "Hisaab" })).toBeNull();
  });

  it("opens the account menu from the avatar", () => {
    show(phone(), { me: IMRAN });
    const avatar = screen.getByRole("button", { name: "Account menu" });
    expect(avatar.getAttribute("aria-haspopup")).toBe("dialog");
    expect(avatar.getAttribute("aria-expanded")).toBe("false");
    expect(avatar.textContent).toBe("I");
    fireEvent.click(avatar);
    expect(screen.getByText("MobileAccountMenu open")).toBeTruthy();
    expect(avatar.getAttribute("aria-expanded")).toBe("true");
  });

  it("renders the body, the footer and the overlay", () => {
    show(phone(), { me: IMRAN });
    expect(within(screen.getByRole("main")).getByText("body")).toBeTruthy();
    expect(screen.getByText("footer")).toBeTruthy();
    expect(screen.getByText("overlay")).toBeTruthy();
  });

  it('draws the brand header for header="brand"', () => {
    show(phone({ header: "brand" }), { me: null });
    expect(screen.queryByRole("button", { name: "Account menu" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Hisaab" })).toBeNull();
    expect(screen.getByText("KaamKosh")).toBeTruthy();
  });

  it("makes the body a form with onSubmit", () => {
    const spy = vi.fn();
    const { container } = show(phone({ onSubmit: spy }), { me: IMRAN });
    const form = container.querySelector("form");
    expect(form).toBeTruthy();
    fireEvent.submit(form);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("sits in a column, or fills a phone-sized viewport", () => {
    const first = show(phone(), { me: IMRAN });
    expect(first.container.querySelector("[data-frame]").dataset.frame).toBe("column");
    cleanup();
    window.matchMedia = (query) => ({
      matches: query === "(max-width: 480px)",
      addEventListener() {},
      removeEventListener() {},
    });
    const second = show(phone(), { me: IMRAN });
    expect(second.container.querySelector("[data-frame]").dataset.frame).toBe("fill");
  });

  it("hands the column element to its children", async () => {
    show(
      <MobileShell body={BODY}>
        <Probe />
      </MobileShell>,
      { me: IMRAN },
    );
    expect(await screen.findByText("DIV")).toBeTruthy();
  });
});

function Probe() {
  return <span>{useColumnHost()?.tagName ?? "none"}</span>;
}

const web = () => (
  <WebShell>
    <p>page</p>
  </WebShell>
);

describe("WebShell", () => {
  it.each([
    [IMRAN, ["Jobs", "Hisaab", "Ask", "My work"], ["/jobs", "/hisaab", "/ask", "/my-work"]],
    [MEENA, ["Home", "Job cards", "Hisaab", "Ask"], ["/home", "/jobs", "/hisaab", "/ask"]],
    [RAJU, ["Job cards", "My work"], ["/jobs", "/my-work"]],
  ])("names the nav links of %#", (me, labels, hrefs) => {
    show(web(), { me });
    const links = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(labels);
    expect(links.map((link) => link.getAttribute("href"))).toEqual(hrefs);
  });

  it("words the nav in Hindi", () => {
    show(web(), { me: IMRAN, lang: "hi" });
    const nav = screen.getByRole("navigation", { name: "मुख्य" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["काम", "हिसाब", "पूछिए", "मेरा काम"]);
    cleanup();
    show(web(), { me: MEENA, lang: "hi" });
    expect(
      within(screen.getByRole("navigation", { name: "मुख्य" }))
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Home", "Job card", "हिसाब", "पूछिए"]);
  });

  it.each([
    [IMRAN, "/jobs", "Jobs"],
    [IMRAN, "/customers/8", "Jobs"],
    [IMRAN, "/hisaab", "Hisaab"],
    [RAJU, "/my-work", "My work"],
  ])("marks the open section of %#", (me, path, current) => {
    show(web(), { me, path });
    const marked = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(marked.map((link) => link.textContent)).toEqual([current]);
  });

  it("switches the language from the header", () => {
    show(web(), { me: IMRAN });
    const group = screen.getByRole("group", { name: "Language" });
    const hindi = within(group).getByRole("button", { name: "हिं" });
    const english = within(group).getByRole("button", { name: "EN" });
    expect(english.getAttribute("aria-pressed")).toBe("true");
    expect(hindi.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(hindi);
    expect(document.documentElement.lang).toBe("hi");
    expect(within(screen.getByRole("navigation")).getByText("काम")).toBeTruthy();
    expect(hindi.getAttribute("aria-pressed")).toBe("true");
    expect(english.getAttribute("aria-pressed")).toBe("false");
  });

  it("draws the account pill and toggles the menu", () => {
    show(web(), { me: IMRAN, trade: TRADE });
    const pill = screen.getByRole("button", { name: "Account menu" });
    expect(pill.textContent).toContain("Imran");
    expect(pill.textContent).toContain("Electrician");
    expect(pill.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.click(pill);
    expect(screen.getByText("WebAccountMenu open")).toBeTruthy();
    expect(pill.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(pill);
    expect(screen.queryByText("WebAccountMenu open")).toBeNull();
    cleanup();
    show(web(), { me: MEENA });
    expect(screen.getByRole("button", { name: "Account menu" }).textContent).toContain(
      "Meena Service Centre",
    );
  });

  it("draws the account pill 50px for a solo worker and 48px for a team", () => {
    const height = () => screen.getByRole("button", { name: "Account menu" }).style.height;
    show(web(), { me: IMRAN });
    expect(height()).toBe("50px");
    cleanup();
    show(web(), { me: MEENA });
    expect(height()).toBe("48px");
    cleanup();
    show(web(), { me: RAJU });
    expect(height()).toBe("48px");
  });

  it("holds the page in the main landmark", () => {
    show(web(), { me: IMRAN });
    expect(within(screen.getByRole("main")).getByText("page")).toBeTruthy();
  });
});

function Mode() {
  return <span>{useLayoutMode()}</span>;
}

describe("layout mode", () => {
  it("is mobile where matchMedia is missing", () => {
    render(<Mode />);
    expect(screen.getByText("mobile")).toBeTruthy();
    expect(isWebNow()).toBe(false);
    expect(isDeskNow()).toBe(false);
  });

  it("is web on a wide desktop pointer, and mobile on a narrow one", () => {
    const listen = (matching) => (query) => ({
      matches: matching.includes(query),
      addEventListener() {},
      removeEventListener() {},
    });
    window.matchMedia = listen([WEB_QUERY, DESK_QUERY]);
    render(<Mode />);
    expect(screen.getByText("web")).toBeTruthy();
    expect(isWebNow()).toBe(true);
    expect(isDeskNow()).toBe(true);
    cleanup();
    window.matchMedia = listen([DESK_QUERY]);
    render(<Mode />);
    expect(screen.getByText("mobile")).toBeTruthy();
    expect(isDeskNow()).toBe(true);
  });
});
