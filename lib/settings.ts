/* Site-wide switches an admin can flip from Admin → Settings, stored in the
   database so they take effect without a redeploy. Each server instance
   keeps a value for a few seconds, so a change reaches everyone within
   about 15 seconds. */

import { prisma, ensureSchema } from './db';

const CACHE_MS = 15_000;
const cache = new Map<string, { value: unknown; at: number }>();

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value as T;
  try {
    await ensureSchema();
    const rows = (await prisma.$queryRaw`SELECT "value" FROM "app_settings" WHERE "key" = ${key}`) as { value: unknown }[];
    const value = rows.length ? (rows[0].value as T) : fallback;
    cache.set(key, { value, at: Date.now() });
    return value;
  } catch {
    return hit ? (hit.value as T) : fallback;
  }
}

export async function setSetting(key: string, value: unknown, userId: string): Promise<void> {
  await ensureSchema();
  await prisma.$executeRaw`
    INSERT INTO "app_settings" ("key", "value", "updatedBy", "updatedAt") VALUES (${key}, ${JSON.stringify(value)}::jsonb, ${userId}, CURRENT_TIMESTAMP)
    ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedBy" = EXCLUDED."updatedBy", "updatedAt" = CURRENT_TIMESTAMP`;
  cache.set(key, { value, at: Date.now() });
}

/** Lesson pages (the AI notes in session rooms) are on unless an admin paused them. Video is never affected. */
export async function lessonPagesOn(): Promise<boolean> {
  const v = await getSetting<{ on?: boolean }>('lessonPages', { on: true });
  return v?.on !== false;
}

/** The weekly news research run (Sunday Notes) is on unless an admin paused it. */
export async function newsAgentOn(): Promise<boolean> {
  const v = await getSetting<{ on?: boolean }>('newsAgent', { on: true });
  return v?.on !== false;
}
