// @vitest-environment jsdom
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, parsePath, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setToken } from "@/api";
import { LanguageProvider, translate } from "@/i18n/index.jsx";
import AppRoutes from "@/routes.jsx";
import { createQueryClient, SessionProvider } from "@/session/index.jsx";
import { landingFor, sectionAt, sectionsFor } from "@/session/sections.js";

vi.mock("@/api", () => {
  class ApiError extends Error {
    constructor(status, code) {
      super(code);
      this.status = status;
      this.code = code;
    }
  }
  return {
    ApiError,
    setToken: vi.fn(),
    api: { me: vi.fn(), login: vi.fn(), logout: vi.fn() },
  };
});

const view = vi.hoisted(() => ({ wide: false, go: null }));
vi.mock("@/layouts/useIsWide.js", () => ({
  useIsWide: () => view.wide,
  isWebNow: () => view.wide,
  isDeskNow: () => view.wide,
  WEB_QUERY: "",
  DESK_QUERY: "",
}));

const queries = vi.hoisted(() => ({ customer: { data: undefined, error: null } }));
vi.mock("@/data/queries.js", () => ({
  useCustomer: () => queries.customer,
  useTrade: () => ({ data: undefined }),
}));

vi.mock("@/features/voice/dev/PreviewVoice.jsx", () => ({ default: ({ children }) => children }));
vi.mock("@/features/dev/DevRoutes.jsx", () => ({ default: () => "DevRoutes" }));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));
vi.mock("@/features/start/web/WebSignup.jsx", () => ({
  default: ({ step }) => `WebSignup ${step}`,
}));
// The leaf pages are other builders' work: each is replaced by its own name.
vi.mock("@/features/mywork/mobile/MobilePassport.jsx", () => ({ default: () => "MobilePassport" }));
vi.mock("@/features/mywork/web/WebPassport.jsx", () => ({ default: () => "WebPassport" }));
vi.mock("@/features/start/mobile/MobileLanguage.jsx", () => ({ default: () => "MobileLanguage" }));
vi.mock("@/features/start/mobile/MobileLogin.jsx", () => ({ default: () => "MobileLogin" }));
vi.mock("@/features/start/mobile/MobileOtp.jsx", () => ({ default: () => "MobileOtp" }));
vi.mock("@/features/start/mobile/MobileSignupName.jsx", () => ({
  default: () => "MobileSignupName",
}));
vi.mock("@/features/start/mobile/MobileSignupOtp.jsx", () => ({
  default: () => "MobileSignupOtp",
}));
vi.mock("@/features/start/mobile/MobileSignupKind.jsx", () => ({
  default: () => "MobileSignupKind",
}));
vi.mock("@/features/start/web/WebLanguage.jsx", () => ({ default: () => "WebLanguage" }));
vi.mock("@/features/start/web/WebLogin.jsx", () => ({ default: () => "WebLogin" }));
vi.mock("@/features/home/solo/SoloHomePage.tsx", () => ({ default: () => "SoloHomePage" }));
vi.mock("@/features/landing/LandingPage.tsx", () => ({ default: () => "LandingPage" }));
vi.mock("@/features/team/TeamPage.tsx", () => ({ default: () => "TeamPage" }));
vi.mock("@/features/settings/LanguageSettingsPage.tsx", () => ({
  default: () => "LanguageSettingsPage",
}));
vi.mock("@/features/jobs/mobile/MobileSoloJobs.jsx", () => ({ default: () => "MobileSoloJobs" }));
vi.mock("@/features/jobs/mobile/MobileShopJobs.jsx", () => ({ default: () => "MobileShopJobs" }));
vi.mock("@/features/jobs/web/WebSoloJobs.jsx", () => ({ default: () => "WebSoloJobs" }));
vi.mock("@/features/jobs/web/WebShopJobs.jsx", () => ({ default: () => "WebShopJobs" }));
vi.mock("@/features/job/mobile/MobileSoloJob.jsx", () => ({ default: () => "MobileSoloJob" }));
vi.mock("@/features/job/mobile/MobileShopJob.jsx", () => ({ default: () => "MobileShopJob" }));
vi.mock("@/features/job/web/WebShopJob.jsx", () => ({ default: () => "WebShopJob" }));
vi.mock("@/features/job/web/WebSoloJob.jsx", () => ({ default: () => "WebSoloJob" }));
vi.mock("@/features/pending/mobile/MobilePending.jsx", () => ({ default: () => "MobilePending" }));
vi.mock("@/features/home/mobile/MobileHome.jsx", () => ({ default: () => "MobileHome" }));
vi.mock("@/features/home/roles/ManagerWebHome.tsx", () => ({ default: () => "WebHome" }));
vi.mock("@/features/home/mobile/MobileTileList.jsx", () => ({ default: () => "MobileTileList" }));
vi.mock("@/features/hisaab/mobile/MobileHisaab.jsx", () => ({ default: () => "MobileHisaab" }));
vi.mock("@/features/hisaab/web/WebHisaab.jsx", () => ({ default: () => "WebHisaab" }));
vi.mock("@/features/ask/mobile/MobileAsk.jsx", () => ({ default: () => "MobileAsk" }));
vi.mock("@/features/ask/web/WebAsk.jsx", () => ({ default: () => "WebAsk" }));
vi.mock("@/features/customer/mobile/MobileCustomer.jsx", () => ({
  default: () => "MobileCustomer",
}));
vi.mock("@/features/customer/web/WebCustomer.jsx", () => ({ default: () => "WebCustomer" }));
vi.mock("@/features/mywork/mobile/MobileMyWork.jsx", () => ({ default: () => "MobileMyWork" }));
vi.mock("@/features/mywork/web/WebMyWork.jsx", () => ({ default: () => "WebMyWork" }));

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
const person = (role, features) => ({
  user: { id: 1, name: "Raju", name_hi: "राजू", role, shop_name: "Shop" },
  shop: {
    id: 1,
    name: "Shop",
    kind: role === "solo" ? "solo" : "team",
    team_code: role === "manager" ? "4WKPRX" : null,
  },
  mode: MODE,
  features: features ?? (role === "technician" ? TECH : ALL),
});

