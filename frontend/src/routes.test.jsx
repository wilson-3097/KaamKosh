// @vitest-environment jsdom
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setToken } from "@/api";
import { LanguageProvider } from "@/i18n/index.jsx";
import AppRoutes, { sectionsFor } from "@/routes.jsx";
import { createQueryClient, SessionProvider } from "@/session/index.jsx";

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

const view = vi.hoisted(() => ({ wide: false, jobsMounts: 0, go: null }));
vi.mock("@/layouts/useIsWide.js", () => ({ useIsWide: () => view.wide }));

// The pages are other builders' work: each is replaced by its own name.
vi.mock("@/features/start/LanguagePage.jsx", () => ({ default: () => "LanguagePage" }));
vi.mock("@/features/start/LoginPage.jsx", () => ({ default: () => "LoginPage" }));
vi.mock("@/features/start/OtpPage.jsx", () => ({ default: () => "OtpPage" }));
vi.mock("@/features/start/SignupPage.jsx", () => ({ default: () => "SignupPage" }));
vi.mock("@/features/start/SignupOtpPage.jsx", () => ({ default: () => "SignupOtpPage" }));
vi.mock("@/features/start/SignupTeamPage.jsx", () => ({ default: () => "SignupTeamPage" }));
vi.mock("@/features/jobs/JobsPage.jsx", async () => {
  const { useEffect } = await import("react");
  return {
    default: () => {
      useEffect(() => {
        view.jobsMounts += 1;
      }, []);
      return "JobsPage";
    },
  };
});
vi.mock("@/features/job/JobPage.jsx", () => ({ default: () => "JobPage" }));
vi.mock("@/features/summary/SummaryPage.jsx", () => ({ default: () => "SummaryPage" }));
vi.mock("@/features/mywork/MyWorkPage.jsx", () => ({ default: () => "MyWorkPage" }));
vi.mock("@/features/mywork/PassportPage.jsx", () => ({ default: () => "PassportPage" }));

const MODE = { speech: "none", nlu: "rules", limited: false };
const FEATURES = ["new_job", "money", "manager", "my_work"];
const person = (role) => ({
  user: { id: 1, name: "Raju", name_hi: "राजू", role },
  shop: { id: 1, name: "Shop", kind: role === "solo" ? "solo" : "team" },
  mode: MODE,
  features: FEATURES,
});

function Where() {
  const location = useLocation();
  view.go = useNavigate();
  return (
    <>
      <output data-testid="path">{location.pathname}</output>
      <output data-testid="from">{location.state?.from ?? ""}</output>
    </>
  );
}

function open(path, { lang = "hi", me = null, state } = {}) {
  if (me) {
    localStorage.setItem("kk.token", JSON.stringify("t1"));
    api.me.mockResolvedValue(me);
  }
  if (lang) localStorage.setItem("kk.lang", JSON.stringify(lang));
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <LanguageProvider>
        <SessionProvider>
          <MemoryRouter initialEntries={[{ pathname: path, state }]}>
            <AppRoutes />
            <Where />
          </MemoryRouter>
        </SessionProvider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

const path = () => screen.getByTestId("path").textContent;

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  view.wide = false;
  view.jobsMounts = 0;
});
afterEach(cleanup);

