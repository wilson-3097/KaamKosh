// Login under a real SMS provider (a fake one injected through Deps.otp). Demo mode is covered by auth.test.ts.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { LoginResponse } from "@kaamkosh/shared/types";
import { fakeOtp } from "../otp/fake.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const REAL = { OTP_PROVIDER: "messagecentral", SHOW_OTP: "true" };
const NEW = "9811111111";
const OLD = "9822222222"; // has an account with a stored code
const IP = "10.1.0.1";

const post = (kit: Kit, url: string, payload: unknown, remoteAddress = IP) =>
  kit.app.inject({ method: "POST", url, payload: payload as never, remoteAddress });
const json = <T>(res: { body: string }) => JSON.parse(res.body) as T;
const count = async (kit: Kit, sql: string, args: unknown[] = []) =>
  Number((await kit.db.query<{ n: number }>(sql, args))[0]?.n);
const users = (kit: Kit, phone: string) =>
  count(kit, 'SELECT count(*) AS n FROM "user" WHERE phone = $1', [phone]);

async function kitWith(env: Record<string, string> = {}, opts: Parameters<typeof fakeOtp>[0] = {}) {
  const otp = fakeOtp(opts);
  const kit = await makeKit({ env: { ...REAL, ...env }, otp });
  return { kit, otp };
}
async function oldAccount(kit: Kit) {
  const [s] = await kit.db.query<{ id: number }>(
    "INSERT INTO shop (name, kind, trade) VALUES ('Old shop', 'solo', 'general') RETURNING id",
  );
  await kit.db.query(
    `INSERT INTO "user" (shop_id, name, phone, otp, role) VALUES ($1, 'Old user', $2, '999999', 'solo')`,
    [s?.id, OLD],
  );
}

test("send then verify logs in an existing account, and the reply shows no code", async () => {
  const { kit, otp } = await kitWith();
  await oldAccount(kit);
  const sent = await post(kit, "/api/login/otp", { mobile: OLD });
  assert.equal(sent.statusCode, 200, sent.body);
  assert.deepEqual(json(sent), { sent: true, resend_after_s: 60, expires_in_s: 60 });
  assert.deepEqual(otp.sends, [{ phone: OLD, ref: "fake-1" }]);
  const res = await post(kit, "/api/login", { mobile: OLD, otp: "123456" });
  assert.equal(res.statusCode, 200, res.body);
  const body = json<LoginResponse>(res);
  assert.equal(body.user.name, "Old user");
  assert.equal(body.created, undefined);
  assert.equal(await users(kit, OLD), 1);
});

test("OTP_PROVIDER=twilio is wired: send then verify logs in", async () => {
  const { kit, otp } = await kitWith({ OTP_PROVIDER: "twilio" });
  await oldAccount(kit);
  const sent = await post(kit, "/api/login/otp", { mobile: OLD });
  assert.equal(sent.statusCode, 200, sent.body);
  assert.equal(otp.sends.length, 1);
  const res = await post(kit, "/api/login", { mobile: OLD, otp: "123456" });
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(json<LoginResponse>(res).user.name, "Old user");
});

test("a new number has no account after the send, and one empty solo shop after the verify", async () => {
  const { kit } = await kitWith();
  assert.equal((await post(kit, "/api/login/otp", { mobile: NEW })).statusCode, 200);
  assert.equal(await users(kit, NEW), 0);
  assert.equal(await count(kit, "SELECT count(*) AS n FROM shop WHERE name = 'My shop'"), 0);
  const res = await post(kit, "/api/login", { mobile: NEW, otp: "123456" });
  assert.equal(res.statusCode, 200, res.body);
  const body = json<LoginResponse>(res);
  assert.equal(body.created, true);
  assert.equal(body.user.role, "solo");
  assert.equal(body.shop.kind, "solo");
  const [u] = await kit.db.query<{ otp: string | null; shop_id: number }>(
    'SELECT otp, shop_id FROM "user" WHERE phone = $1',
    [NEW],
  );
  assert.equal(u?.otp, null);
  assert.equal(body.user.name, "New user");
  assert.equal(body.shop.name, "My shop");
  for (const t of ["job", "customer"])
    assert.equal(
      await count(kit, `SELECT count(*) AS n FROM ${t} WHERE shop_id = $1`, [u?.shop_id]),
      0,
    );
  // A second login of the same number is a plain one.
  kit.clock.advance(61_000);
  await post(kit, "/api/login/otp", { mobile: NEW });
  const again = json<LoginResponse>(await post(kit, "/api/login", { mobile: NEW, otp: "123456" }));
  assert.equal(again.created, undefined);
  assert.equal(await users(kit, NEW), 1);
});

