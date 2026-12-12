// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Fragment, StrictMode } from "react";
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

function show(path, { lang = "en", state, strict = false } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrap = strict ? StrictMode : Fragment;
  return render(
    <Wrap>
      <QueryClientProvider client={client}>
        <LanguageProvider initial={lang}>
          <MemoryRouter initialEntries={[{ pathname: path, state }]}>
            <Routes>
              <Route path="/login" element={<WebLogin />} />
              <Route path="/language" element={<WebLanguage />} />
              <Route path="/signup" element={<WebSignup step={1} />} />
              <Route path="/signup/team" element={<WebSignup step={2} />} />
              <Route path="/signup/otp" element={<WebSignup step={3} />} />
              <Route path="*" element={null} />
            </Routes>
            <Where />
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>
    </Wrap>,
  );
}

// A label of a field also holds its "+91" and its help line: match from the start.
const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(new RegExp(`^${label}`)), { target: { value } });
const fail = (code) => Object.assign(new Error(code), { code });

// The server hides the code (404): nothing fills the boxes and the person types.
const hidden = () => vi.spyOn(api, "loginOtp").mockRejectedValue(fail("not_found"));
const digit = (n) => screen.getByLabelText(`Code digit ${n}`);
const toCode = (mobile = "9000000003") => {
  type("Mobile number", mobile);
  fireEvent.click(screen.getByRole("button", { name: "Get code" }));
};
const typeCode = (code) => fireEvent.change(digit(1), { target: { value: code } });