describe("route guards", () => {
  it("sends a device with no language to /language", async () => {
    open("/", { lang: null });
    await waitFor(() => expect(path()).toBe("/language"));
    expect(screen.getByText("LanguagePage")).toBeTruthy();
  });

  it("sends a signed-in page to /language first when no language is chosen", async () => {
    open("/jobs", { lang: null });
    await waitFor(() => expect(path()).toBe("/language"));
  });

  it("sends someone signed out to /login", async () => {
    open("/");
    await waitFor(() => expect(path()).toBe("/login"));
    expect(api.me).not.toHaveBeenCalled();
  });

  it("keeps signed-in pages closed to someone signed out", async () => {
    open("/summary");
    await waitFor(() => expect(path()).toBe("/login"));
  });

  it("sends someone signed in to /jobs, from / and from a start page", async () => {
    open("/", { me: person("solo") });
    await waitFor(() => expect(path()).toBe("/jobs"));
    expect(setToken).toHaveBeenCalledWith("t1");
    cleanup();
    open("/login", { me: person("solo") });
    await waitFor(() => expect(path()).toBe("/jobs"));
  });

  it("sends an unknown path home", async () => {
    open("/nowhere", { me: person("manager") });
    await waitFor(() => expect(path()).toBe("/jobs"));
  });

  it("does not let a technician open /summary", async () => {
    open("/summary", { me: person("technician") });
    await waitFor(() => expect(path()).toBe("/jobs"));
  });

  it("lets a solo worker and a manager open /summary", async () => {
    open("/summary", { me: person("solo") });
    await waitFor(() => expect(screen.getByText("SummaryPage")).toBeTruthy());
    cleanup();
    open("/summary", { me: person("manager") });
    await waitFor(() => expect(screen.getByText("SummaryPage")).toBeTruthy());
  });

  it.each(["technician", "solo", "manager"])("lets a %s open /my-work", async (role) => {
    open("/my-work", { me: person(role) });
    await waitFor(() => expect(screen.getByText("MyWorkPage")).toBeTruthy());
    expect(path()).toBe("/my-work");
  });

  it("keeps /my-work closed when the server does not offer it", async () => {
    open("/my-work", { me: { ...person("solo"), features: ["money"] } });
    await waitFor(() => expect(path()).toBe("/jobs"));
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
    ["/jobs", "hi", "सर्वर से बात नहीं हो पा रही।", "दोबारा"],
    ["/", "en", "Cannot reach the server.", "Retry"],
    ["/login", "en", "Cannot reach the server.", "Retry"],
  ])(
    "keeps %s off the login while the kept session cannot be checked (%s)",
    async (at, lang, line, retry) => {
      localStorage.setItem("kk.token", JSON.stringify("kept"));
      api.me
        .mockRejectedValueOnce(Object.assign(new Error("x"), { status: 0, code: "network" }))
        .mockResolvedValue(person("solo"));
      open(at, { lang });
      expect((await screen.findByRole("alert")).textContent).toBe(line);
      expect(path()).toBe(at);
      expect(screen.queryByText("LoginPage")).toBeNull();
      expect(localStorage.getItem("kk.token")).toBe(JSON.stringify("kept"));
      // Retry reaches the server: the person is where they were going, still signed in.
      fireEvent.click(screen.getByRole("button", { name: retry }));
      await waitFor(() => expect(screen.getByText("JobsPage")).toBeTruthy());
      expect(path()).toBe("/jobs");
    },
  );

  it("shows the public passport page with no session", async () => {
    open("/p/abc", { lang: null });
    await waitFor(() => expect(screen.getByText("PassportPage")).toBeTruthy());
    expect(path()).toBe("/p/abc");
  });

  it("shows the job page on the phone", async () => {
    open("/jobs/7", { me: person("technician") });
    await waitFor(() => expect(screen.getByText("JobPage")).toBeTruthy());
  });

  it("keeps the Jobs page mounted on the web when a job is opened", async () => {
    view.wide = true;
    open("/jobs", { me: person("technician") });
    await waitFor(() => expect(screen.getByText("JobsPage")).toBeTruthy());
    act(() => view.go("/jobs/7"));
    expect(path()).toBe("/jobs/7");
    act(() => view.go("/jobs/8"));
    act(() => view.go("/jobs"));
    expect(screen.getByText("JobsPage")).toBeTruthy();
    expect(view.jobsMounts).toBe(1);
  });

  it("remembers the address a signed-out visitor asked for", async () => {
    open("/jobs/7");
    await waitFor(() => expect(path()).toBe("/login"));
    expect(screen.getByTestId("from").textContent).toBe("/jobs/7");
  });

  it("sends a new login back to that address, and ignores one that is not a path", async () => {
    open("/login", { me: person("solo"), state: { from: "/summary" } });
    await waitFor(() => expect(path()).toBe("/summary"));
    cleanup();
    open("/login", { me: person("solo"), state: { from: "https://example.com" } });
    await waitFor(() => expect(path()).toBe("/jobs"));
  });
});

describe("sectionsFor", () => {
  it("gives each role its tabs", () => {
    const keys = (me) => sectionsFor(me).map((item) => item.key);
    expect(keys(person("solo"))).toEqual(["jobs", "summary", "mywork"]);
    expect(keys(person("manager"))).toEqual(["jobs", "summary", "mywork"]);
    expect(keys(person("technician"))).toEqual(["jobs", "mywork"]);
    expect(keys({ ...person("solo"), features: [] })).toEqual(["jobs"]);
    // My work goes by the feature alone, whatever the role.
    expect(keys({ ...person("solo"), features: ["money"] })).toEqual(["jobs", "summary"]);
    expect(keys({ ...person("manager"), features: ["my_work"] })).toEqual(["jobs", "mywork"]);
  });
});
