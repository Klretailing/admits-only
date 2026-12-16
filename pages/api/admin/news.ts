import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';
import { prisma, ensureSchema } from '../../../lib/db';
import { isAIEnabled } from '../../../lib/ai';
import { getSetting, setSetting } from '../../../lib/settings';
import { NEWS_MODEL, runNewsStep } from '../../../lib/news/agent';
import { editionSunday } from '../../../lib/news/shared';
import { editionItems, editionRuns, findEdition, listEditions, monthCostUsd, resetEdition, setItemHidden, MAX_ATTEMPTS } from '../../../lib/news/store';

/* Admin: Sunday Notes.
     GET [?week=]            → switch, readiness, cost this month, editions,
                               and one edition's categories and pieces
     PUT { on }              → pause or resume the weekly run
     PATCH { itemId, hidden } → hide a piece from students (or show it again)
     POST { action: 'run' }  → do one step of this week's edition now (up to
                               about 4½ minutes; the page repeats it until done)
     POST { action: 'rebuild' } → start this week's edition over */

export const config = { maxDuration: 300 };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
  await ensureSchema();

  if (req.method === 'PUT') {
    if (typeof req.body?.on !== 'boolean') return res.status(400).json({ error: 'on must be true or false' });
    await setSetting('newsAgent', { on: req.body.on }, user.id);
    return res.json({ on: req.body.on });
  }

  if (req.method === 'PATCH') {
    const { itemId, hidden } = req.body || {};
    if (typeof itemId !== 'string' || typeof hidden !== 'boolean') return res.status(400).json({ error: 'itemId and hidden are required' });
    const ok = await setItemHidden(itemId, hidden);
    return ok ? res.json({ ok: true }) : res.status(404).json({ error: 'No such piece' });
  }

  if (req.method === 'POST') {
    const action = req.body?.action;
    if (action === 'rebuild') {
      const ed = await findEdition(editionSunday());
      if (ed) await resetEdition(ed.id);
      return res.json({ ok: true });
    }
    if (action === 'run') {
      if (!isAIEnabled()) return res.status(503).json({ error: 'ANTHROPIC_API_KEY is not set on the server.' });
      try {
        return res.json(await runNewsStep({ budgetMs: 265_000 }));
      } catch (e) {
        console.error('news run (admin) failed:', (e as Error).message);
        return res.status(500).json({ error: 'The run failed. See the server log.' });
      }
    }
    return res.status(400).json({ error: 'Unknown action' });
  }

  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const setting = await getSetting<{ on?: boolean }>('newsAgent', { on: true });
  const changed = (await prisma.$queryRaw`SELECT "updatedAt" FROM "app_settings" WHERE "key" = 'newsAgent'`) as { updatedAt: Date }[];
  const editions = await listEditions({ publishedOnly: false, limit: 12 });
  const week = typeof req.query.week === 'string' ? req.query.week : '';
  const current = (week && editions.find((e) => e.weekOf === week)) || editions[0] || null;
  const runs = current ? await editionRuns(current.id) : [];
  const items = current ? await editionItems(current.id, { includeHidden: true }) : [];

  return res.json({
    on: setting?.on !== false,
    changedAt: changed[0]?.updatedAt || null,
    ready: { apiKey: isAIEnabled(), cronSecret: !!process.env.CRON_SECRET },
    model: NEWS_MODEL,
    thisWeek: editionSunday(),
    maxAttempts: MAX_ATTEMPTS,
    monthCostUsd: await monthCostUsd(),
    editions: editions.map((e) => ({ weekOf: e.weekOf, status: e.status, publishedAt: e.publishedAt })),
    current: current && {
      weekOf: current.weekOf,
      status: current.status,
      publishedAt: current.publishedAt,
      runs: runs.map((r) => ({
        category: r.category, status: r.status, attempts: r.attempts, error: r.error, model: r.model,
        searches: r.searches, fetches: r.fetches, inputTokens: r.inputTokens, outputTokens: r.outputTokens,
        costUsd: r.costMicros / 1e6, seconds: Math.round(r.ms / 1000), sourcesSeen: Object.keys(r.seen || {}).length,
        dropped: r.dropped || [], memo: r.memo, updatedAt: r.updatedAt,
      })),
      items,
    },
  });
}
