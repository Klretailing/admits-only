import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';
import { prisma, ensureSchema } from '../../../lib/db';
import { loadStudents } from '../../../lib/familyServer';

/* GET → everything the parent pages share: each connected student's cleaned
   applications and essay statuses, plus the parent's own list and scholarship
   dates. An error is a 500, never "not connected": the old reply told a
   connected parent to connect again whenever the database hiccuped. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ error: 'Unauthorized' });
  const userId = (session.user as any).id as string;
  res.setHeader('Cache-Control', 'private, no-store');

  try {
    await ensureSchema();
    const [students, todos, money] = await Promise.all([
      loadStudents(userId),
      prisma.$queryRaw<any[]>`
        SELECT "id", "label", "category", "schoolName", "done", "dueDate", "studentId" FROM "parent_action_items"
         WHERE "userId" = ${userId} ORDER BY "done" ASC, "createdAt" ASC`,
      prisma.$queryRaw<any[]>`
        SELECT "id", "name", "deadline", "status", "studentId" FROM "parent_scholarships"
         WHERE "userId" = ${userId} ORDER BY "createdAt" ASC`,
    ]);
    return res.json({ connected: students.length > 0, students, todos, money });
  } catch (e) {
    console.error('Parent overview error:', (e as Error).message);
    return res.status(500).json({ error: 'We could not load this right now. Please try again.' });
  }
}
