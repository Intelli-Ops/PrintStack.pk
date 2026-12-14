/**
 * Creates the first admin (the owner). Run once per database:
 *
 *   npm run create-owner -- --email you@example.com --name "Your Name"
 *
 * Prints a temporary password. Log in at /admin/login, then choose your own password.
 */
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { users } from "../src/db/schema";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = arg("email")?.trim().toLowerCase();
  const name = arg("name")?.trim();
  if (!email || !name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error('Usage: npm run create-owner -- --email you@example.com --name "Your Name"');
    process.exit(1);
  }

  const client = postgres(process.env.DATABASE_URL_MIGRATE || process.env.DATABASE_URL!, { prepare: false, max: 1 });
  const db = drizzle(client);
  try {
    const owners = await db.select({ id: users.id }).from(users).where(eq(users.isOwner, true));
    if (owners.length > 0) {
      console.error("An owner already exists. The owner can add more admins from /admin/admins.");
      process.exit(1);
    }
    const tempPassword = `Owner-${randomInt(100000, 1000000)}-${randomInt(1000, 10000)}`;
    await db.insert(users).values({
      role: "admin",
      isOwner: true,
      fullName: name,
      email,
      passwordHash: await bcrypt.hash(tempPassword, 12),
      mustChangePassword: true,
    });
    console.log(`\nOwner account created for ${email}`);
    console.log(`Temporary password: ${tempPassword}`);
    console.log("Log in at /admin/login. You'll get a code by email, then choose your own password.\n");
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
