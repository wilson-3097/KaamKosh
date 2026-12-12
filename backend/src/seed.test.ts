import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { clearAll, connectTest, type Db } from "./db.ts";
import { englishOk, hindiOk } from "./say/checks.ts";
import { resetAndSeed, seedIfEmpty, seedPair } from "./seed.ts";
import { addDays, istDay } from "./time.ts";

const CLOCKS = {
  IST_NOON: "2026-11-28T06:30:00.000Z",
  IST_2359: "2026-11-28T18:29:00.000Z",
  IST_0001: "2026-11-28T18:31:00.000Z",
};

let db: Db;
before(async () => {
  db = await connectTest();
});
after(() => db.close());

const one = async <T>(sql: string, params: unknown[] = []): Promise<T> => {
  const rows = await db.query<T>(sql, params);
  return rows[0] as T;
};
const n = async (sql: string, params: unknown[] = []) => (await one<{ n: number }>(sql, params)).n;

async function teamShops(): Promise<number[]> {
  const r = await db.query<{ id: number }>("SELECT id FROM shop WHERE kind = 'team' ORDER BY id");
  assert.equal(r.length, 5, "the loops below would pass with no shop at all");
  return r.map((x) => x.id);
}
async function soloShops(): Promise<number[]> {
  const r = await db.query<{ id: number }>("SELECT id FROM shop WHERE kind = 'solo' ORDER BY id");
  assert.equal(r.length, 5, "the loops below would pass with no shop at all");
  return r.map((x) => x.id);
}

