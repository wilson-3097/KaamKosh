// The final reviews' findings (28 Nov): correctness and security, then efficiency, through the real routes.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { SAMPLES } from "@kaamkosh/shared/samples";
import type { JobDetail, JobSummary, SayResponse } from "@kaamkosh/shared/types";
import { SESSION_MAX_DAYS } from "./config.ts";
import { purgeOld } from "./db.ts";
import { sessionIdOf } from "./routes/auth.ts";
import { closeTestDb, type Kit, makeKit } from "./testkit.ts";

after(closeTestDb);

const S = (n: number) => (SAMPLES[n - 1] as (typeof SAMPLES)[number]).latin;
const MEENA = ["9000000002", "222222"] as const;
const RAJU = ["9000000003", "333333"] as const;
const CLOSED = "This job is closed. Ask the manager.";
const CHANGED = "That job changed since. Say a new update.";

const call = (
  kit: Kit,
  token: string,
  method: "GET" | "POST" | "PATCH",
  url: string,
  payload?: object,
) => kit.app.inject({ method, url, headers: { authorization: `Bearer ${token}` }, payload });
const sayRes = (r: { body: string }) => JSON.parse(r.body) as SayResponse;
async function jobOf(kit: Kit, token: string, number: number): Promise<JobSummary> {
  const list = async (t: string) =>
    (JSON.parse((await call(kit, t, "GET", "/api/jobs")).body) as { jobs: JobSummary[] }).jobs;
  // a technician's list holds only their own jobs: a job not on it is looked up on the manager's
  const own = (await list(token)).find((j) => j.number === number);
  return (own ??
    (await list(await kit.login(...MEENA))).find((j) => j.number === number)) as JobSummary;
}
async function pageOf(kit: Kit, token: string, number: number): Promise<JobDetail> {
  const id = (await jobOf(kit, token, number)).id;
  return JSON.parse((await call(kit, token, "GET", `/api/jobs/${id}`)).body) as JobDetail;
}

test("1: a payment said with a status does not get past the lock of a confirmed job", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  assert.equal((await kit.say(meena, { text: S(10) })).reply?.en, "2 jobs confirmed.");
  const j = await jobOf(kit, raju, 134);
  for (const text of ["1500 rupaye mile, kaam chalu hai", "1500 rupaye mile, parts ka wait"]) {
    const r = await kit.say(raju, { text, screen: "job", job_id: String(j.id) });
    assert.equal(r.reply?.en, CLOSED, text);
  }
  const after = await jobOf(kit, raju, 134);
  assert.deepEqual([after.status, after.confirmed], ["completed", true]);
  // With no status it is still a payment note, allowed on the confirmed job.
  const pay = await kit.say(raju, { text: "600 rupaye mile", screen: "job", job_id: String(j.id) });
  assert.equal(pay.card?.kind, "saved");
});

test("side bug: a pending amount that is not the job's total says the job's total, and the tap pays it", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const r = await kit.say(meena, {
    text: "Verma ji ki Activa, kaam ho gaya, gaadi de di, 800 rupaye baaki",
  });
  assert.equal(r.card?.kind, "saved");
  const job = r.card?.kind === "saved" ? r.card.job : null;
  assert.ok(job);
  assert.match(r.reply?.en ?? "", new RegExp(`Job total ₹${job.total}\\.`));
  assert.notEqual(job.total, 800);
  const tap = sayRes(
    await call(kit, meena, "POST", `/api/jobs/${job.id}/payment`, { client_id: "p1" }),
  );
  assert.equal(
    tap.card?.kind === "saved" && tap.card.changes.find((c) => c.field === "amount")?.value,
    job.total,
  );
});

test("2: a cost request the manager answered is neither undone nor corrected", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  await kit.say(raju, { text: S(4) });
  const ask = (await pageOf(kit, meena, 141)).timeline[0];
  assert.equal(ask?.decision, "pending");
  const ok = await call(kit, meena, "POST", `/api/updates/${ask?.id}/decision`, {
    client_id: "d1",
    decision: "approved",
  });
  assert.equal(sayRes(ok).card?.kind, "saved");
  assert.equal((await kit.say(raju, { text: "hata do" })).reply?.en, CHANGED);
  assert.equal((await kit.say(raju, { text: "nahi, amount 5000 hai" })).reply?.en, CHANGED);
  const row = (await pageOf(kit, meena, 141)).timeline[0];
  assert.deepEqual(
    [row?.id, row?.deleted_at, row?.amount, row?.decision],
    [ask?.id, null, 1500, "approved"],
  );

  // A correction made before the answer is not undone after it either.
  await kit.say(raju, {
    text: "job 140 ka clutch plate ghis gaya, naya lagana padega, 2000 ka kharcha",
  });
  await kit.say(raju, { text: "nahi, amount 1800 hai" });
  const ask2 = (await pageOf(kit, meena, 140)).timeline[0];
  assert.deepEqual([ask2?.amount, ask2?.decision], [1800, "pending"]);
  await call(kit, meena, "POST", `/api/updates/${ask2?.id}/decision`, {
    client_id: "d2",
    decision: "approved",
  });
  assert.equal((await kit.say(raju, { text: "hata do" })).reply?.en, CHANGED);
  assert.equal((await pageOf(kit, meena, 140)).timeline[0]?.amount, 1800);
});

