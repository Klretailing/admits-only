import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';
import { prisma, ensureSchema } from '../../../lib/db';
import { createRoom, usage } from '../../../lib/rooms';

/* GET  → tutor: recent rooms and lesson-page usage; student: lesson pages shared with them.
   POST → tutor: create a room, optionally for a booking ({ title?, bookingId? }).
          A booking's meeting link becomes the room, so the student's
          Sessions page and reminder emails point straight at it. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const session = await getServerSession(req, res, authOptions);
  const u = session?.user as any;
  if (!u?.id) return res.status(401).json({ error: 'Unauthorized' });
  await ensureSchema();

  try {
    if (req.method === 'GET') {
      if (u.role === 'educator') {
        const rooms = await prisma.$queryRaw`
          SELECT r."id", COALESCE(NULLIF(r."page"->>'title', ''), r."title") AS "title", r."status", r."pageStatus", r."createdAt", r."startedAt", r."endedAt", r."sharedAt",
                 r."notesSeconds", es."studentName"
          FROM "rooms" r LEFT JOIN "educator_students" es ON es."id" = r."rosterStudentId"
          WHERE r."educatorId" = ${u.id} ORDER BY r."createdAt" DESC LIMIT 30`;
        return res.json({ rooms, usage: await usage(u.id) });
      }
      if (u.role === 'student') {
        // Shared pages from the student's own roster entries, or from rooms they joined.
        const pages = await prisma.$queryRaw`
          SELECT DISTINCT r."id", COALESCE(NULLIF(r."page"->>'title', ''), r."title") AS "title", r."sharedAt", r."endedAt", COALESCE(ep."headline", tu."name") AS "tutorName"
          FROM "rooms" r
          JOIN "users" tu ON tu."id" = r."educatorId"
          LEFT JOIN "educator_profiles" ep ON ep."userId" = r."educatorId"
          LEFT JOIN "educator_students" es ON es."id" = r."rosterStudentId"
          WHERE r."pageStatus" = 'shared' AND (
            es."linkedUserId" = ${u.id}
            OR (LOWER(es."studentEmail") = LOWER(${u.email || ''}) AND EXISTS (
              SELECT 1 FROM "account_connections" ac WHERE ac."studentId" = ${u.id} AND ac."connectedUserId" = r."educatorId"))
            OR EXISTS (SELECT 1 FROM "room_peers" p WHERE p."roomId" = r."id" AND p."userId" = ${u.id})
          )
          ORDER BY r."sharedAt" DESC NULLS LAST LIMIT 50`;
        return res.json({ pages });
      }
      return res.json({ rooms: [], pages: [] });
    }

    if (req.method === 'POST') {
      if (u.role !== 'educator') return res.status(403).json({ error: 'Only tutors can start a session room.' });
      const body = req.body || {};
      let title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      let bookingId: string | null = null, rosterStudentId: string | null = null;
      if (typeof body.bookingId === 'string' && body.bookingId) {
        const b = await prisma.booking.findFirst({ where: { id: body.bookingId, educatorId: u.id }, select: { id: true, title: true, studentId: true } });
        if (!b) return res.status(404).json({ error: 'Booking not found' });
        bookingId = b.id; rosterStudentId = b.studentId; title = title || b.title;
      }
      return res.status(201).json(await createRoom({ educatorId: u.id, title, bookingId, rosterStudentId }));
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('rooms:', (e as Error).message);
    return res.status(500).json({ error: 'Could not load sessions. Try again.' });
  }
}
