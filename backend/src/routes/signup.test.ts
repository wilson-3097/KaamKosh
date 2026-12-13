import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobSummary, LoginResponse, Me } from "@kaamkosh/shared/types";
import { buildApp } from "../app.ts";
import { FEATURES, JUDGE_KITS, TEAM_LOGINS } from "../config.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const post = (kit: Kit, url: string, payload: unknown, remoteAddress = "10.0.0.1") =>
  kit.app.inject({ method: "POST", url, payload: payload as never, remoteAddress });
const get = (kit: Kit, url: string, token: string) =>
  kit.app.inject({ method: "GET", url, headers: { authorization: `Bearer ${token}` } });
const json = <T>(res: { body: string }) => JSON.parse(res.body) as T;

/** J3: name and number; answers the test OTP. */
async function start(kit: Kit, name: string, mobile: string): Promise<string> {
  const res = await post(kit, "/api/signup", { name, mobile });
  assert.equal(res.statusCode, 200, res.body);
  const { otp } = json<{ otp: string }>(res);
  assert.match(otp, /^\d{6}$/);
  return otp;
}
async function meOf(kit: Kit, phone: string, otp: string): Promise<Me> {
  return json<Me>(await get(kit, "/api/me", await kit.login(phone, otp)));
}

test("sign-up is switched on, and health says so before login", async () => {
  assert.ok(FEATURES.includes("signup"));
  const kit = await makeKit({ seed: false });
  const res = await kit.app.inject({ method: "GET", url: "/api/health" });
  assert.ok(json<{ features: string[] }>(res).features.includes("signup"));
});

test("solo sign-up makes a shop of one and answers a login, and the OTP logs in later", async () => {
  const kit = await makeKit();
  const otp = await start(kit, "  जावेद  ", "+91 98765 43210");
  const res = await post(kit, "/api/signup/verify", {
    mobile: "098765-43210",
    otp,
    kind: "solo",
    trade: "electrician",
  });
  assert.equal(res.statusCode, 200, res.body);
  const body = json<LoginResponse>(res);
  assert.ok(body.token.length >= 43);
  assert.equal(body.user.name, "जावेद");
  assert.equal(body.user.role, "solo");
  assert.deepEqual(
    { kind: body.shop.kind, name: body.shop.name, code: body.shop.team_code },
    { kind: "solo", name: "जावेद", code: null },
  );
  assert.deepEqual(body.features, FEATURES);

  // The token works at once: no second login.
  const me = json<Me>(await get(kit, "/api/me", body.token));
  assert.equal(me.user.id, body.user.id);
  const [row] = await kit.db.query<{ phone: string; name_spoken: string; trade: string }>(
    `SELECT u.phone, u.name_spoken, s.trade FROM "user" u JOIN shop s ON s.id = u.shop_id WHERE u.id = $1`,
    [body.user.id],
  );
  assert.deepEqual(row, { phone: "9876543210", name_spoken: "जावेद", trade: "electrician" });

  // The test OTP stays the account's OTP; the sign-up cannot be repeated.
  assert.equal((await meOf(kit, "9876543210", otp)).user.id, body.user.id);
  assert.equal(
    (await post(kit, "/api/signup/verify", { mobile: "9876543210", otp, kind: "solo" })).statusCode,
    401,
  );
});

test("a solo trade defaults to general, and a Latin name has no spoken form", async () => {
  const kit = await makeKit();
  const otp = await start(kit, "Javed", "9876543210");
  const body = json<LoginResponse>(
    await post(kit, "/api/signup/verify", { mobile: "9876543210", otp, kind: "solo" }),
  );
  const [row] = await kit.db.query<{ name_spoken: string | null; trade: string }>(
    `SELECT u.name_spoken, s.trade FROM "user" u JOIN shop s ON s.id = u.shop_id WHERE u.id = $1`,
    [body.user.id],
  );
  assert.deepEqual(row, { name_spoken: null, trade: "general" });
  assert.equal(body.user.name_hi, "Javed"); // D4: no Devanagari form, the name itself
});

