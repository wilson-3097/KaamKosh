// Sign-up under a real SMS provider (a fake one injected through Deps.otp). Demo mode is covered by signup.test.ts.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { LoginResponse } from "@kaamkosh/shared/types";
import { fakeOtp } from "../otp/fake.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const REAL = { OTP_PROVIDER: "messagecentral", SHOW_OTP: "true" };
const IP = "10.2.0.1";

const post = (kit: Kit, url: string, payload: unknown, remoteAddress = IP) =>
  kit.app.inject({ method: "POST", url, payload: payload as never, remoteAddress });
const json = <T>(res: { body: string }) => JSON.parse(res.body) as T;
const errOf = (res: { body: string }) => json<{ error: string }>(res).error;
const count = async (kit: Kit, sql: string, args: unknown[] = []) =>
  Number((await kit.db.query<{ n: number }>(sql, args))[0]?.n);

async function kitWith(env: Record<string, string> = {}) {
  const otp = fakeOtp();
  const kit = await makeKit({ env: { ...REAL, ...env }, otp });
  return { kit, otp };
}
const start = (kit: Kit, name: string, mobile: string) =>
  post(kit, "/api/signup", { name, mobile });

test("a new solo shop: send, then verify, makes the account with no stored code", async () => {
  const { kit, otp } = await kitWith();
  const sent = await start(kit, "Javed", "9844444444");
  assert.equal(sent.statusCode, 200, sent.body);
  assert.deepEqual(json(sent), { sent: true, resend_after_s: 60, expires_in_s: 60 });
  assert.equal(otp.sends.length, 1);
  assert.equal(
    await count(kit, 'SELECT count(*) AS n FROM "user" WHERE phone = $1', ["9844444444"]),
    0,
  );
  const res = await post(kit, "/api/signup/verify", {
    mobile: "9844444444",
    otp: "123456",
    kind: "solo",
    trade: "electrician",
  });
  assert.equal(res.statusCode, 200, res.body);
  const body = json<LoginResponse>(res);
  assert.equal(body.user.role, "solo");
  assert.equal(body.shop.kind, "solo");
  const [u] = await kit.db.query<{ otp: string | null }>('SELECT otp FROM "user" WHERE id = $1', [
    body.user.id,
  ]);
  assert.equal(u?.otp, null);
  assert.equal(await count(kit, "SELECT count(*) AS n FROM signup_pending"), 0);
});

test("a new team and a team-code join go through send and verify", async () => {
  const { kit, otp } = await kitWith();
  await start(kit, "Meera", "9855555555");
  const owner = await post(kit, "/api/signup/verify", {
    mobile: "9855555555",
    otp: "123456",
    kind: "team",
    shop_name: "Meera works",
  });
  assert.equal(owner.statusCode, 200, owner.body);
  const o = json<LoginResponse>(owner);
  assert.equal(o.user.role, "manager");
  const code = o.shop.team_code;
  assert.ok(code);

  await start(kit, "Ravi", "9866666666");
  assert.equal(otp.sends.length, 2);
  // A wrong team code after a right code is 404 and spends the code.
  const wrong = await post(kit, "/api/signup/verify", {
    mobile: "9866666666",
    otp: "123456",
    kind: "team",
    team_code: "ZZZZZZ",
  });
  assert.equal(wrong.statusCode, 404);
  assert.equal(errOf(wrong), "bad_team_code");
  kit.clock.advance(61_000);
  await start(kit, "Ravi", "9866666666");
  const join = await post(kit, "/api/signup/verify", {
    mobile: "9866666666",
    otp: "123456",
    kind: "team",
    team_code: code,
  });
  assert.equal(join.statusCode, 200, join.body);
  const j = json<LoginResponse>(join);
  assert.equal(j.user.role, "technician");
  assert.equal(j.shop.id, o.shop.id);
});

