import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { LoginResponse, Me } from "@kaamkosh/shared/types";
import { FEATURES, JUDGE_KITS, SESSION_MAX_DAYS, TEAM_LOGINS } from "../config.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import { normaliseMobile, sameCode, sessionIdOf, triesLimiter } from "./auth.ts";

after(closeTestDb);

const login = (kit: Kit, mobile: unknown, otp: unknown, remoteAddress = "10.0.0.1") =>
  kit.app.inject({
    method: "POST",
    url: "/api/login",
    payload: { mobile, otp } as never,
    remoteAddress,
  });
const authed = (kit: Kit, method: "GET" | "POST", url: string, token: string) =>
  kit.app.inject({ method, url, headers: { authorization: `Bearer ${token}` } });
const sessions = async (kit: Kit) =>
  (await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM session"))[0]?.n;

test("normaliseMobile accepts the usual ways of typing a number", () => {
  for (const raw of [
    "90000 00001",
    "9000000001",
    "+91 9000000001",
    "09000000001",
    "+91-90000-00001",
  ]) {
    assert.equal(normaliseMobile(raw), "9000000001", raw);
  }
});
test("normaliseMobile refuses everything else", () => {
  for (const raw of ["900000000", "90000000011", "abc", "", "+92 9000000001", "919000000001"]) {
    assert.equal(normaliseMobile(raw), null, raw);
  }
});

test("each of the 17 seeded logins opens its own account", async () => {
  const kit = await makeKit({ seed: "all" });
  const expected = [
    ...TEAM_LOGINS.map((l) => ({ ...l, kind: l.role === "solo" ? "solo" : "team" })),
    ...JUDGE_KITS.flatMap((k) =>
      [k.imran, k.raju, k.meena].map((l) => ({ ...l, kind: l.role === "solo" ? "solo" : "team" })),
    ),
  ];
  assert.equal(expected.length, 17);
  for (const l of expected) {
    const res = await login(kit, l.phone, l.otp);
    assert.equal(res.statusCode, 200, l.phone);
    const body = JSON.parse(res.body) as LoginResponse;
    assert.equal(body.user.name, l.name);
    assert.equal(body.user.role, l.role);
    assert.equal(body.shop.kind, l.kind);
    assert.ok(body.token.length >= 43);
  }
});

test("Imran of a judge kit and Imran of the team are in different shops", async () => {
  const kit = await makeKit({ seed: "all" });
  const team = JSON.parse((await login(kit, "9000000001", "111111")).body) as LoginResponse;
  const judge = JSON.parse((await login(kit, "9000010001", "710001")).body) as LoginResponse;
  assert.notEqual(team.shop.id, judge.shop.id);
});

test("a wrong OTP, an unknown number and a bad number all answer the same", async () => {
  const kit = await makeKit();
  const a = await login(kit, "9000000001", "000000");
  const b = await login(kit, "9111111111", "111111");
  const c = await login(kit, "abc", "111111");
  assert.deepEqual([a.statusCode, b.statusCode, c.statusCode], [401, 401, 401]);
  assert.equal(a.body, b.body);
  assert.equal(b.body, c.body);
  assert.deepEqual(JSON.parse(a.body), { error: "bad_login" });
});

// C11a (28 Nov review): the mock adapter trims what the OTP boxes send; the server must too, or a pasted OTP with a
// trailing space works against the mock and fails against the server.
test("an OTP with spaces around it logs in", async () => {
  const kit = await makeKit();
  assert.equal((await login(kit, "9000000001", " 111111 ")).statusCode, 200);
  assert.equal((await login(kit, "9000000001", "111111\n")).statusCode, 200);
  assert.equal(
    (await login(kit, "9000000001", "111 111")).statusCode,
    401,
    "spaces inside are no OTP",
  );
});

test("a body without a string mobile and otp is a 400", async () => {
  const kit = await makeKit();
  assert.equal((await login(kit, 9000000001, undefined)).statusCode, 400);
  assert.equal((await login(kit, "9000000001", 1111)).statusCode, 400);
  const empty = await kit.app.inject({ method: "POST", url: "/api/login" });
  assert.equal(empty.statusCode, 400);
});

test("five wrong tries lock the number from that address for a minute", async () => {
  const kit = await makeKit();
  for (let i = 0; i < 5; i++)
    assert.equal((await login(kit, "9000000001", "000000")).statusCode, 401);
  const sixth = await login(kit, "9000000001", "111111");
  assert.equal(sixth.statusCode, 429);
  assert.deepEqual(JSON.parse(sixth.body), { error: "slow_down" });
  assert.equal(
    (await login(kit, "9000000001", "111111", "10.0.0.2")).statusCode,
    200,
    "another address is not blocked",
  );
  kit.clock.advance(61_000);
  assert.equal((await login(kit, "9000000001", "111111")).statusCode, 200, "the window has passed");
});

test("four wrong tries then the right OTP still log in", async () => {
  const kit = await makeKit();
  for (let i = 0; i < 4; i++) await login(kit, "9000000001", "000000");
  assert.equal((await login(kit, "9000000001", "111111")).statusCode, 200);
});

test("a typo on one number does not block another number from the same address", async () => {
  const kit = await makeKit();
  for (let i = 0; i < 5; i++) await login(kit, "9000000001", "000000");
  assert.equal((await login(kit, "9000000003", "333333")).statusCode, 200);
});

test("two logins make two tokens and both work", async () => {
  const kit = await makeKit();
  const a = await kit.login("9000000001", "111111");
  const b = await kit.login("9000000001", "111111");
  assert.notEqual(a, b);
  assert.equal((await authed(kit, "GET", "/api/me", a)).statusCode, 200);
  assert.equal((await authed(kit, "GET", "/api/me", b)).statusCode, 200);
});

test("me needs a Bearer token and creates nothing", async () => {
  const kit = await makeKit();
  const before = await sessions(kit);
  for (const headers of [
    {},
    { authorization: "Bearer nope" },
    { authorization: "Basic x" },
    { authorization: "Bearer" },
  ]) {
    const res = await kit.app.inject({ method: "GET", url: "/api/me", headers });
    assert.equal(res.statusCode, 401);
    assert.deepEqual(JSON.parse(res.body), { error: "no_session" });
  }
  assert.equal(await sessions(kit), before);
});

test("me answers who is logged in", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000003", "333333");
  const me = JSON.parse((await authed(kit, "GET", "/api/me", token)).body) as Me;
  assert.equal(me.user.name, "Raju");
  assert.equal(me.user.name_hi, "राजू");
  assert.equal(me.user.shop_name, "Meena Service Centre");
  assert.deepEqual(me.mode, { speech: "none", nlu: "rules", limited: false });
  // A technician is not told about Hisaab or the chat: the API answers 403 to both.
  assert.deepEqual(
    me.features,
    FEATURES.filter((f) => f !== "hisaab" && f !== "chat"),
  );
  for (const [mobile, otp] of [
    ["9000000001", "111111"],
    ["9000000002", "222222"],
  ] as const) {
    const t = await kit.login(mobile, otp);
    const m = JSON.parse((await authed(kit, "GET", "/api/me", t)).body) as Me;
    assert.deepEqual(m.features, FEATURES, `${mobile} keeps every feature`);
  }
});

