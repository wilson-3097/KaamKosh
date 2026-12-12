// The process entry. The only file besides the seed script that touches process.env, the real clock and the real fetch.
import { buildApp } from "./app.ts";
import { otpConfigProblem } from "./config.ts";
import { connect, purgeOld } from "./db.ts";
import { backends, unknownInOrder } from "./llm.ts";
import { sweepHeld } from "./say/pipeline.ts";
import { seedIfEmpty } from "./seed.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env, or run `docker compose up`.");
  process.exit(1);
}

const otpProblem = otpConfigProblem(process.env);
if (otpProblem) {
  console.error(otpProblem);
  process.exit(1);
}

const db = await connect(url);
const now = () => new Date();
// Under the start-up lock: two servers starting together on an empty database (a deploy beside the old task) must
// not both seed it. The second waits, finds the shops and goes on.
if (await db.exclusive(() => seedIfEmpty(db, now()))) console.log("Seeded the sample world.");

const app = buildApp({ db, now, env: process.env, fetch }, { logger: true });
// Which model providers run, by name only (never a key), so a missing key or a typo in LLM_ORDER shows at once.
console.log(
  `Model providers, in order: ${
    backends(process.env)
      .map((b) => b.slot)
      .join(", ") || "none, the rules answer alone"
  }.`,
);
const typos = unknownInOrder(process.env);
if (typos.length > 0)
  console.warn(
    `LLM_ORDER names no provider called ${typos.join(", ")} (use claude, groq, gemini).`,
  );
// Old request_log rows and idle sessions, at start and then hourly. Here, not in buildApp, so tests stay exact.
const purge = () => purgeOld(db, now()).catch((err) => app.log.error(err, "purge failed"));
await purge();
setInterval(purge, 3_600_000).unref();
// Read back, then save: a held sentence whose app never called back is saved after 20 seconds.
setInterval(
  () =>
    sweepHeld({ db, now, env: process.env, fetch }).catch((err) =>
      app.log.error(err, "sweep failed"),
    ),
  1_000,
).unref();
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, async () => {
    await app.close();
    await db.close();
    process.exit(0);
  });
}
await app.listen({ host: "0.0.0.0", port: Number(process.env.PORT) || 8080 });