test("a taken number is 409 with no send", async () => {
  const { kit, otp } = await kitWith();
  const res = await start(kit, "Imran", "9000000001");
  assert.equal(res.statusCode, 409);
  assert.equal(errOf(res), "mobile_taken");
  assert.equal(otp.sends.length, 0);
  assert.equal(await count(kit, "SELECT count(*) AS n FROM otp_request"), 0);
});

test("a published number never reaches the provider, on send or verify", async () => {
  const { kit, otp } = await kitWith();
  const sent = await start(kit, "Imran", "9000000001");
  assert.equal(errOf(sent), "mobile_taken");
  const res = await post(kit, "/api/signup/verify", {
    mobile: "9000000001",
    otp: "123456",
    kind: "solo",
  });
  assert.equal(res.statusCode, 401);
  assert.equal(otp.sends.length, 0);
  assert.equal(otp.verifies.length, 0);
});

test("per address: the third send from one address in an hour is slow_down, another address is fine", async () => {
  const { kit, otp } = await kitWith({ OTP_PER_IP_HOUR: "2" });
  assert.equal((await start(kit, "A", "9800000011")).statusCode, 200);
  assert.equal((await start(kit, "B", "9800000012")).statusCode, 200);
  const third = await start(kit, "C", "9800000013");
  assert.equal(third.statusCode, 429);
  assert.equal(errOf(third), "slow_down");
  assert.equal(otp.sends.length, 2);
  assert.equal(
    (await post(kit, "/api/signup", { name: "C", mobile: "9800000013" }, "10.2.0.9")).statusCode,
    200,
  );
});

test("a provider that sends nothing does not use up the address's daily sign-up allowance", async () => {
  const { kit, otp } = await kitWith({ SIGNUP_PER_IP_DAY: "2" });
  otp.failSend("failed", 3);
  for (const n of ["9800000021", "9800000022", "9800000023"]) {
    const r = await start(kit, "A", n);
    assert.equal(r.statusCode, 503, r.body);
    assert.equal(errOf(r), "otp_failed");
  }
  assert.equal((await start(kit, "A", "9800000024")).statusCode, 200);
  assert.equal((await start(kit, "A", "9800000025")).statusCode, 200);
  assert.equal((await start(kit, "A", "9800000026")).statusCode, 429);
});

test("a wrong code is bad_login, the sixth try is otp_expired, a provider failure is otp_failed", async () => {
  const { kit, otp } = await kitWith();
  await start(kit, "Javed", "9844444444");
  const verify = (code: string) =>
    post(kit, "/api/signup/verify", { mobile: "9844444444", otp: code, kind: "solo" });
  otp.failVerify("failed");
  const down = await verify("123456");
  assert.equal(down.statusCode, 503);
  assert.equal(errOf(down), "otp_failed");
  assert.equal(await count(kit, "SELECT attempts AS n FROM otp_request"), 0);
  for (let i = 0; i < 5; i++) {
    const r = await verify("000000");
    assert.equal(r.statusCode, 401);
    assert.equal(errOf(r), "bad_login");
  }
  const sixth = await verify("123456");
  assert.equal(errOf(sixth), "otp_expired");
  assert.equal(
    await count(kit, 'SELECT count(*) AS n FROM "user" WHERE phone = $1', ["9844444444"]),
    0,
  );
});

test("the pending row's own value is never accepted", async () => {
  const { kit, otp } = await kitWith();
  await start(kit, "Javed", "9844444444");
  const [p] = await kit.db.query<{ otp: string }>("SELECT otp FROM signup_pending");
  otp.codes.set("fake-1", "123456");
  const res = await post(kit, "/api/signup/verify", {
    mobile: "9844444444",
    otp: p?.otp === "123456" ? "654321" : (p?.otp as string),
    kind: "solo",
  });
  assert.equal(errOf(res), "bad_login");
});