test("two verifies at once make one account", async () => {
  const { kit } = await kitWith();
  await post(kit, "/api/login/otp", { mobile: NEW });
  const [a, b] = await Promise.all([
    post(kit, "/api/login", { mobile: NEW, otp: "123456" }, "10.1.0.2"),
    post(kit, "/api/login", { mobile: NEW, otp: "123456" }, "10.1.0.3"),
  ]);
  const codes = [a.statusCode, b.statusCode].sort();
  assert.deepEqual(codes, [200, 401], `${a.body} ${b.body}`);
  assert.equal(await users(kit, NEW), 1);
  assert.equal(await count(kit, "SELECT count(*) AS n FROM shop WHERE name = 'My shop'"), 1);
});

test("a wrong code is bad_login and counts a try; the sixth try is otp_expired", async () => {
  const { kit } = await kitWith();
  await post(kit, "/api/login/otp", { mobile: NEW });
  for (let i = 0; i < 5; i++) {
    const res = await post(kit, "/api/login", { mobile: NEW, otp: "000000" });
    assert.equal(res.statusCode, 401);
    assert.equal(json<{ error: string }>(res).error, "bad_login");
  }
  assert.equal(await count(kit, "SELECT attempts AS n FROM otp_request"), 5);
  const sixth = await post(kit, "/api/login", { mobile: NEW, otp: "123456" });
  assert.equal(sixth.statusCode, 401);
  assert.equal(json<{ error: string }>(sixth).error, "otp_expired");
  assert.equal(await users(kit, NEW), 0);
});

test("no request, or an expired one, is otp_expired", async () => {
  const { kit } = await kitWith();
  const none = await post(kit, "/api/login", { mobile: NEW, otp: "123456" });
  assert.equal(json<{ error: string }>(none).error, "otp_expired");
  await post(kit, "/api/login/otp", { mobile: NEW });
  kit.clock.advance(61_000);
  const late = await post(kit, "/api/login", { mobile: NEW, otp: "123456" });
  assert.equal(late.statusCode, 401);
  assert.equal(json<{ error: string }>(late).error, "otp_expired");
});

test("the provider saying expired is otp_expired", async () => {
  const { kit, otp } = await kitWith();
  await post(kit, "/api/login/otp", { mobile: NEW });
  otp.failVerify("expired");
  const res = await post(kit, "/api/login", { mobile: NEW, otp: "123456" });
  assert.equal(json<{ error: string }>(res).error, "otp_expired");
});

test("a second send inside 60 seconds sends nothing new and takes no counter", async () => {
  const { kit, otp } = await kitWith();
  await post(kit, "/api/login/otp", { mobile: NEW });
  kit.clock.advance(20_000);
  const again = await post(kit, "/api/login/otp", { mobile: NEW });
  assert.equal(again.statusCode, 200);
  assert.equal(json<{ expires_in_s: number }>(again).expires_in_s, 40);
  assert.equal(otp.sends.length, 1);
  assert.equal(await count(kit, "SELECT count(*) AS n FROM otp_request"), 1);
  assert.equal(await count(kit, "SELECT count AS n FROM usage WHERE provider = 'otp_all'"), 1);
});

