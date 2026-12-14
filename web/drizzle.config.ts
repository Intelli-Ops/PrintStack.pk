import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// DATABASE_URL comes from .env.local (loaded above).
// For Supabase, migrations should use the *session* pooler or direct connection
// (port 5432), set as DATABASE_URL_MIGRATE. The app itself can use the transaction pooler.
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL_MIGRATE || process.env.DATABASE_URL!,
  },
  strict: true,
  verbose: true,
});
