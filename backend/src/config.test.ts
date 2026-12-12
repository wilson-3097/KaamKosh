import assert from "node:assert/strict";
import { test } from "node:test";
import {
  JUDGE_KITS,
  OTP_CODE_DIGITS,
  OTP_MAX_TRIES,
  OTP_RESEND_S,
  OTP_TTL_S,
  otpConfigProblem,
  otpLimits,
  otpMode,
  showOtp,
  TEAM_LOGINS,
} from "./config.ts";

test("the seeded logins are 17 distinct ten-digit numbers", () => {
  assert.equal(TEAM_LOGINS.length, 5);
  assert.equal(JUDGE_KITS.length, 4);
  const phones = [
    ...TEAM_LOGINS.map((l) => l.phone),
    ...JUDGE_KITS.flatMap((k) => [k.imran.phone, k.raju.phone, k.meena.phone]),
  ];
  assert.equal(phones.length, 17);
  assert.equal(new Set(phones).size, 17);
  for (const p of phones) assert.match(p, /^\d{10}$/);
});

test("the judge kits match design section 9", () => {
  const k1 = JUDGE_KITS[0];
  const k4 = JUDGE_KITS[3];
  assert.deepEqual([k1?.imran.phone, k1?.imran.otp], ["9000010001", "710001"]);
  assert.deepEqual([k1?.raju.phone, k1?.raju.otp], ["9000020001", "720001"]);
  assert.deepEqual([k4?.meena.phone, k4?.meena.otp], ["9000030004", "730004"]);
});

test("otpMode is demo unless messagecentral is named", () => {
  assert.equal(otpMode({}), "demo");
  assert.equal(otpMode({ OTP_PROVIDER: "demo" }), "demo");
  assert.equal(otpMode({ OTP_PROVIDER: " MessageCentral " }), "messagecentral");
  assert.equal(otpMode({ OTP_PROVIDER: "nonsense" }), "demo");
  assert.equal(otpMode({ OTP_PROVIDER: " Twilio " }), "twilio");
  assert.equal(showOtp({ OTP_PROVIDER: "twilio", SHOW_OTP: "true" }), false);
});

test("a real provider hides the code even with SHOW_OTP=true; the demo is as before", () => {
  assert.equal(showOtp({ OTP_PROVIDER: "messagecentral", SHOW_OTP: "true" }), false);
  assert.equal(showOtp({ OTP_PROVIDER: "messagecentral" }), false);
  assert.equal(showOtp({ SHOW_OTP: "true" }), true);
  assert.equal(showOtp({ OTP_PROVIDER: "demo", SHOW_OTP: "true" }), true);
  assert.equal(showOtp({ NODE_ENV: "production" }), false);
  assert.equal(showOtp({}), true);
});

test("otpLimits has defaults, takes good values and ignores bad ones", () => {
  assert.deepEqual(otpLimits({}), {
    dailyCap: 100,
    perPhone10Min: 3,
    perPhoneDay: 10,
    perIpHour: 40,
  });
  assert.deepEqual(
    otpLimits({
      OTP_DAILY_CAP: "7",
      OTP_PER_PHONE_10MIN: "2",
      OTP_PER_PHONE_DAY: "4",
      OTP_PER_IP_HOUR: "9",
    }),
    { dailyCap: 7, perPhone10Min: 2, perPhoneDay: 4, perIpHour: 9 },
  );
  assert.deepEqual(
    otpLimits({
      OTP_DAILY_CAP: "abc",
      OTP_PER_PHONE_10MIN: "0",
      OTP_PER_PHONE_DAY: "-3",
      OTP_PER_IP_HOUR: "1.5",
    }),
    { dailyCap: 100, perPhone10Min: 3, perPhoneDay: 10, perIpHour: 40 },
  );
});

test("the OTP constants", () => {
  assert.deepEqual([OTP_CODE_DIGITS, OTP_MAX_TRIES, OTP_RESEND_S, OTP_TTL_S], [6, 5, 60, 300]);
});

test("otpConfigProblem refuses an unknown provider or missing credentials, naming no value", () => {
  assert.equal(otpConfigProblem({}), null);
  assert.equal(otpConfigProblem({ OTP_PROVIDER: "demo" }), null);
  const unknown = otpConfigProblem({ OTP_PROVIDER: "carrierpigeon" });
  assert.ok(unknown && !unknown.includes("carrierpigeon"));
  const none = otpConfigProblem({ OTP_PROVIDER: "messagecentral" });
  assert.match(none ?? "", /MESSAGECENTRAL_CUSTOMER_ID and MESSAGECENTRAL_KEY/);
  const one = otpConfigProblem({
    OTP_PROVIDER: "messagecentral",
    MESSAGECENTRAL_KEY: "secretvalue",
  });
  assert.match(one ?? "", /MESSAGECENTRAL_CUSTOMER_ID/);
  assert.ok(!one?.includes("secretvalue"));
  assert.equal(
    otpConfigProblem({
      OTP_PROVIDER: "messagecentral",
      MESSAGECENTRAL_CUSTOMER_ID: "C",
      MESSAGECENTRAL_KEY: "k",
    }),
    null,
  );
});

test("otpConfigProblem for twilio names the missing settings, never a value", () => {
  const none = otpConfigProblem({ OTP_PROVIDER: "twilio" });
  assert.match(
    none ?? "",
    /TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN and TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID/,
  );
  const noSender = otpConfigProblem({
    OTP_PROVIDER: "twilio",
    TWILIO_ACCOUNT_SID: "ACsecret",
    TWILIO_AUTH_TOKEN: "tokensecret",
  });
  assert.match(noSender ?? "", /TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID/);
  assert.ok(!noSender?.includes("secret"));
  const base = { OTP_PROVIDER: "twilio", TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "t" };
  assert.equal(otpConfigProblem({ ...base, TWILIO_FROM: "+15005550006" }), null);
  assert.equal(otpConfigProblem({ ...base, TWILIO_MESSAGING_SERVICE_SID: "MG1" }), null);
  assert.match(otpConfigProblem({ ...base, TWILIO_FROM: " " }) ?? "", /TWILIO_FROM or/);
});
