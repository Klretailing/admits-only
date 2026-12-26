import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../lib/auth';
import { prisma, ensureSchema } from '../../lib/db';
import { editionItems, listEditions } from '../../lib/news/store';
import { namesSchool, CATEGORY_IDS } from '../../lib/news/shared';

/* Sunday Notes for the dashboard.
     GET            → the latest published edition
     GET ?week=YYYY-MM-DD → an earlier one (the last 12 are kept listed)
   Pieces that name a school on the student's application list are marked
   forYou, so the dashboard can show them first. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const editions = await listEditions({ publishedOnly: true, limit: 12 });
  const week = typeof req.query.week === 'string' ? req.query.week : '';
  const edition = week ? editions.find((e) => e.weekOf === week) : editions[0];
  if (week && !edition) return res.status(404).json({ error: 'No edition for that week.' });
  if (!edition) return res.json({ edition: null, editions: [], items: [] });

  const items = await editionItems(edition.id, { includeHidden: false });
  await ensureSchema();
  // A student's own list, plus (for parents and tutors) the lists shared with them.
  const rows = (await prisma.$queryRaw`
    SELECT "data" FROM "saved_applications"
     WHERE "userId" = ${userId} OR "userId" IN (SELECT "studentId" FROM "account_connections" WHERE "connectedUserId" = ${userId})`) as { data: unknown }[];
  const apps = rows.flatMap((r) => (Array.isArray(r.data) ? (r.data as { name?: unknown }[]) : []));
  const mine = apps.map((a) => (typeof a?.name === 'string' ? a.name : '')).filter(Boolean);

  const order = (c: string) => CATEGORY_IDS.indexOf(c as (typeof CATEGORY_IDS)[number]);
  const out = items
    .map((i) => ({ ...i, forYou: namesSchool(i.schools, mine) }))
    .sort((a, b) => order(a.category) - order(b.category));

  res.setHeader('Cache-Control', 'private, max-age=60');
  return res.json({
    edition: { weekOf: edition.weekOf, publishedAt: edition.publishedAt },
    editions: editions.map((e) => e.weekOf),
    items: out,
  });
}
