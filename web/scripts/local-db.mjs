/**
 * Starts a real PostgreSQL server on this computer for development/testing
 * (no install needed). Data is kept in ./.localdb between runs.
 *
 *   npm run db:local      (leave it running in its own terminal)
 *
 * Matches the DATABASE_URL in .env.local: postgres://postgres:postgres@127.0.0.1:5433/postgres
 */
import { existsSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";

const dir = "./.localdb";
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: "postgres",
  password: "postgres",
  port: 5433,
  persistent: true,
});

if (!existsSync(dir)) await pg.initialise();
await pg.start();
console.log("Local PostgreSQL running on 127.0.0.1:5433 (Ctrl+C to stop)");

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
