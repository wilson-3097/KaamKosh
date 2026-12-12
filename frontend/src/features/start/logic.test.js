import { describe, expect, it, vi } from "vitest";
import { afterLogin, errorKey, errorWords, normaliseTeamCode, verifySignup } from "./logic.js";

const failure = (code, extra) => Object.assign(new Error(code), { code }, extra);

describe("afterLogin", () => {
  it.each([
    [{ from: "/jobs/7" }, undefined, "/jobs"],
    [{ from: "/jobs/7" }, "/home", "/home"],
    [{ from: "/customers/3" }, "/home", "/home"],
    [{ from: "/hisaab?month=2026-10" }, undefined, "/jobs"],
    [{ from: "//evil.example" }, "/home", "/home"],
    [undefined, undefined, "/jobs"],
    [undefined, "/home", "/home"],
  ])("%j with fallback %s always gives %s, never the last page", (state, fallback, expected) => {
    expect(afterLogin(state, fallback)).toBe(expected);
  });
});

describe("errorKey", () => {
  it.each([
    ["bad_login", "start.wrongOtp"],
    ["slow_down", "start.slowDown"],
    ["otp_expired", "start.codeExpired"],
    ["otp_cap", "start.otpCap"],
    ["otp_failed", "start.smsFailed"],
    ["mobile_taken", "start.taken"],
    ["bad_team_code", "start.wrongTeamCode"],
    ["bad_request", "start.badNumber"],
    ["network", "reply.network"],
    ["server_error", "start.tryAgain"],
    [undefined, "start.tryAgain"],
  ])("%s gives %s", (code, expected) => {
    expect(errorKey(code ? failure(code) : undefined)).toBe(expected);
  });
});

describe("errorWords", () => {
  it("names the minutes of a long wait", () => {
    expect(errorWords(failure("slow_down", { retryAfter: 120 }))).toEqual({
      key: "start.slowDownMinutes",
      vars: { n: 2 },
    });
    expect(errorWords(failure("slow_down", { retryAfter: 61 }))).toEqual({
      key: "start.slowDownMinutes",
      vars: { n: 2 },
    });
  });

  it("keeps a short wait as a minute", () => {
    expect(errorWords(failure("slow_down", { retryAfter: 30 }))).toEqual({ key: "start.slowDown" });
  });

  it("passes other errors through", () => {
    expect(errorWords(failure("bad_login"))).toEqual({ key: "start.wrongOtp" });
  });
});

describe("normaliseTeamCode", () => {
  it.each([
    ["ab-12 cd", "AB12CD"],
    ["  ", ""],
    [null, ""],
    ["MSC-482", "MSC482"],
  ])("%j gives %j", (raw, expected) => {
    expect(normaliseTeamCode(raw)).toBe(expected);
  });
});

describe("verifySignup", () => {
  const form = { mobile: "9000000001", otp: "111111", kind: "solo" };
  const apiWith = (verify, login) => ({ signupVerify: vi.fn(verify), login: vi.fn(login) });

  it("opens the account in one call", async () => {
    const api = apiWith(async () => ({ token: "t" }));
    expect(await verifySignup(api, form)).toEqual({ ok: true, response: { token: "t" } });
    expect(api.signupVerify).toHaveBeenCalledWith(form);
    expect(api.login).not.toHaveBeenCalled();
  });

  it("reports a refusal other than bad_login without trying the login", async () => {
    const api = apiWith(async () => {
      throw failure("bad_team_code");
    });
    expect(await verifySignup(api, form)).toEqual({
      ok: false,
      words: { key: "start.wrongTeamCode" },
    });
    expect(api.login).not.toHaveBeenCalled();
  });

  it("a hidden code: bad_login is a wrong code and no login is tried", async () => {
    const api = apiWith(
      async () => {
        throw failure("bad_login");
      },
      async () => ({ token: "from-login" }),
    );
    expect(await verifySignup(api, form, { shown: false })).toEqual({
      ok: false,
      words: { key: "start.wrongOtp" },
    });
    expect(api.login).not.toHaveBeenCalled();
  });

  it.each([
    ["otp_expired", "start.codeExpired"],
    ["otp_cap", "start.otpCap"],
    ["otp_failed", "start.smsFailed"],
  ])("says %s with its own words, whether the code was shown or not", async (code, key) => {
    for (const shown of [true, false]) {
      const api = apiWith(async () => {
        throw failure(code);
      });
      expect(await verifySignup(api, form, { shown })).toEqual({ ok: false, words: { key } });
      expect(api.login).not.toHaveBeenCalled();
    }
  });

  it("a shown code: an SMS service failure of the fallback login is shown as itself", async () => {
    const api = apiWith(
      async () => {
        throw failure("bad_login");
      },
      async () => {
        throw failure("otp_failed");
      },
    );
    expect(await verifySignup(api, form)).toEqual({ ok: false, words: { key: "start.smsFailed" } });
  });

  it("falls back to a login when the account was already opened", async () => {
    const api = apiWith(
      async () => {
        throw failure("bad_login");
      },
      async () => ({ token: "from-login" }),
    );
    expect(await verifySignup(api, form)).toEqual({ ok: true, response: { token: "from-login" } });
    expect(api.login).toHaveBeenCalledWith({ mobile: "9000000001", otp: "111111" });
  });

  it("shows a passing failure of that login as itself", async () => {
    const gone = () => {
      throw failure("bad_login");
    };
    const network = apiWith(gone, async () => {
      throw failure("network");
    });
    expect(await verifySignup(network, form)).toEqual({
      ok: false,
      words: { key: "reply.network" },
    });
    const slow = apiWith(gone, async () => {
      throw failure("slow_down", { retryAfter: 300 });
    });
    expect(await verifySignup(slow, form)).toEqual({
      ok: false,
      words: { key: "start.slowDownMinutes", vars: { n: 5 } },
    });
  });

  it("says the OTP expired when the login refuses it too", async () => {
    const refuse = async () => {
      throw failure("bad_login");
    };
    expect(await verifySignup(apiWith(refuse, refuse), form)).toEqual({
      ok: false,
      words: { key: "start.otpExpired" },
    });
  });
});