test("a team's manager sees the team code; nobody else does", async () => {
  const kit = await makeKit({ seed: "all" });
  const codes = new Set<string>();
  for (const meena of [TEAM_LOGINS[1], ...JUDGE_KITS.map((k) => k.meena)]) {
    const me = await meOf(kit, meena?.phone as string, meena?.otp as string);
    assert.equal(me.user.role, "manager");
    assert.match(me.shop.team_code ?? "", /^[A-HJ-NP-Z2-9]{6}$/);
    codes.add(me.shop.team_code as string);
  }
  assert.equal(codes.size, 5);
  assert.equal((await meOf(kit, "9000000003", "333333")).shop.team_code, null); // Raju
  assert.equal((await meOf(kit, "9000000001", "111111")).shop.team_code, null); // Imran
});

test("joining by team code makes a technician of that shop, who sees only the jobs they are involved in", async () => {
  const kit = await makeKit({ seed: "all" });
  const meena = await meOf(kit, "9000000002", "222222");
  const code = meena.shop.team_code as string;
  const otp = await start(kit, "Sonu", "9876500001");
  const typed = ` ${code.slice(0, 3).toLowerCase()} ${code.slice(3)} `;
  const res = await post(kit, "/api/signup/verify", {
    mobile: "9876500001",
    otp,
    kind: "team",
    team_code: typed,
  });
  assert.equal(res.statusCode, 200, res.body);
  const body = json<LoginResponse>(res);
  assert.equal(body.user.role, "technician");
  assert.deepEqual(
    { id: body.shop.id, kind: body.shop.kind, code: body.shop.team_code },
    { id: meena.shop.id, kind: "team", code: null },
  );
  const jobs = json<{ jobs: JobSummary[] }>(await get(kit, "/api/jobs", body.token)).jobs;
  // a new technician is involved in nothing yet, so the shop's jobs are not theirs to list
  assert.equal(jobs.length, 0);
  // The team code joins nothing else: a technician here is not a manager anywhere.
  const shops = await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM shop");
  assert.equal(shops[0]?.n, 13);
});

