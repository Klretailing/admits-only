import { prisma } from '../../../../lib/db';
import { roomRoute } from '../../../../lib/roomApi';
import { activePeers, displayName, isPeerId, roomPage, usage } from '../../../../lib/rooms';
import { lessonPagesOn } from '../../../../lib/settings';

/* GET   → the room as the caller may see it. Students see the lesson page
           while it is being written live and once it is shared, never the
           tutor's unreviewed draft.
   PATCH → { notesOn } turn the lesson page on or pause it, at any time.
           Anyone in the room may pause it, so a student can always stop
           it; only the tutor turns it on, since it uses the tutor's hours.
           { peerId, notesConsent } give or take back your own OK to be
           included, at any time (the page runs only while everyone agrees).

   Lesson-page time is metered from when the page is turned on; pausing
   closes the running interval (at most 6 minutes, like any other step), so
   paused time is never counted. */
export default roomRoute(['GET', 'PATCH'], async (req, res, { room, role, user }) => {
  if (req.method === 'PATCH') {
    if (room.status !== 'open') return res.status(410).json({ error: 'This session has ended.' });
    const { notesOn, notesConsent, peerId } = req.body || {};

    if (typeof notesConsent === 'boolean') {
      if (!isPeerId(peerId)) return res.status(400).json({ error: 'Bad peer id' });
      const n = await prisma.$executeRaw`
        UPDATE "room_peers" SET "notesConsent" = ${notesConsent} WHERE "roomId" = ${room.id} AND "peerId" = ${peerId} AND "userId" = ${user.id}`;
      if (!n) return res.status(403).json({ error: 'Join the room first' });
      return res.json({ notesConsent });
    }

    if (typeof notesOn !== 'boolean') return res.status(400).json({ error: 'notesOn must be true or false' });
    if (notesOn && role !== 'tutor') return res.status(403).json({ error: 'Only your tutor can turn the lesson page on.' });
    await prisma.$executeRaw`
      UPDATE "rooms" SET
        "notesSeconds" = "notesSeconds" + CASE WHEN ${notesOn}::boolean = false AND "notesOn" AND "notesClock" IS NOT NULL
          THEN LEAST(360, GREATEST(0, EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - "notesClock"))::int)) ELSE 0 END,
        "notesClock" = CASE WHEN ${notesOn}::boolean THEN (CASE WHEN "notesOn" AND "notesClock" IS NOT NULL THEN "notesClock" ELSE CURRENT_TIMESTAMP END) ELSE NULL END,
        "notesOn" = ${notesOn}::boolean, "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${room.id}`;
    return res.json({ notesOn });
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
    lessonPagesOn: await lessonPagesOn(),
    ...(role === 'tutor' ? { inviteLink: `/room/${room.id}?k=${room.inviteToken}`, usage: await usage(user.id) } : {}),
  });
});
