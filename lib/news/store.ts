/* ══════════════════════════════════════════════════════════════════════
   Sunday Notes storage (server only).

   news_editions   one row per week, named after its Sunday. "building"
                   until every category has finished, then "published".
   news_runs       one row per category per edition: where its research is
                   up to, what it cost, and why it failed if it did. A
                   category is claimed atomically, so two overlapping runs
                   never research the same category twice.
   news_items      the pieces students read. Admins can hide one.

   Created on first use (CREATE TABLE IF NOT EXISTS), like the other
   feature tables, so no migration step is needed.
   ══════════════════════════════════════════════════════════════════════ */

import { randomUUID } from 'crypto';
import { prisma } from '../db';
import { CATEGORY_IDS, type NewsCategoryId, type NewsItem, type NewsPiece } from './shared';

/** A category gets this many tries (research and writing each use one). */
export const MAX_ATTEMPTS = 4;
/** A run that has not reported back in this long is treated as lost. */
const STALE_MINUTES = 7;

let ready = false;
export async function ensureNewsSchema(): Promise<void> {
  if (ready) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "news_editions" (
      "id"          TEXT PRIMARY KEY,
      "weekOf"      DATE NOT NULL UNIQUE,
      "status"      TEXT NOT NULL DEFAULT 'building',
      "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "publishedAt" TIMESTAMP(3)
    )`);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "news_runs" (
      "id"           TEXT PRIMARY KEY,
      "editionId"    TEXT NOT NULL REFERENCES "news_editions"("id") ON DELETE CASCADE,
      "category"     TEXT NOT NULL,
      "status"       TEXT NOT NULL DEFAULT 'pending',
      "attempts"     INTEGER NOT NULL DEFAULT 0,
      "memo"         TEXT,
      "seen"         JSONB,
      "dropped"      JSONB,
      "error"        TEXT,
      "model"        TEXT,
      "searches"     INTEGER NOT NULL DEFAULT 0,
      "fetches"      INTEGER NOT NULL DEFAULT 0,
      "inputTokens"  BIGINT NOT NULL DEFAULT 0,
      "outputTokens" BIGINT NOT NULL DEFAULT 0,
      "costMicros"   BIGINT NOT NULL DEFAULT 0,
      "ms"           INTEGER NOT NULL DEFAULT 0,
      "startedAt"    TIMESTAMP(3),
      "updatedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE ("editionId", "category")
    )`);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "news_items" (
      "id"        TEXT PRIMARY KEY,
      "editionId" TEXT NOT NULL REFERENCES "news_editions"("id") ON DELETE CASCADE,
      "category"  TEXT NOT NULL,
      "position"  INTEGER NOT NULL DEFAULT 0,
      "data"      JSONB NOT NULL,
      "hidden"    BOOLEAN NOT NULL DEFAULT false,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "news_items_editionId_idx" ON "news_items" ("editionId")`);
  ready = true;
}

export interface Edition { id: string; weekOf: string; status: 'building' | 'published'; createdAt: Date; publishedAt: Date | null }
export interface RunRow {
  id: string; category: NewsCategoryId; status: string; attempts: number; memo: string | null; seen: Record<string, string> | null;
  dropped: { title: string; reason: string }[] | null; error: string | null; model: string | null;
  searches: number; fetches: number; inputTokens: number; outputTokens: number; costMicros: number; ms: number;
  startedAt: Date | null; updatedAt: Date;
}
/** What one step used, added to its category's totals. */
export interface StepUsage { model?: string; input: number; output: number; searches: number; fetches: number; costMicros: number; ms: number }

const toEdition = (r: { id: string; weekOf: Date | string; status: string; createdAt: Date; publishedAt: Date | null }): Edition => ({
  id: r.id,
  weekOf: typeof r.weekOf === 'string' ? r.weekOf.slice(0, 10) : r.weekOf.toISOString().slice(0, 10),
  status: r.status === 'published' ? 'published' : 'building',
  createdAt: r.createdAt,
  publishedAt: r.publishedAt,
});

const toRun = (r: any): RunRow => ({
  ...r,
  attempts: Number(r.attempts), searches: Number(r.searches), fetches: Number(r.fetches),
  inputTokens: Number(r.inputTokens), outputTokens: Number(r.outputTokens), costMicros: Number(r.costMicros), ms: Number(r.ms),
});

/** The edition for a week, created with one pending run per category. */
export async function getOrCreateEdition(weekOf: string): Promise<Edition> {
  await ensureNewsSchema();
  await prisma.$executeRaw`
    INSERT INTO "news_editions" ("id", "weekOf") VALUES (${`ned_${randomUUID()}`}, ${weekOf}::date)
    ON CONFLICT ("weekOf") DO NOTHING`;
  const rows = (await prisma.$queryRaw`SELECT * FROM "news_editions" WHERE "weekOf" = ${weekOf}::date`) as any[];
  const ed = toEdition(rows[0]);
  for (const c of CATEGORY_IDS) {
    await prisma.$executeRaw`
      INSERT INTO "news_runs" ("id", "editionId", "category") VALUES (${`nrn_${randomUUID()}`}, ${ed.id}, ${c})
      ON CONFLICT ("editionId", "category") DO NOTHING`;
  }
  return ed;
}

export async function findEdition(weekOf: string): Promise<Edition | null> {
  await ensureNewsSchema();
  const rows = (await prisma.$queryRaw`SELECT * FROM "news_editions" WHERE "weekOf" = ${weekOf}::date`) as any[];
  return rows[0] ? toEdition(rows[0]) : null;
}

/** Start a week over: its pieces are removed and every category is
 *  researched again. Students see the previous edition meanwhile. */
export async function resetEdition(editionId: string): Promise<void> {
  await ensureNewsSchema();
  await prisma.$transaction([
    prisma.$executeRaw`DELETE FROM "news_items" WHERE "editionId" = ${editionId}`,
    prisma.$executeRaw`
      UPDATE "news_runs" SET "status" = 'pending', "attempts" = 0, "memo" = NULL, "seen" = NULL, "dropped" = NULL, "error" = NULL,
        "searches" = 0, "fetches" = 0, "inputTokens" = 0, "outputTokens" = 0, "costMicros" = 0, "ms" = 0, "startedAt" = NULL, "updatedAt" = NOW()
      WHERE "editionId" = ${editionId}`,
    prisma.$executeRaw`UPDATE "news_editions" SET "status" = 'building', "publishedAt" = NULL WHERE "id" = ${editionId}`,
  ]);
}

/** Claim every category that still needs work (up to `limit`), so this
 *  invocation owns them. Skips ones another invocation holds. */
export async function claimRuns(editionId: string, limit = CATEGORY_IDS.length): Promise<RunRow[]> {
  await ensureNewsSchema();
  const rows = (await prisma.$queryRaw`
    UPDATE "news_runs" SET "status" = 'running', "attempts" = "attempts" + 1, "startedAt" = NOW(), "updatedAt" = NOW(), "error" = NULL
    WHERE "id" IN (
      SELECT "id" FROM "news_runs"
      WHERE "editionId" = ${editionId} AND "attempts" < ${MAX_ATTEMPTS}
        AND ("status" IN ('pending', 'researched', 'failed')
             OR ("status" = 'running' AND "updatedAt" < NOW() - (${STALE_MINUTES} * INTERVAL '1 minute')))
      ORDER BY "category"
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED)
    RETURNING *`) as any[];
  return rows.map(toRun);
}

const addUsage = (u: StepUsage) => ({
  model: u.model || null, input: Math.round(u.input), output: Math.round(u.output),
  searches: Math.round(u.searches), fetches: Math.round(u.fetches), cost: Math.round(u.costMicros), ms: Math.round(u.ms),
});

/** Research finished: keep the notes so writing can resume without searching again. */
export async function saveResearch(runId: string, memo: string, seen: Map<string, string>, usage: StepUsage): Promise<void> {
  const u = addUsage(usage);
  await prisma.$executeRaw`
    UPDATE "news_runs" SET "status" = 'researched', "memo" = ${memo}, "seen" = ${JSON.stringify(Object.fromEntries(seen))}::jsonb,
      "model" = COALESCE(${u.model}, "model"), "searches" = "searches" + ${u.searches}, "fetches" = "fetches" + ${u.fetches},
      "inputTokens" = "inputTokens" + ${u.input}, "outputTokens" = "outputTokens" + ${u.output},
      "costMicros" = "costMicros" + ${u.cost}, "ms" = "ms" + ${u.ms}, "updatedAt" = NOW()
    WHERE "id" = ${runId}`;
}

/** Writing finished: replace this category's pieces in one go. */
export async function savePieces(run: { id: string; category: string }, editionId: string, pieces: NewsPiece[], dropped: { title: string; reason: string }[], usage: StepUsage): Promise<void> {
  const u = addUsage(usage);
  await prisma.$transaction([
    prisma.$executeRaw`DELETE FROM "news_items" WHERE "editionId" = ${editionId} AND "category" = ${run.category}`,
    ...pieces.map((p, i) => prisma.$executeRaw`
      INSERT INTO "news_items" ("id", "editionId", "category", "position", "data")
      VALUES (${`nit_${randomUUID()}`}, ${editionId}, ${run.category}, ${i}, ${JSON.stringify(p)}::jsonb)`),
    prisma.$executeRaw`
      UPDATE "news_runs" SET "status" = 'done', "dropped" = ${JSON.stringify(dropped)}::jsonb,
        "model" = COALESCE(${u.model}, "model"), "searches" = "searches" + ${u.searches}, "fetches" = "fetches" + ${u.fetches},
        "inputTokens" = "inputTokens" + ${u.input}, "outputTokens" = "outputTokens" + ${u.output},
        "costMicros" = "costMicros" + ${u.cost}, "ms" = "ms" + ${u.ms}, "updatedAt" = NOW()
      WHERE "id" = ${run.id}`,
  ]);
}

/** A step failed. What it used is still recorded (a failed call can be billed).
 *  `keepResearch` leaves earlier notes in place so only writing is retried. */
export async function failRun(runId: string, error: string, usage: StepUsage | null, keepResearch: boolean): Promise<void> {
  const u = addUsage(usage || { input: 0, output: 0, searches: 0, fetches: 0, costMicros: 0, ms: 0 });
  await prisma.$executeRaw`
    UPDATE "news_runs" SET "status" = ${keepResearch ? 'researched' : 'failed'}, "error" = ${error.slice(0, 500)},
      "model" = COALESCE(${u.model}, "model"), "searches" = "searches" + ${u.searches}, "fetches" = "fetches" + ${u.fetches},
      "inputTokens" = "inputTokens" + ${u.input}, "outputTokens" = "outputTokens" + ${u.output},
      "costMicros" = "costMicros" + ${u.cost}, "ms" = "ms" + ${u.ms}, "updatedAt" = NOW()
    WHERE "id" = ${runId}`;
}

export async function editionRuns(editionId: string): Promise<RunRow[]> {
  await ensureNewsSchema();
  const rows = (await prisma.$queryRaw`SELECT * FROM "news_runs" WHERE "editionId" = ${editionId} ORDER BY "category"`) as any[];
  return rows.map(toRun);
}

/** Publish once nothing is left to try. A week where every category came
 *  back empty stays unpublished, so students keep last week's edition. */
export async function publishIfComplete(editionId: string): Promise<{ published: boolean; remaining: number; items: number }> {
  const runs = await editionRuns(editionId);
  // Still to come: anything with tries left, and a last try still running.
  const live = (r: RunRow) => r.status === 'running' && Date.now() - new Date(r.updatedAt).getTime() < STALE_MINUTES * 60_000;
  const remaining = runs.filter((r) => r.status !== 'done' && (r.attempts < MAX_ATTEMPTS || live(r))).length;
  const n = (await prisma.$queryRaw`SELECT COUNT(*)::int AS n FROM "news_items" WHERE "editionId" = ${editionId}`) as { n: number }[];
  const items = Number(n[0]?.n || 0);
  if (remaining > 0 || items === 0) return { published: false, remaining, items };
  await prisma.$executeRaw`UPDATE "news_editions" SET "status" = 'published', "publishedAt" = COALESCE("publishedAt", NOW()) WHERE "id" = ${editionId}`;
  return { published: true, remaining, items };
}

export async function latestPublished(): Promise<Edition | null> {
  await ensureNewsSchema();
  const rows = (await prisma.$queryRaw`SELECT * FROM "news_editions" WHERE "status" = 'published' ORDER BY "weekOf" DESC LIMIT 1`) as any[];
  return rows[0] ? toEdition(rows[0]) : null;
}

export async function listEditions(opts: { publishedOnly: boolean; limit?: number }): Promise<Edition[]> {
  await ensureNewsSchema();
  const rows = (opts.publishedOnly
    ? await prisma.$queryRaw`SELECT * FROM "news_editions" WHERE "status" = 'published' ORDER BY "weekOf" DESC LIMIT ${opts.limit || 12}`
    : await prisma.$queryRaw`SELECT * FROM "news_editions" ORDER BY "weekOf" DESC LIMIT ${opts.limit || 12}`) as any[];
  return rows.map(toEdition);
}

export async function editionItems(editionId: string, opts: { includeHidden: boolean }): Promise<NewsItem[]> {
  await ensureNewsSchema();
  const rows = (await prisma.$queryRaw`
    SELECT "id", "category", "data", "hidden" FROM "news_items"
    WHERE "editionId" = ${editionId} AND (${opts.includeHidden} OR "hidden" = false)
    ORDER BY "category", "position"`) as { id: string; category: NewsCategoryId; data: NewsPiece; hidden: boolean }[];
  return rows.map((r) => ({ ...r.data, id: r.id, category: r.category, ...(opts.includeHidden ? { hidden: r.hidden } : {}) }));
}

export async function setItemHidden(itemId: string, hidden: boolean): Promise<boolean> {
  await ensureNewsSchema();
  const n = await prisma.$executeRaw`UPDATE "news_items" SET "hidden" = ${hidden} WHERE "id" = ${itemId}`;
  return n > 0;
}

/** Headlines from the editions before this one, so a story isn't repeated. */
export async function recentTitles(beforeWeek: string, weeks = 3): Promise<Record<string, string[]>> {
  await ensureNewsSchema();
  const rows = (await prisma.$queryRaw`
    SELECT i."category", i."data"->>'title' AS title FROM "news_items" i JOIN "news_editions" e ON e."id" = i."editionId"
    WHERE e."weekOf" < ${beforeWeek}::date AND e."weekOf" >= (${beforeWeek}::date - (${weeks * 7} * INTERVAL '1 day'))
    ORDER BY e."weekOf" DESC`) as { category: string; title: string }[];
  const out: Record<string, string[]> = {};
  for (const r of rows) (out[r.category] ||= []).push(r.title);
  return out;
}

/** Research spend this calendar month, in dollars. */
export async function monthCostUsd(): Promise<number> {
  await ensureNewsSchema();
  const rows = (await prisma.$queryRaw`
    SELECT COALESCE(SUM("costMicros"), 0)::bigint AS micros FROM "news_runs"
    WHERE "updatedAt" >= date_trunc('month', CURRENT_TIMESTAMP)`) as { micros: bigint }[];
  return Number(rows[0]?.micros || 0) / 1e6;
}
