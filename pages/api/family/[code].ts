import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';
import { prisma, ensureSchema } from '../../../lib/db';
import { newId } from '../../../lib/ids';
import { clientIp, isLocked, recordFailure } from '../../../lib/rateLimit';

/* A parent's invitation (/family/CODE).
     GET   → { parentName, connected }   the page says who is asking
     POST  → { ok }                      the student agrees, from their account

   The student is always the one who says yes: the link only names the
   parent, and nothing is shared until a signed-in student presses Connect. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  res.setHeader('Cache-Control', 'private, no-store');
  const typed = String(req.query.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 40);
  try {
    await ensureSchema();
    const session = await getServerSession(req, res, authOptions);
    const user = session?.user as any;
    const ipKey = `familyip:${clientIp(req.headers)}`;
    if (await isLocked(ipKey)) return res.status(429).json({ error: 'Too many tries. Please wait 15 minutes.' });

    const rows: any[] = typed ? await prisma.$queryRaw`
      SELECT u."id", u."name" FROM "connection_codes" cc JOIN "users" u ON u."id" = cc."userId"
       WHERE REPLACE(UPPER(cc."code"), '-', '') = ${typed} AND u."role" = 'parent'` : [];
    if (!rows[0]) {
      await recordFailure(ipKey, 30);
      return res.status(404).json({ error: 'This link isn’t valid any more. Ask your parent to send it again.' });
    }
    const parent = rows[0];
    const linked: any[] = user?.id ? await prisma.$queryRaw`
      SELECT 1 FROM "account_connections" WHERE "studentId" = ${user.id} AND "connectedUserId" = ${parent.id}` : [];

    if (req.method === 'GET') return res.json({ parentName: (parent.name || '').trim() || 'Your parent', connected: linked.length > 0 });

    if (!user?.id) return res.status(401).json({ error: 'Please sign in first.' });
    if (user.role !== 'student') return res.status(403).json({ error: 'Only a student account can accept this.' });
    if (linked.length === 0) {
      await prisma.$executeRaw`
        INSERT INTO "account_connections" ("id", "studentId", "connectedUserId", "role")
        VALUES (${newId('ac')}, ${user.id}, ${parent.id}, 'parent')
        ON CONFLICT ("studentId", "connectedUserId") DO NOTHING`;
    }
    return res.json({ ok: true });
  } catch (e) {
    console.error('Family invite error:', (e as Error).message);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
