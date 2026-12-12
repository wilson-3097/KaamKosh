// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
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
    expect(screen.getByRole("link", { name: "Insights" }).getAttribute("href")).toBe("/hisaab");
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
    expect(screen.getByRole("link", { name: "Insights" })).toBeTruthy();
    expect(screen.getByText("Meena Service Centre")).toBeTruthy();
  });

  it("draws no pill when the person has no such section", () => {
    show(phone(), { me: { ...RAJU, features: ["new_job"] } });
    expect(screen.queryByRole("link", { name: "My work" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Insights" })).toBeNull();
  });

  it("marks the open page's tab, each tab at least 44px tall", () => {
    show(phone(), { me: IMRAN, path: "/hisaab" });
    const tabs = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      "Home",
      "Jobs",
      "Insights",
      "Ask",
      "My work",
    ]);
    expect(
      tabs
        .filter((tab) => tab.getAttribute("aria-current") === "page")
        .map((tab) => tab.textContent),
    ).toEqual(["Insights"]);
    for (const tab of tabs) expect(tab.style.minHeight).toBe("44px");
  });

  it("lets a long tab name wrap to two lines instead of cutting it with an ellipsis", () => {
    show(phone(), { me: IMRAN, path: "/hisaab" });
    const tabs = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
    for (const tab of tabs) {
      expect(tab.style.whiteSpace).not.toBe("nowrap");
      expect(tab.style.textOverflow).toBe("");
      expect(tab.style.lineHeight).toBe("15px"); // two lines (30px) fit in the 44px pill
    }
  });

  it("gives a manager the Team tab and a technician no Team", () => {
    show(phone(), { me: MEENA });
    expect(screen.getByRole("link", { name: "Team" }).getAttribute("href")).toBe("/team");
    cleanup();
    show(phone(), { me: RAJU });
    expect(screen.queryByRole("link", { name: "Team" })).toBeNull();
  });

  it("opens the account menu from the avatar", () => {
    show(phone(), { me: IMRAN });
    const avatar = screen.getByRole("button", { name: "Account menu" });
    expect(avatar.getAttribute("aria-haspopup")).toBe("dialog");
    expect(avatar.getAttribute("aria-expanded")).toBe("false");
    expect(avatar.textContent).toBe("I");
    expect(avatar.style.width).toBe("44px");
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
    expect(screen.queryByRole("link", { name: "Insights" })).toBeNull();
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
    [
      IMRAN,
      ["Home", "Jobs", "Insights", "Ask", "My work"],
      ["/home", "/jobs", "/hisaab", "/ask", "/my-work"],
    ],
    [
      MEENA,
      ["Home", "Job cards", "Insights", "Ask", "Team"],
      ["/home", "/jobs", "/hisaab", "/ask", "/team"],
    ],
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
    ).toEqual(["Home", "काम", "हिसाब", "पूछिए", "मेरा काम"]);
    cleanup();
    show(web(), { me: MEENA, lang: "hi" });
    expect(
      within(screen.getByRole("navigation", { name: "मुख्य" }))
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Home", "Job card", "हिसाब", "पूछिए", "टीम"]);
  });

  it.each([
    [IMRAN, "/jobs", "Jobs"],
    [IMRAN, "/customers/8", "Jobs"],
    [IMRAN, "/hisaab", "Insights"],
    [RAJU, "/my-work", "My work"],
  ])("marks the open section of %#", (me, path, current) => {
    show(web(), { me, path });
    const marked = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(marked.map((link) => link.textContent)).toEqual([current]);
  });

  it("opens the five languages from the globe and applies one on one tap", () => {
    show(web(), { me: IMRAN });
    const globe = screen.getByRole("button", { name: "Language" });
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(globe);
    const items = within(screen.getByRole("menu")).getAllByRole("menuitemradio");
    expect(items.map((item) => item.textContent)).toEqual([
      "हिंदी",
      "English",
      "ಕನ್ನಡ",
      "বাংলা",
      "தமிழ்",
    ]);
    expect(items[1].getAttribute("aria-checked")).toBe("true");
    fireEvent.click(items[0]);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.getByRole("navigation", { name: "मुख्य" })).toBeTruthy();
  });

  it("a keyboard pick hands focus back to the globe, a pointer pick does not", () => {
    show(web(), { me: IMRAN });
    const globe = screen.getByRole("button", { name: "Language" });
    fireEvent.click(globe);
    fireEvent.click(screen.getAllByRole("menuitemradio")[1]); // detail 0: Enter or Space
    expect(document.activeElement).toBe(globe);
    fireEvent.click(globe);
    fireEvent.click(screen.getAllByRole("menuitemradio")[1], { detail: 1 });
    expect(document.activeElement).not.toBe(globe);
  });

  it.each([
    [{ on: true, listening: true }, true],
    [{ on: true, listening: false }, false],
    [{ on: false, listening: true }, false],
  ])("shows the hotword pill only while hands-free is on and listening %j", (hands, shown) => {
    show(<VoiceContext.Provider value={{ handsFree: hands }}>{web()}</VoiceContext.Provider>, {
      me: MEENA,
    });
    expect(screen.queryByText("Listening for “Hey KaamKosh”") !== null).toBe(shown);
  });

  it("shows no hotword pill without a voice provider", () => {
    show(web(), { me: MEENA });
    expect(screen.queryByText("Listening for “Hey KaamKosh”")).toBeNull();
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

describe("the shells and hands-free", () => {
  const voiceWith = (extra, children) => (
    <VoiceContext.Provider value={extra}>{children}</VoiceContext.Provider>
  );

  it("the web shell and the signed-in phone shell attach to the voice loop while they are on screen", () => {
    const detach = vi.fn();
    const attachShell = vi.fn(() => detach);
    const view = show(voiceWith({ attachShell }, web()), { me: MEENA });
    expect(attachShell).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(detach).toHaveBeenCalledTimes(1);
    attachShell.mockClear();
    const phoneView = show(voiceWith({ attachShell }, phone()), { me: MEENA });
    expect(attachShell).toHaveBeenCalledTimes(1);
    phoneView.unmount();
    // a start page (no app header) is not a signed-in screen
    attachShell.mockClear();
    show(voiceWith({ attachShell }, phone({ header: "brand" })), { me: MEENA });
    expect(attachShell).not.toHaveBeenCalled();
  });

  it("draws a hands-free switch in the header of a screen with no dock, and none where a dock has it", () => {
    const hands = {
      available: true,
      reason: null,
      on: true,
      mode: "wake",
      listening: true,
      state: "listening",
      error: null,
      docked: false,
      set: vi.fn(),
    };
    show(voiceWith({ handsFree: hands, attachShell: () => () => {} }, web()), { me: MEENA });
    expect(screen.getAllByRole("switch", { name: "Hands-free" })).toHaveLength(1);
    cleanup();
    show(voiceWith({ handsFree: { ...hands, docked: true } }, web()), { me: MEENA });
    expect(screen.queryByRole("switch", { name: "Hands-free" })).toBeNull();
    cleanup();
    // the phone: the compact switch, and nothing where hands-free cannot work and is off
    show(voiceWith({ handsFree: hands }, phone()), { me: MEENA });
    expect(screen.getAllByRole("switch", { name: "Hands-free" })).toHaveLength(1);
    cleanup();
    show(voiceWith({ handsFree: { ...hands, on: false, available: false } }, phone()), {
      me: MEENA,
    });
    expect(screen.queryByRole("switch", { name: "Hands-free" })).toBeNull();
  });
});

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
