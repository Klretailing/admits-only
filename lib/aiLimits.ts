/* Daily limits on the AI features people can call as often as they like,
   so one account can't run up the bill. Counts live in their own table
   (not in the chat history), so clearing a conversation doesn't reset them.
   A day is a UTC calendar day; the reply says when the count resets. */

import { prisma } from './db';

export const ADAM_DAILY_LIMIT = Math.max(1, Number(process.env.ADAM_DAILY_LIMIT) || 30);
/** Longest message Adam accepts, in characters (a long essay paragraph fits). */
export const ADAM_MAX_CHARS = 4000;

export interface DailyUse { ok: boolean; used: number; left: number; perDay: number; resetsAt: string }

function nextUtcMidnight(): string {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)).toISOString();
}

/** Counts one use if the user is under the limit; never goes over, even with requests in parallel. */
export async function takeDailyUse(userId: string, feature: string, perDay: number): Promise<DailyUse> {
  const rows = (await prisma.$queryRaw`
    INSERT INTO "ai_daily_usage" ("userId", "feature", "day", "count")
    VALUES (${userId}, ${feature}, (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date, 1)
    ON CONFLICT ("userId", "feature", "day") DO UPDATE SET "count" = "ai_daily_usage"."count" + 1
    WHERE "ai_daily_usage"."count" < ${perDay}
    RETURNING "count"`) as { count: number }[];
  const used = rows.length ? Number(rows[0].count) : perDay;
  return { ok: rows.length > 0, used, left: Math.max(0, perDay - used), perDay, resetsAt: nextUtcMidnight() };
}

/** Gives a use back, for a request that failed before the user got anything. */
export async function returnDailyUse(userId: string, feature: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE "ai_daily_usage" SET "count" = GREATEST(0, "count" - 1)
    WHERE "userId" = ${userId} AND "feature" = ${feature} AND "day" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date`;
}

export async function dailyUse(userId: string, feature: string, perDay: number): Promise<DailyUse> {
  const rows = (await prisma.$queryRaw`
    SELECT "count" FROM "ai_daily_usage"
    WHERE "userId" = ${userId} AND "feature" = ${feature} AND "day" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date`) as { count: number }[];
  const used = rows.length ? Number(rows[0].count) : 0;
  return { ok: used < perDay, used, left: Math.max(0, perDay - used), perDay, resetsAt: nextUtcMidnight() };
}