for (const [label, at] of Object.entries(CLOCKS)) {
  test(`the sample world at ${label}`, async (t) => {
    const now = new Date(at);
    const today = istDay(now);
    await clearAll(db);
    assert.equal(await seedIfEmpty(db, now), true);

    await t.test("shops, users and logins", async () => {
      assert.equal(await n("SELECT count(*) AS n FROM shop"), 10);
      assert.equal(await n('SELECT count(*) AS n FROM "user"'), 25);
      assert.equal(await n('SELECT count(*) AS n FROM "user" WHERE phone IS NOT NULL'), 17);
      assert.equal(await n('SELECT count(*) AS n FROM "user" WHERE no_voice_cap'), 20);
    });

    await t.test(
      "every seeded text has both sides of its pair, each in one script (D1)",
      async () => {
        type P = { hi: string; en: string };
        const ok = (p: P | undefined, what: string) => {
          assert.ok(p && hindiOk(p.hi), `hi of ${what}: ${p?.hi}`);
          assert.ok(p && englishOk(p.en), `en of ${what}: ${p?.en}`);
        };
        const ups = await db.query<{
          transcript: string;
          diagnosis: string | null;
          work_done: string | null;
          needs: string | null;
          translations: Record<string, P>;
        }>("SELECT transcript, diagnosis, work_done, needs, translations FROM job_update");
        assert.ok(ups.length > 0);
        for (const u of ups) {
          ok(u.translations.transcript, u.transcript);
          for (const k of ["diagnosis", "work_done", "needs"] as const) {
            if (u[k] === null) assert.equal(u.translations[k], undefined);
            else ok(u.translations[k], u[k] as string);
          }
        }
        const jobs = await db.query<{ complaint: string | null; complaint_t: P | null }>(
          "SELECT complaint, complaint_t FROM job",
        );
        for (const j of jobs)
          if (j.complaint === null) assert.equal(j.complaint_t, null);
          else ok(j.complaint_t ?? undefined, j.complaint);
      },
    );

    await t.test("team shops hold jobs 97 to 143 with the table's statuses", async () => {
      for (const shop of await teamShops()) {
        const jobs = await db.query<{ number: number; status: string }>(
          "SELECT number, status FROM job WHERE shop_id = $1 ORDER BY number",
          [shop],
        );
        assert.deepEqual(
          jobs.map((j) => j.number),
          Array.from({ length: 47 }, (_, i) => 97 + i),
        );
        const status = (num: number) => jobs.find((j) => j.number === num)?.status;
        assert.equal(status(142), "new");
        assert.equal(status(141), "new");
        assert.equal(status(143), "in_progress");
        assert.equal(status(140), "in_progress");
        for (const x of [139, 138, 137]) assert.equal(status(x), "waiting_parts");
        for (const x of [136, 135]) assert.equal(status(x), "in_progress");
        for (const x of [134, 133]) assert.equal(status(x), "completed");
      }
    });

    await t.test(
      "job 141 is untouched and job 139 and 138 carry their need and estimate",
      async () => {
        for (const shop of await teamShops()) {
          const j = await one<{ id: number; complaint: string; name: string; due_date: string }>(
            `SELECT j.id, j.complaint, u.name, j.due_date FROM job j JOIN "user" u ON u.id = j.assigned_to WHERE j.shop_id = $1 AND j.number = 141`,
            [shop],
          );
          assert.equal(j.complaint, "brake se awaaz aa rahi hai");
          assert.equal(j.name, "Raju");
          assert.equal(j.due_date, addDays(today, 1));
          assert.equal(
            await n("SELECT count(*) AS n FROM job_update WHERE job_id = $1", [j.id]),
            0,
          );
          for (const [num, need, amount] of [
            [139, "chain set", 1800],
            [138, "battery", 4500],
          ] as const) {
            const u = await one<{
              needs: string;
              amount: number;
              amount_kind: string;
              total: number;
            }>(
              `SELECT up.needs, up.amount, up.amount_kind, j.total FROM job_update up JOIN job j ON j.id = up.job_id
              WHERE j.shop_id = $1 AND j.number = $2 ORDER BY up.id DESC LIMIT 1`,
              [shop, num],
            );
            assert.deepEqual(
              [u.needs, u.amount, u.amount_kind, u.total],
              [need, amount, "estimate", 0],
            );
          }
        }
      },
    );

    await t.test("the four counts hold in every team shop", async () => {
      for (const shop of await teamShops()) {
        const c = await one<{ open: number; waiting: number; overdue: number; awaiting: number }>(
          `SELECT count(*) FILTER (WHERE status <> 'completed') AS open,
                  count(*) FILTER (WHERE status = 'waiting_parts') AS waiting,
                  count(*) FILTER (WHERE status <> 'completed' AND due_date < $2) AS overdue,
                  count(*) FILTER (WHERE status = 'completed' AND confirmed_at IS NULL) AS awaiting
             FROM job WHERE shop_id = $1`,
          [shop, today],
        );
        assert.deepEqual([c.open, c.waiting, c.overdue, c.awaiting], [9, 3, 2, 2]);
      }
    });

    await t.test("jobs 117 to 132 are completed and confirmed 3 to 56 days ago", async () => {
      for (const shop of await teamShops()) {
        const rows = await db.query<{
          completed_at: string;
          status: string;
          confirmed_by: number | null;
        }>(
          "SELECT completed_at, status, confirmed_by FROM job WHERE shop_id = $1 AND number BETWEEN 117 AND 132",
          [shop],
        );
        assert.equal(rows.length, 16);
        for (const r of rows) {
          assert.equal(r.status, "completed");
          assert.notEqual(r.confirmed_by, null);
          const days = (now.getTime() - new Date(r.completed_at).getTime()) / 86_400_000;
          assert.ok(days >= 3 && days <= 56, `completed ${days} days ago`);
        }
      }
    });

    await t.test("Sharma ji, Verma ji and the rest in a team shop", async () => {
      for (const shop of await teamShops()) {
        const sharma = await db.query<{ number: number; label: string; work: string | null }>(
          `SELECT j.number, m.label,
                  (SELECT up.work_done FROM job_update up WHERE up.job_id = j.id AND up.work_done IS NOT NULL ORDER BY up.id DESC LIMIT 1) AS work
             FROM job j JOIN customer c ON c.id = j.customer_id JOIN machine m ON m.id = j.machine_id
            WHERE j.shop_id = $1 AND c.name = 'Sharma ji' ORDER BY j.number`,
          [shop],
        );
        assert.equal(sharma.length, 4);
        assert.deepEqual(
          sharma.map((s) => s.label),
          ["Swift", "Swift", "WagonR", "Swift"],
        );
        assert.deepEqual(
          sharma.slice(2).map((s) => s.number),
          [140, 141],
        );
        assert.equal(sharma[1]?.work, "clutch plate badli");
        const verma = await db.query<{ status: string }>(
          `SELECT j.status FROM job j JOIN machine m ON m.id = j.machine_id WHERE j.shop_id = $1 AND m.label = 'Activa' AND m.plate_last4 = '5678'`,
          [shop],
        );
        assert.deepEqual(verma, [{ status: "completed" }]);
        const bad = await n(
          `SELECT count(*) AS n FROM customer WHERE shop_id = $1 AND (name LIKE 'Reddy%' OR name = 'Verma ji' AND false)`,
          [shop],
        );
        assert.equal(bad, 0);
        assert.equal(
          await n("SELECT count(*) AS n FROM machine WHERE shop_id = $1 AND label = 'Baleno'", [
            shop,
          ]),
          0,
        );
      }
    });

    await t.test(
      "every assigned job except 141 has an update by the person it is with",
      async () => {
        for (const shop of await teamShops()) {
          const rows = await db.query<{ number: number; by_owner: number }>(
            `SELECT j.number, count(*) FILTER (WHERE up.user_id = j.assigned_to) AS by_owner
             FROM job j LEFT JOIN job_update up ON up.job_id = j.id WHERE j.shop_id = $1 GROUP BY j.number`,
            [shop],
          );
          // 135, 137 and 142 wait to be assigned: nobody owns them yet
          for (const r of rows)
            assert.equal(
              r.by_owner >= 1,
              ![135, 137, 141, 142].includes(r.number),
              `job ${r.number}`,
            );
        }
      },
    );

    await t.test("Imran's shop", async () => {
      for (const shop of await soloShops()) {
        const jobs = await db.query<{
          status: string;
          payment: string | null;
          completed_at: string;
        }>("SELECT status, payment, completed_at FROM job WHERE shop_id = $1", [shop]);
        assert.equal(jobs.length, 41);
        // four staged open jobs: Deshmukh ji, Patil ji's estimate, Rane ji's advance (the fourth, Joglekar ji, is done and part paid)
        assert.equal(jobs.filter((j) => j.status !== "completed").length, 3);
        assert.equal(jobs.filter((j) => j.payment === "partial").length, 2);
        assert.equal(jobs.filter((j) => j.payment === "pending").length, 2);
        assert.ok(jobs.every((j) => istDay(new Date(j.completed_at)) !== today));
        assert.equal(await n("SELECT count(*) AS n FROM machine WHERE shop_id = $1", [shop]), 0);
        const names = await db.query<{ name: string }>(
          "SELECT name FROM customer WHERE shop_id = $1",
          [shop],
        );
        assert.equal(new Set(names.map((x) => x.name)).size, names.length);
        const sharma = await db.query<{ work: string; place: string }>(
          `SELECT up.work_done AS work, c.place FROM job j JOIN customer c ON c.id = j.customer_id
             JOIN job_update up ON up.job_id = j.id WHERE j.shop_id = $1 AND c.name = 'Sharma ji' AND up.work_done IS NOT NULL ORDER BY j.number`,
          [shop],
        );
        assert.equal(sharma.length, 2);
        assert.equal(sharma[1]?.work, "pankhe ka regulator badla");
        assert.equal(sharma[0]?.place, "Sector 12");
      }
    });

    await t.test("only Sharma ji is shared between a world's two shops", async () => {
      const solos = await soloShops();
      const teams = await teamShops();
      for (let i = 0; i < solos.length; i++) {
        const shared = await db.query<{ name: string }>(
          "SELECT name FROM customer WHERE shop_id = $1 INTERSECT SELECT name FROM customer WHERE shop_id = $2",
          [solos[i], teams[i]],
        );
        assert.deepEqual(shared, [{ name: "Sharma ji" }]);
      }
    });
  });
}