test("per number: the 10 minute limit is slow_down with Retry-After, the day limit is otp_cap", async () => {
  const { kit, otp } = await kitWith(
    { OTP_PER_PHONE_10MIN: "2", OTP_PER_PHONE_DAY: "3" },
    { expiresInS: 30 },
  );
  for (let i = 0; i < 2; i++) {
    assert.equal((await post(kit, "/api/login/otp", { mobile: NEW })).statusCode, 200);
    kit.clock.advance(61_000);
  }
  const slow = await post(kit, "/api/login/otp", { mobile: NEW });
  assert.equal(slow.statusCode, 429);
  assert.equal(json<{ error: string }>(slow).error, "slow_down");
  assert.ok(Number(slow.headers["retry-after"]) > 0);
  kit.clock.advance(11 * 60_000);
  assert.equal((await post(kit, "/api/login/otp", { mobile: NEW })).statusCode, 200);
  kit.clock.advance(11 * 60_000);
  const capped = await post(kit, "/api/login/otp", { mobile: NEW });
  assert.equal(capped.statusCode, 429);
  assert.equal(json<{ error: string }>(capped).error, "otp_cap");
  assert.equal(otp.sends.length, 3);
});

test("per address: over the hourly limit is slow_down", async () => {
  const { kit, otp } = await kitWith({ OTP_PER_IP_HOUR: "2" });
  for (const m of ["9800000001", "9800000002"])
    assert.equal((await post(kit, "/api/login/otp", { mobile: m })).statusCode, 200);
  const res = await post(kit, "/api/login/otp", { mobile: "9800000003" });
  assert.equal(res.statusCode, 429);
  assert.equal(json<{ error: string }>(res).error, "slow_down");
  assert.equal(otp.sends.length, 2);
  // Another address is not held back.
  assert.equal(
    (await post(kit, "/api/login/otp", { mobile: "9800000003" }, "10.9.9.9")).statusCode,
    200,
  );
});

test("the daily cap has its own code, and a failed send gives it back", async () => {
  const { kit, otp } = await kitWith({ OTP_DAILY_CAP: "1" });
  otp.failSend("failed");
  const failed = await post(kit, "/api/login/otp", { mobile: NEW });
  assert.equal(failed.statusCode, 503);
  assert.equal(json<{ error: string }>(failed).error, "otp_failed");
  assert.equal(await count(kit, "SELECT count(*) AS n FROM otp_request"), 0);
  assert.equal(await count(kit, "SELECT count AS n FROM usage WHERE provider = 'otp_all'"), 0);
  assert.equal((await post(kit, "/api/login/otp", { mobile: NEW })).statusCode, 200);
  const over = await post(kit, "/api/login/otp", { mobile: "9833333333" });
  assert.equal(over.statusCode, 429);
  assert.equal(json<{ error: string }>(over).error, "otp_cap");
  assert.equal(otp.sends.length, 1);
});

test("the provider's own refusals: wait is slow_down, limited is otp_cap", async () => {
  const { kit, otp } = await kitWith();
  otp.failSend("wait");
  const wait = await post(kit, "/api/login/otp", { mobile: NEW });
  assert.equal(wait.statusCode, 429);
  assert.equal(json<{ error: string }>(wait).error, "slow_down");
  assert.equal(wait.headers["retry-after"], "60");
  otp.failSend("limited");
  const lim = await post(kit, "/api/login/otp", { mobile: NEW });
  assert.equal(json<{ error: string }>(lim).error, "otp_cap");
  assert.equal(await count(kit, "SELECT count(*) AS n FROM otp_request"), 0);
});

test("a provider failure on verify is otp_failed and the try is given back", async () => {
  const { kit, otp } = await kitWith();
  await post(kit, "/api/login/otp", { mobile: NEW });
  otp.failVerify("failed");
  const res = await post(kit, "/api/login", { mobile: NEW, otp: "123456" });
  assert.equal(res.statusCode, 503);
  assert.equal(json<{ error: string }>(res).error, "otp_failed");
  assert.equal(await count(kit, "SELECT attempts AS n FROM otp_request"), 0);
  assert.equal((await post(kit, "/api/login", { mobile: NEW, otp: "123456" })).statusCode, 200);
});

test("a published number never calls the provider, and still logs in by its fixed code", async () => {
  const { kit, otp } = await kitWith();
  const hint = await post(kit, "/api/login/otp", { mobile: "9000000001" });
  assert.equal(hint.statusCode, 404);
  const res = await post(kit, "/api/login", { mobile: "9000000001", otp: "111111" });
  assert.equal(res.statusCode, 200, res.body);
  const bad = await post(kit, "/api/login", { mobile: "9000000001", otp: "123456" });
  assert.equal(bad.statusCode, 401);
  assert.equal(json<{ error: string }>(bad).error, "bad_login");
  assert.equal(otp.sends.length, 0);
  assert.equal(otp.verifies.length, 0);
});

