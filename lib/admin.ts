import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { Prisma } from '@prisma/client';
import { authOptions } from './auth';
import { ensureSchema } from './db';

/** Seeded demo, beta and staff accounts all use an @admitsonly.com address.
    Every number shown to the owner leaves them out. */
export const STAFF_IDS = Prisma.sql`(SELECT "id" FROM "users" WHERE "email" ILIKE '%admitsonly.com')`;

/** The admin's user id, or null after answering 403/405. */
export async function requireAdmin(req: NextApiRequest, res: NextApiResponse, methods = ['GET']): Promise<string | null> {
  const session = await getServerSession(req, res, authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== 'admin') { res.status(403).json({ error: 'Admins only.' }); return null; }
  if (!methods.includes(req.method || '')) { res.setHeader('Allow', methods); res.status(405).json({ error: 'Method not allowed' }); return null; }
  await ensureSchema();
  return user.id;
}