test("logout ends this session and only this one", async () => {
  const kit = await makeKit();
  const a = await kit.login("9000000001", "111111");
  const b = await kit.login("9000000001", "111111");
  assert.equal((await authed(kit, "POST", "/api/logout", a)).statusCode, 204);
  assert.equal((await authed(kit, "GET", "/api/me", a)).statusCode, 401);
  assert.equal((await authed(kit, "GET", "/api/me", b)).statusCode, 200);
});

test("last_seen_at is written only when it is over a minute old", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const seen = async () =>
    (await kit.db.query<{ t: string }>("SELECT last_seen_at AS t FROM session"))[0]?.t;
  const first = await seen();
  kit.clock.advance(30_000);
  await authed(kit, "GET", "/api/me", token);
  assert.equal(await seen(), first);
  kit.clock.advance(31_000);
  await authed(kit, "GET", "/api/me", token);
  assert.notEqual(await seen(), first);
});

test("health needs no token, and an unknown path is 404 with or without one", async () => {
  const kit = await makeKit();
  assert.equal((await kit.app.inject({ method: "GET", url: "/api/health" })).statusCode, 200);
  const token = await kit.login("9000000001", "111111");
  assert.equal((await kit.app.inject({ method: "GET", url: "/api/nope" })).statusCode, 404);
  assert.equal((await authed(kit, "GET", "/api/nope", token)).statusCode, 404);
});

