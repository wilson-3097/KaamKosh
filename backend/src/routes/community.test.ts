// Community: the GET shape, the technician's limits, an offer taken once, phones and the actions list.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Community, CommunityAction, CommunityOffer } from "@kaamkosh/shared/types";
import { fakeOtp } from "../otp/fake.ts";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);
type Kit = Awaited<ReturnType<typeof makeKit>>;
const call = async (kit: Kit, t: string, method: "GET" | "POST", url: string, payload?: object) => {
  const r = await kit.app.inject({
    method,
    url,
    headers: { authorization: `Bearer ${t}` },
    ...(payload ? { payload } : {}),
  });
  return { status: r.statusCode, body: r.body ? JSON.parse(r.body) : null };
};
const get = async (kit: Kit, t: string) =>
  (await call(kit, t, "GET", "/api/community")).body as Community;

test("GET /api/community for Imran: rates against his own jobs, no other shop's customer", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const c = await get(kit, imran);
  assert.equal(c.area, "Andheri East");
  assert.equal(c.sample, true);
  assert.equal(c.me.can_offer, true);
  assert.equal(c.members, 6); // the 3 demo logins and 3 sample members
  const verdict = (k: "parts" | "labour", item: string) => c.rates[k].find((r) => r.item === item);
  assert.deepEqual(
    [verdict("parts", "Copper wire")?.verdict, verdict("parts", "Copper wire")?.diff],
    ["over", 150],
  );
  assert.equal(verdict("parts", "Switches and sockets")?.verdict, "over");
  assert.equal(verdict("parts", "Fan regulator")?.verdict, "in");
  assert.equal(verdict("parts", "MCB 32A")?.verdict, null);
  assert.equal(verdict("labour", "Regulator replacement")?.verdict, "under");
  assert.equal(verdict("labour", "Kitchen wiring")?.verdict, "in");
  assert.equal(c.rates.parts.length, 8);
  assert.equal(c.rates.labour.length, 6);
  assert.equal(c.offers.length, 2);
  assert.ok(c.offers.every((o) => o.customer === null && !o.mine));
  assert.equal(c.parts.length, 3);
  assert.equal(c.asks.length, 1);
  assert.ok(c.my_open_jobs.length >= 1);
  assert.ok(c.people.every((p) => p.user_id !== c.me.user_id));
  assert.ok(!JSON.stringify(c).includes("Kapoor"), "the customer of an offer stays hidden");
});

test("a technician cannot offer, take or see offers", async () => {
  const kit = await makeKit();
  const raju = await kit.login("9000000003", "333333");
  const c = await get(kit, raju);
  assert.equal(c.me.can_offer, false);
  assert.deepEqual([c.offers, c.my_open_jobs, c.my_offers], [[], [], []]);
  assert.ok(
    c.rates.parts.every((r) => r.yours === null),
    "no money for a technician",
  );
  assert.equal(
    (await call(kit, raju, "POST", "/api/community/posts", { kind: "job_offer", job_id: 1 }))
      .status,
    403,
  );
  assert.equal((await call(kit, raju, "POST", "/api/community/posts/1/take")).status, 403);
  assert.equal(
    (await call(kit, raju, "POST", "/api/community/posts", { kind: "part_ask", text: "Fuse wire" }))
      .status,
    200,
  );
});

test("an offer is taken once; the customer shows to the taker only", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const meena = await kit.login("9000000002", "222222");
  const before = await get(kit, imran);
  const job = before.my_open_jobs[0];
  assert.ok(job);
  const made = await call(kit, imran, "POST", "/api/community/posts", {
    kind: "job_offer",
    job_id: job.job_id,
  });
  assert.equal(made.status, 200);
  const offer = made.body as CommunityOffer;
  assert.equal(offer.text, job.work);
  assert.ok(!offer.text.includes(job.customer));
  assert.equal(offer.customer, job.customer, "the owner sees it");
  assert.ok(!(await get(kit, imran)).my_open_jobs.some((j) => j.job_id === job.job_id));
  assert.equal(
    (
      await call(kit, imran, "POST", "/api/community/posts", {
        kind: "job_offer",
        job_id: job.job_id,
      })
    ).status,
    404,
  );
  assert.equal(
    (await call(kit, imran, "POST", `/api/community/posts/${offer.id}/take`)).status,
    403,
    "not your own",
  );

  const seen = (await get(kit, meena)).offers.find((o) => o.id === offer.id);
  assert.equal(seen?.customer, null);
  assert.equal(
    (await call(kit, meena, "POST", `/api/community/posts/${offer.id}/take`)).status,
    200,
  );
  const taken = (await get(kit, meena)).offers.find((o) => o.id === offer.id);
  assert.equal(taken?.customer, job.customer);
  assert.equal(taken?.taken_by_me, true);
  const mine = (await get(kit, imran)).my_offers.find((o) => o.id === offer.id);
  assert.equal(mine?.taker?.name, "Meena");
  // Another member sees neither the offer nor the customer; a second take is a 409.
  const other = await kit.db.query<{ id: number }>(
    "SELECT id FROM community_post WHERE kind = 'job_offer' AND status = 'open' LIMIT 1",
  );
  assert.equal(
    (await call(kit, meena, "POST", `/api/community/posts/${offer.id}/take`)).status,
    409,
  );
  assert.equal(
    (await call(kit, meena, "POST", `/api/community/posts/${other[0]?.id}/take`)).status,
    200,
  );
  assert.equal(
    (await call(kit, imran, "POST", `/api/community/posts/${other[0]?.id}/take`)).status,
    409,
  );
  assert.ok(!(await get(kit, imran)).offers.some((o) => o.id === offer.id && o.customer !== null));
});

