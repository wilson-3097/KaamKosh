// The process entry. The only file besides the seed script that touches process.env, the real clock and the real fetch.
import { buildApp } from "./app.ts";
import { connect, purgeOld } from "./db.ts";
import { seedIfEmpty } from "./seed.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env, or run `docker compose up`.");
  process.exit(1);
}

const db = await connect(url);
const now = () => new Date();
if (await seedIfEmpty(db, now())) console.log("Seeded the sample world.");

const app = buildApp({ db, now, env: process.env, fetch }, { logger: true });
// Old request_log rows and idle sessions, at start and then hourly. Here, not in buildApp, so tests stay exact.
const purge = () => purgeOld(db, now()).catch((err) => app.log.error(err, "purge failed"));
await purge();
setInterval(purge, 3_600_000).unref();
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, async () => {
    await app.close();
    await db.close();
    process.exit(0);
  });
}
await app.listen({ host: "0.0.0.0", port: Number(process.env.PORT) || 8080 });
