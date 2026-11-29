// @vitest-environment jsdom
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { MEENA_TEAM_CODE } from "@/api/mock/db.js";
import { freshWorld, PEOPLE } from "@/api/mock/testkit.js";
import { LanguageProvider, useLang } from "@/i18n/index.jsx";
import { createQueryClient, SessionProvider, useSession } from "@/session/index.jsx";
import LanguagePage from "./LanguagePage.jsx";
import LoginPage from "./LoginPage.jsx";
import OtpPage from "./OtpPage.jsx";
import SignupOtpPage from "./SignupOtpPage.jsx";
import SignupPage from "./SignupPage.jsx";
import SignupTeamPage from "./SignupTeamPage.jsx";

const view = vi.hoisted(() => ({ wide: false }));
vi.mock("@/layouts/useIsWide.js", () => ({ useIsWide: () => view.wide }));

function Where() {
  const { pathname } = useLocation();
  const { lang } = useLang();
  const { status, me } = useSession();
  return (
    <output data-testid="where">{`${pathname}|${lang}|${status}|${me?.user?.role ?? ""}`}</output>
  );
}

function open(path, { lang = "hi", state } = {}) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <LanguageProvider initial={lang}>
        <SessionProvider>
          <MemoryRouter initialEntries={[{ pathname: path, state }]}>
            <Routes>
              <Route path="/language" element={<LanguagePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/login/otp" element={<OtpPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/signup/otp" element={<SignupOtpPage />} />
              <Route path="/signup/team" element={<SignupTeamPage />} />
              <Route path="/jobs" element={<div>JOBS</div>} />
            </Routes>
            <Where />
          </MemoryRouter>
        </SessionProvider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

const where = () => screen.getByTestId("where").textContent;
const has = (text) => expect(screen.getByText(text)).toBeTruthy();
const button = (name) => screen.getByRole("button", { name });
const boxes = () => [...document.querySelectorAll('input[type="password"]')];

/** Type digits one box at a time, as a person does. */
function typeOtp(digits) {
  [...digits].forEach((digit, index) => {
    fireEvent.change(boxes()[index], { target: { value: digit } });
  });
}

const [IMRAN, IMRAN_OTP] = PEOPLE.imran;

/** A refusal as the seam throws it. */
const failure = (code, status = 500, extra = {}) =>
  Object.assign(new Error(code), { code, status, retryAfter: null, ...extra });

beforeEach(() => {
  localStorage.clear();
  freshWorld();
  setMockDelay(0);
  view.wide = false;
});
afterEach(cleanup);

describe("LanguagePage", () => {
  it("shows the five languages in their own script and nothing else", () => {
    open("/language", { lang: null });
    for (const name of ["हिंदी", "English", "ಕನ್ನಡ", "বাংলা", "தமிழ்"])
      expect(button(name)).toBeTruthy();
    expect(screen.getAllByRole("button")).toHaveLength(5);
  });

  it("sets Tamil and goes to login", () => {
    open("/language", { lang: null });
    fireEvent.click(button("தமிழ்"));
    expect(where()).toBe("/login|ta|out|");
  });

  it("sets the language and goes to login", () => {
    open("/language", { lang: null });
    fireEvent.click(button("English"));
    expect(where()).toBe("/login|en|out|");
    has("KaamKosh");
  });

  it("draws the same buttons on the web", () => {
    view.wide = true;
    open("/language", { lang: null });
    fireEvent.click(button("हिंदी"));
    expect(where()).toBe("/login|hi|out|");
  });
});

describe("LoginPage", () => {
  it("has the canvas words in Hindi", () => {
    open("/login");
    has("कामकोश");
    has("बोलिए, काम लिख जाएगा");
    expect(screen.getByLabelText("मोबाइल नंबर").value).toBe("");
    expect(screen.getByLabelText("मोबाइल नंबर").placeholder).toBe("");
    expect(button("आगे").disabled).toBe(true);
    expect(screen.getByRole("link", { name: "वापस" }).getAttribute("href")).toBe("/language");
    expect(screen.getByRole("link", { name: "नया खाता" }).getAttribute("href")).toBe("/signup");
  });

  it("has the canvas words in English", () => {
    open("/login", { lang: "en" });
    has("KaamKosh");
    has("Speak, and the work is written down");
    expect(screen.getByLabelText("Mobile number")).toBeTruthy();
    expect(button("Next")).toBeTruthy();
    expect(screen.getByRole("link", { name: "New account" })).toBeTruthy();
  });

  it("opens the OTP screen once ten digits are in", () => {
    open("/login", { lang: "en" });
    const field = screen.getByLabelText("Mobile number");
    fireEvent.change(field, { target: { value: "98765" } });
    expect(button("Next").disabled).toBe(true);
    fireEvent.change(field, { target: { value: "98765 43210" } });
    expect(field.value).toBe("98765 43210");
    fireEvent.click(button("Next"));
    expect(where()).toMatch(/^\/login\/otp\|/);
    has("Sent to +91 98765 43210");
  });

  it("keeps the ten digits of a pasted number that came with +91 or a leading 0", () => {
    open("/login", { lang: "en" });
    const field = screen.getByLabelText("Mobile number");
    fireEvent.change(field, { target: { value: "+91 90000 00001" } });
    expect(field.value).toBe("90000 00001");
    fireEvent.change(field, { target: { value: "09000000001" } });
    expect(field.value).toBe("90000 00001");
    fireEvent.change(field, { target: { value: "91234 567890" } });
    expect(field.value).toBe("91234 56789");
    expect(button("Next").disabled).toBe(false);
  });

  it("keeps the pinned buttons clear of the home bar", () => {
    open("/login");
    expect(button("आगे").parentElement.className).toContain(
      "pb-[max(12px,env(safe-area-inset-bottom))]",
    );
    cleanup();
    open("/login/otp", { state: { mobile: IMRAN } });
    expect(button("शुरू करें").parentElement.className).toContain(
      "pb-[max(24px,env(safe-area-inset-bottom))]",
    );
  });

  it("has no back button on the web", () => {
    view.wide = true;
    open("/login");
    expect(screen.queryByRole("link", { name: "वापस" })).toBeNull();
    expect(button("आगे")).toBeTruthy();
  });
});

describe("OtpPage", () => {
  it("goes back to login when it has no number", () => {
    open("/login/otp");
    expect(where()).toMatch(/^\/login\|/);
  });

  it("has the canvas words in both languages", () => {
    open("/login/otp", { state: { mobile: IMRAN } });
    has("ओटीपी डालिए");
    has("+91 90000 00001 पर भेजा गया");
    expect(button("शुरू करें")).toBeTruthy();
    expect(boxes()).toHaveLength(4);
    cleanup();
    open("/login/otp", { lang: "en", state: { mobile: IMRAN } });
    has("Enter the OTP");
    has("Sent to +91 90000 00001");
    expect(button("Start")).toBeTruthy();
  });

  it("shows the wrong state, clears it on the next key, then logs in on the fourth digit", async () => {
    open("/login/otp", { state: { mobile: IMRAN } });
    typeOtp("1234");
    await waitFor(() => has("ओटीपी गलत है"));
    expect(boxes().every((box) => box.getAttribute("aria-invalid") === "true")).toBe(true);
    expect(
      boxes()
        .map((box) => box.value)
        .join(""),
    ).toBe("1234");

    // The next digit starts a new entry and clears the red state.
    fireEvent.change(boxes()[3], { target: { value: IMRAN_OTP[0] } });
    expect(screen.queryByText("ओटीपी गलत है")).toBeNull();
    expect(
      boxes()
        .map((box) => box.value)
        .join(""),
    ).toBe(IMRAN_OTP[0]);
    [...IMRAN_OTP.slice(1)].forEach((digit, index) => {
      fireEvent.change(boxes()[index + 1], { target: { value: digit } });
    });
    await waitFor(() => expect(where()).toBe("/jobs|hi|in|solo"));
  });

  it("ends at the address the login was asked from", async () => {
    open("/login", { lang: "en", state: { from: "/summary" } });
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: IMRAN } });
    fireEvent.click(button("Next"));
    typeOtp(IMRAN_OTP);
    await waitFor(() => expect(where()).toBe("/summary|en|in|solo"));
  });

  it("says to wait after too many tries, and names a lost network", async () => {
    open("/login/otp", { lang: "en", state: { mobile: IMRAN } });
    const login = vi.spyOn(api, "login");
    login.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "slow_down" }));
    typeOtp("1234");
    await waitFor(() => has("Wait a minute and try again."));
    login.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "network" }));
    fireEvent.click(button("Start"));
    await waitFor(() => has("No network."));
    // The real server says how long (up to an hour), and refuses a number that is no number.
    login.mockRejectedValueOnce(failure("slow_down", 429, { retryAfter: 3600 }));
    fireEvent.click(button("Start"));
    await waitFor(() => has("Wait 60 minutes and try again."));
    login.mockRejectedValueOnce(failure("bad_request", 400));
    fireEvent.click(button("Start"));
    await waitFor(() => has("This number will not work. Use another."));
    login.mockRestore();
  });
});