test("'team' with no code starts a new team: its person is the manager, and a teammate joins it by the code", async () => {
  const kit = await makeKit({ seed: "all" });
  const shopsBefore = (await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM shop"))[0]?.n;
  // No team_code at all, and an empty or blank one, all start a team.
  for (const [i, teamCode] of [undefined, "", "   "].entries()) {
    const mobile = `98765000${i}0`;
    const otp = await start(kit, `Owner ${i}`, mobile);
    const res = await post(kit, "/api/signup/verify", {
      mobile,
      otp,
      kind: "team",
      ...(teamCode !== undefined && { team_code: teamCode }),
      trade: "electrician",
    });
    assert.equal(res.statusCode, 200, res.body);
    const owner = json<LoginResponse>(res);
    assert.equal(owner.user.role, "manager");
    assert.equal(owner.shop.kind, "team");
    assert.match(owner.shop.team_code ?? "", /^[A-HJ-NP-Z2-9]{6}$/);
    assert.ok(owner.features.includes("hisaab"));
    const jobs = json<{ jobs: JobSummary[] }>(await get(kit, "/api/jobs", owner.token)).jobs;
    assert.deepEqual(jobs, []); // its own, empty shop
    const [row] = await kit.db.query<{ trade: string; name: string }>(
      "SELECT trade, name FROM shop WHERE id = $1",
      [owner.shop.id],
    );
    assert.deepEqual(row, { trade: "electrician", name: `Owner ${i}` });

    // A teammate joins with that code and is a technician of the new shop, not of Meena's.
    const mate = await start(kit, "Mate", `98765001${i}0`);
    const joined = json<LoginResponse>(
      await post(kit, "/api/signup/verify", {
        mobile: `98765001${i}0`,
        otp: mate,
        kind: "team",
        team_code: owner.shop.team_code,
      }),
    );
    assert.deepEqual([joined.user.role, joined.shop.id], ["technician", owner.shop.id]);
  }
  const shopsAfter = (await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM shop"))[0]?.n;
  assert.equal(Number(shopsAfter) - Number(shopsBefore), 3);
  const codes = await kit.db.query<{ team_code: string }>(
    "SELECT team_code FROM shop WHERE team_code IS NOT NULL",
  );
  assert.equal(new Set(codes.map((c) => c.team_code)).size, codes.length); // every code is its own
});

test("a team code of the wrong kind is a 400, and a wrong code is still 404", async () => {
  const kit = await makeKit();
  const otp = await start(kit, "Sonu", "9876500001");
  assert.equal(
    (
      await post(kit, "/api/signup/verify", {
        mobile: "9876500001",
        otp,
        kind: "team",
        team_code: 5,
      })
    ).statusCode,
    400,
  );
  assert.equal(
    (
      await post(kit, "/api/signup/verify", {
        mobile: "9876500001",
        otp,
        kind: "team",
        team_code: "NOSUCH",
      })
    ).statusCode,
    404,
  );
});

test("a wrong OTP is 401 bad_login and the right one still works after it", async () => {
  const kit = await makeKit();
  const otp = await start(kit, "Javed", "9876543210");
  const wrong = otp === "000000" ? "000001" : "000000";
  const bad = await post(kit, "/api/signup/verify", {
    mobile: "9876543210",
    otp: wrong,
    kind: "solo",
  });
  assert.equal(bad.statusCode, 401);
  assert.deepEqual(json(bad), { error: "bad_login" });
  // A verify with no sign-up before it, and an unreadable number, get the same answer.
  for (const mobile of ["9876543299", "abc"]) {
    const r = await post(kit, "/api/signup/verify", { mobile, otp, kind: "solo" });
    assert.equal(r.statusCode, 401, mobile);
  }
  const ok = await post(kit, "/api/signup/verify", { mobile: "9876543210", otp, kind: "solo" });
  assert.equal(ok.statusCode, 200);
});

test("ten wrong tries use up a sign-up OTP, even the right one then fails; a new sign-up gives another", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off" } });
  const otp = await start(kit, "Javed", "9876543210");
  const wrong = otp === "000000" ? "000001" : "000000";
  const verify = (code: string) =>
    post(kit, "/api/signup/verify", { mobile: "9876543210", otp: code, kind: "solo" });
  for (let i = 0; i < 10; i++) assert.equal((await verify(wrong)).statusCode, 401);
  assert.equal((await verify(otp)).statusCode, 401, "the OTP is gone");
  const again = await start(kit, "Javed", "9876543210");
  assert.equal((await verify(again)).statusCode, 200);
});

test("a burst of verifies cannot slip the right OTP past the cap", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off" } });
  const otp = await start(kit, "Javed", "9876543210");
  const wrong = otp === "000000" ? "000001" : "000000";
  const verify = (code: string) =>
    post(kit, "/api/signup/verify", { mobile: "9876543210", otp: code, kind: "solo" });
  const codes = [...Array(10).fill(wrong), ...Array(20).fill(otp)];
  // In-process Postgres answers at once; a real one does not. 1 ms a query lets the verifies overlap.
  const query = kit.db.query;
  kit.db.query = async (text, params) => {
    const rows = await query(text, params);
    await new Promise((r) => setTimeout(r, 1));
    return rows as never;
  };
  const res = await Promise.all(codes.map(verify)).finally(() => {
    kit.db.query = query;
  });
  // The right ones arrive after the tenth wrong try, so none may pass.
  assert.equal(res.filter((r) => r.statusCode === 200).length, 0);
});

test("nine wrong tries leave the OTP good", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off" } });
  const otp = await start(kit, "Javed", "9876543210");
  const wrong = otp === "000000" ? "000001" : "000000";
  for (let i = 0; i < 9; i++)
    assert.equal(
      (await post(kit, "/api/signup/verify", { mobile: "9876543210", otp: wrong, kind: "solo" }))
        .statusCode,
      401,
    );
  const ok = await post(kit, "/api/signup/verify", { mobile: "9876543210", otp, kind: "solo" });
  assert.equal(ok.statusCode, 200);
});

test("a sign-up OTP with spaces around it verifies, as the mock's does", async () => {
  const kit = await makeKit();
  const otp = await start(kit, "Javed", "9876543210");
  const ok = await post(kit, "/api/signup/verify", {
    mobile: "9876543210",
    otp: ` ${otp} `,
    kind: "solo",
  });
  assert.equal(ok.statusCode, 200);
});

test("a test OTP expires after ten minutes", async () => {
  const kit = await makeKit();
  const otp = await start(kit, "Javed", "9876543210");
  kit.clock.advance(10 * 60_000);
  const r = await post(kit, "/api/signup/verify", { mobile: "9876543210", otp, kind: "solo" });
  assert.equal(r.statusCode, 401);
});

