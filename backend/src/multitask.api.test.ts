// Several tasks with their own costs, through the real routes: what the owner is shown, and what a technician is not.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail, SayResponse } from "@kaamkosh/shared/types";
import { breakdownOf } from "./shopdb.ts";
import { closeTestDb, type Kit, makeKit } from "./testkit.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const; // solo
const MEENA = ["9000000002", "222222"] as const; // manager
const RAJU = ["9000000003", "333333"] as const; // technician

const EXAMPLE =
  "Went to sharma ji house, fixed fan costed me 500, repaired TV costed me 1000, fixed a mixer for 100 and I will charge him 2000.";

async function detailOf(kit: Kit, token: string, said: SayResponse): Promise<JobDetail> {
  assert.equal(said.card?.kind, "saved", JSON.stringify(said.reply));
  const id = said.card?.kind === "saved" ? said.card.job.id : 0;
  const r = await kit.app.inject({
    method: "GET",
    url: `/api/jobs/${id}`,
    headers: { authorization: `Bearer ${token}` },
  });
  return r.json() as JobDetail;
}

test("the example sentence: three tasks with their costs, 2000 charged, 400 profit, read back and shown", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const said = await kit.say(t, { text: EXAMPLE });
  const d = await detailOf(kit, t, said);
  assert.deepEqual(
    [d.job.total, d.job.cost, d.job.profit],
    [2000, 1600, 400],
    "total, cost and profit of the job",
  );
  assert.deepEqual(
    d.cost_items.map((x) => [x.description, x.amount]),
    [
      ["fan", 500],
      ["TV", 1000],
      ["mixer", 100],
    ],
  );
  assert.deepEqual(d.items, [], "no cost is also a price");
  assert.deepEqual(d.breakdown, [
    { task: "fan", charged: null, cost: 500 },
    { task: "TV", charged: null, cost: 1000 },
    { task: "mixer", charged: null, cost: 100 },
  ]);
  assert.match(said.reply?.en ?? "", /fan ₹500, TV ₹1,000, mixer ₹100/);
  assert.match(said.reply?.en ?? "", /Charged ₹2,000, profit ₹400/);
  assert.match(said.reply?.hi ?? "", /मुनाफ़ा ₹400/);
  for (const l of ["kn", "bn", "ta"] as const) assert.match(said.reply?.[l] ?? "", /₹400/, l);
});

test("a loss: the charge is below the sum of the costs", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const said = await kit.say(t, {
    text: "Gupta ji ke yahan fan ke 900 lage, TV ke 1100 lage, 1500 lunga",
  });
  const d = await detailOf(kit, t, said);
  assert.deepEqual([d.job.total, d.job.cost, d.job.profit], [1500, 2000, -500]);
  assert.match(said.reply?.en ?? "", /loss ₹500/);
});

test("each task with its price and its cost is one row of the breakdown", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const said = await kit.say(t, {
    text: "Gupta ji ke yahan fixed fan charged 800 costed me 300, fixed TV charged 1200 costed me 400",
  });
  const d = await detailOf(kit, t, said);
  assert.deepEqual(d.breakdown, [
    { task: "fan", charged: 800, cost: 300 },
    { task: "TV", charged: 1200, cost: 400 },
  ]);
  assert.deepEqual([d.job.total, d.job.cost, d.job.profit], [2000, 700, 1300]);
});

test("amounts that cannot be told apart are asked about, and no total is guessed", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const said = await kit.say(t, {
    text: "Gupta ji ke yahan fan ke 500 lage, TV ke 1000, mixer ke 100 lage",
  });
  // Part costs only, no bill: nothing is saved and the amount is asked for (the follow-up keeps the sentence).
  assert.notEqual(said.card?.kind, "saved", JSON.stringify(said.reply));
  assert.match(said.reply?.en ?? "", /Amount not understood|How much for this work/);
});

test("the manager sees the breakdown; a technician sees none of it, on the page or in the answer", async () => {
  const kit = await makeKit();
  const manager = await kit.login(...MEENA);
  const tech = await kit.login(...RAJU);
  const said = await kit.say(manager, {
    text: "Sharma ji ki Swift, fan ke 500 lage, TV ke 1000 lage, mixer ke 100 lage, 2000 lunga",
  });
  assert.equal(said.card?.kind, "saved", JSON.stringify(said.reply));
  const id = said.card?.kind === "saved" ? said.card.job.id : 0;
  const get = async (token: string) =>
    (
      await kit.app.inject({
        method: "GET",
        url: `/api/jobs/${id}`,
        headers: { authorization: `Bearer ${token}` },
      })
    ).json() as JobDetail;
  const seen = await get(manager);
  assert.equal(seen.breakdown.length, 3);
  assert.deepEqual([seen.job.total, seen.job.cost, seen.job.profit], [2000, 1600, 400]);
  const hidden = await get(tech);
  assert.deepEqual(hidden.breakdown, []);
  assert.deepEqual(hidden.cost_items, []);
  assert.deepEqual([hidden.job.total, hidden.job.cost, hidden.job.profit], [0, 0, null]);
  assert.ok(hidden.items.every((i) => i.amount === 0));

  // what a technician says is never read back to them as money
  const spoken = await kit.say(tech, {
    text: "Sharma ji ki Swift, horn badla, fan ke 700 lage, TV ke 900 lage, 2500 lunga",
  });
  assert.doesNotMatch(JSON.stringify(spoken.reply), /profit|मुनाफ़ा|Charged|Cost:/);
  if (spoken.card?.kind === "saved") assert.equal(spoken.card.job.cost, 0);
});

test("the breakdown joins a task's price and cost by its name, in the order said", () => {
  assert.deepEqual(
    breakdownOf(
      [
        { description: "Fan", amount: 800 },
        { description: "light", amount: 100 },
      ],
      [
        { description: "fan", amount: 300 },
        { description: "geyser", amount: 50 },
      ],
    ),
    [
      { task: "Fan", charged: 800, cost: 300 },
      { task: "light", charged: 100, cost: null },
      { task: "geyser", charged: null, cost: 50 },
    ],
  );
});