function Where() {
  const location = useLocation();
  view.go = useNavigate();
  return (
    <>
      <output data-testid="path">{location.pathname}</output>
      <output data-testid="search">{location.search}</output>
      <output data-testid="from">{location.state?.from ?? ""}</output>
    </>
  );
}

function open(path, { lang = "hi", me = null, state, wide = false } = {}) {
  view.wide = wide;
  if (me) {
    localStorage.setItem("kk.token", JSON.stringify("t1"));
    api.me.mockResolvedValue(me);
  }
  if (lang) localStorage.setItem("kk.lang", JSON.stringify(lang));
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <LanguageProvider>
        <SessionProvider>
          <MemoryRouter initialEntries={[{ ...parsePath(path), state }]}>
            <AppRoutes />
            <Where />
          </MemoryRouter>
        </SessionProvider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

const path = () => screen.getByTestId("path").textContent;
const search = () => screen.getByTestId("search").textContent;

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  view.wide = false;
  queries.customer = { data: undefined, error: null };
});
afterEach(cleanup);

describe("route guards", () => {
  it("shows the landing page at / to a device with no language: the language is asked at sign-up", async () => {
    open("/", { lang: null });
    expect(await screen.findByText("LandingPage")).toBeTruthy();
    expect(path()).toBe("/");
  });

  it("still sends a signed-out unknown path to /login", async () => {
    open("/nope");
    await waitFor(() => expect(path()).toBe("/login"));
  });

  it("sends a signed-out visit to a page to /login, not to /language, when no language is chosen", async () => {
    open("/jobs", { lang: null });
    await waitFor(() => expect(path()).toBe("/login"));
  });

  it("shows the landing page to someone signed out at /", async () => {
    open("/");
    expect(await screen.findByText("LandingPage")).toBeTruthy();
    expect(path()).toBe("/");
    expect(api.me).not.toHaveBeenCalled();
  });

  it("keeps the month of a closed page in the address kept for the login", async () => {
    open("/hisaab?month=2026-10");
    await waitFor(() => expect(path()).toBe("/login"));
    expect(screen.getByTestId("from").textContent).toBe("/hisaab?month=2026-10");
  });

  it("remembers the job a signed-out visitor asked for", async () => {
    open("/jobs/7");
    await waitFor(() => expect(path()).toBe("/login"));
    expect(screen.getByTestId("from").textContent).toBe("/jobs/7");
  });

  it.each([
    ["solo", "/home"],
    ["manager", "/home"],
    ["technician", "/jobs"],
  ])("lands a %s on %s from / in the installed app", async (role, expected) => {
    const before = window.matchMedia;
    window.matchMedia = (query) => ({ matches: query.includes("standalone") });
    try {
      open("/", { me: person(role) });
      await waitFor(() => expect(path()).toBe(expected));
      expect(setToken).toHaveBeenCalledWith("t1");
    } finally {
      window.matchMedia = before;
    }
  });

  it("shows the landing page at / to someone signed in on the website", async () => {
    open("/", { me: person("solo") });
    expect(await screen.findByText("LandingPage")).toBeTruthy();
    expect(path()).toBe("/");
  });

  it.each([
    ["solo", "/home"],
    ["manager", "/home"],
  ])("sends a signed-in %s away from /login to %s", async (role, expected) => {
    open("/login", { me: person(role) });
    await waitFor(() => expect(path()).toBe(expected));
  });

  it.each([
    ["/jobs/7", "/home"],
    ["/customers/3", "/home"],
    ["/hisaab", "/home"],
    ["/profile", "/home"],
    ["https://example.com", "/home"],
    ["//evil.example", "/home"],
  ])("sends a new login to home, never the last page %s (ends at %s)", async (from, expected) => {
    open("/login", { me: person("solo"), state: { from } });
    await waitFor(() => expect(path()).toBe(expected));
  });

  it.each([
    ["manager", "/home"],
    ["technician", "/jobs"],
  ])("sends an unknown path of a %s to %s", async (role, expected) => {
    open("/nowhere", { me: person(role) });
    await waitFor(() => expect(path()).toBe(expected));
  });

  it("drops a refused token and ends at /login", async () => {
    localStorage.setItem("kk.token", JSON.stringify("old"));
    localStorage.setItem("kk.lang", JSON.stringify("en"));
    api.me.mockRejectedValue(Object.assign(new Error("no"), { status: 401, code: "no_session" }));
    open("/jobs", { lang: "en" });
    await waitFor(() => expect(path()).toBe("/login"));
    expect(localStorage.getItem("kk.token")).toBeNull();
    expect(setToken).toHaveBeenLastCalledWith(null);
  });

  it.each([
    ["/jobs", "hi", "सर्वर से बात नहीं हो पा रही।"],
    ["/", "en", "Cannot reach the server."],
    ["/login", "en", "Cannot reach the server."],
  ])(
    "keeps %s off the login while the kept session cannot be checked (%s)",
    async (at, lang, line) => {
      localStorage.setItem("kk.token", JSON.stringify("kept"));
      api.me
        .mockRejectedValueOnce(Object.assign(new Error("x"), { status: 0, code: "network" }))
        .mockResolvedValue(person("solo"));
      open(at, { lang });
      expect((await screen.findByRole("alert")).textContent).toBe(line);
      expect(path()).toBe(at);
      expect(screen.queryByText("MobileLogin")).toBeNull();
      expect(localStorage.getItem("kk.token")).toBe(JSON.stringify("kept"));
      // Retry reaches the server: the person is where they were going, still signed in.
      fireEvent.click(screen.getByRole("button", { name: translate(lang, "action.retry") }));
      // "/" is the landing page for everyone on the website, signed in or not.
      const landed = {
        "/jobs": ["MobileSoloJobs", "/jobs"],
        "/": ["LandingPage", "/"],
        "/login": ["SoloHomePage", "/home"],
      }[at];
      await waitFor(() => expect(screen.getByText(landed[0])).toBeTruthy());
      expect(path()).toBe(landed[1]);
    },
  );

  it("shows the unreachable line and Retry on the web too", async () => {
    localStorage.setItem("kk.token", JSON.stringify("kept"));
    api.me.mockRejectedValue(Object.assign(new Error("x"), { status: 0, code: "network" }));
    open("/jobs", { lang: "en", wide: true });
    expect((await screen.findByRole("alert")).textContent).toBe("Cannot reach the server.");
    expect(screen.getByRole("button", { name: translate("en", "action.retry") })).toBeTruthy();
  });

  it("shows the public passport page with no session and no language", async () => {
    open("/p/abc", { lang: null });
    await waitFor(() => expect(screen.getByText("MobilePassport")).toBeTruthy());
    expect(path()).toBe("/p/abc");
    cleanup();
    open("/p/abc", { lang: null, wide: true });
    await waitFor(() => expect(screen.getByText("WebPassport")).toBeTruthy());
    expect(path()).toBe("/p/abc");
  });
});

