import "server-only";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { requestInfo } from "@/lib/auth/session";

export async function audit(
  actorId: string | null,
  action: string,
  targetUserId: string | null,
  details?: Record<string, unknown>,
): Promise<void> {
  const { ip } = await requestInfo();
  await db.insert(auditLogs).values({ actorId, action, targetUserId, details: details ?? null, ip });
}
