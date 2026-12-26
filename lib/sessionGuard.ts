import { prisma } from './db';

/* Signing people out everywhere.

   A sign-in lasts 30 days and is held by the browser, so on its own a new
   password would not remove someone who already got in with the old one. Each
   account has a counter, "sessionVersion", copied into the sign-in when it is
   made. Changing or resetting the password raises the counter, and any
   sign-in holding an older number stops working. So does one whose account
   no longer exists.

   The number is read from the database at most once a minute per account on
   each server, so a sign-out elsewhere takes effect within a minute. */

const seen = new Map<string, { version: number | null; at: number }>();
const FRESH_MS = 60_000;

/** The account's current number, null if the account is gone, undefined if we can't tell right now. */
export async function currentVersion(userId: string): Promise<number | null | undefined> {
  const hit = seen.get(userId);
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.version;
  try {
    const rows = (await prisma.$queryRaw`SELECT "sessionVersion" FROM "users" WHERE "id" = ${userId}`) as { sessionVersion: number }[];
    const version = rows[0] ? Number(rows[0].sessionVersion) : null;
    if (seen.size > 5000) seen.clear();
    seen.set(userId, { version, at: Date.now() });
    return version;
  } catch {
    return undefined;
  }
}

/** Ends every sign-in this account has. Returns the new number. */
export async function endAllSessions(userId: string): Promise<number> {
  const rows = (await prisma.$queryRaw`
    UPDATE "users" SET "sessionVersion" = "sessionVersion" + 1 WHERE "id" = ${userId} RETURNING "sessionVersion"`) as { sessionVersion: number }[];
  seen.delete(userId);
  return Number(rows[0]?.sessionVersion ?? 0);
}
