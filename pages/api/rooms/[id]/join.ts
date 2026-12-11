import { prisma } from '../../../../lib/db';
import { roomRoute } from '../../../../lib/roomApi';
import { activePeers, displayName, iceServers, isPeerId, tutorPlan } from '../../../../lib/rooms';

/* POST { peerId, notesConsent } → enter the room from this browser tab.
   Returns who's here, the network servers for the video connection, and
   when the session started (for transcript timing). */
export default roomRoute(['POST'], async (req, res, { room, role, user }) => {
  if (room.status !== 'open') return res.status(410).json({ error: 'This session has ended.' });
  const { peerId, notesConsent } = req.body || {};
  if (!isPeerId(peerId)) return res.status(400).json({ error: 'Bad peer id' });

  const peers = await activePeers(room.id);
  if (role === 'student') {
    const plan = await tutorPlan(room.educatorId);
    const students = new Set(peers.filter((p) => p.role === 'student' && p.userId !== user.id).map((p) => p.userId));
    if (students.size >= plan.studentsPerRoom) return res.status(403).json({ error: 'This room is full.' });
  }
  // Reusing a peer id is only allowed for the same person.
  const owner = (await prisma.$queryRaw`SELECT "userId" FROM "room_peers" WHERE "roomId" = ${room.id} AND "peerId" = ${peerId}`) as { userId: string }[];
  if (owner[0] && owner[0].userId !== user.id) return res.status(409).json({ error: 'Peer id in use' });

  await prisma.$executeRaw`
    INSERT INTO "room_peers" ("roomId", "peerId", "userId", "role", "name", "notesConsent")
    VALUES (${room.id}, ${peerId}, ${user.id}, ${role}, ${displayName(user.name)}, ${notesConsent === true})
    ON CONFLICT ("roomId", "peerId") DO UPDATE SET "notesConsent" = EXCLUDED."notesConsent", "lastSeen" = CURRENT_TIMESTAMP, "leftAt" = NULL`;
  await prisma.$executeRaw`UPDATE "rooms" SET "startedAt" = COALESCE("startedAt", CURRENT_TIMESTAMP), "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ${room.id}`;
  const started = (await prisma.$queryRaw`SELECT "startedAt" FROM "rooms" WHERE "id" = ${room.id}`) as { startedAt: Date }[];

  return res.json({ peers: await activePeers(room.id), iceServers: iceServers(), startedAt: started[0]?.startedAt });
});
