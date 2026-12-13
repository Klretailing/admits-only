import { prisma } from '../../../../lib/db';
import { roomRoute } from '../../../../lib/roomApi';
import { isPeerId } from '../../../../lib/rooms';

/* POST { peerId } → this tab is leaving. (Closing the tab without this is
   fine too: a peer that stops checking in drops out after ~25 seconds.) */
export default roomRoute(['POST'], async (req, res, { room, user }) => {
  const { peerId } = req.body || {};
  if (!isPeerId(peerId)) return res.status(400).json({ error: 'Bad peer id' });
  await prisma.$executeRaw`UPDATE "room_peers" SET "leftAt" = CURRENT_TIMESTAMP WHERE "roomId" = ${room.id} AND "peerId" = ${peerId} AND "userId" = ${user.id}`;
  return res.json({ ok: true });
});
