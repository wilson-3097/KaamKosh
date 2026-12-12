import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import type { FastifyReply } from "fastify";
import type { Deps } from "../app.ts";
import { clearAll } from "../db.ts";
import { closeTestDb, testDb } from "../testkit.ts";
import { fakeOtp } from "./fake.ts";
import {
  checkNumberSends,
  countSends,
  findOpenRequest,
  giveBackDailyCap,
  giveTryBack,
  ipSendLimiter,
  markUsed,
  newestUnused,
  recordRequest,
  secondsLeft,
  takeDailyCap,
  takeTry,
} from "./limits.ts";

after(closeTestDb);
const NOW = new Date("2026-12-12T06:30:00.000Z"); // 12:00 India time
const P = "9876543210";
const later = (ms: number) => new Date(NOW.getTime() + ms);
let db: Awaited<ReturnType<typeof testDb>>;
beforeEach(async () => {
  db = await testDb();
  await clearAll(db);
});
const rec = (now = NOW, o: { phone?: string; purpose?: "login" | "signup"; ttl?: number } = {}) =>
  recordRequest(db, {
    phone: o.phone ?? P,
    purpose: o.purpose ?? "login",
    provider: "fake",
    ref: `r${now.getTime()}`,
    ip: "1.2.3.4",
    now,
    expiresInS: o.ttl ?? 60,
  });

test("the daily cap holds under a parallel burst and a give-back frees one", async () => {
  const got = await Promise.all(Array.from({ length: 30 }, () => takeDailyCap(db, NOW, 7)));
  assert.equal(got.filter(Boolean).length, 7);
  assert.equal(await takeDailyCap(db, NOW, 7), false);
  await giveBackDailyCap(db, NOW);
  assert.equal(await takeDailyCap(db, NOW, 7), true);
  assert.equal(await takeDailyCap(db, NOW, 7), false);
  // another India day starts again
  assert.equal(await takeDailyCap(db, later(86_400_000), 7), true);
});

test("a give-back never goes below zero", async () => {
  await giveBackDailyCap(db, NOW);
  assert.equal(await takeDailyCap(db, NOW, 1), true);
  assert.equal(await takeDailyCap(db, NOW, 1), false);
});

test("sends are counted for ten minutes and for the India day", async () => {
  await rec(later(-3 * 3_600_000)); // 09:00 India, today
  await rec(later(-20 * 60_000));
  await rec(later(-5 * 60_000));
  await rec(later(-8 * 3_600_000)); // 04:00 India, today
  await rec(later(-7 * 3_600_000), { phone: "9000000000" });
  assert.deepEqual(await countSends(db, P, NOW), { last10Min: 1, today: 4 });
  // before 00:00 India (18:30 UTC the day before) is yesterday
  await rec(new Date("2026-12-11T18:00:00.000Z"));
  assert.equal((await countSends(db, P, NOW)).today, 4);
});

test("checkNumberSends: the ten-minute limit gives a Retry-After, the day limit is a cap", async () => {
  const env = {};
  assert.equal(await checkNumberSends(db, P, NOW, env), null);
  await rec(later(-9 * 60_000));
  await rec(later(-5 * 60_000));
  await rec(later(-1 * 60_000));
  const slow = await checkNumberSends(db, P, NOW, env);
  assert.deepEqual(slow, { code: "slow_down", retryAfterS: 60 });
  assert.equal(await checkNumberSends(db, P, later(11 * 60_000), env), null);
  assert.deepEqual(
    await checkNumberSends(db, P, NOW, { OTP_PER_PHONE_10MIN: "9", OTP_PER_PHONE_DAY: "3" }),
    {
      code: "otp_cap",
    },
  );
});

test("the per-address limiter takes OTP_PER_IP_HOUR, ignores LOGIN_LIMITS, and gives a slot back", () => {
  const deps = {
    env: { OTP_PER_IP_HOUR: "2", LOGIN_LIMITS: "off" },
    now: () => NOW,
  } as unknown as Deps;
  const take = ipSendLimiter(deps);
  assert.equal(ipSendLimiter(deps), take);
  const reply = { header() {} } as unknown as FastifyReply;
  const back = take("1.1.1.1", reply);
  take("1.1.1.1", reply);
  assert.throws(() => take("1.1.1.1", reply), { code: "slow_down" });
  back();
  assert.doesNotThrow(() => take("1.1.1.1", reply));
  assert.doesNotThrow(() => take("2.2.2.2", reply));
});

test("an open request is one unused, younger than 60 s, unexpired, same number and purpose", async () => {
  const r = await rec(later(-30_000), { ttl: 300 });
  assert.equal((await findOpenRequest(db, P, "login", NOW))?.id, r.id);
  assert.equal(secondsLeft(r, NOW), 270);
  assert.equal(await findOpenRequest(db, P, "signup", NOW), null);
  assert.equal(await findOpenRequest(db, "9000000000", "login", NOW), null);
  assert.equal(await findOpenRequest(db, P, "login", later(31_000)), null); // 61 s old
  await markUsed(db, r.id, NOW);
  assert.equal(await findOpenRequest(db, P, "login", NOW), null);
  const short = await rec(later(-10_000), { ttl: 5 });
  assert.equal(await findOpenRequest(db, P, "login", NOW), null); // expired
  assert.ok(short.id > r.id);
});

test("a burst of tries stops at five, and a given-back try can be used again", async () => {
  const r = await rec();
  const got = await Promise.all(Array.from({ length: 20 }, () => takeTry(db, r.id)));
  assert.equal(got.filter(Boolean).length, 5);
  assert.equal(await takeTry(db, r.id), false);
  await giveTryBack(db, r.id);
  assert.equal(await takeTry(db, r.id), true);
  assert.equal(await takeTry(db, r.id), false);
});

test("no try is counted on a used request, and markUsed succeeds once", async () => {
  const r = await rec();
  const marks = await Promise.all([
    markUsed(db, r.id, NOW),
    markUsed(db, r.id, NOW),
    markUsed(db, r.id, NOW),
  ]);
  assert.equal(marks.filter(Boolean).length, 1);
  assert.equal(await takeTry(db, r.id), false);
});

test("newestUnused is the newest request, unless that one is used", async () => {
  assert.equal(await newestUnused(db, P, "login"), null);
  const a = await rec(later(-120_000));
  const b = await rec(later(-30_000));
  assert.equal((await newestUnused(db, P, "login"))?.id, b.id);
  assert.equal(await newestUnused(db, P, "signup"), null);
  await markUsed(db, b.id, NOW);
  assert.equal(await newestUnused(db, P, "login"), null); // the older one was replaced
  assert.ok(a.id < b.id);
});

test("a recorded request keeps its fields as numbers and ISO text", async () => {
  const r = await rec();
  assert.equal(typeof r.id, "number");
  assert.equal(r.attempts, 0);
  assert.equal(r.used_at, null);
  assert.equal(r.expires_at, later(60_000).toISOString());
});

test("the fake provider records sends, accepts its code per ref, and fails on demand", async () => {
  const f = fakeOtp({ code: "111222" });
  const s = await f.send(P);
  assert.ok(s.ok);
  const ref = s.ok ? s.ref : "";
  assert.equal(await f.verify(ref, "111222"), "ok");
  assert.equal(await f.verify(ref, "000000"), "wrong");
  f.failVerify("expired");
  assert.equal(await f.verify(ref, "111222"), "expired");
  f.failSend("wait");
  assert.deepEqual(await f.send(P), { ok: false, reason: "wait" });
  assert.equal(f.sends.length, 1);
});
