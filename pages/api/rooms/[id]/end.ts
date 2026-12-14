import { prisma } from '../../../../lib/db';
import { roomRoute } from '../../../../lib/roomApi';
import { cleanPage, wordCount } from '../../../../lib/lessonPage';
import { finalizeLessonPage, type TranscriptLine } from '../../../../lib/lessonPageAI';
import { isAIEnabled } from '../../../../lib/ai';
import { lessonPagesOn } from '../../../../lib/settings';

export const config = { maxDuration: 60 };

/* POST → the tutor ends the session for everyone.

   Order matters for privacy: the transcript is read into memory and deleted
   before the final AI pass, so it is gone even if that pass fails or runs
   out of time. The live draft becomes the page right away; the final pass
   (a stronger model reading the whole transcript) replaces it when it
   succeeds. Either way the tutor reviews the page before the student sees it. */
export default roomRoute(['POST'], async (req, res, { room, role }) => {
  if (role !== 'tutor') return res.status(403).json({ error: 'Only the tutor can end the session.' });
  if (room.status !== 'open') return res.json({ pageStatus: room.pageStatus });

  // Close the room first so nobody keeps talking into a page that's being finished.
  const closed = (await prisma.$queryRaw`
    UPDATE "rooms" SET "status" = 'ended', "endedAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${room.id} AND "status" = 'open' RETURNING "notesOn", "notesClock", "page"`) as { notesOn: boolean; notesClock: Date | null; page: unknown }[];
  if (!closed.length) return res.json({ pageStatus: room.pageStatus });
  const now = closed[0];

  // Take the transcript, then delete it and the connection records for good.
  const rows = (await prisma.$queryRaw`
    SELECT "id", "role", "text", "at" FROM "room_transcript" WHERE "roomId" = ${room.id} ORDER BY "id" LIMIT 6000`) as (TranscriptLine & { id: bigint })[];
  const lines: TranscriptLine[] = rows.map((r) => ({ role: r.role, text: r.text, at: r.at }));
  // The last stretch counts toward the tutor's hours only if something was said in it.
  const sinceLast = rows.filter((r) => BigInt(r.id) > BigInt(room.transcriptCursor)).map((r) => r.text).join(' ');
  if (now.notesOn && now.notesClock && wordCount(sinceLast) >= 25) {
    const step = Math.min(360, Math.max(0, Math.round((Date.now() - new Date(now.notesClock).getTime()) / 1000)));
    await prisma.$executeRaw`UPDATE "rooms" SET "notesSeconds" = "notesSeconds" + ${step} WHERE "id" = ${room.id}`;
  }
  await prisma.$executeRaw`UPDATE "rooms" SET "notesClock" = NULL WHERE "id" = ${room.id}`;
  await prisma.$executeRaw`DELETE FROM "room_transcript" WHERE "roomId" = ${room.id}`;
  await prisma.$executeRaw`DELETE FROM "room_signals" WHERE "roomId" = ${room.id}`;
  await prisma.$executeRaw`UPDATE "room_peers" SET "leftAt" = COALESCE("leftAt", CURRENT_TIMESTAMP) WHERE "roomId" = ${room.id}`;

  // The live draft is the page until the final pass improves it.
  const draft = cleanPage(now.page);
  let pageStatus = draft.sections.length ? 'draft' : 'none';
  await prisma.$executeRaw`UPDATE "rooms" SET "pageStatus" = ${pageStatus} WHERE "id" = ${room.id}`;

  const enoughSaid = wordCount(lines.map((l) => l.text).join(' ')) >= 25;
  let polished = false;
  if ((draft.sections.length || enoughSaid) && isAIEnabled() && (await lessonPagesOn())) {
    const result = await finalizeLessonPage(draft, lines);
    const u = result.usage;
    if (u) {
      await prisma.$executeRaw`
        UPDATE "rooms" SET "aiInputTokens" = "aiInputTokens" + ${u.input + u.cacheRead + u.cacheWrite},
          "aiOutputTokens" = "aiOutputTokens" + ${u.output}, "aiCostMicros" = "aiCostMicros" + ${u.costMicros}
        WHERE "id" = ${room.id}`;
    }
    if (result.page) {
      pageStatus = 'draft'; polished = true;
      await prisma.$executeRaw`UPDATE "rooms" SET "page" = ${JSON.stringify(result.page)}::jsonb, "pageStatus" = 'draft' WHERE "id" = ${room.id}`;
    }
  }
  return res.json({ pageStatus, polished });
});
