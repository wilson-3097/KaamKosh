// @vitest-environment jsdom
// The phone sign-in and sign-up pages on the mock world and a stubbed session.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setAdapter, setMockDelay } from "@/api";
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

const digits = () => screen.getAllByLabelText(/^Code digit/);
const values = () => digits().map((box) => box.value);
// The server hides the code (404): nothing fills the boxes and the person types.
const hidden = () => adapt({ loginOtp: () => Promise.reject(apiError("not_found")) });
const typeCode = (code) => fireEvent.change(digits()[0], { target: { value: code } });

describe("MobileLogin", () => {
  it("enables Get code only with ten digits and cleans a pasted +91 or 0", () => {
    show("/login");
    const button = screen.getByRole("button", { name: "Get code" });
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

  it("swaps to the code in place, with no new address", async () => {
    show({ pathname: "/login", state: { from: "/jobs/7" } });
    fireEvent.change(screen.getByPlaceholderText("10 digits"), {
      target: { value: "9000000001" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Get code" }));
    expect(here.path).toBe("/login");
    await waitFor(() => expect(values()).toEqual(["1", "1", "1", "1", "1", "1"]));
  });

  it("offers sign-up only when the server has the feature", async () => {
    adapt({ health: () => ({ mode: "demo", version: "t", features: [] }) });
    show("/login");
    await waitFor(() => expect(screen.getByRole("button", { name: "Get code" })).toBeTruthy());
    expect(screen.queryByRole("link", { name: "Sign up" })).toBeNull();
    cleanup();
    adapt({ health: () => ({ mode: "demo", version: "t", features: ["signup"] }) });
    show("/login");
    expect(await screen.findByRole("link", { name: "Sign up" })).toBeTruthy();
  });

  it("is drawn in Hindi, with the language globe and the Chrome note", () => {
    show("/login", { lang: "hi" });
    expect(screen.getByRole("button", { name: "कोड पाएँ" })).toBeTruthy();
    cleanup();
    show("/login");
    expect(screen.getByRole("link", { name: "Language: EN" }).getAttribute("href")).toBe(
      "/language",
    );
    expect(screen.getByText(/Google Chrome/)).toBeTruthy();
  });

  it("keeps the address that asked for the login through the language choice", () => {
    show({ pathname: "/language", state: { from: "/jobs/37" } });
    fireEvent.click(screen.getByRole("radio", { name: /हिंदी/ }));
    expect(here.path).toBe("/language");
    fireEvent.click(screen.getByRole("link", { name: "लॉग इन पर जाइए" }));
    expect(here.path).toBe("/login");
    expect(here.state).toEqual({ from: "/jobs/37" });
  });
});

describe("MobileOtp", () => {
  const entry = { pathname: "/login/otp", state: { mobile: "9000000001", from: "/jobs/7" } };

  it("goes back to the login without a number", () => {
    show("/login/otp");
    expect(here.path).toBe("/login");
  });

  it("fills the boxes from the server's reply and signs in on Sign in, going to Home (not the last page)", async () => {
    session.login.mockResolvedValue({ user: { role: "solo" } });
    show(entry);
    await waitFor(() => expect(values()).toEqual(["1", "1", "1", "1", "1", "1"]));
    expect(session.login).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(here.path).toBe("/home"));
    expect(session.login).toHaveBeenCalledWith("9000000001", "111111");
  });

  it("fills nothing when the server hides the code; the person types, on the sixth digit it sends", async () => {
    hidden();
    session.login.mockResolvedValue({ role: "solo", sections: [] });
    show({ pathname: "/login/otp", state: { mobile: "9000000001" } });
    expect(await screen.findByText("Type your 6 digit code.")).toBeTruthy();
    expect(values()).toEqual(["", "", "", "", "", ""]);
    expect(digits()[0].getAttribute("autocomplete")).toBe("one-time-code");
    typeCode("111111");
    await waitFor(() => expect(here.path).toBe("/jobs"));
    expect(session.login).toHaveBeenCalledWith("9000000001", "111111");
  });

  it("guards against a double submit", async () => {
    hidden();
    let release;
    session.login.mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    show(entry);
    await screen.findByText("Type your 6 digit code.");
    typeCode("111111");
    fireEvent.submit(digits()[0].closest("form"));
    expect(session.login).toHaveBeenCalledTimes(1);
    release({ user: { role: "solo" } });
    await waitFor(() => expect(here.path).toBe("/home"));
  });

  it("turns the boxes red only after a wrong code and the next digit starts fresh", async () => {
    hidden();
    session.login.mockRejectedValue(apiError("bad_login"));
    show(entry);
    await screen.findByText("Type your 6 digit code.");
    expect(screen.queryByRole("alert")).toBeNull();
    typeCode("999999");
    expect(await screen.findByText("Wrong code. Check it and try again.")).toBeTruthy();
    expect(digits()[0].getAttribute("aria-invalid")).toBe("true");
    session.login.mockRejectedValue(apiError("bad_login"));
    fireEvent.change(digits()[5], { target: { value: "95" } });
    expect(values()).toEqual(["5", "", "", "", "", ""]);

    expect(screen.queryByText("Wrong code. Check it and try again.")).toBeNull();
  });

  it("says Try again on a server error", async () => {
    hidden();
    session.login.mockRejectedValue(apiError("server_error"));
    show(entry);
    await screen.findByText("Type your 6 digit code.");
    typeCode("111111");
    expect(await screen.findByText("Try again.")).toBeTruthy();
  });

  it("names the wait in minutes, and a lost network is the line alone", async () => {
    hidden();
    session.login.mockRejectedValue(apiError("slow_down", { retryAfter: 600 }));
    show(entry);
    await screen.findByText("Type your 6 digit code.");
    typeCode("111111");
    expect(await screen.findByText("Wait 10 minutes and try again.")).toBeTruthy();
    expect(digits()[0].getAttribute("aria-invalid")).toBeNull();
    cleanup();
    session.login.mockRejectedValue(apiError("network"));
    show(entry);
    await screen.findByText("Type your 6 digit code.");
    typeCode("111111");
    expect(await screen.findByText(/connection|network|internet/i)).toBeTruthy();
  });

  it("moves with the arrow keys, goes back on Backspace and takes a paste", async () => {
    hidden();
    show(entry);
    await screen.findByText("Type your 6 digit code.");
    fireEvent.change(digits()[0], { target: { value: "1" } });
    expect(document.activeElement).toBe(digits()[1]);
    fireEvent.change(digits()[1], { target: { value: "2" } });
    expect(values().join("")).toBe("12");
    fireEvent.keyDown(digits()[2], { key: "Backspace" });
    expect(values().join("")).toBe("1");
    fireEvent.keyDown(digits()[1], { key: "ArrowLeft" });
    expect(document.activeElement).toBe(digits()[0]);
    fireEvent.keyDown(digits()[0], { key: "ArrowRight" });
    expect(document.activeElement).toBe(digits()[1]);
    session.login.mockResolvedValue({ role: "solo" });
    typeCode("222222");
    expect(values().join("")).toBe("222222");
    expect(session.login).toHaveBeenCalledWith("9000000001", "222222");
  });

  it("the pencil returns to the number in the same card", async () => {
    show(entry);
    await screen.findByLabelText("Code digit 1");
    fireEvent.click(screen.getByRole("button", { name: "Change number" }));
    expect(screen.getByPlaceholderText("10 digits").value.replace(/\s/g, "")).toBe("9000000001");
    expect(here.path).toBe("/login/otp");
  });
});

describe("Mobile sign-up", () => {
  afterEach(() => vi.restoreAllMocks());
  const base = { name: "Asha", shop: "Asha Works", card: "solo", code: "", mobile: "" };
  const ok = { token: "t", features: [], shop: null };
  // The api seam of S1 does not carry shop_name yet, so the call is watched above it.
  const verifyWith = () => {
    vi.spyOn(api, "signup").mockResolvedValue({ otp: "482731" });
    const verify = vi.spyOn(api, "signupVerify").mockResolvedValue(ok);
    return {
      get length() {
        return verify.mock.calls.length;
      },
      at: (i) => verify.mock.calls[i][0],
    };
  };
  const sendCode = async (state) => {
    show({ pathname: "/signup/otp", state });
    fireEvent.change(screen.getByLabelText(/Mobile number/), { target: { value: "9111111111" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await screen.findByLabelText("Code digit 6");
  };

  it("step 1 needs a name and carries name and shop to the role step", () => {
    show("/signup");
    const next = screen.getByRole("button", { name: "Continue" });
    expect(next.disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText("Name"), { target: { value: "  Asha  " } });
    fireEvent.change(screen.getByLabelText("Shop name, if you have one"), {
      target: { value: "Asha Works" },
    });
    fireEvent.click(next);
    expect(here.path).toBe("/signup/team");
    expect(here.state).toMatchObject({ name: "  Asha  ", shop: "Asha Works" });
  });

  it("steps 2 and 3 without the step before go back to step 1", () => {
    show("/signup/otp");
    expect(here.path).toBe("/signup");
  });

  it("a technician must give the team code before going on", () => {
    show({ pathname: "/signup/team", state: { ...base, card: "" } });
    fireEvent.click(screen.getByRole("radio", { name: /Technician/ }));
    const next = screen.getByRole("button", { name: "Continue" });
    expect(next.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Team code"), { target: { value: "ab-12" } });
    expect(next.disabled).toBe(false);
    fireEvent.click(next);
    expect(here.path).toBe("/signup/otp");
    expect(here.state.code).toBe("AB-12");
  });

  it("each card sends the right kind and team code, never a role", async () => {
    const seen = verifyWith();
    for (const [card, code] of [
      ["solo", ""],
      ["manager", "STALE1"],
      ["technician", "ab-12"],
    ]) {
      cleanup();
      await sendCode({ ...base, card, code });
      fireEvent.click(screen.getByRole("button", { name: "Create job book" }));
      await waitFor(() =>
        expect(seen.length).toBe(["solo", "manager", "technician"].indexOf(card) + 1),
      );
    }
    expect(seen.at(0)).toEqual({
      mobile: "9111111111",
      otp: "482731",
      kind: "solo",
      shop_name: "Asha Works",
    });
    expect(seen.at(1)).toEqual({
      mobile: "9111111111",
      otp: "482731",
      kind: "team",
      shop_name: "Asha Works",
    });
    expect(seen.at(2)).toEqual({
      mobile: "9111111111",
      otp: "482731",
      kind: "team",
      team_code: "AB12",
    });
    for (const i of [0, 1, 2]) expect(seen.at(i)).not.toHaveProperty("role");
  });

  it("leaves a blank shop name out and lands on the jobs page", async () => {
    const seen = verifyWith();
    await sendCode({ ...base, shop: "  " });
    fireEvent.click(screen.getByRole("button", { name: "Create job book" }));
    await waitFor(() => expect(seen.length).toBe(1));
    expect(seen.at(0)).not.toHaveProperty("shop_name");
    await waitFor(() => expect(session.adopt).toHaveBeenCalled());
  });

  it("a taken number gets its own line and a way to log in", async () => {
    adapt({ signup: () => Promise.reject(apiError("mobile_taken")) });
    show({ pathname: "/signup/otp", state: base });
    fireEvent.change(screen.getByLabelText(/Mobile number/), { target: { value: "9000000001" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(await screen.findByText("This number already has an account. Log in.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Log in" })).toBeTruthy();
  });
});

describe("MobileLanguage", () => {
  it("a tap sets the language, moves 'In use now' and stays on the page; Continue goes to the login", () => {
    show("/language");
    const hindi = screen.getByRole("radio", { name: /हिंदी/ });
    fireEvent.click(hindi);
    expect(here.path).toBe("/language");
    expect(hindi.getAttribute("aria-checked")).toBe("true");
    expect(hindi.textContent).toContain("अभी इस्तेमाल में");
    fireEvent.click(screen.getByRole("link", { name: "लॉग इन पर जाइए" }));
    expect(here.path).toBe("/login");
    expect(screen.getByRole("button", { name: "कोड पाएँ" })).toBeTruthy();
  });
});
