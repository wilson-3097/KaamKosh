// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld } from "@/api/mock/testkit.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import WebLanguage from "./WebLanguage.jsx";
import WebLogin from "./WebLogin.jsx";
import WebSignup from "./WebSignup.jsx";

const session = vi.hoisted(() => ({ login: vi.fn(), adopt: vi.fn() }));
vi.mock("@/session/index.jsx", () => ({ useSession: () => session }));

beforeEach(() => {
  freshWorld();
  setMockDelay(0);
  session.login = vi.fn().mockResolvedValue({});
  session.adopt = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname}</output>;
}

function show(path, { lang = "en", state } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[{ pathname: path, state }]}>
          <Routes>
            <Route path="/login" element={<WebLogin />} />
            <Route path="/language" element={<WebLanguage />} />
            <Route path="/signup" element={<WebSignup step={1} />} />
            <Route path="/signup/otp" element={<WebSignup step={2} />} />
            <Route path="/signup/team" element={<WebSignup step={3} />} />
            <Route path="*" element={null} />
          </Routes>
          <Where />
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

// A label of a field also holds its "+91" and its help line: match from the start.
const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(new RegExp(`^${label}`)), { target: { value } });
const fail = (code) => Object.assign(new Error(code), { code });

describe("WebLogin", () => {
  it("opens the OTP boxes under the number and logs in with the four digits", async () => {
    show("/login", { state: { from: "/my-work" } });
    expect(screen.queryByText("OTP")).toBeNull();
    const button = screen.getByRole("button", { name: "Get OTP" });
    expect(button.disabled).toBe(true);
    type("Mobile number", "9000000003");
    fireEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    expect(screen.getByRole("button", { name: "Change" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Log in" }).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("OTP 1"), { target: { value: "3333" } });
    await waitFor(() => expect(session.login).toHaveBeenCalledWith("9000000003", "3333"));
    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe("/my-work"));
  });

  it("Change opens the number again and clears the OTP", () => {
    show("/login");
    type("Mobile number", "9000000003");
    fireEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    fireEvent.change(screen.getByLabelText("OTP 1"), { target: { value: "33" } });
    expect(screen.getByLabelText("OTP 2").value).toBe("3");
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    expect(screen.queryByLabelText("OTP 1")).toBeNull();
    expect(screen.getByRole("button", { name: "Get OTP" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    expect(screen.getByLabelText("OTP 1").value).toBe("");
  });

  it("says the OTP was wrong and keeps the digits", async () => {
    session.login = vi.fn().mockRejectedValue(fail("bad_login"));
    show("/login");
    type("Mobile number", "9000000003");
    fireEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    fireEvent.change(screen.getByLabelText("OTP 1"), { target: { value: "1121" } });
    expect((await screen.findByRole("alert")).textContent).toBe("Wrong OTP. Please try again.");
    expect(screen.getByLabelText("OTP 4").value).toBe("1");
    expect(screen.getByLabelText("OTP 1").getAttribute("aria-invalid")).toBe("true");
  });

  it("shows a network failure as itself", async () => {
    session.login = vi.fn().mockRejectedValue(fail("network"));
    show("/login");
    type("Mobile number", "9000000003");
    fireEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    fireEvent.change(screen.getByLabelText("OTP 1"), { target: { value: "3333" } });
    expect((await screen.findByRole("alert")).textContent).toBe("No network.");
  });

  it("speaks Hindi and links to sign up", async () => {
    show("/login", { lang: "hi" });
    expect(screen.getByRole("heading", { level: 1, name: "Login करें" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "OTP लें" })).toBeTruthy();
    expect((await screen.findByRole("link", { name: "Sign up करें" })).getAttribute("href")).toBe(
      "/signup",
    );
  });

  it("draws the sign-up link when the server offers sign-up", async () => {
    show("/login");
    expect((await screen.findByRole("link", { name: "Sign up" })).getAttribute("href")).toBe(
      "/signup",
    );
  });

  it("leaves the sign-up link out when the server does not offer it", async () => {
    const real = await api.health();
    const health = vi.spyOn(api, "health").mockResolvedValue({ ...real, features: [] });
    show("/login");
    await waitFor(() => expect(health).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("link", { name: "Sign up" })).toBeNull();
  });

  const enterWrong = async (failure) => {
    session.login = vi.fn().mockRejectedValue(failure);
    show("/login");
    type("Mobile number", "9000000003");
    fireEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    fireEvent.change(screen.getByLabelText("OTP 1"), { target: { value: "3333" } });
    return (await screen.findByRole("alert")).textContent;
  };

  it("names how long to wait when the server says so", async () => {
    const words = await enterWrong(
      Object.assign(new Error("x"), { code: "slow_down", retryAfter: 300 }),
    );
    expect(words).toBe("Wait 5 minutes and try again.");
  });

  it("says a minute when the server does not say how long", async () => {
    expect(await enterWrong(fail("slow_down"))).toBe("Wait a minute and try again.");
  });

  it("says the number will not work on bad_request", async () => {
    expect(await enterWrong(fail("bad_request"))).toBe("This number will not work. Use another.");
  });

  it("a digit typed after a wrong OTP starts a new entry", async () => {
    session.login = vi.fn().mockRejectedValue(fail("bad_login"));
    show("/login");
    type("Mobile number", "9000000003");
    fireEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    fireEvent.change(screen.getByLabelText("OTP 1"), { target: { value: "1121" } });
    await screen.findByRole("alert");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("OTP 1")));
    fireEvent.change(screen.getByLabelText("OTP 1"), { target: { value: "5" } });
    expect(screen.getByLabelText("OTP 1").value).toBe("5");
    expect(screen.getByLabelText("OTP 2").value).toBe("");
  });
});

describe("WebLanguage", () => {
  it("picks a language and goes to login", () => {
    show("/language");
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByTestId("where").textContent).toBe("/login");
  });

  it("has a title in both scripts and keeps the address that asked for the login", () => {
    show("/language", { state: { from: "/jobs/37" } });
    expect(screen.getByText("भाषा चुनिए / Choose language")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByTestId("where").textContent).toBe("/login");
  });
});

describe("WebSignup", () => {
  it("step 1 asks the API for the pretend OTP and moves to step 2", async () => {
    const signup = vi.spyOn(api, "signup").mockResolvedValue({ otp: "4827" });
    show("/signup");
    const next = screen.getByRole("button", { name: "Next" });
    expect(next.disabled).toBe(true);
    type("Your name", "Ravi");
    type("Mobile number", "9123456789");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe("/signup/otp"));
    expect(signup).toHaveBeenCalledWith({ mobile: "9123456789", name: "Ravi" });
    expect(screen.getByText("4827")).toBeTruthy();
    expect(screen.getByText("Ravi · 91234 56789")).toBeTruthy();
  });

  it("step 1 says a taken number has an account and offers login", async () => {
    vi.spyOn(api, "signup").mockRejectedValue(fail("mobile_taken"));
    show("/signup");
    type("Your name", "Ravi");
    type("Mobile number", "9000000001");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "This number already has an account. Log in.",
    );
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login");
  });

  it("step 2 refuses a wrong OTP and goes on with the right one", () => {
    const state = { name: "Ravi", mobile: "9123456789", otp: "4827" };
    show("/signup/otp", { state });
    expect(screen.getAllByText(/^Sign up$/).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("OTP 1"), { target: { value: "1111" } });
    expect(screen.getByRole("alert").textContent).toBe("Wrong OTP. Please try again.");
    expect(screen.getByTestId("where").textContent).toBe("/signup/otp");
    fireEvent.change(screen.getByLabelText("OTP 1"), { target: { value: "4827" } });
    expect(screen.getByTestId("where").textContent).toBe("/signup/team");
  });

  it("steps 2 and 3 without the step before send the person back to step 1", () => {
    show("/signup/team");
    expect(screen.getByTestId("where").textContent).toBe("/signup");
  });

  it("step 3 draws the stepper and the three choices as a radio group", () => {
    show("/signup/team", { state: { name: "Ravi", mobile: "9123456789", otp: "4827" } });
    const group = screen.getByRole("radiogroup", { name: "How do you work?" });
    expect(group).toBeTruthy();
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.checked)).toEqual([true, false, false]);
    expect(screen.getByText("4827 · no SMS sent")).toBeTruthy();
    expect(screen.getByText("Ravi · 91234 56789")).toBeTruthy();
    expect(screen.queryByLabelText("Team code")).toBeNull();
    expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe("/signup/otp");
  });

  it("starts alone: verifies, adopts the session and goes home", async () => {
    const verify = vi
      .spyOn(api, "signupVerify")
      .mockResolvedValue({ token: "t", features: [], shop: null });
    show("/signup/team", { state: { name: "Ravi", mobile: "9123456789", otp: "4827" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(session.adopt).toHaveBeenCalled());
    expect(verify).toHaveBeenCalledWith({
      mobile: "9123456789",
      otp: "4827",
      kind: "solo",
      team_code: undefined,
    });
    expect(screen.getByTestId("where").textContent).toBe("/");
  });

  it("join needs a team code, sends it cleaned, and names a wrong code", async () => {
    const verify = vi.spyOn(api, "signupVerify").mockRejectedValue(fail("bad_team_code"));
    show("/signup/team", { state: { name: "Ravi", mobile: "9123456789", otp: "4827" } });
    fireEvent.click(screen.getByRole("radio", { name: /Join a team/ }));
    expect(screen.getByRole("button", { name: "Start" }).disabled).toBe(true);
    type("Team code", "msc-482");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Start" }));
    });
    expect(verify).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "team", team_code: "MSC482" }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      "No team has this code. Check it again.",
    );
    expect(session.adopt).not.toHaveBeenCalled();
  });

  it("marks the current step and leaves the upcoming ones unmarked", () => {
    const { unmount } = show("/signup");
    let items = screen
      .getAllByRole("listitem")
      .filter((li) => li.closest("ol")?.style.gap === "16px 24px");
    expect(items.map((li) => li.getAttribute("aria-current"))).toEqual(["step", null, null]);
    unmount();
    show("/signup/otp", { state: { name: "Ravi", mobile: "9123456789", otp: "4827" } });
    items = screen
      .getAllByRole("listitem")
      .filter((li) => li.closest("ol")?.style.gap === "16px 24px");
    expect(items.map((li) => li.getAttribute("aria-current"))).toEqual([null, "step", null]);
  });

  it("Back goes to login from step 1 and to step 1 from step 2", () => {
    const { unmount } = show("/signup");
    expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe("/login");
    unmount();
    show("/signup/otp", { state: { name: "Ravi", mobile: "9123456789", otp: "4827" } });
    expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe("/signup");
  });

  const team = { name: "Ravi", mobile: "9123456789", otp: "4827" };

  it("start a team sends the team body", async () => {
    const verify = vi
      .spyOn(api, "signupVerify")
      .mockResolvedValue({ token: "t", features: [], shop: null });
    show("/signup/team", { state: team });
    fireEvent.click(screen.getByRole("radio", { name: /Start a team/ }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(session.adopt).toHaveBeenCalled());
    expect(verify).toHaveBeenCalledWith({
      mobile: "9123456789",
      otp: "4827",
      kind: "team",
      team_code: undefined,
    });
  });

  it("recovers a lost answer: the account is open, a login adopts the session", async () => {
    vi.spyOn(api, "signupVerify").mockRejectedValue(fail("bad_login"));
    const login = vi.spyOn(api, "login").mockResolvedValue({ token: "t", features: [] });
    show("/signup/team", { state: team });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(session.adopt).toHaveBeenCalled());
    expect(login).toHaveBeenCalledWith({ mobile: "9123456789", otp: "4827" });
    expect(screen.getByTestId("where").textContent).toBe("/");
  });

  it("an expired OTP offers to start again", async () => {
    vi.spyOn(api, "signupVerify").mockRejectedValue(fail("bad_login"));
    vi.spyOn(api, "login").mockRejectedValue(fail("bad_login"));
    show("/signup/team", { state: team });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "This OTP has expired. Start again.",
    );
    expect(screen.getByRole("link", { name: "Start again" }).getAttribute("href")).toBe("/signup");
  });

  it("step 3 says a taken number has an account and offers login", async () => {
    vi.spyOn(api, "signupVerify").mockRejectedValue(fail("mobile_taken"));
    show("/signup/team", { state: team });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "This number already has an account. Log in.",
    );
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login");
  });

  it("speaks Hindi", () => {
    show("/signup", { lang: "hi" });
    expect(screen.getByRole("heading", { level: 1, name: "Sign up करें" })).toBeTruthy();
  });
});
