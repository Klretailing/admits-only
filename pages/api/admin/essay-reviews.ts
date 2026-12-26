import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '../../../lib/db';
import { requireAdmin, STAFF_IDS } from '../../../lib/admin';

/* Essays students have sent to a tutor, and how long they've waited. Never
   returns the essay or the feedback: those are between student and tutor. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!(await requireAdmin(req, res))) return;
  const rows = await prisma.$queryRaw<any[]>`
    SELECT r."id", r."status", r."priority", r."submittedAt", r."reviewedAt", e."title", s."name" AS student, COALESCE(t."name", '') AS tutor
    FROM "essay_reviews" r JOIN "essays" e ON e."id" = r."essayId" JOIN "users" s ON s."id" = r."studentId" LEFT JOIN "users" t ON t."id" = r."tutorId"
    WHERE r."studentId" NOT IN ${STAFF_IDS} ORDER BY r."submittedAt" DESC LIMIT 200`;
  return res.json({ reviews: rows });
}