describe("WebLogin", () => {
  it("swaps the number for the code in place, fills it from the server's reply and signs in to the landing page, not the last page", async () => {
    show("/login", { state: { from: "/jobs/7" } });
    const button = screen.getByRole("button", { name: "Get code" });
    expect(button.disabled).toBe(true);
    expect(screen.queryByLabelText("Code digit 1")).toBeNull();
    toCode();
    await waitFor(() => expect(digit(1).value).toBe("3"));
    expect(
      screen
        .getAllByLabelText(/^Code digit/)
        .map((box) => box.value)
        .join(""),
    ).toBe("333333");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(session.login).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(session.login).toHaveBeenCalledWith("9000000003", "333333"));
    expect(await screen.findByText("Signed in")).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe("/jobs"));
  });

  it("fills nothing when the server hides the code, and the person types it", async () => {
    hidden();
    show("/login");
    toCode();
    expect(await screen.findByText("Type your 6 digit code.")).toBeTruthy();
    expect(screen.getAllByLabelText(/^Code digit/)).toHaveLength(6);
    expect(digit(1).value).toBe("");
    expect(digit(1).getAttribute("autocomplete")).toBe("one-time-code");
    expect(screen.getByRole("button", { name: "Sign in" }).disabled).toBe(true);
    typeCode("333333");
    await waitFor(() => expect(session.login).toHaveBeenCalledWith("9000000003", "333333"));
  });

  it("logs a number the server just gave an account in with its code", async () => {
    vi.spyOn(api, "loginOtp").mockResolvedValue({ otp: "482915", created: true });
    show("/login");
    toCode("9123456789");
    await waitFor(() => expect(session.login).toHaveBeenCalledWith("9123456789", "482915"));
  });

  it("shows the error only after a wrong entry, and the next digit starts a new entry", async () => {
    hidden();
    session.login = vi.fn().mockRejectedValue(fail("bad_login"));
    show("/login");
    toCode();
    await screen.findByText("Type your 6 digit code.");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(digit(1).getAttribute("aria-invalid")).toBeNull();
    typeCode("112345");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Wrong code. Check it and try again.",
    );
    expect(digit(6).value).toBe(""); // a wrong code clears the boxes
    expect(digit(1).getAttribute("aria-invalid")).toBe("true");
    fireEvent.change(digit(1), { target: { value: "7" } });
    expect(digit(1).value).toBe("7");
    expect(digit(2).value).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("the pencil opens the number again and clears the code", async () => {
    hidden();
    show("/login");
    toCode();
    await screen.findByText("Type your 6 digit code.");
    fireEvent.change(digit(1), { target: { value: "33" } });
    expect(digit(2).value).toBe("3");
    fireEvent.click(screen.getByRole("button", { name: "Change number" }));
    expect(screen.queryByLabelText("Code digit 1")).toBeNull();
    expect(screen.getByLabelText(/^Mobile number/).value).toBe("90000 00003");
    fireEvent.click(screen.getByRole("button", { name: "Get code" }));
    await screen.findByText("Type your 6 digit code.");
    expect(digit(1).value).toBe("");
  });

  it("counts down to a resend and asks the server for the code again", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const ask = hidden();
      show("/login");
      toCode();
      await screen.findByText("Type your 6 digit code.");
      const resend = () => screen.getByRole("button", { name: /^Resend/ });
      expect(resend().textContent).toBe("Resend in 0:30");
      expect(resend().disabled).toBe(true);
      // one tick per second: each tick re-arms the next
      for (let i = 0; i < 30; i++) await act(() => vi.advanceTimersByTimeAsync(1000));
      expect(resend().textContent).toBe("Resend code");
      expect(resend().disabled).toBe(false);
      fireEvent.click(resend());
      await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
      expect(resend().textContent).toBe("Resend in 0:30");
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens at the code step for the address /login/otp", async () => {
    show("/login", { state: { mobile: "9000000003" } });
    expect(screen.queryByLabelText("Code digit 1")).toBeNull();
    cleanup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <LanguageProvider initial="en">
          <MemoryRouter
            initialEntries={[{ pathname: "/login/otp", state: { mobile: "9000000003" } }]}
          >
            <WebLogin atCode />
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>,
    );
    // opening the code step asks nothing: the person taps Resend (open at once) to have the code asked for
    expect(screen.queryByLabelText("Code digit 1").value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Resend code" }));
    await waitFor(() => expect(digit(6).value).toBe("3"));
  });

  it("has the language globe, the Chrome note and the demo chips", () => {
    show("/login");
    expect(screen.getByRole("link", { name: "Language: EN" }).getAttribute("href")).toBe(
      "/language",
    );
    expect(screen.getByText(/Google Chrome/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Log in as Imran, Solo" })).toBeTruthy();
  });

  it("shows a network failure as itself", async () => {
    hidden();
    session.login = vi.fn().mockRejectedValue(fail("network"));
    show("/login");
    toCode();
    await screen.findByText("Type your 6 digit code.");
    typeCode("333333");
    expect((await screen.findByRole("alert")).textContent).toBe("No network.");
  });

  it("speaks Hindi and links to sign up", async () => {
    show("/login", { lang: "hi" });
    expect(screen.getByRole("button", { name: "कोड पाएँ" })).toBeTruthy();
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
    hidden();
    session.login = vi.fn().mockRejectedValue(failure);
    show("/login");
    toCode();
    await screen.findByText("Type your 6 digit code.");
    typeCode("333333");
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
});

describe("WebLanguage", () => {
  it("a tap applies the language, moves 'In use now' and stays on the page", () => {
    show("/language");
    const hindi = screen.getByRole("radio", { name: /हिंदी/ });
    expect(hindi.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(hindi);
    expect(hindi.getAttribute("aria-checked")).toBe("true");
    expect(hindi.textContent).toContain("अभी इस्तेमाल में");
    expect(screen.getByRole("radio", { name: /English/ }).getAttribute("aria-checked")).toBe(
      "false",
    );
    expect(screen.getByTestId("where").textContent).toBe("/language");
  });

  it("has a title and a Continue link that goes to the login", () => {
    show("/language", { state: { from: "/jobs/37" } });
    expect(screen.getByText("Choose your language")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Continue to log in" }));
    expect(screen.getByTestId("where").textContent).toBe("/login");
  });
});

describe("WebSignup", () => {
  const base = { name: "Ravi", shop: "Ravi Electricals", card: "solo", code: "", mobile: "" };
  const ok = { token: "t", features: [], shop: null };
  const send = async (state, { reply = { otp: "482731" }, code } = {}) => {
    vi.spyOn(api, "signup").mockResolvedValue(reply);
    show("/signup/otp", { state });
    type("Mobile number", "9123456789");
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    if (code) await screen.findByLabelText("Code digit 1");
  };

  it("step 1 needs a name, takes a shop name and goes to the role step", () => {
    show("/signup");
    const next = screen.getByRole("button", { name: "Continue" });
    expect(next.disabled).toBe(true);
    type("Your name", "Ravi");
    type("Shop name", "Ravi Electricals");
    expect(next.disabled).toBe(false);
    fireEvent.click(next);
    expect(screen.getByTestId("where").textContent).toBe("/signup/team");
  });

  it("the preview shows the typed name, shop and the role's face", () => {
    show("/signup/team", { state: { ...base, card: "" } });
    const preview = screen.getByRole("img", { name: "Preview of your job book" });
    expect(preview.textContent).toContain("Ravi");
    expect(preview.textContent).toContain("Ravi Electricals");
    fireEvent.click(screen.getByRole("radio", { name: /Manager/ }));
    expect(preview.querySelector("img")).toBeTruthy();
    expect(preview.textContent).toContain("Manager");
  });

  it("steps 2 and 3 without the step before send the person back", () => {
    show("/signup/team");
    expect(screen.getByTestId("where").textContent).toBe("/signup");
  });

  it("step 2 asks for the role as radios and a technician must give the team code", () => {
    show("/signup/team", { state: { ...base, card: "" } });
    expect(screen.getAllByRole("radio").length).toBe(3);
    const next = screen.getByRole("button", { name: "Continue" });
    expect(next.disabled).toBe(true);
    expect(screen.queryByLabelText("Team code")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: /Technician/ }));
    expect(next.disabled).toBe(true);
    type("Team code", "- -");
    expect(next.disabled).toBe(true);
    type("Team code", "msc-482");
    expect(next.disabled).toBe(false);
    fireEvent.click(next);
    expect(screen.getByTestId("where").textContent).toBe("/signup/otp");
  });

  it("the solo card signs up solo, with the shop name and no role", async () => {
    const verify = vi.spyOn(api, "signupVerify").mockResolvedValue(ok);
    const signup = vi.spyOn(api, "signup").mockResolvedValue({ otp: "482731" });
    show("/signup/otp", { state: base });
    type("Mobile number", "9123456789");
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await screen.findByLabelText("Code digit 6");
    expect(signup).toHaveBeenCalledWith({ mobile: "9123456789", name: "Ravi" });
    expect(screen.getByLabelText("Code digit 1").value).toBe("4");
    expect(screen.getByText(/Code filled in/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Create job book" }));
    await waitFor(() => expect(session.adopt).toHaveBeenCalled());
    expect(verify.mock.calls[0][0]).toEqual({
      mobile: "9123456789",
      otp: "482731",
      kind: "solo",
      shop_name: "Ravi Electricals",
    });
    expect(screen.getByTestId("where").textContent).toBe("/jobs");
  });

  it("the manager card starts a team with no code", async () => {
    const verify = vi.spyOn(api, "signupVerify").mockResolvedValue(ok);
    await send({ ...base, card: "manager", code: "STALE1" }, { code: true });
    fireEvent.click(screen.getByRole("button", { name: "Create job book" }));
    await waitFor(() => expect(verify).toHaveBeenCalled());
    const body = verify.mock.calls[0][0];
    expect(body).toMatchObject({ kind: "team", shop_name: "Ravi Electricals" });
    expect(body).not.toHaveProperty("team_code");
    expect(body).not.toHaveProperty("role");
  });

  it("the technician card joins with the cleaned code and sends no role or shop name", async () => {
    const verify = vi.spyOn(api, "signupVerify").mockResolvedValue(ok);
    await send({ ...base, card: "technician", code: "msc-482" }, { code: true });
    fireEvent.click(screen.getByRole("button", { name: "Create job book" }));
    await waitFor(() => expect(verify).toHaveBeenCalled());
    expect(verify.mock.calls[0][0]).toEqual({
      mobile: "9123456789",
      otp: "482731",
      kind: "team",
      team_code: "MSC482",
    });
  });

  it("a blank shop name is left out", async () => {
    const verify = vi.spyOn(api, "signupVerify").mockResolvedValue(ok);
    await send({ ...base, shop: "   " }, { code: true });
    fireEvent.click(screen.getByRole("button", { name: "Create job book" }));
    await waitFor(() => expect(verify).toHaveBeenCalled());
    expect(verify.mock.calls[0][0]).not.toHaveProperty("shop_name");
  });

  it("types the code when the server hides it", async () => {
    const verify = vi.spyOn(api, "signupVerify").mockResolvedValue(ok);
    await send(base, { reply: { sent: true }, code: true });
    expect(screen.getByLabelText("Code digit 1").value).toBe("");
    fireEvent.change(screen.getByLabelText("Code digit 1"), { target: { value: "123456" } });
    expect(screen.queryByText(/Code filled in/)).toBeNull();
    await waitFor(() => expect(verify).toHaveBeenCalled());
    expect(verify.mock.calls[0][0].otp).toBe("123456");
  });

  it("shows the wrong-code line and calls no verify when the typed code differs from the given one", async () => {
    const verify = vi.spyOn(api, "signupVerify").mockResolvedValue(ok);
    await send(base, { code: true });
    fireEvent.change(screen.getByLabelText("Code digit 1"), { target: { value: "982731" } });
    expect((await screen.findByRole("alert")).textContent).toBe("Wrong OTP. Please try again.");
    expect(verify).not.toHaveBeenCalled();
  });

  it("names a wrong team code and keeps the session closed", async () => {
    vi.spyOn(api, "signupVerify").mockRejectedValue(fail("bad_team_code"));
    await send({ ...base, card: "technician", code: "NOPE" }, { code: true });
    fireEvent.click(screen.getByRole("button", { name: "Create job book" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "No team has this code. Check it again.",
    );
    expect(session.adopt).not.toHaveBeenCalled();
  });

  it("says a taken number has an account and offers login", async () => {
    vi.spyOn(api, "signup").mockRejectedValue(fail("mobile_taken"));
    show("/signup/otp", { state: base });
    type("Mobile number", "9000000001");
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "This number already has an account. Log in.",
    );
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login");
  });

  it("recovers a lost answer with a login, and offers to start again on an expired code", async () => {
    vi.spyOn(api, "signupVerify").mockRejectedValue(fail("bad_login"));
    const login = vi.spyOn(api, "login").mockResolvedValue(ok);
    await send(base, { code: true });
    fireEvent.click(screen.getByRole("button", { name: "Create job book" }));
    await waitFor(() => expect(session.adopt).toHaveBeenCalled());
    expect(login).toHaveBeenCalledWith({ mobile: "9123456789", otp: "482731" });
    cleanup();
    login.mockRejectedValue(fail("bad_login"));
    await send(base, { code: true });
    fireEvent.click(screen.getByRole("button", { name: "Create job book" }));
    expect(await screen.findByRole("link", { name: "Start again" })).toBeTruthy();
  });

  it("speaks Hindi", () => {
    show("/signup", { lang: "hi" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("अपनी job book शुरू कीजिए।");
  });
});

const SENT = { sent: true, resend_after_s: 60, expires_in_s: 300 };
const boxes = () => screen.getAllByLabelText(/^Code digit/).map((box) => box.value);

describe("WebLogin with a code sent by SMS", () => {
  it("leaves the boxes empty, says where the SMS went and names the sender", async () => {
    vi.spyOn(api, "loginOtp").mockResolvedValue(SENT);
    show("/login");
    toCode("9123456789");
    expect(await screen.findByText("We sent a code by SMS to +91 91234 56789")).toBeTruthy();
    expect(boxes()).toEqual(["", "", "", "", "", ""]);
    expect(boxes().join("")).not.toContain("undefined");
    expect(screen.getByText("The SMS comes through a messaging provider.")).toBeTruthy();
    expect(screen.queryByText(/Code filled in/)).toBeNull();
    expect(session.login).not.toHaveBeenCalled();
    typeCode("482915");
    await waitFor(() => expect(session.login).toHaveBeenCalledWith("9123456789", "482915"));
  });

  it("one tap on Get code is one call, even in StrictMode, and a re-render asks nothing", async () => {
    const ask = vi.spyOn(api, "loginOtp").mockResolvedValue(SENT);
    show("/login", { strict: true });
    toCode();
    await screen.findByText(/We sent a code by SMS/);
    expect(ask).toHaveBeenCalledTimes(1);
    fireEvent.change(digit(1), { target: { value: "4" } });
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("opening at the code step, in StrictMode, asks nothing", async () => {
    const ask = vi.spyOn(api, "loginOtp").mockResolvedValue(SENT);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <LanguageProvider initial="en">
            <MemoryRouter
              initialEntries={[{ pathname: "/login/otp", state: { mobile: "9000000003" } }]}
            >
              <WebLogin atCode />
            </MemoryRouter>
          </LanguageProvider>
        </QueryClientProvider>
      </StrictMode>,
    );
    await screen.findByLabelText("Code digit 1");
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(ask).not.toHaveBeenCalled();
  });

  it("a double tap on Get code and a tap on Resend are one call each", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const ask = vi.spyOn(api, "loginOtp").mockResolvedValue({ ...SENT, resend_after_s: 45 });
      show("/login", { strict: true });
      type("Mobile number", "9123456789");
      const get = screen.getByRole("button", { name: "Get code" });
      fireEvent.click(get);
      fireEvent.click(get);
      await screen.findByText(/We sent a code by SMS/);
      expect(ask).toHaveBeenCalledTimes(1);
      const resend = () => screen.getByRole("button", { name: /^Resend/ });
      expect(resend().textContent).toBe("Resend in 0:45");
      for (let i = 0; i < 45; i++) await act(() => vi.advanceTimersByTimeAsync(1000));
      expect(resend().textContent).toBe("Resend code");
      fireEvent.click(resend());
      fireEvent.click(resend());
      await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(resend().textContent).toBe("Resend in 0:45"));
    } finally {
      vi.useRealTimers();
    }
  });

  it("counts down from 30 when the reply gives no wait", async () => {
    vi.spyOn(api, "loginOtp").mockResolvedValue({ sent: true });
    show("/login");
    toCode();
    await screen.findByText(/We sent a code by SMS/);
    expect(screen.getByRole("button", { name: /^Resend/ }).textContent).toBe("Resend in 0:30");
  });

  it("starts a number the SMS just proved in English", async () => {
    vi.spyOn(api, "loginOtp").mockResolvedValue(SENT);
    session.login = vi.fn().mockResolvedValue({ created: true, role: "solo" });
    show("/login", { lang: "hi" });
    type("मोबाइल नंबर", "9123456789");
    fireEvent.click(screen.getByRole("button", { name: "कोड पाएँ" }));
    await screen.findByText(/हमने/);
    fireEvent.change(screen.getAllByLabelText(/^कोड का अंक/)[0], { target: { value: "482915" } });
    expect(await screen.findByText("Signed in")).toBeTruthy();
  });

  it.each([
    ["slow_down", { retryAfter: 600 }, "Wait 10 minutes and try again."],
    ["slow_down", {}, "Wait a minute and try again."],
    ["otp_cap", {}, "Too many codes today. Try again tomorrow."],
    ["otp_failed", {}, "Could not send the SMS. Try again in a minute."],
  ])("a refused send (%s) says so in its own words", async (code, extra, words) => {
    vi.spyOn(api, "loginOtp").mockRejectedValue(Object.assign(fail(code), extra));
    show("/login");
    toCode();
    expect((await screen.findByRole("alert")).textContent).toBe(words);
    expect(screen.queryByText("Type your 6 digit code.")).toBeNull();
    expect(digit(1).getAttribute("aria-invalid")).toBeNull();
  });

  it.each([
    ["bad_login", "Wrong code. Check it and try again."],
    ["otp_expired", "This code has expired. Ask for a new one."],
    ["otp_cap", "Too many codes today. Try again tomorrow."],
    ["otp_failed", "Could not send the SMS. Try again in a minute."],
    ["slow_down", "Wait a minute and try again."],
  ])("a login refused with %s says its words", async (code, words) => {
    vi.spyOn(api, "loginOtp").mockResolvedValue(SENT);
    session.login = vi.fn().mockRejectedValue(fail(code));
    show("/login");
    toCode();
    await screen.findByText(/We sent a code by SMS/);
    typeCode("111111");
    expect((await screen.findByRole("alert")).textContent).toBe(words);
  });
});

describe("WebSignup with a code sent by SMS", () => {
  const base = { name: "Ravi", shop: "Ravi Electricals", card: "solo", code: "", mobile: "" };
  const ok = { token: "t", features: [], shop: null };
  const sendSms = async (reply = SENT) => {
    const signup = vi.spyOn(api, "signup").mockResolvedValue(reply);
    show("/signup/otp", { state: base, strict: true });
    type("Mobile number", "9123456789");
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await screen.findByLabelText("Code digit 1");
    return signup;
  };

  it("leaves the boxes empty, says the SMS went and counts down to Resend", async () => {
    const signup = await sendSms();
    expect(signup).toHaveBeenCalledTimes(1);
    expect(boxes()).toEqual(["", "", "", "", "", ""]);
    expect(screen.getByText("We sent a code by SMS to +91 91234 56789")).toBeTruthy();
    expect(screen.getByText("The SMS comes through a messaging provider.")).toBeTruthy();
    const resend = screen.getByRole("button", { name: /^Resend/ });
    expect(resend.textContent).toBe("Resend in 1:00");
    expect(resend.disabled).toBe(true);
  });

  it("Resend opens after the wait and one tap is one call", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const signup = await sendSms({ ...SENT, resend_after_s: 30 });
      for (let i = 0; i < 30; i++) await act(() => vi.advanceTimersByTimeAsync(1000));
      const resend = screen.getByRole("button", { name: "Resend code" });
      expect(resend.disabled).toBe(false);
      fireEvent.click(resend);
      await waitFor(() => expect(signup).toHaveBeenCalledTimes(2));
      await waitFor(() =>
        expect(screen.getByRole("button", { name: /^Resend/ }).textContent).toBe("Resend in 0:30"),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("a wrong code says wrong code and does not try a login", async () => {
    vi.spyOn(api, "signupVerify").mockRejectedValue(fail("bad_login"));
    const login = vi.spyOn(api, "login").mockResolvedValue(ok);
    await sendSms();
    fireEvent.change(digit(1), { target: { value: "123456" } });
    expect((await screen.findByRole("alert")).textContent).toBe("Wrong OTP. Please try again.");
    expect(login).not.toHaveBeenCalled();
    expect(session.adopt).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "Start again" })).toBeNull();
  });

  it("an expired code says so", async () => {
    vi.spyOn(api, "signupVerify").mockRejectedValue(fail("otp_expired"));
    await sendSms();
    fireEvent.change(digit(1), { target: { value: "123456" } });
    expect((await screen.findByRole("alert")).textContent).toBe(
      "This code has expired. Ask for a new one.",
    );
  });

  it("a refused resend with a wait keeps Resend closed for that wait", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const signup = await sendSms({ ...SENT, resend_after_s: 30 });
      for (let i = 0; i < 30; i++) await act(() => vi.advanceTimersByTimeAsync(1000));
      signup.mockRejectedValue(Object.assign(fail("slow_down"), { retryAfter: 120 }));
      fireEvent.click(screen.getByRole("button", { name: "Resend code" }));
      await waitFor(() =>
        expect(screen.getByRole("button", { name: /^Resend/ }).textContent).toBe("Resend in 2:00"),
      );
      expect(screen.getByRole("button", { name: /^Resend/ }).disabled).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a shown code still falls back to a login on bad_login", async () => {
    vi.spyOn(api, "signupVerify").mockRejectedValue(fail("bad_login"));
    const login = vi.spyOn(api, "login").mockResolvedValue(ok);
    vi.spyOn(api, "signup").mockResolvedValue({ otp: "482731" });
    show("/signup/otp", { state: base });
    type("Mobile number", "9123456789");
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await screen.findByLabelText("Code digit 6");
    expect(screen.getByRole("button", { name: "Resend code" }).disabled).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Create job book" }));
    await waitFor(() =>
      expect(login).toHaveBeenCalledWith({ mobile: "9123456789", otp: "482731" }),
    );
  });

  it("a refused send says why", async () => {
    vi.spyOn(api, "signup").mockRejectedValue(fail("otp_cap"));
    show("/signup/otp", { state: base });
    type("Mobile number", "9123456789");
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Too many codes today. Try again tomorrow.",
    );
  });
});