test("3: a NUL byte anywhere a request carries text is a 400, never a 500", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const meena = await kit.login(...MEENA);
  const NUL = "\u0000";
  assert.equal((await kit.sayRaw(raju, { text: `job 141 kaam chalu${NUL}` })).status, 400);
  assert.equal(
    (await kit.sayRaw(raju, { client_id: `a${NUL}`, text: "job 141 kaam chalu" })).status,
    400,
  );
  const id = (await jobOf(kit, raju, 141)).id;
  const patch = await call(kit, raju, "PATCH", `/api/jobs/${id}`, {
    client_id: "e1",
    field: "complaint",
    value: `brake${NUL}`,
  });
  assert.equal(patch.statusCode, 400);
  assert.equal(
    (await call(kit, raju, "POST", "/api/undo", { client_id: `u${NUL}` })).statusCode,
    400,
  );
  assert.equal(
    (await call(kit, meena, "POST", "/api/ask", { client_id: "q1", text: `kitna kamaya${NUL}` }))
      .statusCode,
    400,
  );
  const signup = await kit.app.inject({
    method: "POST",
    url: "/api/signup",
    payload: { name: `Sonu${NUL}`, mobile: "9876500001" },
  });
  assert.equal(signup.statusCode, 400);
});

const SPEECH = { SARVAM_API_KEY: "sarvam-test" };
const AUDIO = { bytes: new Uint8Array(2000), type: "audio/webm", name: "a.webm" };
const heard = (transcript: string) => new Response(JSON.stringify({ transcript }), { status: 200 });

test("3, 10: a speech transcript loses NUL bytes and is cut to 300 characters", async () => {
  const kit = await makeKit({ env: SPEECH });
  const raju = await kit.login(...RAJU);
  kit.respond(() => heard("job 141 kaam\u0000 chalu hai"));
  const r = await kit.sayRaw(raju, { source: "voice" }, AUDIO);
  assert.equal(r.status, 200);
  assert.equal((r.body as SayResponse).transcript, "job 141 kaam chalu hai");

  const long = `job 141 ${"कार्बोरेटर साफ किया ".repeat(30)}`;
  kit.respond(() => heard(long));
  const l = (await kit.sayRaw(raju, { source: "voice" }, AUDIO)).body as SayResponse;
  const count = Array.from(l.transcript ?? "").length;
  assert.ok(count > 280 && count <= 300, `cut between words at or under 300, not ${count}`);
});

// A number that signed up: its OTP was handed to one person, so wrong tries on it count. (The seeded numbers' OTPs
// are published; see the next test.)
async function signedUp(kit: Awaited<ReturnType<typeof makeKit>>, mobile: string): Promise<string> {
  const res = await kit.app.inject({
    method: "POST",
    url: "/api/signup",
    payload: { name: "Sonu", mobile },
    remoteAddress: "10.7.7.7",
  });
  assert.equal(res.statusCode, 200);
  // With SHOW_OTP=false the reply has no code: it is read from the pending row.
  const otp = (
    await kit.db.query<{ otp: string }>(`SELECT otp FROM signup_pending WHERE mobile = $1`, [
      mobile,
    ])
  )[0]?.otp as string;
  await kit.app.inject({
    method: "POST",
    url: "/api/signup/verify",
    payload: { mobile, otp, kind: "solo" },
    remoteAddress: "10.7.7.7",
  });
  return otp;
}

