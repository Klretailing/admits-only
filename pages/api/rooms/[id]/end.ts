import { prisma } from '../../../../lib/db';
import { roomRoute } from '../../../../lib/roomApi';
import { roomPage } from '../../../../lib/rooms';
import { finalizeLessonPage, type TranscriptLine } from '../../../../lib/lessonPageAI';

export const config = { maxDuration: 60 };

/* POST → the tutor ends the session for everyone. The lesson page gets one
   final, tidy pass and becomes a draft for the tutor to review; then the
   transcript is deleted for good, along with the connection records. */
export default roomRoute(['POST'], async (req, res, { room, role }) => {
  if (role !== 'tutor') return res.status(403).json({ error: 'Only the tutor can end the session.' });
  if (room.status !== 'open') return res.json({ pageStatus: room.pageStatus });

  // Close the room first so nobody keeps talking into a page that's being finished.
  const closed = (await prisma.$queryRaw`
    UPDATE "rooms" SET "status" = 'ended', "endedAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${room.id} AND "status" = 'open' RETURNING "notesClock"`) as { notesClock: Date | null }[];
  if (!closed.length) return res.json({ pageStatus: room.pageStatus });
  if (room.notesOn && closed[0].notesClock) {
    const step = Math.min(360, Math.max(0, Math.round((Date.now() - new Date(closed[0].notesClock).getTime()) / 1000)));
    await prisma.$executeRaw`UPDATE "rooms" SET "notesSeconds" = "notesSeconds" + ${step} WHERE "id" = ${room.id}`;
  }

  const rows = (await prisma.$queryRaw`
    SELECT "role", "text", "at" FROM "room_transcript" WHERE "roomId" = ${room.id} AND "id" > ${room.transcriptCursor} ORDER BY "id" LIMIT 800`) as TranscriptLine[];
  let pageStatus = room.pageStatus === 'none' ? 'none' : 'draft';
  const result = await finalizeLessonPage(roomPage(room), rows);
  if (result) {
    pageStatus = 'draft';
    await prisma.$executeRaw`
      UPDATE "rooms" SET "page" = ${JSON.stringify(result.page)}::jsonb,
        "aiInputTokens" = "aiInputTokens" + ${result.usage.input}, "aiOutputTokens" = "aiOutputTokens" + ${result.usage.output}
      WHERE "id" = ${room.id}`;
  }
  await prisma.$executeRaw`UPDATE "rooms" SET "pageStatus" = ${pageStatus} WHERE "id" = ${room.id}`;
  await prisma.$executeRaw`DELETE FROM "room_transcript" WHERE "roomId" = ${room.id}`;
  await prisma.$executeRaw`DELETE FROM "room_signals" WHERE "roomId" = ${room.id}`;
  await prisma.$executeRaw`UPDATE "room_peers" SET "leftAt" = COALESCE("leftAt", CURRENT_TIMESTAMP) WHERE "roomId" = ${room.id}`;
  return res.json({ pageStatus });
});