test("a burst of parallel wrong tries is stopped at five", async () => {
  const kit = await makeKit();
  const answers = await Promise.all(
    Array.from({ length: 40 }, () => login(kit, "9000000001", "000000")),
  );
  assert.equal(answers.filter((r) => r.statusCode === 401).length, 5);
  assert.equal(answers.filter((r) => r.statusCode === 429).length, 35);
});

test("a right try gives its slot back, so right tries never lock anyone", async () => {
  const kit = await makeKit();
  for (let i = 0; i < 8; i++)
    assert.equal((await login(kit, "9000000001", "111111")).statusCode, 200);
});

test("logout works with a JSON content type and no body", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const res = await kit.app.inject({
    method: "POST",
    url: "/api/logout",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
  });
  assert.equal(res.statusCode, 204);
  assert.equal((await authed(kit, "GET", "/api/me", token)).statusCode, 401);
});

test("behind a proxy only the last forwarded address counts", async () => {
  const kit = await makeKit({ env: { TRUST_PROXY: "true" } });
  for (let i = 0; i < 5; i++) {
    const r = await kit.app.inject({
      method: "POST",
      url: "/api/login",
      payload: { mobile: "9000000001", otp: "000000" },
      headers: { "x-forwarded-for": `6.6.6.${i}, 10.9.9.9` },
    });
    assert.equal(r.statusCode, 401);
  }
  const sixth = await kit.app.inject({
    method: "POST",
    url: "/api/login",
    payload: { mobile: "9000000001", otp: "111111" },
    headers: { "x-forwarded-for": "6.6.6.99, 10.9.9.9" },
  });
  assert.equal(sixth.statusCode, 429, "a forged first entry does not buy new tries");
});

test("a full limiter refuses a new key and never forgets a count still in its window", () => {
  let t = 0;
  const headers: Record<string, string> = {};
  const reply = { header: (k: string, v: string) => (headers[k] = v) } as never;
  const take = triesLimiter(() => new Date(t), 2, 60_000, 2);
  take("a", reply);
  take("a", reply);
  take("b", reply);
  assert.throws(() => take("c", reply), { status: 429 });
  assert.throws(() => take("a", reply), { status: 429 }, "a is still counted");
  t = 60_000;
  assert.doesNotThrow(() => take("c", reply));
  assert.equal(headers["Retry-After"], "60");
});