/** Opens `at` and waits for the text, or (when `expected` starts with "/") for the address. */
async function expectAt(at, options, expected) {
  open(at, options);
  if (expected.startsWith("/")) {
    const [pathname, query = ""] = expected.split("?");
    await waitFor(() => expect(path()).toBe(pathname));
    expect(search()).toBe(query ? `?${query}` : "");
  } else {
    expect(await screen.findByText(expected)).toBeTruthy();
  }
}

describe("addresses", () => {
  it.each([
    ["solo", false, "MobileSoloJobs"],
    ["technician", false, "MobileShopJobs"],
    ["manager", false, "MobileShopJobs"],
    ["solo", true, "WebSoloJobs"],
    ["technician", true, "WebShopJobs"],
  ])("/jobs of a %s (web %s) shows %s", async (role, wide, expected) => {
    await expectAt("/jobs", { me: person(role), wide }, expected);
  });

  it.each([
    ["solo", false, "MobileSoloJob"],
    ["technician", false, "MobileShopJob"],
    ["solo", true, "WebSoloJob"],
    ["manager", true, "WebShopJob"],
  ])("/jobs/7 of a %s (web %s) shows %s", async (role, wide, expected) => {
    await expectAt("/jobs/7", { me: person(role), wide }, expected);
  });

  it.each(["/jobs/abc", "/jobs/0", "/jobs/-1", "/jobs/1.5"])("%s ends at /jobs", async (at) => {
    await expectAt(at, { me: person("technician") }, "MobileShopJobs");
    expect(path()).toBe("/jobs");
  });

  it("opens a job page of its own on the web", async () => {
    open("/jobs", { me: person("technician"), wide: true });
    expect(await screen.findByText("WebShopJobs")).toBeTruthy();
    act(() => view.go("/jobs/7"));
    expect(await screen.findByText("WebShopJob")).toBeTruthy();
    expect(screen.queryByText("WebShopJobs")).toBeNull();
  });

  it.each([
    ["solo", false, "MobilePending"],
    ["manager", false, "MobilePending"],
    ["solo", true, "/jobs?filter=pending"],
    ["manager", true, "/home"],
    ["technician", false, "/jobs"],
  ])("/pending of a %s (web %s) gives %s", async (role, wide, expected) => {
    await expectAt("/pending", { me: person(role), wide }, expected);
  });

  it("keeps /pending closed to a solo worker without money", async () => {
    await expectAt("/pending", { me: person("solo", ["new_job"]) }, "/jobs");
  });

  it.each([
    ["manager", false, "MobileHome"],
    ["manager", true, "WebHome"],
    ["solo", false, "SoloHomePage"],
    ["solo", true, "SoloHomePage"],
    ["technician", false, "/jobs"],
  ])("/home of a %s (web %s) gives %s", async (role, wide, expected) => {
    await expectAt("/home", { me: person(role), wide }, expected);
  });

  it.each([
    ["manager", "TeamPage"],
    ["technician", "/jobs"],
    ["solo", "/jobs"],
  ])("/team of a %s gives %s", async (role, expected) => {
    await expectAt("/team", { me: person(role) }, expected);
  });

  it("keeps /team closed to a manager without the manager feature", async () => {
    await expectAt("/team", { me: person("manager", ["new_job"]) }, "/jobs");
  });

  it("keeps the manager's tiles away from a solo worker", async () => {
    await expectAt("/home/late", { me: person("solo") }, "/jobs");
  });

  it("opens /settings/language for anyone signed in", async () => {
    for (const role of ["solo", "manager", "technician"]) {
      await expectAt("/settings/language", { me: person(role) }, "LanguageSettingsPage");
      cleanup();
    }
  });

  it("sends a signed-out /settings/language to /login", async () => {
    open("/settings/language");
    await waitFor(() => expect(path()).toBe("/login"));
    expect(screen.getByTestId("from").textContent).toBe("/settings/language");
  });

  it("keeps /home closed to a manager without the manager feature", async () => {
    await expectAt("/home", { me: person("manager", ["new_job"]) }, "/jobs");
  });

  it.each([
    ["/home/late", false, "MobileTileList"],
    ["/home/nope", false, "/home"],
    ["/home/late", true, "/jobs?view=table&filter=late"],
    ["/home/parts", true, "/jobs?view=table&filter=waiting_parts"],
    ["/home/open", true, "/jobs?view=table&filter=open"],
    ["/home/awaiting", true, "/home"],
  ])("%s (web %s) gives %s", async (at, wide, expected) => {
    await expectAt(at, { me: person("manager"), wide }, expected);
  });

  it.each([
    ["solo", false, "MobileHisaab"],
    ["manager", false, "MobileHisaab"],
    ["solo", true, "WebHisaab"],
    ["manager", true, "WebHisaab"],
    ["technician", false, "/jobs"],
  ])("/hisaab of a %s (web %s) gives %s", async (role, wide, expected) => {
    await expectAt("/hisaab", { me: person(role), wide }, expected);
  });

  it("keeps /hisaab closed to a solo worker without it", async () => {
    await expectAt("/hisaab", { me: person("solo", TECH) }, "/jobs");
  });

  it.each([
    ["solo", false, "MobileAsk"],
    ["manager", false, "MobileAsk"],
    ["solo", true, "WebAsk"],
    ["manager", true, "WebAsk"],
    ["technician", false, "/jobs"],
  ])("/ask of a %s (web %s) gives %s", async (role, wide, expected) => {
    await expectAt("/ask", { me: person(role), wide }, expected);
  });

  it("keeps /ask closed to a manager without chat", async () => {
    await expectAt("/ask", { me: person("manager", TECH) }, "/jobs");
  });

  it.each([
    ["/customers/8", "solo", "WebCustomer"],
    ["/customers/8", "technician", "/jobs"],
    ["/customers/8", "manager", "WebCustomer"],
    ["/customers/abc", "solo", "/jobs"],
  ])("%s of a %s on the web gives %s", async (at, role, expected) => {
    await expectAt(at, { me: person(role), wide: true }, expected);
  });

  it("keeps a phone customer address with ?job on the customer page, which opens that job", async () => {
    await expectAt("/customers/8?job=5", { me: person("solo") }, "MobileCustomer");
    expect(path()).toBe("/customers/8");
  });

  it("shows the customer page itself on the phone", async () => {
    await expectAt("/customers/8", { me: person("solo") }, "MobileCustomer");
  });

  it.each([
    ["technician", false, "MobileMyWork"],
    ["solo", false, "MobileMyWork"],
    ["manager", false, "MobileMyWork"],
    ["solo", true, "WebMyWork"],
  ])("/my-work of a %s (web %s) shows %s", async (role, wide, expected) => {
    await expectAt("/my-work", { me: person(role), wide }, expected);
  });

  it("keeps /my-work closed when the server does not offer it", async () => {
    await expectAt("/my-work", { me: person("solo", ["money"]) }, "/jobs");
  });

  it.each([
    ["manager", ALL, "/home"],
    ["solo", ALL, "/home"],
    ["technician", TECH, "/jobs"],
    ["solo", ["new_job"], "/home"],
  ])("/summary of a %s goes to %s", async (role, features, expected) => {
    await expectAt("/summary", { me: person(role, features) }, expected);
  });

  it.each([
    ["/login", false, "MobileLogin"],
    ["/login", true, "WebLogin"],
    ["/login/otp", false, "MobileOtp"],
    ["/login/otp", true, "WebLogin"],
    ["/signup", false, "MobileSignupName"],
    ["/signup", true, "WebSignup 1"],
    ["/signup/otp", false, "MobileSignupOtp"],
    ["/signup/otp", true, "WebSignup 3"],
    ["/signup/team", false, "MobileSignupKind"],
    ["/signup/team", true, "WebSignup 2"],
    ["/language", true, "WebLanguage"],
  ])("%s signed out (web %s) shows %s", async (at, wide, expected) => {
    await expectAt(at, { wide }, expected);
  });

  it("sends /login/otp to /login on the web", async () => {
    open("/login/otp", { wide: true });
    await waitFor(() => expect(path()).toBe("/login"));
  });

  it("mounts the dev routes for a signed-in person", async () => {
    await expectAt("/dev/anything", { me: person("technician") }, "DevRoutes");
  });
});