test("a second sign-up for a number replaces the first OTP", async () => {
  const kit = await makeKit();
  let first = await start(kit, "Javed", "9876543210");
  let second = await start(kit, "Javed", "9876543210");
  while (second === first) {
    first = second;
    second = await start(kit, "Javed", "9876543210");
  }
  const old = await post(kit, "/api/signup/verify", {
    mobile: "9876543210",
    otp: first,
    kind: "solo",
  });
  assert.equal(old.statusCode, 401);
  const now = await post(kit, "/api/signup/verify", {
    mobile: "9876543210",
    otp: second,
    kind: "solo",
  });
  assert.equal(now.statusCode, 200);
});

test("five wrong verifies in a minute from one address: the sixth is 429, another address is still checked", async () => {
  const kit = await makeKit();
  const otp = await start(kit, "Javed", "9876543210");
  const wrong = otp === "000000" ? "000001" : "000000";
  for (let i = 0; i < 5; i++) {
    const r = await post(kit, "/api/signup/verify", {
      mobile: "9876543210",
      otp: wrong,
      kind: "solo",
    });
    assert.equal(r.statusCode, 401);
  }
  const sixth = await post(kit, "/api/signup/verify", { mobile: "9876543210", otp, kind: "solo" });
  assert.equal(sixth.statusCode, 429);
  assert.deepEqual(json(sixth), { error: "slow_down" });
  const other = await post(
    kit,
    "/api/signup/verify",
    { mobile: "9876543210", otp, kind: "solo" },
    "10.0.0.2",
  );
  assert.equal(other.statusCode, 200);
});

test("wrong team codes count as wrong tries", async () => {
  const kit = await makeKit();
  const otp = await start(kit, "Sonu", "9876500001");
  for (let i = 0; i < 5; i++) {
    const r = await post(kit, "/api/signup/verify", {
      mobile: "9876500001",
      otp,
      kind: "team",
      team_code: `ZZZZZ${i + 2}`,
    });
    assert.equal(r.statusCode, 404);
  }
  const sixth = await post(kit, "/api/signup/verify", {
    mobile: "9876500001",
    otp,
    kind: "team",
    team_code: "ZZZZZZ",
  });
  assert.equal(sixth.statusCode, 429);
});

test("more than five sign-ups for one number in a minute from one address is 429", async () => {
  const kit = await makeKit();
  for (let i = 0; i < 5; i++) await start(kit, "Javed", "9876543210");
  const sixth = await post(kit, "/api/signup", { name: "Javed", mobile: "9876543210" });
  assert.equal(sixth.statusCode, 429);
  kit.clock.advance(60_000);
  await start(kit, "Javed", "9876543210");
});

test("a number that has an account is 409 mobile_taken and gets no OTP", async () => {
  const kit = await makeKit({ seed: "all" });
  for (const mobile of ["90000 00001", "+91 9000000003", "09000010002"]) {
    const r = await post(kit, "/api/signup", { name: "Someone", mobile });
    assert.equal(r.statusCode, 409, mobile);
    assert.deepEqual(json(r), { error: "mobile_taken" });
  }
  // Taken between the two steps: the verify refuses it and makes nothing.
  const otp = await start(kit, "Javed", "9876543210");
  const shop = (await kit.db.query<{ id: number }>("SELECT id FROM shop LIMIT 1"))[0]?.id;
  await kit.db.query(
    `INSERT INTO "user" (shop_id, name, phone, otp, role) VALUES ($1, 'Other', '9876543210', '9999', 'solo')`,
    [shop],
  );
  const users = await kit.db.query('SELECT id FROM "user"');
  const r = await post(kit, "/api/signup/verify", { mobile: "9876543210", otp, kind: "solo" });
  assert.equal(r.statusCode, 409);
  assert.deepEqual(json(r), { error: "mobile_taken" });
  assert.equal((await kit.db.query('SELECT id FROM "user"')).length, users.length);
});