test("5: with SHOW_OTP=false, wrong OTPs are limited per number whatever the address, and junk numbers do not reset the count", async () => {
  const kit = await makeKit({ env: { SHOW_OTP: "false" } });
  const login = (otp: string, ip: string, mobile: string) =>
    kit.app.inject({
      method: "POST",
      url: "/api/login",
      payload: { mobile, otp },
      remoteAddress: ip,
    });
  const mine = "9876500101";
  const right = await signedUp(kit, mine);
  const wrong = right === "000000" ? "000001" : "000000";
  for (let i = 0; i < 20; i++)
    assert.equal((await login(wrong, `10.1.${i % 4}.1`, mine)).statusCode, 401, `try ${i}`);
  const locked = await login(right, "10.9.9.9", mine);
  assert.equal(locked.statusCode, 429);
  assert.ok(Number(locked.headers["retry-after"]) > 60);
  // Another number is not affected.
  assert.equal((await login("333333", "10.9.9.9", "9000000003")).statusCode, 200);

  // Five wrong tries from one address, then junk logins from it: the count holds.
  for (let i = 0; i < 5; i++) await login("000000", "10.2.0.1", "9000000004");
  for (let i = 0; i < 50; i++) await login("000000", "10.2.0.1", `junk${i}`);
  assert.equal((await login("444444", "10.2.0.1", "9000000004")).statusCode, 429);
});

// S1 (28 Nov review): the demo and judge numbers' OTPs are in the README, so a stranger's wrong tries on them
// protect nothing and used to lock the real judge out for an hour. Their own address's limits still hold.
test("5: wrong tries from strangers do not lock a published login; an address that keeps guessing is still stopped", async () => {
  const kit = await makeKit({ seed: "all" });
  const login = (otp: string, ip: string, mobile: string) =>
    kit.app.inject({
      method: "POST",
      url: "/api/login",
      payload: { mobile, otp },
      remoteAddress: ip,
    });
  const published = ["9000000001", "9000010001", "9000020002", "9000030003"];
  for (const mobile of published)
    for (let i = 0; i < 25; i++)
      assert.equal(
        (await login("000000", `10.${20 + (i % 5)}.${published.indexOf(mobile)}.1`, mobile))
          .statusCode,
        401,
        `${mobile} try ${i}`,
      );
  assert.equal((await login("111111", "10.99.0.1", "9000000001")).statusCode, 200);
  assert.equal((await login("710001", "10.99.0.2", "9000010001")).statusCode, 200);
  // One address that only guesses is still stopped by the per-address limit.
  let stopped = false;
  for (let i = 0; i < 40 && !stopped; i++)
    stopped =
      (await login("000000", "10.98.0.1", `9100000${String(i).padStart(3, "0")}`)).statusCode ===
      429;
  assert.equal(stopped, true);
});

test("5: a sign-up OTP has six digits, as the OTP boxes take, and logs in later", async () => {
  const kit = await makeKit();
  const res = await kit.app.inject({
    method: "POST",
    url: "/api/signup",
    payload: { name: "Sonu", mobile: "9876500002" },
  });
  const { otp } = JSON.parse(res.body) as { otp: string };
  assert.match(otp, /^\d{6}$/);
  const v = await kit.app.inject({
    method: "POST",
    url: "/api/signup/verify",
    payload: { mobile: "9876500002", otp, kind: "solo" },
  });
  assert.equal(v.statusCode, 200);
  await kit.login("9876500002", otp);
});

test("6: sign-up is limited per address, a taken number included, and wrong team codes across numbers", async () => {
  const kit = await makeKit();
  const post = (url: string, payload: object, ip = "10.3.0.1") =>
    kit.app.inject({ method: "POST", url, payload, remoteAddress: ip });
  const codes: number[] = [];
  for (let i = 0; i < 25; i++)
    codes.push(
      (await post("/api/signup", { name: "A", mobile: `98765${String(i).padStart(5, "0")}` }))
        .statusCode,
    );
  assert.ok(codes.includes(429), "one address cannot ask for OTPs without end");
  // Now even a registered number answers 429, not 409: it cannot be tested from here.
  assert.equal((await post("/api/signup", { name: "A", mobile: "9000000002" })).statusCode, 429);

  // Wrong team codes, each from a fresh number, from one address.
  const team: number[] = [];
  for (let i = 0; i < 15; i++) {
    const mobile = `97765${String(i).padStart(5, "0")}`;
    const s = await post("/api/signup", { name: "B", mobile }, `10.4.${i}.1`);
    const { otp } = JSON.parse(s.body) as { otp: string };
    team.push(
      (
        await post(
          "/api/signup/verify",
          { mobile, otp, kind: "team", team_code: `ZZ${i}` },
          "10.5.0.1",
        )
      ).statusCode,
    );
  }
  assert.equal(team[0], 404);
  assert.ok(team.includes(429), "team codes cannot be guessed across numbers");
});

