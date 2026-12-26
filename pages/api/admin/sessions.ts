import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '../../../lib/db';
import { requireAdmin, STAFF_IDS } from '../../../lib/admin';

/* Sessions tutors have booked. Times, titles and names only: a tutor's notes
   and meeting links stay with the tutor and the student. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!(await requireAdmin(req, res))) return;
  const rows = await prisma.$queryRaw<any[]>`
    SELECT b."id", b."title", b."date", b."duration", b."status", b."amount", b."paid", t."name" AS tutor, COALESCE(s."studentName", '') AS student
    FROM "bookings" b JOIN "users" t ON t."id" = b."educatorId" LEFT JOIN "educator_students" s ON s."id" = b."studentId"
    WHERE b."educatorId" NOT IN ${STAFF_IDS} ORDER BY b."date" DESC LIMIT 200`;
  return res.json({ sessions: rows.map((r) => ({ ...r, amount: Number(r.amount || 0) })) });
}