const NOW = new Date(CLOCKS.IST_NOON);
const COUNTS =
  'SELECT (SELECT count(*) FROM job) AS jobs, (SELECT count(*) FROM job_update) AS ups, (SELECT count(*) FROM customer) AS custs, (SELECT count(*) FROM "user") AS users';

test("a solo worker's jobs use only the solo statuses, in every world", async () => {
  await clearAll(db);
  await seedIfEmpty(db, NOW);
  const solos = await soloShops();
  const bad = await db.query(
    `SELECT j.number, j.status FROM job j WHERE j.shop_id = ANY($1::int[]) AND j.status NOT IN ('in_progress', 'completed')
     UNION ALL SELECT j.number, u.status FROM job_update u JOIN job j ON j.id = u.job_id
      WHERE j.shop_id = ANY($1::int[]) AND u.status NOT IN ('in_progress', 'completed')`,
    [solos],
  );
  assert.deepEqual(bad, []);
  // the team keeps its own board, waiting for parts included
  assert.ok((await n("SELECT count(*) AS n FROM job WHERE status = 'waiting_parts'")) > 0);
});

test("every parts cost is listed line by line, adds up to what the cost update said, and no line is test residue", async () => {
  await clearAll(db);
  await seedIfEmpty(db, NOW);
  const ups = await db.query<{ id: number; amount: number; lines: number; sum: number }>(
    `SELECT u.id, u.amount, count(i.id)::int AS lines, coalesce(sum(i.amount), 0)::int AS sum
       FROM job_update u LEFT JOIN job_item i ON i.update_id = u.id AND i.kind = 'cost'
      WHERE u.amount_kind = 'cost' GROUP BY u.id`,
  );
  assert.ok(ups.length > 100);
  for (const u of ups) {
    assert.ok(u.lines > 0, `cost update ${u.id} has no lines`);
    assert.equal(u.sum, u.amount, `cost update ${u.id}`);
  }
  const lines = await db.query<{ description: string; amount: number; job_id: number }>(
    "SELECT description, amount, job_id FROM job_item WHERE kind = 'cost'",
  );
  for (const l of lines) {
    assert.match(
      l.description,
      /^[A-Z][A-Za-z -]+$/,
      `a cost line is a name, not "${l.description}"`,
    );
    assert.ok(l.amount >= 10);
  }
  // a job never lists one part twice
  const dup = await db.query(
    "SELECT job_id, lower(description) FROM job_item WHERE kind = 'cost' GROUP BY 1, 2 HAVING count(*) > 1",
  );
  assert.deepEqual(dup, []);
});

