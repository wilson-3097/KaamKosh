import assert from "node:assert/strict";
import { after, test } from "node:test";
import { SIGNUP_OTP_DIGITS, showOtp } from "../config.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const post = (kit: Kit, url: string, payload: unknown, remoteAddress = "10.0.0.9") =>
  kit.app.inject({ method: "POST", url, payload: payload as never, remoteAddress });

test("showOtp: SHOW_OTP wins; unset shows everywhere but production", () => {
  assert.equal(showOtp({}), true);
  assert.equal(showOtp({ NODE_ENV: "development" }), true);
  assert.equal(showOtp({ NODE_ENV: "production" }), false);
  assert.equal(showOtp({ NODE_ENV: "production", SHOW_OTP: "true" }), true);
  assert.equal(showOtp({ SHOW_OTP: "false" }), false);
  assert.equal(showOtp({ NODE_ENV: "production", SHOW_OTP: "" }), false);
});

test("production with SHOW_OTP unset: /api/login/otp is 404 and sign-up replies {sent:true}", async () => {
  const kit = await makeKit({ env: { NODE_ENV: "production" } });
  assert.equal((await post(kit, "/api/login/otp", { mobile: "9000000001" })).statusCode, 404);
  const res = await post(kit, "/api/signup", { name: "Javed", mobile: "9876543210" });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { sent: true });
});

test("SHOW_OTP=true in production gives six-digit codes", async () => {
  const kit = await makeKit({ env: { NODE_ENV: "production", SHOW_OTP: "true" } });
  const known = await post(kit, "/api/login/otp", { mobile: "9000000001" });
  assert.equal(known.statusCode, 200);
  assert.equal((known.json() as { otp: string }).otp, "111111");
  const made = await post(kit, "/api/signup", { name: "Javed", mobile: "9876543210" });
  const { otp } = made.json() as { otp: string };
  assert.equal(SIGNUP_OTP_DIGITS, 6);
  assert.match(otp, /^\d{6}$/);
  const fresh = await post(kit, "/api/login/otp", { mobile: "9111111111" });
  assert.match((fresh.json() as { otp: string }).otp, /^\d{6}$/);
});

async function addUser(kit: Kit, mobile: string) {
  const shop = await kit.db.query<{ id: number }>(
    "INSERT INTO shop (name, kind) VALUES ('Gate', 'solo') RETURNING id",
  );
  await kit.db.query(
    `INSERT INTO "user" (shop_id, name, phone, otp, role) VALUES ($1, 'Gate', $2, '482916', 'solo')`,
    [shop[0]?.id, mobile],
  );
}

const wrongTries = async (kit: Kit, mobile: string, n: number) => {
  const seen = new Set<number>();
  for (let i = 0; i < n; i++)
    seen.add(
      (await post(kit, "/api/login", { mobile, otp: "000000" }, `10.${i % 250}.0.${i}`)).statusCode,
    );
  return seen;
};

test("hidden code: wrong tries on an unpublished number hit the per-number cap; a published number and a shown code do not", async () => {
  const hidden = await makeKit({ env: { NODE_ENV: "production", LOGIN_LIMITS: "off" } });
  await addUser(hidden, "9876543210");
  assert.ok((await wrongTries(hidden, "9876543210", 25)).has(429));
  assert.deepEqual([...(await wrongTries(hidden, "9000000001", 25))], [401]);
  const shown = await makeKit({ env: { LOGIN_LIMITS: "off" } });
  await addUser(shown, "9876543210");
  assert.deepEqual([...(await wrongTries(shown, "9876543210", 25))], [401]);
});