test("a phone is hidden when the member hides it", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const meena = await kit.login("9000000002", "222222");
  assert.equal((await get(kit, meena)).people.find((p) => p.name === "Imran")?.phone, "9000000001");
  assert.deepEqual((await call(kit, imran, "POST", "/api/community/phone", { show: false })).body, {
    show_phone: false,
  });
  const after1 = await get(kit, meena);
  assert.equal(after1.people.find((p) => p.name === "Imran")?.phone, null);
  const id = after1.people.find((p) => p.name === "Imran")?.user_id;
  const profile = (await call(kit, meena, "GET", `/api/community/people/${id}`)).body as {
    phone: string | null;
    does: string;
  };
  assert.equal(profile.phone, null);
  assert.equal(profile.does, "Wiring, inverters, fans, meter boards");
  assert.deepEqual((await call(kit, imran, "POST", "/api/community/free", { free: true })).body, {
    free: true,
  });
  assert.equal((await get(kit, imran)).me.free, true);
});

test("have is idempotent and the actions list reads Imran's month", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const ask = (await get(kit, imran)).asks[0];
  assert.ok(ask);
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await call(kit, imran, "POST", `/api/community/posts/${ask.id}/have`)).status,
      200,
    );
  const again = (await get(kit, imran)).asks[0];
  assert.deepEqual([again?.i_have, again?.have.length], [true, 1]);
  const { actions } = (await call(kit, imran, "GET", "/api/community/actions")).body as {
    actions: CommunityAction[];
  };
  const by = (id: string) => actions.find((a) => a.id === id);
  assert.equal(by("service_due")?.count, 1); // Gupta ji, 100 days ago
  assert.equal(by("parts_over")?.amount, 250);
  assert.equal(by("rate_under")?.item, "Regulator replacement");
  assert.equal(by("rate_under")?.amount, 100);
  assert.deepEqual([by("share_work")?.count, by("share_work")?.amount], [2, 2]); // 2 open jobs, Salim and Ravi free
});

test("a sample member cannot log in or be sent a code, demo or real provider", async () => {
  const SAMPLE = "9999900001";
  for (const env of [
    {} as Record<string, string>,
    { OTP_PROVIDER: "messagecentral", SHOW_OTP: "true" },
  ]) {
    const otp = fakeOtp();
    const kit = await makeKit({ env, otp });
    // Even with a code stored on the row, the marker refuses it.
    await kit.db.query("UPDATE \"user\" SET otp = '123456' WHERE phone = $1", [SAMPLE]);
    const send = await kit.app.inject({
      method: "POST",
      url: "/api/login/otp",
      payload: { mobile: SAMPLE },
    });
    assert.equal(send.statusCode, 404);
    const unknown = await kit.app.inject({
      method: "POST",
      url: "/api/login/otp",
      payload: { mobile: "9877777777" },
    });
    if (!env.OTP_PROVIDER) assert.equal(unknown.statusCode, 200); // an unknown number is made an account in demo
    const login = await kit.app.inject({
      method: "POST",
      url: "/api/login",
      payload: { mobile: SAMPLE, otp: "123456" },
    });
    assert.equal(login.statusCode, 401);
    assert.ok(!otp.sends.some((x) => x.phone === SAMPLE));
  }
});

test("hardening: phone of a non-member, double offer, big ids, deleted job, caps", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const meena = await kit.login("9000000002", "222222");
  // Imran is a seeded member; a user with no row shows no phone until their first GET makes them one.
  await kit.db.query(
    "DELETE FROM community_member WHERE user_id = (SELECT id FROM \"user\" WHERE phone = '9000000001')",
  );
  await kit.db.query(
    "INSERT INTO community_post (user_id, kind, text) SELECT id, 'part_ask', 'Fuse' FROM \"user\" WHERE phone = '9000000001'",
  );
  assert.equal((await get(kit, meena)).asks[0]?.by.phone, null);
  await get(kit, imran);
  assert.equal((await get(kit, meena)).asks[0]?.by.phone, "9000000001");

  const job = (await get(kit, imran)).my_open_jobs[0];
  assert.ok(job);
  const both = await Promise.all(
    [1, 2].map(() =>
      call(kit, imran, "POST", "/api/community/posts", { kind: "job_offer", job_id: job.job_id }),
    ),
  );
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 404]); // the second finds the job already offered

  assert.equal(
    (await call(kit, meena, "POST", "/api/community/posts/99999999999/take")).status,
    404,
  );
  assert.equal(
    (await call(kit, meena, "POST", "/api/community/posts/99999999999/have")).status,
    404,
  );
  assert.equal((await call(kit, meena, "POST", "/api/community/posts/x/have")).status, 400);

  const offer = (await get(kit, imran)).my_offers[0];
  await kit.db.query("UPDATE job SET deleted_at = now() WHERE id = $1", [job.job_id]);
  assert.ok(!(await get(kit, meena)).offers.some((o) => o.id === offer?.id));
  assert.equal(
    (await call(kit, meena, "POST", `/api/community/posts/${offer?.id}/take`)).status,
    404,
  );

  assert.equal(
    (
      await call(kit, imran, "POST", "/api/community/posts", {
        kind: "part_ask",
        text: "x".repeat(201),
      })
    ).status,
    400,
  );
  for (let i = 0; i < 20; i++)
    await kit.db.query(
      "INSERT INTO community_post (user_id, kind, text) SELECT id, 'part_ask', 'bulk' FROM \"user\" WHERE phone = '9000000002'",
    );
  assert.equal(
    (await call(kit, meena, "POST", "/api/community/posts", { kind: "part_ask", text: "one more" }))
      .status,
    429,
  );
});