describe("sign-up", () => {
  it("has the canvas words of step 1 in both languages", () => {
    open("/signup");
    has("नया खाता");
    expect(screen.getByLabelText("नाम")).toBeTruthy();
    expect(screen.getByLabelText("मोबाइल नंबर").value).toBe("");
    has("कोई भी 10 अंक डालिए, असली नंबर नहीं");
    expect(button("आगे").disabled).toBe(true);
    cleanup();
    open("/signup", { lang: "en" });
    has("New account");
    expect(screen.getByLabelText("Name")).toBeTruthy();
    has("Use any 10 digits, not a real number");
  });

  it("refuses a number that is taken", async () => {
    open("/signup", { lang: "en" });
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Javed" } });
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: IMRAN } });
    fireEvent.click(button("Next"));
    await waitFor(() => has("This number already has an account. Log in."));
    expect(screen.getByRole("link", { name: "Log in" })).toBeTruthy();
    expect(where()).toMatch(/^\/signup\|/);
  });

  it("walks name, test OTP and alone into the app", async () => {
    open("/signup", { lang: "en" });
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Javed" } });
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "9876543210" } });
    fireEvent.click(button("Next"));
    await waitFor(() => has("Enter the OTP"));
    const shown = screen.getByText(/^\d{4}$/).textContent;
    expect(screen.getByText(/Test OTP:/)).toBeTruthy();

    // A wrong OTP whose last box differs from the first right digit, so typing that digit over
    // it is a change whatever the OTP is.
    typeOtp(`${shown[0] === "9" ? "8" : "9"}00${shown[0] === "4" ? "5" : "4"}`);
    has("Wrong OTP");
    fireEvent.change(boxes()[3], { target: { value: shown[0] } });
    expect(screen.queryByText("Wrong OTP")).toBeNull();
    [...shown.slice(1)].forEach((digit, index) => {
      fireEvent.change(boxes()[index + 1], { target: { value: digit } });
    });

    expect(where()).toMatch(/^\/signup\/team\|/);
    expect(button("I work alone").getAttribute("aria-pressed")).toBe("true");
    expect(button("I have a team").getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByLabelText("Team code")).toBeNull();

    // The trade is the person's to pick: nothing is chosen for them, and Next waits for it.
    const trades = ["Vehicle technician", "Electrician", "Other work"];
    expect(screen.getByRole("group", { name: "What work do you do?" })).toBeTruthy();
    for (const name of trades) expect(button(name).getAttribute("aria-pressed")).toBe("false");
    expect(button("Next").disabled).toBe(true);
    const verify = vi.spyOn(api, "signupVerify");
    fireEvent.click(button("Electrician"));
    expect(button("Electrician").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button("Next"));
    await waitFor(() => expect(where()).toBe("/jobs|en|in|solo"));
    expect(verify).toHaveBeenCalledWith({
      mobile: "9876543210",
      otp: shown,
      kind: "solo",
      team_code: undefined,
      trade: "electrician",
    });
    verify.mockRestore();
  });

  it("step 2 shows the test OTP in Hindi and needs the earlier steps", () => {
    open("/signup/otp", { state: { name: "जावेद", mobile: "9876543210", otp: "4821" } });
    has("ओटीपी डालिए");
    expect(screen.getByText(/नकली ओटीपी:/)).toBeTruthy();
    has("4821");
    expect(button("शुरू करें")).toBeTruthy();
    cleanup();
    open("/signup/otp");
    expect(where()).toMatch(/^\/signup\|/);
  });

  it("step 2 with no test OTP from the server shows no amber box and passes the typed code on", async () => {
    open("/signup/otp", { lang: "en", state: { name: "Javed", mobile: "9876543210" } });
    has("Enter the OTP");
    expect(screen.queryByText(/test OTP/i)).toBeNull();
    for (const [index, digit] of ["1", "2", "3", "4"].entries())
      fireEvent.change(boxes()[index], { target: { value: digit } });
    await waitFor(() => expect(where()).toMatch(/^\/signup\/team\|/));
  });

  it("step 3 marks a wrong team code, then joins the team with the right one", async () => {
    const { otp } = await api.signup({ mobile: "9876500000", name: "जावेद" });
    open("/signup/team", { state: { name: "जावेद", mobile: "9876500000", otp } });
    expect(button("अकेले")).toBeTruthy();
    fireEvent.click(button("टीम के साथ"));
    const field = screen.getByLabelText("टीम कोड");
    fireEvent.change(field, { target: { value: "nope99" } });
    expect(field.value).toBe("NOPE99");
    fireEvent.click(button("आगे"));
    await waitFor(() => has("यह टीम कोड नहीं मिला, दोबारा देखिए।"));
    expect(field.getAttribute("aria-invalid")).toBe("true");

    const verify = vi.spyOn(api, "signupVerify");
    fireEvent.change(field, { target: { value: MEENA_TEAM_CODE } });
    expect(screen.queryByText("यह टीम कोड नहीं मिला, दोबारा देखिए।")).toBeNull();
    // Joining a team: the shop has its trade already, so none is asked or sent.
    expect(screen.queryByText("आप क्या काम करते हैं?")).toBeNull();
    fireEvent.click(button("आगे"));
    await waitFor(() => expect(where()).toBe("/jobs|hi|in|technician"));
    expect(verify.mock.calls[0][0]).toMatchObject({
      kind: "team",
      team_code: MEENA_TEAM_CODE,
      trade: undefined,
    });
    verify.mockRestore();
  });

  it("step 3 asks a new team for its trade and sends it without a code", async () => {
    open("/signup/team", { state: { name: "जावेद", mobile: "9876500000", otp: "4821" } });
    fireEvent.click(button("टीम के साथ"));
    expect(screen.getByLabelText("टीम कोड").value).toBe("");
    for (const name of ["गाड़ी मैकेनिक", "इलेक्ट्रीशियन", "दूसरा काम"]) {
      expect(button(name).getAttribute("aria-pressed")).toBe("false");
    }
    expect(button("आगे").disabled).toBe(true);
    const verify = vi.spyOn(api, "signupVerify").mockRejectedValue(failure("server_error"));
    fireEvent.click(button("गाड़ी मैकेनिक"));
    fireEvent.click(button("आगे"));
    await waitFor(() => has("फिर कोशिश कीजिए।"));
    expect(verify).toHaveBeenCalledWith({
      mobile: "9876500000",
      otp: "4821",
      kind: "team",
      team_code: undefined,
      trade: "vehicle",
    });
    verify.mockRestore();
  });

  it("step 3 names the server's refusals: the code, a taken number, too many tries", async () => {
    open("/signup/team", {
      lang: "en",
      state: { name: "Javed", mobile: "9876500000", otp: "4821" },
    });
    const verify = vi.spyOn(api, "signupVerify");
    fireEvent.click(button("I have a team"));
    fireEvent.change(screen.getByLabelText("Team code"), { target: { value: "ZZZZ99" } });

    verify.mockRejectedValueOnce(failure("bad_team_code", 404));
    fireEvent.click(button("Next"));
    await waitFor(() => has("No team has this code. Check it again."));
    expect(screen.getByLabelText("Team code").getAttribute("aria-invalid")).toBe("true");

    verify.mockRejectedValueOnce(failure("slow_down", 429, { retryAfter: 1800 }));
    fireEvent.click(button("Next"));
    await waitFor(() => has("Wait 30 minutes and try again."));

    verify.mockRejectedValueOnce(failure("mobile_taken", 409));
    fireEvent.click(button("Next"));
    await waitFor(() => has("This number already has an account. Log in."));
    fireEvent.click(screen.getByRole("link", { name: "Log in" }));
    expect(where()).toMatch(/^\/login\|/);
    expect(screen.getByLabelText("Mobile number").value).toBe("98765 00000");
    verify.mockRestore();
  });

  it.each([
    ["hi", "यह OTP पुराना हो गया। दोबारा शुरू कीजिए।", "दोबारा शुरू करें", "आगे", "नाम", "मोबाइल नंबर"],
    ["en", "This OTP has expired. Start again.", "Start again", "Next", "Name", "Mobile number"],
  ])(
    "%s: step 3 says an old OTP has expired and starts again with the name and number",
    async (lang, line, again, next, nameLabel, mobileLabel) => {
      open("/signup/team", { lang, state: { name: "Javed", mobile: "9876500000", otp: "4821" } });
      const verify = vi.spyOn(api, "signupVerify").mockRejectedValue(failure("bad_login", 401));
      const login = vi.spyOn(api, "login").mockRejectedValue(failure("bad_login", 401));
      // Alone is chosen; the first trade (the second unpressed choice) makes Next ready.
      fireEvent.click(screen.getAllByRole("button", { pressed: false })[1]);
      fireEvent.click(button(next));
      await waitFor(() => has(line));
      // The digits were checked on the step before: this is never "Wrong OTP".
      expect(screen.queryByText(/Wrong OTP|ओटीपी गलत है/)).toBeNull();
      expect(login).toHaveBeenCalledWith({ mobile: "9876500000", otp: "4821" });
      expect(where()).toMatch(/^\/signup\/team\|..\|out\|/);
      fireEvent.click(screen.getByRole("link", { name: again }));
      expect(where()).toMatch(/^\/signup\|/);
      expect(screen.getByLabelText(nameLabel).value).toBe("Javed");
      expect(screen.getByLabelText(mobileLabel).value).toBe("98765 00000");
      verify.mockRestore();
      login.mockRestore();
    },
  );

  it("step 3 opens the account an earlier try already made, when its answer was lost", async () => {
    // The first Next did go through on the server; the app never saw the answer and tries again.
    const { otp } = await api.signup({ mobile: "9876500000", name: "Javed" });
    await api.signupVerify({ mobile: "9876500000", otp, kind: "solo", trade: "electrician" });
    open("/signup/team", { lang: "en", state: { name: "Javed", mobile: "9876500000", otp } });
    const verify = vi.spyOn(api, "signupVerify").mockRejectedValue(failure("bad_login", 401));
    fireEvent.click(button("Electrician"));
    fireEvent.click(button("Next"));
    await waitFor(() => expect(where()).toBe("/jobs|en|in|solo"));
    expect(JSON.parse(localStorage.getItem("kk.token"))).toEqual(expect.any(String));
    expect(screen.queryByText("This OTP has expired. Start again.")).toBeNull();
    verify.mockRestore();
  });

  it("step 3 names a lost network when the login after an old OTP cannot be made", async () => {
    open("/signup/team", {
      lang: "en",
      state: { name: "Javed", mobile: "9876500000", otp: "4821" },
    });
    const verify = vi.spyOn(api, "signupVerify").mockRejectedValue(failure("bad_login", 401));
    const login = vi.spyOn(api, "login").mockRejectedValueOnce(failure("network", 0));
    fireEvent.click(button("Electrician"));
    fireEvent.click(button("Next"));
    await waitFor(() => has("No network."));
    expect(screen.queryByText("This OTP has expired. Start again.")).toBeNull();
    // Next is there to try again.
    expect(button("Next").disabled).toBe(false);
    verify.mockRestore();
    login.mockRestore();
  });

  it.each([
    [" ab-12 cd ", "AB12CD"],
    ["a b-c", "ABC"],
  ])("step 3 sends the team code %j as the server reads it", async (typed, sent) => {
    open("/signup/team", { state: { name: "जावेद", mobile: "9876500000", otp: "4821" } });
    const verify = vi.spyOn(api, "signupVerify").mockRejectedValue(failure("bad_team_code", 404));
    fireEvent.click(button("टीम के साथ"));
    fireEvent.change(screen.getByLabelText("टीम कोड"), { target: { value: typed } });
    // A code is there: joining a team, so no trade is asked.
    expect(screen.queryByText("आप क्या काम करते हैं?")).toBeNull();
    fireEvent.click(button("आगे"));
    await waitFor(() => expect(verify).toHaveBeenCalledTimes(1));
    expect(verify.mock.calls[0][0]).toMatchObject({ kind: "team", team_code: sent });
    expect(verify.mock.calls[0][0].trade).toBeUndefined();
    verify.mockRestore();
  });

  it.each(["   ", " - ", "--"])(
    "step 3 reads a team code of %j as no code: a new team, with its trade",
    async (typed) => {
      open("/signup/team", { state: { name: "जावेद", mobile: "9876500000", otp: "4821" } });
      const verify = vi.spyOn(api, "signupVerify").mockRejectedValue(failure("server_error"));
      fireEvent.click(button("टीम के साथ"));
      fireEvent.change(screen.getByLabelText("टीम कोड"), { target: { value: typed } });
      has("आप क्या काम करते हैं?");
      expect(button("आगे").disabled).toBe(true);
      fireEvent.click(button("गाड़ी मैकेनिक"));
      fireEvent.click(button("आगे"));
      await waitFor(() => expect(verify).toHaveBeenCalledTimes(1));
      expect(verify).toHaveBeenCalledWith({
        mobile: "9876500000",
        otp: "4821",
        kind: "team",
        team_code: undefined,
        trade: "vehicle",
      });
      verify.mockRestore();
    },
  );

  it("step 1 sends a taken number to the login, and keeps a name to 40 letters", async () => {
    open("/signup");
    expect(screen.getByLabelText("नाम").maxLength).toBe(40);
    const signup = vi.spyOn(api, "signup").mockRejectedValueOnce(failure("mobile_taken", 409));
    fireEvent.change(screen.getByLabelText("नाम"), { target: { value: "जावेद" } });
    fireEvent.change(screen.getByLabelText("मोबाइल नंबर"), { target: { value: IMRAN } });
    fireEvent.click(button("आगे"));
    await waitFor(() => has("इस नंबर का खाता पहले से है, लॉग इन कीजिए।"));
    // Changing the number clears the line.
    signup.mockRejectedValueOnce(failure("slow_down", 429, { retryAfter: 60 }));
    fireEvent.change(screen.getByLabelText("मोबाइल नंबर"), { target: { value: "9876512345" } });
    expect(screen.queryByText("इस नंबर का खाता पहले से है, लॉग इन कीजिए।")).toBeNull();
    fireEvent.click(button("आगे"));
    await waitFor(() => has("एक मिनट रुककर फिर कोशिश कीजिए।"));
    signup.mockRejectedValueOnce(failure("mobile_taken", 409));
    fireEvent.change(screen.getByLabelText("मोबाइल नंबर"), { target: { value: IMRAN } });
    fireEvent.click(button("आगे"));
    fireEvent.click(await screen.findByRole("link", { name: "लॉग इन" }));
    expect(where()).toMatch(/^\/login\|/);
    expect(screen.getByLabelText("मोबाइल नंबर").value).toBe("90000 00001");
    signup.mockRestore();
  });

  it("step 3 has the canvas words in English", () => {
    view.wide = true;
    open("/signup/team", {
      lang: "en",
      state: { name: "Javed", mobile: "9876500000", otp: "4821" },
    });
    fireEvent.click(button("I have a team"));
    expect(screen.getByLabelText("Team code")).toBeTruthy();
    expect(button("Next")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Back" })).toBeNull();
  });
});
