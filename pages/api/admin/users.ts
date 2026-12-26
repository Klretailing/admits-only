import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '../../../lib/db';
import { requireAdmin } from '../../../lib/admin';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!(await requireAdmin(req, res))) return;
  const users = await prisma.$queryRaw<any[]>`
    SELECT u."id", u."name", u."email", u."role", COALESCE(u."source", '') AS source, u."createdAt", u."lastLoginAt",
      (u."email" ILIKE '%admitsonly.com') AS staff, (SELECT COUNT(*)::int FROM "essays" e WHERE e."userId" = u."id") AS essays
    FROM "users" u ORDER BY u."createdAt" DESC LIMIT 5000`;
  return res.json({ users });
}