test("a stored code on a non-published account never logs in, even with SHOW_OTP=true", async () => {
  const { kit, otp } = await kitWith();
  await oldAccount(kit);
  const res = await post(kit, "/api/login", { mobile: OLD, otp: "999999" });
  assert.equal(res.statusCode, 401);
  assert.equal(json<{ error: string }>(res).error, "otp_expired");
  // After a send the stored code is still not the code.
  await post(kit, "/api/login/otp", { mobile: OLD });
  const again = await post(kit, "/api/login", { mobile: OLD, otp: "999999" });
  assert.equal(json<{ error: string }>(again).error, "bad_login");
  assert.equal(otp.verifies.length, 1);
});

test("SHOW_OTP=true does not put a code in the reply", async () => {
  const { kit } = await kitWith();
  await oldAccount(kit);
  for (const m of [OLD, NEW]) {
    const body = json<Record<string, unknown>>(await post(kit, "/api/login/otp", { mobile: m }));
    assert.equal("otp" in body, false);
    assert.equal(body.sent, true);
  }
});

test("with OTP_PROVIDER unset the fake provider is never called and the demo answers as before", async () => {
  const otp = fakeOtp();
  const kit = await makeKit({ env: { SHOW_OTP: "true" }, otp });
  const res = await post(kit, "/api/login/otp", { mobile: "9000000001" });
  assert.equal(res.statusCode, 200);
  const { otp: code } = json<{ otp: string }>(res);
  assert.equal(code, "111111");
  assert.equal(
    (await post(kit, "/api/login", { mobile: "9000000001", otp: code })).statusCode,
    200,
  );
  assert.equal(otp.sends.length + otp.verifies.length, 0);
});

const slowSends = (otp: ReturnType<typeof fakeOtp>) => {
  const send = otp.send.bind(otp);
  otp.send = async (p) => {
    await new Promise((r) => setTimeout(r, 120));
    return send(p);
  };
};

test("six sends at once for one number, with a slow provider, make one send and one row", async () => {
  const { kit, otp } = await kitWith();
  slowSends(otp);
  const rs = await Promise.all(
    Array.from({ length: 6 }, (_, i) =>
      post(kit, "/api/login/otp", { mobile: NEW }, `10.1.5.${i + 1}`),
    ),
  );
  assert.deepEqual(
    rs.map((r) => r.statusCode),
    [200, 200, 200, 200, 200, 200],
  );
  assert.equal(otp.sends.length, 1);
  assert.equal(await count(kit, "SELECT count(*) AS n FROM otp_request"), 1);
  assert.equal(await count(kit, "SELECT count AS n FROM usage WHERE provider = 'otp_all'"), 1);
});

test("a login send and a sign-up send for one number at once: the second is slow_down", async () => {
  const { kit, otp } = await kitWith();
  slowSends(otp);
  const [a, b] = await Promise.all([
    post(kit, "/api/login/otp", { mobile: NEW }, "10.1.6.1"),
    post(kit, "/api/signup", { name: "Javed", mobile: NEW }, "10.1.6.2"),
  ]);
  assert.deepEqual([a.statusCode, b.statusCode].sort(), [200, 429]);
  assert.equal(otp.sends.length, 1);
});

test("a new number's sign-up allowance is given back when its verify does not make an account", async () => {
  const { kit, otp } = await kitWith({ SIGNUP_PER_IP_DAY: "1" });
  await post(kit, "/api/login/otp", { mobile: NEW });
  otp.failVerify("failed");
  const down = await post(kit, "/api/login", { mobile: NEW, otp: "123456" });
  assert.equal(down.statusCode, 503);
  const wrong = await post(kit, "/api/login", { mobile: NEW, otp: "000000" });
  assert.equal(wrong.statusCode, 401);
  const ok = await post(kit, "/api/login", { mobile: NEW, otp: "123456" });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal(json<LoginResponse>(ok).created, true);
  assert.equal(await users(kit, NEW), 1);
});
