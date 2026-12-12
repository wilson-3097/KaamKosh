import assert from "node:assert/strict";
import { after, test } from "node:test";
import { type ShopDb, shopDb } from "../shopdb.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import { buildCtx, resolve } from "./resolve.ts";
import { emptyUnderstood, type Understood } from "./types.ts";

after(closeTestDb);

async function shops(kit: Kit): Promise<{ team: ShopDb; solo: ShopDb }> {
  const rows = await kit.db.query<{ id: number; kind: string }>(
    "SELECT id, kind FROM shop ORDER BY id",
  );
  const now = () => new Date(kit.clock.get());
  const solo = rows.find((r) => r.kind === "solo")?.id as number;
  const team = rows.find((r) => r.kind === "team")?.id as number;
  return { team: shopDb(kit.db, team, now), solo: shopDb(kit.db, solo, now) };
}
const refOf = async (shop: ShopDb, vehicle: string) =>
  (await shop.entries()).find((e) => e.vehicle === vehicle)?.ref ?? "";
const idOf = async (shop: ShopDb, n: number) => (await shop.jobByNumber(n)) as number;

function said(over: Partial<Understood["target"]>, named = true): Understood {
  const u = emptyUnderstood("update_job");
  u.target = { ...u.target, named, ...over };
  return u;
}
const run = async (shop: ShopDb, u: Understood, page: number | null = null) =>
  resolve(u, await buildCtx(shop, page !== null), page, shop);

test("a name finds the active job; a spoken name beats the page", async () => {
  const kit = await makeKit();
  const { team } = await shops(kit);
  const swift = await refOf(team, "Swift");
  const wagon = await refOf(team, "WagonR");
  assert.deepEqual(await run(team, said({ ref: swift })), {
    kind: "job",
    job_id: await idOf(team, 141),
    chosen_by: "named",
  });
  assert.deepEqual(await run(team, said({ ref: swift }), await idOf(team, 140)), {
    kind: "job",
    job_id: await idOf(team, 141),
    chosen_by: "named",
  });
  assert.deepEqual(await run(team, said({ ref: wagon }), await idOf(team, 140)), {
    kind: "job",
    job_id: await idOf(team, 140),
    chosen_by: "page",
  });
});

test("nothing named: the page, or nothing", async () => {
  const kit = await makeKit();
  const { team } = await shops(kit);
  assert.deepEqual(await run(team, said({}, false), await idOf(team, 141)), {
    kind: "job",
    job_id: await idOf(team, 141),
    chosen_by: "page",
  });
  assert.deepEqual(await run(team, said({}, false)), { kind: "none_named" });
});

test("a job number reaches any age and an unknown number fits nothing", async () => {
  const kit = await makeKit();
  const { team } = await shops(kit);
  assert.deepEqual(await run(team, said({ job_number: 139 })), {
    kind: "job",
    job_id: await idOf(team, 139),
    chosen_by: "named",
  });
  assert.deepEqual(await run(team, said({ job_number: 120 })), {
    kind: "job",
    job_id: await idOf(team, 120),
    chosen_by: "named",
  });
  assert.deepEqual(await run(team, said({ job_number: 999 })), { kind: "none_fit" });
});

test("two fit: several, unless one is the open page", async () => {
  const kit = await makeKit();
  const { team } = await shops(kit);
  const alternatives = [await refOf(team, "Swift"), await refOf(team, "WagonR")];
  assert.deepEqual(await run(team, said({ alternatives })), {
    kind: "several",
    job_ids: [await idOf(team, 141), await idOf(team, 140)],
  });
  assert.deepEqual(await run(team, said({ alternatives }), await idOf(team, 140)), {
    kind: "job",
    job_id: await idOf(team, 140),
    chosen_by: "page",
  });
});

test("known with no active job, and names that fit nothing", async () => {
  const kit = await makeKit({ seed: "all" });
  const { team } = await shops(kit);
  const activa = await refOf(team, "Activa");
  assert.deepEqual(await run(team, said({ ref: activa })), { kind: "no_active", ref: activa });
  assert.deepEqual(await run(team, said({ customer_said: "Reddy ji" })), { kind: "none_fit" });
  assert.deepEqual(await run(team, said({ ref: "v999999" })), { kind: "none_fit" });
  const foreign = (
    await kit.db.query<{ ref: string }>("SELECT 'v' || max(id) AS ref FROM machine")
  )[0]?.ref as string;
  assert.equal(
    (await team.entries()).some((e) => e.ref === foreign),
    false,
  );
  assert.deepEqual(await run(team, said({ ref: foreign })), { kind: "none_fit" });
});

test("a job completed today is still active for 48 hours, then it is not", async () => {
  const kit = await makeKit();
  const { team } = await shops(kit);
  const dzire = await refOf(team, "Dzire");
  assert.deepEqual(await run(team, said({ ref: dzire })), {
    kind: "job",
    job_id: await idOf(team, 133),
    chosen_by: "named",
  });
  kit.clock.advance(49 * 3_600_000);
  assert.deepEqual(await run(team, said({ ref: dzire })), { kind: "no_active", ref: dzire });
});

test("a solo account finds a customer, a new name, or nobody", async () => {
  const kit = await makeKit();
  const { solo } = await shops(kit);
  const sharma = (await solo.entries()).find((e) => e.customer === "Sharma ji")?.ref as string;
  const sharmaId = Number(sharma.slice(1));
  assert.deepEqual(await run(solo, said({ ref: sharma })), {
    kind: "customer",
    customer_id: sharmaId,
    new_name: null,
  });
  assert.deepEqual(await run(solo, said({ customer_said: "Reddy ji" })), {
    kind: "customer",
    customer_id: null,
    new_name: "Reddy ji",
  });
  assert.deepEqual(await run(solo, said({}, false)), {
    kind: "customer",
    customer_id: null,
    new_name: null,
  });
  const gupta = (await solo.entries()).find((e) => e.customer === "Gupta ji")?.ref as string;
  const guptaJob = (await solo.historyJobs({ customerId: Number(gupta.slice(1)) }))[0]
    ?.id as number;
  assert.deepEqual(await run(solo, said({}, false), guptaJob), {
    kind: "customer",
    customer_id: Number(gupta.slice(1)),
    new_name: null,
  });
});

test("buildCtx lists every entry, most recently active first, with the active job", async () => {
  const kit = await makeKit();
  const { team, solo } = await shops(kit);
  const ctx = await buildCtx(team, false);
  assert.equal(ctx.shopKind, "team");
  assert.equal(
    ctx.entries.length,
    16,
    "one per vehicle: 12 named + 2 owing (Menon ji, Naik ji) + 2 older (seedHistory)",
  );
  const swift = ctx.entries.find((e) => e.vehicle === "Swift");
  assert.deepEqual(
    [swift?.job_number, swift?.status, swift?.plate_last4, swift?.customer_spoken],
    [141, "new", "1234", "शर्मा जी"],
  );
  assert.equal(ctx.entries.find((e) => e.vehicle === "Activa")?.job_number, null);
  assert.deepEqual(
    ctx.members.map((m) => m.name),
    ["Meena", "Raju", "Salim", "Deepak"],
  );
  assert.equal(ctx.jobNumbers.length, 19);
  const soloCtx = await buildCtx(solo, true);
  assert.equal(soloCtx.shopKind, "solo");
  assert.equal(soloCtx.onJobPage, true);
  assert.ok(soloCtx.entries.every((e) => e.ref.startsWith("c") && e.vehicle === null));
  assert.equal(soloCtx.entries.length, 8);
});
