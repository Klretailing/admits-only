import { prisma } from '../../../../lib/db';
import { roomRoute } from '../../../../lib/roomApi';
import { roomPage, usage } from '../../../../lib/rooms';
import { cleanPage, wordCount } from '../../../../lib/lessonPage';
import { updateLessonPage, type TranscriptLine } from '../../../../lib/lessonPageAI';
import { isAIEnabled } from '../../../../lib/ai';
import { lessonPagesOn } from '../../../../lib/settings';

export const config = { maxDuration: 60 };

/* POST { force? } → write the next part of the lesson page from what was
   said since the last update (the tutor's browser calls this every 5 minutes,
   or right away from "Update now"). PUT { page } → the tutor's edits.

   Metering: lesson-page time is the wall-clock time between updates while
   the page is on and something was said, capped at 6 minutes per step,
   counted against the tutor's plan. Paused time never counts. */
export const UPDATE_EVERY_SECONDS = 300;
const MIN_FORCED_GAP = 45;
const MIN_WORDS = 25;

export default roomRoute(['POST', 'PUT'], async (req, res, { room, role, user }) => {
  if (role !== 'tutor') return res.status(403).json({ error: 'Only the tutor can do that.' });

  if (req.method === 'PUT') {
    if (room.pageStatus === 'none') return res.status(409).json({ error: 'There is no page yet.' });
    const page = cleanPage(req.body?.page);
    await prisma.$executeRaw`UPDATE "rooms" SET "page" = ${JSON.stringify(page)}::jsonb, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ${room.id}`;
    return res.json({ page });
  }

  if (room.status !== 'open') return res.status(410).json({ error: 'This session has ended.' });
  if (!room.notesOn) return res.json({ skipped: 'paused' });
  if (!(await lessonPagesOn())) return res.json({ skipped: 'off' });
  if (!isAIEnabled()) return res.status(503).json({ error: 'Lesson pages are not available right now.' });

  const gap = req.body?.force ? MIN_FORCED_GAP : UPDATE_EVERY_SECONDS - 20;
  // Claim the update slot first, so two tabs can't run the same update.
  const claimed = (await prisma.$queryRaw`
    UPDATE "rooms" SET "pageUpdatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${room.id} AND ("pageUpdatedAt" IS NULL OR "pageUpdatedAt" < CURRENT_TIMESTAMP - (${gap} * INTERVAL '1 second'))
    RETURNING "notesClock"`) as { notesClock: Date | null }[];
  if (!claimed.length) return res.json({ skipped: 'too-soon' });

  const rows = (await prisma.$queryRaw`
    SELECT "id", "role", "text", "at" FROM "room_transcript"
    WHERE "roomId" = ${room.id} AND "id" > ${room.transcriptCursor} ORDER BY "id" LIMIT 800`) as { id: bigint; role: 'tutor' | 'student'; text: string; at: number }[];
  const lines: TranscriptLine[] = rows.map((r) => ({ role: r.role, text: r.text, at: r.at }));
  const enoughSaid = wordCount(lines.map((l) => l.text).join(' ')) >= MIN_WORDS;

  // Meter the time since the last step, but only if something was taught in
  // it: waiting for a student who is late doesn't use up the tutor's hours.
  const step = enoughSaid && claimed[0].notesClock ? Math.min(360, Math.max(0, Math.round((Date.now() - new Date(claimed[0].notesClock).getTime()) / 1000))) : 0;
  await prisma.$executeRaw`UPDATE "rooms" SET "notesSeconds" = "notesSeconds" + ${step}, "notesClock" = CURRENT_TIMESTAMP WHERE "id" = ${room.id}`;
  const u = await usage(user.id);
  if (!enoughSaid) return res.json({ skipped: 'not-enough-said', usage: u });
  if (u.leftSeconds <= 0) return res.status(402).json({ error: 'limit', usage: u });

  const before = roomPage(room);
  const result = await updateLessonPage(before, lines);
  const spent = result.usage;
  const inTok = spent ? spent.input + spent.cacheRead + spent.cacheWrite : 0, outTok = spent?.output || 0, cost = spent?.costMicros || 0;
  if (!result.page) {
    // let the next attempt come sooner
    await prisma.$executeRaw`
      UPDATE "rooms" SET "pageUpdatedAt" = CURRENT_TIMESTAMP - INTERVAL '4 minutes',
        "aiInputTokens" = "aiInputTokens" + ${inTok}, "aiOutputTokens" = "aiOutputTokens" + ${outTok}, "aiCostMicros" = "aiCostMicros" + ${cost}
      WHERE "id" = ${room.id}`;
    return res.status(503).json({ error: 'The lesson page could not be updated this time. It will try again.' });
  }
  const cursor = rows[rows.length - 1].id;
  await prisma.$executeRaw`
    UPDATE "rooms" SET "page" = ${JSON.stringify(result.page)}::jsonb, "pageStatus" = 'live', "transcriptCursor" = ${cursor},
      "aiInputTokens" = "aiInputTokens" + ${inTok}, "aiOutputTokens" = "aiOutputTokens" + ${outTok}, "aiCostMicros" = "aiCostMicros" + ${cost},
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${room.id}`;
  const page = result.page;
  const fresh = page.sections.filter((s) => JSON.stringify(s) !== JSON.stringify(before.sections.find((b) => b.id === s.id))).map((s) => s.id);
  return res.json({ page, fresh, usage: await usage(user.id) });
});