test("a team code no team has is 404 bad_team_code; the right code works after it", async () => {
  const kit = await makeKit();
  const otp = await start(kit, "Sonu", "9876500001");
  for (const team_code of ["ABCDEF", "12"]) {
    const r = await post(kit, "/api/signup/verify", {
      mobile: "9876500001",
      otp,
      kind: "team",
      team_code,
    });
    assert.equal(r.statusCode, 404, team_code);
    assert.deepEqual(json(r), { error: "bad_team_code" });
  }
  const code = (await meOf(kit, "9000000002", "222222")).shop.team_code;
  const ok = await post(kit, "/api/signup/verify", {
    mobile: "9876500001",
    otp,
    kind: "team",
    team_code: code,
  });
  assert.equal(ok.statusCode, 200);
});

test("LOGIN_LIMITS=off does not lift the team-code guess cap: guesses end in 429", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off" } });
  const otp = await start(kit, "Sonu", "9876500001");
  const codes: number[] = [];
  for (let i = 0; i < 80; i++) {
    const r = await post(kit, "/api/signup/verify", {
      mobile: "9876500001",
      otp,
      kind: "team",
      team_code: `AAAA${String(i).padStart(2, "0")}`,
    });
    codes.push(r.statusCode);
  }
  assert.ok(codes.includes(429), "a guessing loop is cut off");
});

test("malformed requests are 400", async () => {
  const kit = await makeKit();
  for (const body of [
    {},
    { name: "Javed" },
    { name: "", mobile: "9876543210" },
    { name: "   ", mobile: "9876543210" },
    { name: "J".repeat(41), mobile: "9876543210" },
    { name: "Javed", mobile: "12345" },
    { name: "Javed", mobile: 9876543210 },
  ]) {
    assert.equal((await post(kit, "/api/signup", body)).statusCode, 400, JSON.stringify(body));
  }
  const otp = await start(kit, "Javed", "9876543210");
  for (const body of [
    { mobile: "9876543210", otp },
    { mobile: "9876543210", otp, kind: "boss" },
    { mobile: "9876543210", otp, kind: "solo", trade: "astronaut" },
    { mobile: "9876543210", otp: 1234, kind: "solo" },
  ]) {
    const r = await post(kit, "/api/signup/verify", body);
    assert.equal(r.statusCode, 400, JSON.stringify(body));
  }
});

test("a new solo user sees none of the sample shops' data, and saves into a shop of their own", async () => {
  const kit = await makeKit({ seed: "all" });
  const otp = await start(kit, "Javed", "9876543210");
  const body = json<LoginResponse>(
    await post(kit, "/api/signup/verify", { mobile: "9876543210", otp, kind: "solo" }),
  );
  const t = body.token;
  const empty = json(await get(kit, "/api/jobs", t)) as { jobs: unknown[]; groups: unknown[] };
  assert.deepEqual([empty.jobs, empty.groups], [[], []]);
  const sample = await kit.db.query<{ id: number }>("SELECT id FROM job ORDER BY id LIMIT 3");
  for (const { id } of sample) {
    const r = await get(kit, `/api/jobs/${id}`, t);
    assert.equal(r.statusCode, 404);
  }
  const history = await kit.say(t, { text: "Sharma ji ke yahan pehle kya kiya tha?" });
  assert.equal(history.card?.kind === "answer" ? history.card.list.length : -1, 0);

  const before = await kit.db.query<{ n: number }>(
    "SELECT count(*) AS n FROM job WHERE shop_id <> $1",
    [body.shop.id],
  );
  const saved = await kit.say(t, {
    text: "Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye.",
  });
  assert.equal(saved.card?.kind, "saved");
  const jobs = json<{ jobs: JobSummary[] }>(await get(kit, "/api/jobs", t)).jobs;
  assert.deepEqual(
    jobs.map((j) => [j.number, j.total]),
    [[1, 450]],
  );
  const after = await kit.db.query<{ n: number }>(
    "SELECT count(*) AS n FROM job WHERE shop_id <> $1",
    [body.shop.id],
  );
  assert.deepEqual(after, before);
});

test("seeded logins still work around sign-ups", async () => {
  const kit = await makeKit({ seed: "all" });
  await start(kit, "Javed", "9876543210");
  const otp = await start(kit, "Sonu", "9876500001");
  await post(kit, "/api/signup/verify", { mobile: "9876500001", otp, kind: "solo" });
  for (const l of [...TEAM_LOGINS, ...JUDGE_KITS.flatMap((k) => [k.imran, k.raju, k.meena])]) {
    const me = await meOf(kit, l.phone, l.otp);
    assert.equal(me.user.name, l.name);
    assert.equal(me.user.role, l.role);
  }
});

