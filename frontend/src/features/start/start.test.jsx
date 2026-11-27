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

beforeEach(() => {
  localStorage.clear();
  freshWorld();
  setMockDelay(0);
  view.wide = false;
});
afterEach(cleanup);

describe("LanguagePage", () => {
  it("shows both languages in their own script and nothing else", () => {
    open("/language", { lang: null });
    expect(button("हिंदी")).toBeTruthy();
    expect(button("English")).toBeTruthy();
    expect(screen.getAllByRole("button")).toHaveLength(2);
  });

  it("sets the language and goes to login", () => {
    open("/language", { lang: null });
    fireEvent.click(button("English"));
    expect(where()).toBe("/login|en|out|");
    has("KaamKosh");
  });

  it("draws the same two buttons on the web", () => {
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
    await waitFor(() => has("This number will not work. Use another."));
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

    typeOtp(shown === "1234" ? "4321" : "1234");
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
    fireEvent.click(button("Next"));
    await waitFor(() => expect(where()).toBe("/jobs|en|in|solo"));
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

  it("step 3 marks a wrong team code, then joins the team with the right one", async () => {
    const { otp } = await api.signup({ mobile: "9876500000", name: "जावेद" });
    open("/signup/team", { state: { name: "जावेद", mobile: "9876500000", otp } });
    expect(button("अकेले")).toBeTruthy();
    fireEvent.click(button("टीम के साथ"));
    const field = screen.getByLabelText("टीम कोड");
    fireEvent.change(field, { target: { value: "nope99" } });
    expect(field.value).toBe("NOPE99");
    fireEvent.click(button("आगे"));
    await waitFor(() => has("टीम कोड गलत है"));

    fireEvent.change(field, { target: { value: MEENA_TEAM_CODE } });
    expect(screen.queryByText("टीम कोड गलत है")).toBeNull();
    fireEvent.click(button("आगे"));
    await waitFor(() => expect(where()).toBe("/jobs|hi|in|technician"));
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