test("verify with no sign-up waiting, or past its request's expiry, is otp_expired", async () => {
  const { kit } = await kitWith();
  const none = await post(kit, "/api/signup/verify", {
    mobile: "9877777777",
    otp: "123456",
    kind: "solo",
  });
  assert.equal(errOf(none), "otp_expired");
  await start(kit, "Javed", "9877777777");
  kit.clock.advance(61_000);
  const late = await post(kit, "/api/signup/verify", {
    mobile: "9877777777",
    otp: "123456",
    kind: "solo",
  });
  assert.equal(late.statusCode, 401);
  assert.equal(errOf(late), "otp_expired");
});

test("two verifies at once make one account", async () => {
  const { kit } = await kitWith();
  await start(kit, "Javed", "9844444444");
  const body = { mobile: "9844444444", otp: "123456", kind: "solo" };
  const [a, b] = await Promise.all([
    post(kit, "/api/signup/verify", body, "10.2.0.2"),
    post(kit, "/api/signup/verify", body, "10.2.0.3"),
  ]);
  assert.equal([a, b].filter((r) => r.statusCode === 200).length, 1, `${a.body} ${b.body}`);
  assert.equal(
    await count(kit, 'SELECT count(*) AS n FROM "user" WHERE phone = $1', ["9844444444"]),
    1,
  );
});

test("a second send inside 60 seconds sends nothing new", async () => {
  const { kit, otp } = await kitWith();
  await start(kit, "Javed", "9844444444");
  kit.clock.advance(15_000);
  const again = await start(kit, "Javed", "9844444444");
  assert.equal(again.statusCode, 200);
  assert.equal(json<{ expires_in_s: number }>(again).expires_in_s, 45);
  assert.equal(otp.sends.length, 1);
  assert.equal(await count(kit, "SELECT count(*) AS n FROM otp_request"), 1);
});

test("limits: per number, the daily cap, and a failed send saves nothing", async () => {
  const { kit, otp } = await kitWith({
    OTP_PER_PHONE_10MIN: "1",
    OTP_PER_IP_HOUR: "3",
    OTP_DAILY_CAP: "2",
  });
  await start(kit, "A", "9800000001");
  kit.clock.advance(61_000);
  const slow = await start(kit, "A", "9800000001");
  assert.equal(slow.statusCode, 429);
  assert.equal(errOf(slow), "slow_down");
  assert.ok(Number(slow.headers["retry-after"]) > 0);
  otp.failSend("failed");
  const failed = await start(kit, "B", "9800000002");
  assert.equal(failed.statusCode, 503);
  assert.equal(errOf(failed), "otp_failed");
  assert.equal(
    await count(kit, "SELECT count(*) AS n FROM otp_request WHERE phone = '9800000002'"),
    0,
  );
  assert.equal(
    await count(kit, "SELECT count(*) AS n FROM signup_pending WHERE mobile = '9800000002'"),
    0,
  );
  assert.equal((await start(kit, "B", "9800000002")).statusCode, 200);
  const cap = await start(kit, "C", "9800000003");
  assert.equal(cap.statusCode, 429);
  assert.equal(errOf(cap), "otp_cap");
  assert.equal(otp.sends.length, 2);
});

test("SHOW_OTP=true does not show a code, and OTP_PROVIDER unset leaves the provider alone", async () => {
  const { kit } = await kitWith();
  const sent = json<Record<string, unknown>>(await start(kit, "Javed", "9844444444"));
  assert.equal("otp" in sent, false);

  const otp = fakeOtp();
  const demo = await makeKit({ env: { SHOW_OTP: "true" }, otp });
  const res = await post(demo, "/api/signup", { name: "Javed", mobile: "9844444444" });
  const { otp: code } = json<{ otp: string }>(res);
  assert.match(code, /^\d{6}$/);
  const ok = await post(demo, "/api/signup/verify", {
    mobile: "9844444444",
    otp: code,
    kind: "solo",
  });
  assert.equal(ok.statusCode, 200);
  assert.equal(otp.sends.length + otp.verifies.length, 0);
});
