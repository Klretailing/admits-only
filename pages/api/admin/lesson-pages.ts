import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';
import { prisma, ensureSchema } from '../../../lib/db';
import { getSetting, setSetting } from '../../../lib/settings';
import { LIVE_MODEL, FINAL_MODEL } from '../../../lib/lessonPageAI';

/* Admin: the site-wide switch for lesson pages (the AI notes in session
   rooms), and what they cost this month.
     GET            → { on, changedAt, models, month: { sessions, tutors, pageHours, aiCostUsd } }
     PUT { on }     → pause or turn on lesson pages for everyone. Video
                      sessions keep working either way. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
  await ensureSchema();

  if (req.method === 'PUT') {
    if (typeof req.body?.on !== 'boolean') return res.status(400).json({ error: 'on must be true or false' });
    await setSetting('lessonPages', { on: req.body.on }, user.id);
    return res.json({ on: req.body.on });
  }
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const setting = await getSetting<{ on?: boolean }>('lessonPages', { on: true });
  const changed = (await prisma.$queryRaw`SELECT "updatedAt" FROM "app_settings" WHERE "key" = 'lessonPages'`) as { updatedAt: Date }[];
  const m = (await prisma.$queryRaw`
    SELECT COUNT(*) FILTER (WHERE "startedAt" IS NOT NULL)::int AS sessions,
           COUNT(DISTINCT "educatorId") FILTER (WHERE "startedAt" IS NOT NULL)::int AS tutors,
           COALESCE(SUM("notesSeconds"), 0)::bigint AS seconds,
           COALESCE(SUM("aiCostMicros"), 0)::bigint AS micros
    FROM "rooms" WHERE "createdAt" >= date_trunc('month', CURRENT_TIMESTAMP)`) as { sessions: number; tutors: number; seconds: bigint; micros: bigint }[];
  const row = m[0] || { sessions: 0, tutors: 0, seconds: BigInt(0), micros: BigInt(0) };
  return res.json({
    on: setting?.on !== false,
    changedAt: changed[0]?.updatedAt || null,
    models: { live: LIVE_MODEL, final: FINAL_MODEL },
    month: { sessions: row.sessions, tutors: row.tutors, pageHours: Number(row.seconds) / 3600, aiCostUsd: Number(row.micros) / 1e6 },
  });
}
