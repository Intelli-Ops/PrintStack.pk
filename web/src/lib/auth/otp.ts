import "server-only";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { otpCodes, type OtpPurpose } from "@/db/schema";
import { otpEmail, sendEmail } from "@/lib/email";
import { AUTH } from "./config";
import { hashOtp, newOtpCode, safeEqual } from "./crypto";
import { clearKey, describeWait, getLock, recordFailure } from "./rate-limit";

type IssueOptions = {
  userId?: string;
  pendingRegistrationId?: string;
  toName?: string;
};

export type IssueResult = { ok: true; otpId: string } | { ok: false; error: string };

/**
 * Creates a new 6-digit code, emails it, and cancels older codes for the same
 * email + purpose. Enforces "new code after 60 s" and "max codes per hour".
 */
export async function issueOtp(purpose: OtpPurpose, email: string, opts: IssueOptions = {}): Promise<IssueResult> {
  const now = Date.now();
  const hourAgo = new Date(now - 60 * 60_000);

  const recent = await db
    .select({ createdAt: otpCodes.createdAt })
    .from(otpCodes)
    .where(and(eq(otpCodes.purpose, purpose), eq(otpCodes.email, email), gt(otpCodes.createdAt, hourAgo)))
    .orderBy(desc(otpCodes.createdAt));

  if (recent.length > 0) {
    const waitMs = recent[0].createdAt.getTime() + AUTH.otp.resendAfterSeconds * 1000 - now;
    if (waitMs > 0) {
      return { ok: false, error: `Please wait ${describeWait(Math.ceil(waitMs / 1000))} before asking for a new code.` };
    }
  }
  if (recent.length >= AUTH.otp.maxCodesPerHour) {
    const oldest = recent[recent.length - 1].createdAt.getTime();
    const waitSeconds = Math.ceil((oldest + 60 * 60_000 - now) / 1000);
    return { ok: false, error: `Too many codes requested. Try again in ${describeWait(waitSeconds)}.` };
  }

  // Cancel older codes so only the newest one works.
  await db
    .update(otpCodes)
    .set({ consumedAt: new Date() })
    .where(and(eq(otpCodes.purpose, purpose), eq(otpCodes.email, email), isNull(otpCodes.consumedAt)));

  const code = newOtpCode();
  const [row] = await db
    .insert(otpCodes)
    .values({
      purpose,
      email,
      userId: opts.userId,
      pendingRegistrationId: opts.pendingRegistrationId,
      codeHash: hashOtp(code, purpose, email),
      expiresAt: new Date(now + AUTH.otp.validMinutes * 60_000),
    })
    .returning({ id: otpCodes.id });

  try {
    await sendEmail({ to: email, toName: opts.toName, ...otpEmail(purpose, code, AUTH.otp.validMinutes, opts.toName) });
  } catch (e) {
    await db.delete(otpCodes).where(eq(otpCodes.id, row.id));
    return { ok: false, error: e instanceof Error ? e.message : "Could not send the email." };
  }
  return { ok: true, otpId: row.id };
}

export type VerifyResult =
  | { ok: true; userId: string | null; pendingRegistrationId: string | null }
  | { ok: false; error: string };

const lockKey = (purpose: OtpPurpose, email: string) => `otp:${purpose}:${email}`;

/** Checks a code. 5 wrong codes lock this email + purpose for 30 minutes. */
export async function verifyOtp(
  purpose: OtpPurpose,
  email: string,
  code: string,
  opts: { otpId?: string } = {},
): Promise<VerifyResult> {
  const key = lockKey(purpose, email);
  const lock = await getLock(key);
  if (!lock.ok) {
    return { ok: false, error: `Too many wrong codes. Try again in ${describeWait(lock.retryAfterSeconds)}.` };
  }

  const conditions = [
    eq(otpCodes.purpose, purpose),
    eq(otpCodes.email, email),
    isNull(otpCodes.consumedAt),
    gt(otpCodes.expiresAt, new Date()),
  ];
  if (opts.otpId) conditions.push(eq(otpCodes.id, opts.otpId));

  const row = await db.query.otpCodes.findFirst({
    where: and(...conditions),
    orderBy: desc(otpCodes.createdAt),
  });

  if (!row || !safeEqual(row.codeHash, hashOtp(code, purpose, email))) {
    const failure = await recordFailure(key, AUTH.otp.maxWrongAttempts, AUTH.otp.lockMinutes);
    if (!failure.ok) {
      return { ok: false, error: `Too many wrong codes. Try again in ${describeWait(failure.retryAfterSeconds)}.` };
    }
    return { ok: false, error: "That code is wrong or has expired. Check the latest email or request a new code." };
  }

  // Mark it used; the WHERE guards against the same code being used twice at once.
  const used = await db
    .update(otpCodes)
    .set({ consumedAt: new Date() })
    .where(and(eq(otpCodes.id, row.id), isNull(otpCodes.consumedAt)))
    .returning({ id: otpCodes.id });
  if (used.length === 0) {
    return { ok: false, error: "That code has already been used. Request a new code." };
  }

  await clearKey(key);
  return { ok: true, userId: row.userId, pendingRegistrationId: row.pendingRegistrationId };
}
