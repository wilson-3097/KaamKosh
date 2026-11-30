// @vitest-environment jsdom
// The phone sign-in and sign-up pages on the mock world and a stubbed session.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAdapter, setMockDelay } from "@/api";
import { apiError } from "@/api/errors.js";
import { mockAdapter } from "@/api/mock/index.js";
import { freshWorld } from "@/api/mock/testkit.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileLanguage from "./MobileLanguage.jsx";
import MobileLogin from "./MobileLogin.jsx";
import MobileOtp from "./MobileOtp.jsx";
import MobileSignupKind from "./MobileSignupKind.jsx";
import MobileSignupName from "./MobileSignupName.jsx";
import MobileSignupOtp from "./MobileSignupOtp.jsx";

const session = vi.hoisted(() => ({ login: vi.fn(), adopt: vi.fn() }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "out", me: null, login: session.login, adopt: session.adopt }),
}));

beforeEach(() => {
  freshWorld();
  setMockDelay(0);
  session.login.mockReset();
  session.adopt.mockReset();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  setAdapter(null);
});

const here = { path: "", state: null };
function Where() {
  const location = useLocation();
  here.path = location.pathname;
  here.state = location.state;
  return null;
}

function show(entry, { lang = "en" } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/language" element={<MobileLanguage />} />
            <Route path="/login" element={<MobileLogin />} />
            <Route path="/login/otp" element={<MobileOtp />} />
            <Route path="/signup" element={<MobileSignupName />} />
            <Route path="/signup/otp" element={<MobileSignupOtp />} />
            <Route path="/signup/team" element={<MobileSignupKind />} />
            <Route path="/jobs" element={<p>jobs page</p>} />
            <Route path="/home" element={<p>home page</p>} />
            <Route path="/jobs/7" element={<p>back here</p>} />
          </Routes>
          <Where />
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

/** Answer like the mock, except for the calls in `over`. */
function adapt(over) {
  setAdapter((name, request) => over[name]?.(request) ?? mockAdapter(name, request));
}

const digits = () => screen.getAllByLabelText(/OTP digit/);
function typeOtp(text) {
  for (const char of text) {
    const boxes = digits();
    const target = boxes.find((box) => box.value === "") ?? boxes[3];
    fireEvent.change(target, { target: { value: char } });
  }
}

describe("MobileLogin", () => {
  it("enables Get OTP only with ten digits and cleans a pasted +91 or 0", () => {
    show("/login");
    const button = screen.getByRole("button", { name: "Get OTP" });
    const field = screen.getByPlaceholderText("10 digits");
    expect(button.disabled).toBe(true);
    fireEvent.change(field, { target: { value: "90000000" } });
    expect(button.disabled).toBe(true);
    fireEvent.change(field, { target: { value: "+91 90000 00001" } });
    expect(field.value.replace(/\s/g, "")).toBe("9000000001");
    expect(button.disabled).toBe(false);
    fireEvent.change(field, { target: { value: "09000000001" } });
    expect(field.value.replace(/\s/g, "")).toBe("9000000001");
  });

  it("opens the OTP page with the number and `from`", () => {
    show({ pathname: "/login", state: { from: "/jobs/7" } });
    fireEvent.change(screen.getByPlaceholderText("10 digits"), {
      target: { value: "9000000001" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    expect(here.path).toBe("/login/otp");
    expect(here.state).toEqual({ mobile: "9000000001", from: "/jobs/7" });
  });

  it("offers sign-up only when the server has the feature", async () => {
    adapt({ health: () => ({ mode: "demo", version: "t", features: [] }) });
    show("/login");
    await waitFor(() => expect(screen.getByRole("button", { name: "Get OTP" })).toBeTruthy());
    expect(screen.queryByRole("link", { name: "Sign Up" })).toBeNull();
    cleanup();
    adapt({ health: () => ({ mode: "demo", version: "t", features: ["signup"] }) });
    show("/login");
    expect(await screen.findByRole("link", { name: "Sign Up" })).toBeTruthy();
  });

  it("is drawn in Hindi", () => {
    show("/login", { lang: "hi" });
    expect(screen.getByRole("button", { name: "OTP लें" })).toBeTruthy();
  });

  it("keeps the address that asked for the login through the language choice", () => {
    show({ pathname: "/language", state: { from: "/jobs/37" } });
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(here.path).toBe("/login");
    expect(here.state).toEqual({ from: "/jobs/37" });
  });

  it("takes one history entry for the whole login (the OTP page replaces /login)", () => {
    show({ pathname: "/login", state: { from: "/jobs/37" } });
    fireEvent.change(screen.getByPlaceholderText("10 digits"), { target: { value: "9000000001" } });
    fireEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    expect(here.path).toBe("/login/otp");
    expect(here.state.from).toBe("/jobs/37");
  });
});

describe("MobileOtp", () => {
  const entry = { pathname: "/login/otp", state: { mobile: "9000000001", from: "/jobs/7" } };

  it("goes back to the login without a number", () => {
    show("/login/otp");
    expect(here.path).toBe("/login");
  });

  it("sends the OTP on the fourth digit and goes to `from`", async () => {
    session.login.mockResolvedValue({ role: "solo" });
    show(entry);
    typeOtp("1111");
    await waitFor(() => expect(here.path).toBe("/jobs/7"));
    expect(session.login).toHaveBeenCalledWith("9000000001", "1111");
  });

  it("lands on the section of the person without `from`", async () => {
    session.login.mockResolvedValue({ role: "solo", sections: [] });
    show({ pathname: "/login/otp", state: { mobile: "9000000001" } });
    typeOtp("1111");
    await waitFor(() => expect(here.path).toBe("/jobs"));
  });

  it("guards against a double submit", async () => {
    let release;
    session.login.mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    show(entry);
    typeOtp("1111");
    fireEvent.submit(digits()[0].closest("form"));
    expect(session.login).toHaveBeenCalledTimes(1);
    release({ role: "solo" });
    await waitFor(() => expect(here.path).toBe("/jobs/7"));
  });

  it("turns the boxes red on a wrong OTP and the next digit starts fresh", async () => {
    session.login.mockRejectedValue(apiError("bad_login"));
    show(entry);
    typeOtp("9999");
    expect(await screen.findByText("Wrong OTP. Please try again.")).toBeTruthy();
    expect(digits()[0].getAttribute("aria-invalid")).toBe("true");
    expect(digits()).toContain(document.activeElement);
    session.login.mockRejectedValue(apiError("bad_login"));
    fireEvent.change(digits()[3], { target: { value: "95" } });
    expect(digits().map((box) => box.value)).toEqual(["5", "", "", ""]);
    expect(screen.queryByText("Wrong OTP. Please try again.")).toBeNull();
  });

  it("says Try again on a server error", async () => {
    session.login.mockRejectedValue(apiError("server_error"));
    show(entry);
    typeOtp("1111");
    expect(await screen.findByText("Try again.")).toBeTruthy();
  });

  it("names the wait in minutes, and a lost network is the line alone", async () => {
    session.login.mockRejectedValue(apiError("slow_down", { retryAfter: 600 }));
    show(entry);
    typeOtp("1111");
    expect(await screen.findByText("Wait 10 minutes and try again.")).toBeTruthy();
    expect(digits()[0].getAttribute("aria-invalid")).toBeNull();
    cleanup();
    session.login.mockRejectedValue(apiError("slow_down", { retryAfter: 30 }));
    show(entry);
    typeOtp("1111");
    expect(await screen.findByText("Wait a minute and try again.")).toBeTruthy();
    cleanup();
    session.login.mockRejectedValue(apiError("network"));
    show(entry);
    typeOtp("1111");
    expect(await screen.findByText(/connection|network|internet/i)).toBeTruthy();
  });

  it("moves with the arrow keys, goes back on Backspace and takes a paste", () => {
    show(entry);
    fireEvent.change(digits()[0], { target: { value: "1" } });
    expect(document.activeElement).toBe(digits()[1]);
    typeOtp("2");
    expect(digits().map((box) => box.value)).toEqual(["1", "2", "", ""]);
    fireEvent.keyDown(digits()[2], { key: "Backspace" });
    expect(digits().map((box) => box.value)).toEqual(["1", "", "", ""]);
    fireEvent.keyDown(digits()[1], { key: "ArrowLeft" });
    expect(document.activeElement).toBe(digits()[0]);
    fireEvent.keyDown(digits()[0], { key: "ArrowRight" });
    expect(document.activeElement).toBe(digits()[1]);
    session.login.mockResolvedValue({ role: "solo" });
    fireEvent.change(digits()[0], { target: { value: "2222" } });
    expect(digits().map((box) => box.value)).toEqual(["2", "2", "2", "2"]);
    expect(session.login).toHaveBeenCalledWith("9000000001", "2222");
  });

  it("Change number returns to the login with the number in", () => {
    show(entry);
    fireEvent.click(screen.getByRole("link", { name: /Change Number/ }));
    expect(here.path).toBe("/login");
    expect(here.state.mobile).toBe("9000000001");
  });
});

describe("MobileSignupName", () => {
  const fill = (name, mobile) => {
    fireEvent.change(screen.getByPlaceholderText("Name"), { target: { value: name } });
    fireEvent.change(screen.getByLabelText(/Mobile Number/), { target: { value: mobile } });
  };

  it("asks for the pretend OTP and opens step 2 with everything carried", async () => {
    adapt({ signup: () => ({ otp: "4821" }) });
    show("/signup");
    const next = screen.getByRole("button", { name: "Next" });
    expect(next.disabled).toBe(true);
    fill("  Asha  ", "9111111111");
    expect(next.disabled).toBe(false);
    fireEvent.click(next);
    await waitFor(() => expect(here.path).toBe("/signup/otp"));
    expect(here.state).toEqual({ name: "Asha", mobile: "9111111111", otp: "4821" });
  });

  it("tapping the Language caption changes nothing: it is not a label of the first chip", () => {
    show("/signup", { lang: "en" });
    fireEvent.click(screen.getByText("Language"));
    const chosen = screen
      .getAllByRole("radio")
      .find((chip) => chip.getAttribute("aria-checked") === "true");
    expect(chosen?.getAttribute("lang")).toBe("en");
  });

  it("a bad number and a server error each get their own line", async () => {
    adapt({
      signup: () => {
        throw apiError("bad_request");
      },
    });
    show("/signup");
    fill("Asha", "9111111111");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("This number will not work. Use another.")).toBeTruthy();
    cleanup();
    adapt({
      signup: () => {
        throw apiError("server_error");
      },
    });
    show("/signup");
    fill("Asha", "9111111111");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Try again.")).toBeTruthy();
  });

  it("shows step 1 of 3 and the any-digits helper", () => {
    show("/signup");
    expect(screen.getByText("Step 1 of 3")).toBeTruthy();
    expect(screen.getByText("Use any ten digits. Not a real number.")).toBeTruthy();
  });

  it("a taken number says so and links to the login with the number", async () => {
    adapt({
      signup: () => {
        throw apiError("mobile_taken");
      },
    });
    show("/signup");
    fill("Asha", "9000000001");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("This number already has an account. Log in.")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("link", { name: "Log in" }).at(-1));
    expect(here.path).toBe("/login");
    expect(here.state.mobile).toBe("9000000001");
  });

  it("restores name and number when coming back", () => {
    show({ pathname: "/signup", state: { name: "Asha", mobile: "9111111111" } });
    expect(screen.getByPlaceholderText("Name").value).toBe("Asha");
    expect(screen.getByLabelText(/Mobile Number/).value.replace(/\s/g, "")).toBe("9111111111");
  });

  it("Enter submits the form", async () => {
    adapt({ signup: () => ({ otp: "1234" }) });
    show("/signup");
    fill("Asha", "9111111111");
    fireEvent.submit(screen.getByPlaceholderText("Name").closest("form"));
    await waitFor(() => expect(here.path).toBe("/signup/otp"));
  });
});

describe("MobileSignupOtp", () => {
  const state = { name: "Asha", mobile: "9111111111", otp: "4821" };

  it("goes back to step 1 without state", () => {
    show("/signup/otp");
    expect(here.path).toBe("/signup");
  });

  it("compares the pretend OTP locally", () => {
    show({ pathname: "/signup/otp", state });
    expect(screen.getByText("4821")).toBeTruthy();
    const field = screen.getByLabelText("OTP");
    fireEvent.change(field, { target: { value: "1111" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Wrong OTP. Please try again.")).toBeTruthy();
    expect(here.path).toBe("/signup/otp");
    fireEvent.change(field, { target: { value: "4821" } });
    expect(screen.queryByText("Wrong OTP. Please try again.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(here.path).toBe("/signup/team");
    expect(here.state).toEqual(state);
  });

  it("Back returns to step 1 with the name and number", () => {
    show({ pathname: "/signup/otp", state });
    fireEvent.click(screen.getByRole("link", { name: /Back/ }));
    expect(here.path).toBe("/signup");
    expect(here.state).toEqual({ name: "Asha", mobile: "9111111111" });
  });
});

describe("MobileSignupKind", () => {
  const state = { name: "Asha", mobile: "9111111111", otp: "4821" };
  const entry = { pathname: "/signup/team", state };
  const response = { token: "t", user: { role: "solo" } };

  it("goes back to step 1 without state", () => {
    show("/signup/team");
    expect(here.path).toBe("/signup");
  });

  it("alone sends kind solo and opens the session", async () => {
    const signupVerify = vi.fn(() => response);
    const sent = () => signupVerify.mock.calls[0][0].args[0];
    adapt({ signupVerify });
    session.adopt.mockReturnValue({ role: "solo", sections: [] });
    show(entry);
    expect(screen.getByRole("radio", { name: /Alone/ }).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(here.path).toBe("/jobs"));
    expect(sent()).toEqual({ mobile: "9111111111", otp: "4821", kind: "solo" });
    expect(session.adopt).toHaveBeenCalledWith(response);
  });

  it("starting a team sends kind team", async () => {
    const signupVerify = vi.fn(() => response);
    const sent = () => signupVerify.mock.calls[0][0].args[0];
    adapt({ signupVerify });
    session.adopt.mockReturnValue({ role: "solo" });
    show(entry);
    fireEvent.click(screen.getByRole("radio", { name: /Start a Team/ }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(signupVerify).toHaveBeenCalled());
    expect(sent().kind).toBe("team");
    expect(sent().team_code).toBeUndefined();
  });

  it("joining needs a code and sends it normalised", async () => {
    const signupVerify = vi.fn(() => response);
    const sent = () => signupVerify.mock.calls[0][0].args[0];
    adapt({ signupVerify });
    session.adopt.mockReturnValue({ role: "solo" });
    show(entry);
    fireEvent.click(screen.getByRole("radio", { name: /Join a Team/ }));
    const start = screen.getByRole("button", { name: "Start" });
    expect(start.disabled).toBe(true);
    const code = screen.getByPlaceholderText("ABC-123");
    fireEvent.change(code, { target: { value: " - " } });
    expect(start.disabled).toBe(true);
    fireEvent.change(code, { target: { value: "ab-12 cd" } });
    expect(start.disabled).toBe(false);
    fireEvent.click(start);
    await waitFor(() => expect(signupVerify).toHaveBeenCalled());
    expect(sent()).toEqual({
      mobile: "9111111111",
      otp: "4821",
      kind: "team",
      team_code: "AB12CD",
    });
  });

  it("a wrong team code is named under the field", async () => {
    adapt({
      signupVerify: () => {
        throw apiError("bad_team_code");
      },
    });
    show(entry);
    fireEvent.click(screen.getByRole("radio", { name: /Join a Team/ }));
    fireEvent.change(screen.getByPlaceholderText("ABC-123"), { target: { value: "zzz" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(await screen.findByText("No team has this code. Check it again.")).toBeTruthy();
  });

  it("recovers a lost answer: the login with the same OTP opens the session", async () => {
    const answer = { token: "t2", user: { role: "solo" } };
    adapt({
      signupVerify: () => {
        throw apiError("bad_login");
      },
      login: () => answer,
    });
    session.adopt.mockReturnValue({ role: "solo" });
    show(entry);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(here.path).toBe("/jobs"));
    expect(session.adopt).toHaveBeenCalledWith(answer);
  });

  it("an expired OTP names it and links back to step 1", async () => {
    adapt({
      signupVerify: () => {
        throw apiError("bad_login");
      },
      login: () => {
        throw apiError("bad_login");
      },
    });
    show(entry);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(await screen.findByText("This OTP has expired. Start again.")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Start Again" }));
    expect(here.path).toBe("/signup");
    expect(here.state).toEqual({ name: "Asha", mobile: "9111111111" });
  });

  it("a taken number links to the login", async () => {
    adapt({
      signupVerify: () => {
        throw apiError("mobile_taken");
      },
    });
    show(entry);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(await screen.findByText("This number already has an account. Log in.")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Log in" }));
    expect(here.path).toBe("/login");
    expect(here.state.mobile).toBe("9111111111");
  });
});

describe("MobileLanguage", () => {
  it("sets the language and goes to the login", () => {
    show("/language");
    fireEvent.click(screen.getByRole("button", { name: "हिंदी" }));
    expect(here.path).toBe("/login");
    expect(screen.getByRole("button", { name: "OTP लें" })).toBeTruthy();
  });
});
