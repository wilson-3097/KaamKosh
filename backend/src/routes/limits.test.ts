import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import type { LoginResponse } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const post = (kit: Kit, url: string, payload: unknown, remoteAddress = "10.0.0.9") =>
  kit.app.inject({ method: "POST", url, payload: payload as never, remoteAddress });

async function tokenOf(kit: Kit, mobile: string, otp: string): Promise<string> {
  const res = await post(kit, "/api/login", { mobile, otp });
  assert.equal(res.statusCode, 200);
  return (JSON.parse(res.body) as LoginResponse).token;
}

test("LOGIN_LIMITS=off: the short-window limits are off for wrong logins and sign-ups from one address; the daily sign-up caps stay on", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off" } });
  for (let i = 0; i < 12; i++) {
    assert.equal(
      (await post(kit, "/api/login", { mobile: "9000000001", otp: "000000" })).statusCode,
      401,
    );
  }
  assert.equal(
    (await post(kit, "/api/login", { mobile: "9000000001", otp: "111111" })).statusCode,
    200,
  );
  for (let i = 0; i < 12; i++) {
    const res = await post(kit, "/api/signup", { name: "Test", mobile: `98765432${10 + i}` });
    assert.notEqual(res.statusCode, 429, `sign-up ${i + 1}`);
  }
});

test("without LOGIN_LIMITS=off the login limit still holds", async () => {
  const kit = await makeKit();
  const codes = [];
  for (let i = 0; i < 6; i++)
    codes.push((await post(kit, "/api/login", { mobile: "9000000001", otp: "000000" })).statusCode);
  assert.equal(codes.at(-1), 429);
});

test("the API answers 429 after 600 calls a minute from one address; login stays open under its own ceiling", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off" } });
  const me = () => kit.app.inject({ method: "GET", url: "/api/me", remoteAddress: "10.0.0.7" });
  for (let i = 0; i < 600; i++) assert.equal((await me()).statusCode, 401);
  const refused = await me();
  assert.equal(refused.statusCode, 429);
  assert.ok(Number(refused.headers["retry-after"]) > 0);
  const health = await kit.app.inject({
    method: "GET",
    url: "/api/health",
    remoteAddress: "10.0.0.7",
  });
  assert.equal(health.statusCode, 200);
  const login = await post(kit, "/api/login", { mobile: "9000000001", otp: "111111" }, "10.0.0.7");
  assert.equal(login.statusCode, 200);
  const other = await kit.app.inject({ method: "GET", url: "/api/me", remoteAddress: "10.0.0.8" });
  assert.equal(other.statusCode, 401, "another address has its own count");
});

test("Ask takes 20 questions a user a minute, then answers 429", async () => {
  const kit = await makeKit();
  const token = await tokenOf(kit, "9000000002", "222222");
  const ask = () =>
    kit.app.inject({
      method: "POST",
      url: "/api/ask",
      headers: { authorization: `Bearer ${token}` },
      payload: { client_id: randomUUID(), text: "aaj kitna kamaya" },
    });
  for (let i = 0; i < 20; i++) assert.equal((await ask()).statusCode, 200, `question ${i + 1}`);
  assert.equal((await ask()).statusCode, 429);
});

test("LOGIN_LIMITS=off with SHOW_OTP=false: wrong OTPs per number are still capped; a published demo number is not", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off", SHOW_OTP: "false" } });
  const mobile = "9876543210";
  // The hint is hidden, so the account is made in the database.
  const shop = (await kit.db.query<{ shop_id: number }>(`SELECT shop_id FROM "user" LIMIT 1`))[0];
  await kit.db.query(
    `INSERT INTO "user" (shop_id, name, name_spoken, phone, otp, role) VALUES ($1, 'Test', 'Test', $2, '4321', 'solo')`,
    [shop?.shop_id, mobile],
  );
  const wrong = "000000";
  const codes: number[] = [];
  for (let i = 0; i < 21; i++)
    codes.push((await post(kit, "/api/login", { mobile, otp: wrong })).statusCode);
  assert.equal(codes[19], 401);
  assert.equal(codes[20], 429);
  for (let i = 0; i < 25; i++)
    await post(kit, "/api/login", { mobile: "9000000001", otp: "000000" });
  assert.equal(
    (await post(kit, "/api/login", { mobile: "9000000001", otp: "111111" })).statusCode,
    200,
  );
});

test("with the OTP shown (the default), wrong OTPs per number are not capped, so nobody can lock an account", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off" } });
  const mobile = "9876543210";
  const made = await post(kit, "/api/login/otp", { mobile });
  assert.equal(made.statusCode, 200);
  const rightOtp = (JSON.parse(made.body) as { otp: string }).otp;
  const wrong = rightOtp === "000000" ? "111111" : "000000";
  for (let i = 0; i < 25; i++)
    assert.equal((await post(kit, "/api/login", { mobile, otp: wrong })).statusCode, 401);
  assert.equal((await post(kit, "/api/login", { mobile, otp: rightOtp })).statusCode, 200);
});

test("wrong logins on numbers with no account take no per-number slot", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off", SHOW_OTP: "false" } });
  for (let i = 0; i < 25; i++)
    assert.equal(
      (await post(kit, "/api/login", { mobile: "9876543299", otp: "000000" })).statusCode,
      401,
    );
});

test("a number typed on the login screen takes the daily sign-up cap, LOGIN_LIMITS=off or not", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off", SIGNUP_PER_IP_DAY: "2" } });
  const hint = (i: number) =>
    post(kit, "/api/login/otp", { mobile: `98765431${10 + i}` }, "10.0.2.1");
  assert.equal((await hint(0)).statusCode, 200);
  assert.equal((await hint(1)).statusCode, 200);
  const refused = await hint(2);
  assert.equal(refused.statusCode, 429);
  assert.deepEqual(JSON.parse(refused.body), { error: "slow_down" });
});

test("LOGIN_LIMITS=off still has one ceiling of 120 a minute per address on login, the hint and sign-up", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off" } });
  const ip = "10.0.0.50";
  for (let i = 0; i < 119; i++)
    assert.equal(
      (await post(kit, "/api/login", { mobile: "9000000001", otp: "000000" }, ip)).statusCode,
      401,
    );
  // the 120th is the last one let through, the next is refused, on every path that shares the ceiling
  assert.equal(
    (await post(kit, "/api/login", { mobile: "9000000001", otp: "111111" }, ip)).statusCode,
    200,
  );
  for (const [url, payload] of [
    ["/api/login", { mobile: "9000000001", otp: "111111" }],
    ["/api/login/otp", { mobile: "9000000001" }],
    ["/api/signup", { name: "Test", mobile: "9876543210" }],
    ["/api/signup/verify", { mobile: "9876543210", otp: "000000", kind: "solo" }],
  ] as const) {
    const res = await post(kit, url, payload, ip);
    assert.equal(res.statusCode, 429, url);
    assert.ok(Number(res.headers["retry-after"]) > 0, url);
  }
  const other = await post(kit, "/api/login", { mobile: "9000000001", otp: "111111" }, "10.0.0.51");
  assert.equal(other.statusCode, 200, "another address has its own count");
  kit.clock.advance(61_000);
  assert.equal(
    (await post(kit, "/api/login", { mobile: "9000000001", otp: "111111" }, ip)).statusCode,
    200,
    "the window passes",
  );
});
