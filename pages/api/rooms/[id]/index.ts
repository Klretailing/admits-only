import { prisma } from '../../../../lib/db';
import { roomRoute } from '../../../../lib/roomApi';
import { activePeers, displayName, roomPage, usage } from '../../../../lib/rooms';

/* GET   → the room as the caller may see it. Students see the lesson page
           while it is being written live and once it is shared, never the
           tutor's unreviewed draft.
   PATCH → { notesOn } pause or resume the lesson page. Anyone in the room
           may do this, so a student can always stop the notes. */
export default roomRoute(['GET', 'PATCH'], async (req, res, { room, role, user }) => {
  if (req.method === 'PATCH') {
    if (typeof req.body?.notesOn !== 'boolean') return res.status(400).json({ error: 'notesOn must be true or false' });
    await prisma.$executeRaw`UPDATE "rooms" SET "notesOn" = ${req.body.notesOn}, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ${room.id}`;
    return res.json({ notesOn: req.body.notesOn });
  }
  const showPage = role === 'tutor' || room.pageStatus === 'live' || room.pageStatus === 'shared';
  const peers = await activePeers(room.id);
  return res.json({
    room: {
      id: room.id, title: room.title, status: room.status, notesOn: room.notesOn, pageStatus: room.pageStatus,
      pageUpdatedAt: room.pageUpdatedAt, startedAt: room.startedAt, endedAt: room.endedAt, sharedAt: room.sharedAt,
    },
    me: { role, name: displayName(user.name) },
    page: showPage ? roomPage(room) : null,
    inRoom: peers.length,
    ...(role === 'tutor' ? { inviteLink: `/room/${room.id}?k=${room.inviteToken}`, usage: await usage(user.id) } : {}),
  });
});