test("the login screen can ask for the OTP of a number: a known number gets its own code, a new one gets an account", async () => {
  const kit = await makeKit({ seed: "all" });
  const ask = (mobile: unknown) =>
    kit.app.inject({ method: "POST", url: "/api/login/otp", payload: { mobile } as never });
  const known = await ask("9000000001");
  assert.equal(known.statusCode, 200);
  const body = known.json() as { otp: string; role: string };
  assert.equal(body.otp, "111111");
  assert.equal(body.role, "solo");
  // and the code it shows is the code that logs in
  assert.equal((await login(kit, "9000000001", body.otp)).statusCode, 200);
  assert.equal((await ask("12")).statusCode, 400);
  // a new number: an account with a pretend OTP is made, and the same code is there on the next look and login
  const fresh = await ask("9111111111");
  assert.equal(fresh.statusCode, 200);
  const made = fresh.json() as { otp: string; role: string; created?: boolean };
  assert.equal(made.created, true);
  assert.equal(made.role, "solo");
  assert.match(made.otp, /^\d{6}$/);
  const again = (await ask("9111111111")).json() as { otp: string; created?: boolean };
  assert.equal(again.otp, made.otp);
  assert.equal(again.created, true, "still new until someone has logged in to it");
  const session = await login(kit, "9111111111", made.otp);
  assert.equal(session.statusCode, 200);
  const later = (await ask("9111111111")).json() as { otp: string; created?: boolean };
  assert.equal(later.otp, made.otp);
  assert.equal(later.created, undefined, "after a login it is an ordinary account");
  assert.equal((session.json() as { shop: { kind: string } }).shop.kind, "solo");
  const off = await makeKit({ seed: "all", env: { SHOW_OTP: "false" } });
  const hidden = await off.app.inject({
    method: "POST",
    url: "/api/login/otp",
    payload: { mobile: "9000000001" } as never,
  });
  assert.equal(hidden.statusCode, 404);
  const closed = await off.app.inject({
    method: "POST",
    url: "/api/login/otp",
    payload: { mobile: "9222222222" } as never,
  });
  assert.equal(closed.statusCode, 404, "with the code hidden, no account is made either");
});

test("the session row holds the hash of the token, flagged hashed, and the token works", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const rows = await kit.db.query<{ id: string; hashed: boolean }>(
    "SELECT id, hashed FROM session",
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.id, sessionIdOf(token));
  assert.notEqual(rows[0]?.id, token);
  assert.equal(rows[0]?.hashed, true);
  assert.equal((await authed(kit, "GET", "/api/me", token)).statusCode, 200);
});

test("presenting the stored hash as the token is 401", async () => {
  const kit = await makeKit();
  await kit.login("9000000001", "111111");
  const stored = (await kit.db.query<{ id: string }>("SELECT id FROM session"))[0]?.id as string;
  assert.equal((await authed(kit, "GET", "/api/me", stored)).statusCode, 401);
  assert.equal((await authed(kit, "POST", "/api/logout", stored)).statusCode, 401);
  assert.equal(await sessions(kit), 1);
});

test("an old row whose id is the raw token (not hashed) still authenticates, and its hash does not", async () => {
  const kit = await makeKit();
  const first = await kit.login("9000000001", "111111");
  const uid = (await kit.db.query<{ user_id: number }>("SELECT user_id FROM session"))[0]
    ?.user_id as number;
  await kit.db.query("INSERT INTO session (id, user_id) VALUES ('old-raw-token', $1)", [uid]);
  assert.equal((await authed(kit, "GET", "/api/me", "old-raw-token")).statusCode, 200);
  assert.equal((await authed(kit, "GET", "/api/me", sessionIdOf("old-raw-token"))).statusCode, 401);
  assert.equal((await authed(kit, "POST", "/api/logout", "old-raw-token")).statusCode, 204);
  assert.equal((await authed(kit, "GET", "/api/me", first)).statusCode, 200);
});

test("logout deletes the hashed row", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  assert.equal((await authed(kit, "POST", "/api/logout", token)).statusCode, 204);
  assert.equal(await sessions(kit), 0);
  assert.equal((await authed(kit, "GET", "/api/me", token)).statusCode, 401);
});

test("a session older than SESSION_MAX_DAYS is refused and deleted, even when used a moment ago", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  kit.clock.advance((SESSION_MAX_DAYS - 1) * 86_400_000);
  assert.equal((await authed(kit, "GET", "/api/me", token)).statusCode, 200);
  kit.clock.advance(2 * 86_400_000);
  assert.equal((await authed(kit, "GET", "/api/me", token)).statusCode, 401);
  assert.equal(await sessions(kit), 0);
});

test("sameCode compares by value, whatever the lengths", () => {
  assert.equal(sameCode("123456", "123456"), true);
  assert.equal(sameCode("123456", "123457"), false);
  assert.equal(sameCode("123456", "12345"), false);
  assert.equal(sameCode("", ""), true);
  assert.equal(sameCode("", "0"), false);
});