test("a heard line that names a rupee amount names the saved one, in Hindi and in English", async () => {
  await clearAll(db);
  await seedIfEmpty(db, NOW);
  const ups = await db.query<{
    transcript: string;
    amount: number | null;
    translations: { transcript: { hi: string; en: string } };
  }>("SELECT transcript, amount, translations FROM job_update WHERE amount IS NOT NULL");
  let checked = 0;
  for (const u of ups) {
    const said = /(\d+)/.exec(u.transcript)?.[1];
    if (!said) continue; // the estimates and payments said in words ("saadhe paanch hazaar")
    checked++;
    assert.equal(Number(said), u.amount, u.transcript);
    assert.ok(u.translations.transcript.hi.includes(said), u.translations.transcript.hi);
    assert.ok(
      u.translations.transcript.en.includes((u.amount as number).toLocaleString("en-IN")),
      u.translations.transcript.en,
    );
  }
  assert.ok(checked > 100);
});

test("every job is dated within the six months before the seed day, none in the future", async () => {
  await clearAll(db);
  await seedIfEmpty(db, NOW);
  const rows = await db.query<{ created_at: string }>("SELECT created_at FROM job");
  const lo = NOW.getTime() - 184 * 86_400_000;
  for (const r of rows) {
    const t = new Date(r.created_at).getTime();
    assert.ok(t >= lo && t <= NOW.getTime(), String(r.created_at));
  }
});

test("a second seed does nothing", async () => {
  await clearAll(db);
  await seedIfEmpty(db, NOW);
  const before = await db.query(COUNTS);
  assert.equal(await seedIfEmpty(db, NOW), false);
  assert.deepEqual(await db.query(COUNTS), before);
});

test("a reset ends every session and equals a fresh seed", async () => {
  await clearAll(db);
  await seedIfEmpty(db, NOW);
  const fresh = await db.query(COUNTS);
  await db.query("INSERT INTO session (id, user_id) VALUES ('tok', 1)");
  await resetAndSeed(db, NOW);
  assert.equal(await n("SELECT count(*) AS n FROM session"), 0);
  assert.deepEqual(await db.query(COUNTS), fresh);
});

test("a reset that fails halfway changes nothing", async () => {
  await clearAll(db);
  await seedIfEmpty(db, NOW);
  const before = await db.query(COUNTS);
  let jobInserts = 0;
  const flaky: Db = {
    ...db,
    tx: (shop, fn) =>
      db.tx(shop, (q) =>
        fn({
          ...q,
          query: (text: string, params?: unknown[]) => {
            if (text.includes("INSERT INTO job ") && ++jobInserts === 30)
              throw new Error("disk full");
            return q.query(text, params);
          },
        } as Db),
      ),
  };
  await assert.rejects(resetAndSeed(flaky, NOW), /disk full/);
  assert.deepEqual(await db.query(COUNTS), before);
});

test("importing seed.ts runs nothing, and the bare script prints its usage and exits 1", () => {
  const file = fileURLToPath(new URL("./seed.ts", import.meta.url));
  const imported = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `await import(${JSON.stringify(file)})`],
    { encoding: "utf8" },
  );
  assert.equal(imported.status, 0);
  assert.equal(imported.stdout + imported.stderr, "");
  const bare = spawnSync(process.execPath, [file], { encoding: "utf8" });
  assert.equal(bare.status, 1);
  assert.match(bare.stderr, /usage/);
});

test("a seeded transcript with an amount is built from its work line, and a text with no pair throws", () => {
  assert.deepEqual(seedPair("socket badla, 1200 rupaye"), {
    hi: "सॉकेट बदला, 1200 रुपये",
    en: "Replaced the socket, 1,200 rupees",
  });
  assert.throws(() => seedPair("kuch aur kiya"));
});