describe("sections", () => {
  const keys = (me) => sectionsFor(me).map((item) => item.key);

  it("gives each person the sections they have", () => {
    expect(keys(person("solo"))).toEqual([
      "home",
      "jobs",
      "hisaab",
      "community",
      "ask",
      "mywork",
      "pending",
      "customers",
    ]);
    expect(keys(person("manager"))).toEqual([
      "home",
      "jobs",
      "hisaab",
      "community",
      "ask",
      "team",
      "mywork",
      "pending",
      "customers",
    ]);
    expect(keys(person("technician"))).toEqual(["jobs", "mywork"]);
    expect(keys(null)).toEqual(["jobs"]);
    expect(keys(person("solo", []))).toEqual(["home", "jobs", "customers"]);
    expect(keys(person("manager", ["my_work"]))).toEqual(["jobs", "mywork"]);
  });

  it("gives a technician a Home on the web only", () => {
    expect(sectionsFor(person("technician"), true).map((item) => item.key)).toEqual([
      "home",
      "jobs",
      "mywork",
    ]);
  });

  it("shows these in the nav", () => {
    const nav = (me) =>
      sectionsFor(me)
        .filter((item) => item.nav)
        .map((item) => item.key);
    expect(nav(person("solo"))).toEqual(["home", "jobs", "hisaab", "community", "ask", "mywork"]);
    expect(nav(person("manager"))).toEqual(["home", "jobs", "hisaab", "community", "ask", "team"]);
    expect(nav(person("technician"))).toEqual(["jobs", "mywork"]);
  });

  it("labels Jobs by the shop and leaves pending and customers unlabelled", () => {
    const label = (me) => sectionsFor(me).find((item) => item.key === "jobs").label;
    expect(label(person("solo"))).toBe("nav.jobs");
    expect(label(person("technician"))).toBe("nav.jobCards");
    expect(label(person("manager"))).toBe("nav.jobCards");
    for (const item of sectionsFor(person("solo")).filter((s) =>
      ["pending", "customers"].includes(s.key),
    )) {
      expect(item.label).toBeNull();
      expect(item.icon).toBeNull();
    }
  });

  it("lands a manager and a solo worker on Home and a technician on Jobs", () => {
    expect(landingFor(person("manager"))).toBe("/home");
    expect(landingFor(person("manager", ["new_job"]))).toBe("/home");
    expect(landingFor(person("solo"))).toBe("/home");
    expect(landingFor(person("technician"))).toBe("/jobs");
    expect(landingFor(null)).toBe("/jobs");
  });

  it("finds the section of an address", () => {
    expect(sectionAt("/jobs")).toBe("jobs");
    expect(sectionAt("/jobs/7")).toBe("jobs");
    expect(sectionAt("/customers/8")).toBe("jobs");
    expect(sectionAt("/home/late")).toBe("home");
    expect(sectionAt("/my-work")).toBe("mywork");
    expect(sectionAt("/team")).toBe("team");
    expect(sectionAt("/hisaab")).toBe("hisaab");
    expect(sectionAt("/community")).toBe("community");
    expect(sectionAt("/jobsx")).toBeNull();
    expect(sectionAt("/p/abc")).toBeNull();
  });
});

describe("/words", () => {
  it("is gone: an owner is sent to the jobs", async () => {
    open("/words", { me: person("manager") });
    await waitFor(() => expect(path()).toBe("/home"));
  });
});