test("7: an undo is refused once someone else typed an edit on the job", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const made = await kit.say(raju, { text: "naya job, Gupta ji ki Alto, brake nahi lag rahe" });
  const id = made.card?.kind === "saved" ? made.card.job.id : 0;
  const edit = await call(kit, meena, "PATCH", `/api/jobs/${id}`, {
    client_id: "e1",
    field: "complaint",
    value: "brake fail",
  });
  assert.equal(sayRes(edit).card?.kind, "saved");
  assert.equal((await kit.say(raju, { text: "hata do" })).reply?.en, CHANGED);
  assert.equal((await call(kit, raju, "GET", `/api/jobs/${id}`)).statusCode, 200);

  // An update, then someone else's typed rename of its customer.
  await kit.say(raju, { text: S(5) });
  const j141 = await jobOf(kit, raju, 141);
  await call(kit, meena, "PATCH", `/api/jobs/${j141.id}`, {
    client_id: "e2",
    field: "customer",
    value: "Sharma sahab",
  });
  assert.equal((await kit.say(raju, { text: "hata do" })).reply?.en, CHANGED);
  // The speaker's own later edit is their newest change, and is undone.
  await call(kit, raju, "PATCH", `/api/jobs/${j141.id}`, {
    client_id: "e3",
    field: "complaint",
    value: "brake",
  });
  assert.equal(
    sayRes(await call(kit, raju, "POST", "/api/undo", { client_id: "u1" })).card?.kind,
    "done",
  );
});

test("8: a technician cannot mark a payment received by tap; the manager's tap is undone, not after a confirm", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  await kit.say(raju, { text: "job 133, 1500 rupaye baaki" });
  await kit.say(meena, { text: S(10) });
  const j = await jobOf(kit, raju, 133);
  const refused = sayRes(
    await call(kit, raju, "POST", `/api/jobs/${j.id}/payment`, { client_id: "p1" }),
  );
  assert.equal(refused.card?.kind, "error");
  assert.equal(refused.reply?.en, "Only the manager can do this.");
  assert.equal((await jobOf(kit, meena, 133)).payment, "pending");

  // The manager's tap is saved and undone by the manager.
  const tap = sayRes(
    await call(kit, meena, "POST", `/api/jobs/${j.id}/payment`, { client_id: "p2" }),
  );
  assert.equal(tap.card?.kind, "saved");
  const undo = sayRes(await call(kit, meena, "POST", "/api/undo", { client_id: "u1" }));
  assert.equal(undo.card?.kind, "done");
  assert.equal((await jobOf(kit, meena, 133)).payment, "pending");
});

test("9: a client_id is once only per route: another route refuses it", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const said = await kit.sayRaw(meena, { client_id: "same", text: "job 141 kaam chalu hai" });
  assert.equal(said.status, 200);
  assert.equal(
    (await call(kit, meena, "POST", "/api/undo", { client_id: "same" })).statusCode,
    400,
  );
  assert.equal(
    (await call(kit, meena, "POST", "/api/jobs/confirm", { client_id: "same" })).statusCode,
    400,
  );
  assert.equal(
    (await call(kit, meena, "POST", "/api/ask", { client_id: "same", text: "kitna kamaya" }))
      .statusCode,
    400,
  );
  // The same route still replays.
  assert.equal(
    (await kit.sayRaw(meena, { client_id: "same", text: "job 141 kaam chalu hai" })).status,
    200,
  );
  // And the job got one update.
  const page = await pageOf(kit, meena, 141);
  assert.equal(page.timeline.filter((t) => t.transcript === "job 141 kaam chalu hai").length, 1);
});

test("a cross-origin app can read Retry-After", async () => {
  const kit = await makeKit({ env: { CORS_ORIGINS: "https://app.test" } });
  const r = await kit.app.inject({
    method: "POST",
    url: "/api/login",
    payload: { mobile: "9000000001", otp: "000000" },
    headers: { origin: "https://app.test" },
  });
  assert.match(String(r.headers["access-control-expose-headers"]), /Retry-After/);
});

