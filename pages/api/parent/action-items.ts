import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';
import { prisma, ensureSchema } from '../../../lib/db';
import { newId } from '../../../lib/ids';
import { cleanDay, cleanText, oneOf, ownStudentId } from '../../../lib/familyServer';

/* The parent's own to-do list.
     GET                                             → { items }
     POST   { label, category?, schoolName?, dueDate?, studentId? } → { item }
     PUT    { id, done?, label?, dueDate? }          → { item }
     DELETE { id }                                   → { ok }
   Every row is scoped to the signed-in person. */

const CATEGORIES = ['financial', 'deadline', 'deposit', 'planning', 'visit', 'discussion', 'custom'] as const;
const MAX_ITEMS = 200;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ error: 'Unauthorized' });
  const userId = (session.user as any).id as string;
  const b = req.body && typeof req.body === 'object' ? req.body : {};

  try {
    await ensureSchema();

    if (req.method === 'GET') {
      const items = await prisma.$queryRaw<any[]>`
        SELECT "id", "label", "category", "schoolName", "done", "dueDate", "studentId" FROM "parent_action_items"
         WHERE "userId" = ${userId} ORDER BY "done" ASC, "createdAt" ASC`;
      return res.json({ items });
    }

    if (req.method === 'POST') {
      const label = cleanText(b.label, 200);
      if (!label) return res.status(400).json({ error: 'Write what needs doing first.' });
      const [{ n }] = await prisma.$queryRaw<any[]>`SELECT COUNT(*)::int AS n FROM "parent_action_items" WHERE "userId" = ${userId}`;
      if (n >= MAX_ITEMS) return res.status(400).json({ error: 'Your list is full. Delete a few finished items first.' });
      const id = newId('pai');
      const rows = await prisma.$queryRaw<any[]>`
        INSERT INTO "parent_action_items" ("id", "userId", "label", "category", "schoolName", "dueDate", "studentId")
        VALUES (${id}, ${userId}, ${label}, ${oneOf(b.category, CATEGORIES, 'custom')}, ${cleanText(b.schoolName, 200) || null},
                ${cleanDay(b.dueDate)}, ${await ownStudentId(userId, b.studentId)})
        RETURNING "id", "label", "category", "schoolName", "done", "dueDate", "studentId"`;
      return res.json({ ok: true, item: rows[0] });
    }

    const id = typeof b.id === 'string' ? b.id : '';
    if ((req.method === 'PUT' || req.method === 'DELETE') && !id) return res.status(400).json({ error: 'id is required' });

    if (req.method === 'PUT') {
      const label = 'label' in b ? cleanText(b.label, 200) : null;
      if (label === '') return res.status(400).json({ error: 'A to-do needs a few words.' });
      const done = typeof b.done === 'boolean' ? b.done : null;
      const setDue = 'dueDate' in b;
      const rows = await prisma.$queryRaw<any[]>`
        UPDATE "parent_action_items" SET
          "done" = COALESCE(${done}::boolean, "done"),
          "label" = COALESCE(${label}::text, "label"),
          "dueDate" = CASE WHEN ${setDue} THEN ${cleanDay(b.dueDate)}::text ELSE "dueDate" END,
          "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${id} AND "userId" = ${userId}
        RETURNING "id", "label", "category", "schoolName", "done", "dueDate", "studentId"`;
      if (!rows[0]) return res.status(404).json({ error: 'That item is no longer on your list.' });
      return res.json({ ok: true, item: rows[0] });
    }

    if (req.method === 'DELETE') {
      await prisma.$executeRaw`DELETE FROM "parent_action_items" WHERE "id" = ${id} AND "userId" = ${userId}`;
      return res.json({ ok: true });
    }

    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('Parent to-do error:', (e as Error).message);
    return res.status(500).json({ error: 'That did not save. Please try again.' });
  }
}
