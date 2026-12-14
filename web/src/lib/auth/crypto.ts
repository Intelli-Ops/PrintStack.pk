import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { AUTH } from "./config";

function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be set to a random string of at least 32 characters.");
  }
  return secret;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, AUTH.bcryptRounds);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * A real bcrypt hash of a random password. Comparing against it when the email
 * doesn't exist makes "unknown email" take as long as "wrong password",
 * so attackers can't tell which emails have accounts.
 */
let dummyHash: Promise<string> | undefined;
export async function burnPasswordCheck(password: string): Promise<void> {
  dummyHash ??= bcrypt.hash(randomBytes(16).toString("hex"), AUTH.bcryptRounds);
  await bcrypt.compare(password, await dummyHash);
}

/** Random token for the session cookie. */
export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function newOtpCode(): string {
  return randomInt(0, 10 ** AUTH.otp.length)
    .toString()
    .padStart(AUTH.otp.length, "0");
}

export function hashOtp(code: string, purpose: string, email: string): string {
  return createHmac("sha256", authSecret()).update(`${purpose}:${email}:${code}`).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Readable temporary password for vendors/admins, e.g. "Kite-4827-Moon". */
export function generateTempPassword(): string {
  const words = [
    "Kite", "Moon", "Paper", "Print", "River", "Stone", "Cloud", "Tiger",
    "Maple", "Ocean", "Amber", "Cedar", "Delta", "Falcon", "Indigo", "Lotus",
  ];
  const pick = () => words[randomInt(0, words.length)];
  return `${pick()}-${randomInt(1000, 10000)}-${pick()}`;
}