test("a sign-up survives a restart: another app over the same database verifies the OTP the first gave", async () => {
  const kit = await makeKit();
  const otp = await start(kit, "Javed", "9876543210");
  // a restart, or a second instance: nothing of the first app's memory is shared
  const second = buildApp({
    db: kit.db,
    now: () => new Date(kit.clock.get()),
    env: {},
    fetch,
  });
  await second.ready();
  const ok = await second.inject({
    method: "POST",
    url: "/api/signup/verify",
    payload: { mobile: "9876543210", otp, kind: "solo" },
    remoteAddress: "10.0.0.2",
  });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal(
    (await kit.db.query("SELECT 1 FROM signup_pending")).length,
    0,
    "the OTP is used up",
  );
  // the account exists for the first app too, and its OTP cannot be used again
  assert.equal((await meOf(kit, "9876543210", otp)).user.name, "Javed");
  const again = await post(kit, "/api/signup/verify", { mobile: "9876543210", otp, kind: "solo" });
  assert.equal(again.statusCode, 401);
  await second.close();
});

test("a verify that fails keeps the OTP for another try; an expired one is cleared by the next sign-up", async () => {
  const kit = await makeKit();
  const otp = await start(kit, "Javed", "9876543210");
  const noTeam = await post(kit, "/api/signup/verify", {
    mobile: "9876543210",
    otp,
    kind: "team",
    team_code: "NOSUCH",
  });
  assert.equal(noTeam.statusCode, 404);
  assert.equal((await kit.db.query("SELECT 1 FROM signup_pending")).length, 1);
  kit.clock.advance(10 * 60_000);
  await start(kit, "Hari", "9876500000");
  const rows = await kit.db.query<{ mobile: string }>("SELECT mobile FROM signup_pending");
  assert.deepEqual(rows, [{ mobile: "9876500000" }], "Javed's expired OTP is gone");
});

test("sign-up: the OTP is not in the reply unless the server is told to put it there", async () => {
  const kit = await makeKit({ seed: false, env: { SIGNUP_OTP_IN_REPLY: "false" } });
  const res = await post(kit, "/api/signup", { name: "Javed", mobile: "9876543210" });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(json(res), { sent: true });
  assert.ok(!res.body.includes("otp"));
  // the code is still stored for the verify step
  const rows = await kit.db.query<{ otp: string }>(
    "SELECT otp FROM signup_pending WHERE mobile = $1",
    ["9876543210"],
  );
  assert.match(rows[0]?.otp ?? "", /^\d{6}$/);
});

test("shop_name names a new shop, is ignored on a join, and a role field is ignored", async () => {
  const kit = await makeKit();
  const verify = async (mobile: string, extra: object) => {
    const otp = await start(kit, "Asha", mobile);
    return post(kit, "/api/signup/verify", { mobile, otp, ...extra });
  };
  const solo = json<LoginResponse>(
    await verify("9876500001", { kind: "solo", shop_name: "  Asha Works ", role: "manager" }),
  );
  assert.equal(solo.shop.name, "Asha Works");
  assert.equal(solo.user.role, "solo");
  const team = json<LoginResponse>(
    await verify("9876500002", { kind: "team", shop_name: "Big Shop", role: "technician" }),
  );
  assert.equal(team.shop.name, "Big Shop");
  assert.equal(team.user.role, "manager");
  const join = json<LoginResponse>(
    await verify("9876500003", {
      kind: "team",
      team_code: team.shop.team_code,
      shop_name: "x".repeat(99), // not even checked on a join
      role: "manager",
    }),
  );
  assert.equal(join.shop.id, team.shop.id);
  assert.equal(join.shop.name, "Big Shop");
  assert.equal(join.user.role, "technician");
  assert.equal(
    (await verify("9876500004", { kind: "team", team_code: "NOSUCH", shop_name: "Y" })).statusCode,
    404,
  );
  for (const [i, shop_name] of ["   ", "x".repeat(61), "a\u0007b", "a\nb", 5].entries()) {
    const r = await verify(`98765001${i}0`, { kind: "solo", shop_name });
    assert.equal(r.statusCode, 400, String(shop_name));
  }
});
