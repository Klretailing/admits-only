/* Shared plumbing for /api/rooms/[id]/* routes: sign-in, the room, and the
   caller's role in it. A room the caller may not enter answers 404, the same
   as one that doesn't exist, so ids can't be probed. */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from './auth';
import { ensureSchema, prisma } from './db';
import { getRoom, roomRole, type RoomRole, type RoomRow } from './rooms';

export interface RoomCtx { user: { id: string; email: string | null; role: string; name: string }; room: RoomRow; role: RoomRole }

export function roomRoute(methods: string[], handler: (req: NextApiRequest, res: NextApiResponse, ctx: RoomCtx) => Promise<unknown>) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!methods.includes(req.method || '')) { res.setHeader('Allow', methods.join(', ')); return res.status(405).json({ error: 'Method not allowed' }); }
    const session = await getServerSession(req, res, authOptions);
    const su = session?.user as any;
    if (!su?.id) return res.status(401).json({ error: 'Unauthorized' });
    await ensureSchema();
    try {
      const room = await getRoom(String(req.query.id || ''));
      const key = (req.headers['x-room-key'] as string | undefined) || (req.query.k as string | undefined);
      const role = room ? await roomRole(room, { id: su.id, email: su.email, role: su.role }, key) : null;
      if (!room || !role) return res.status(404).json({ error: 'Not found' });
      const u = await prisma.user.findUnique({ where: { id: su.id }, select: { name: true } });
      return await handler(req, res, { user: { id: su.id, email: su.email || null, role: su.role, name: u?.name || '' }, room, role });
    } catch (e) {
      console.error('rooms API:', (e as Error).message);
      return res.status(500).json({ error: 'Something went wrong in the room. Try again.' });
    }
  };
}