test("the polled GETs carry a weak ETag and answer 304 when nothing changed", async () => {
  const kit = await makeKit({ env: { CORS_ORIGINS: "https://app.test" } });
  const meena = await kit.login(...MEENA);
  const id = (await jobOf(kit, meena, 141)).id;
  for (const url of ["/api/jobs", `/api/jobs/${id}`, "/api/summary", "/api/hisaab"]) {
    const first = await call(kit, meena, "GET", url);
    const tag = String(first.headers.etag);
    assert.match(tag, /^W\/"[\w-]+"$/, url);
    const again = await kit.app.inject({
      method: "GET",
      url,
      headers: {
        authorization: `Bearer ${meena}`,
        "if-none-match": tag,
        origin: "https://app.test",
      },
    });
    assert.equal(again.statusCode, 304, url);
    assert.equal(again.body, "", url);
    assert.match(String(again.headers["access-control-expose-headers"]), /ETag/);
  }
  const before = String((await call(kit, meena, "GET", "/api/jobs")).headers.etag);
  await kit.say(meena, { text: "job 141 kaam chalu hai" });
  const changed = await kit.app.inject({
    method: "GET",
    url: "/api/jobs",
    headers: { authorization: `Bearer ${meena}`, "if-none-match": before },
  });
  assert.equal(changed.statusCode, 200);
  assert.notEqual(String(changed.headers.etag), before);
});

test("the purge deletes request_log rows over 7 days old and sessions idle over 30 days, and nothing newer", async () => {
  const kit = await makeKit();
  const old = await kit.login(...RAJU);
  const fresh = await kit.login(...MEENA);
  await kit.say(old, { client_id: "r-old", text: "job 141 kaam chalu hai" });
  await kit.say(fresh, { client_id: "r-new", text: "job 140 kaam chalu hai" });
  const now = new Date(kit.clock.get());
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
  await kit.db.query("UPDATE request_log SET created_at = $1 WHERE client_id = 'r-old'", [
    daysAgo(8),
  ]);
  await kit.db.query("UPDATE request_log SET created_at = $1 WHERE client_id = 'r-new'", [
    daysAgo(6),
  ]);
  await kit.db.query("UPDATE session SET last_seen_at = $2 WHERE id = $1", [
    sessionIdOf(old),
    daysAgo(31),
  ]);
  await kit.db.query("UPDATE session SET last_seen_at = $2 WHERE id = $1", [
    sessionIdOf(fresh),
    daysAgo(29),
  ]);
  await purgeOld(kit.db, now);
  const logs = await kit.db.query<{ client_id: string }>(
    "SELECT client_id FROM request_log ORDER BY client_id",
  );
  assert.deepEqual(
    logs.map((r) => r.client_id),
    ["r-new"],
  );
  assert.equal((await call(kit, old, "GET", "/api/me")).statusCode, 401);
  assert.equal((await call(kit, fresh, "GET", "/api/me")).statusCode, 200);
});

test("the purge also deletes sessions older than SESSION_MAX_DAYS, however lately they were used", async () => {
  const kit = await makeKit();
  const long = await kit.login(...RAJU);
  const young = await kit.login(...MEENA);
  const now = new Date(kit.clock.get());
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
  await kit.db.query("UPDATE session SET created_at = $2 WHERE id = $1", [
    sessionIdOf(long),
    daysAgo(SESSION_MAX_DAYS + 1),
  ]);
  await kit.db.query("UPDATE session SET created_at = $2 WHERE id = $1", [
    sessionIdOf(young),
    daysAgo(SESSION_MAX_DAYS - 1),
  ]);
  await purgeOld(kit.db, now);
  const left = await kit.db.query("SELECT 1 FROM session");
  assert.equal(left.length, 1);
  assert.equal((await call(kit, young, "GET", "/api/me")).statusCode, 200);
});

test("one Hisaab call has at most two queries in flight, so it cannot take the whole pool", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const db = kit.db as { query: (...a: unknown[]) => Promise<unknown> };
  const query = db.query.bind(db);
  let now = 0;
  let peak = 0;
  db.query = async (...a) => {
    peak = Math.max(peak, ++now);
    try {
      return await query(...a);
    } finally {
      now--;
    }
  };
  const r = await call(kit, meena, "GET", "/api/hisaab");
  db.query = query;
  assert.equal(r.statusCode, 200);
  assert.ok(peak <= 2, `peak ${peak}`);
});

test("the purge also deletes sign-ups whose OTP has expired, and keeps the others", async () => {
  const kit = await makeKit();
  const now = new Date(kit.clock.get());
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
  await kit.db.query(
    `INSERT INTO signup_pending (mobile, name, otp, created_at) VALUES
       ('9876500001', 'Old', '111111', $1), ('9876500002', 'New', '222222', $2)`,
    [ago(10 * 60_000 + 1_000), ago(9 * 60_000)],
  );
  await purgeOld(kit.db, now);
  const rows = await kit.db.query<{ mobile: string }>("SELECT mobile FROM signup_pending");
  assert.deepEqual(rows, [{ mobile: "9876500002" }]);
});
