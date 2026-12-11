import { prisma } from '../../../../lib/db';
import { roomRoute } from '../../../../lib/roomApi';
import { roomPage } from '../../../../lib/rooms';

/* POST → the tutor has reviewed the lesson page and shares it with the student. */
export default roomRoute(['POST'], async (req, res, { room, role }) => {
  if (role !== 'tutor') return res.status(403).json({ error: 'Only the tutor can share the page.' });
  if (room.status !== 'ended') return res.status(409).json({ error: 'End the session first.' });
  if (!roomPage(room).sections.length) return res.status(409).json({ error: 'There is nothing on the page yet.' });
  await prisma.$executeRaw`UPDATE "rooms" SET "pageStatus" = 'shared', "sharedAt" = COALESCE("sharedAt", CURRENT_TIMESTAMP), "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ${room.id}`;
  return res.json({ pageStatus: 'shared' });
});
