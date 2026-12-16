import { prisma } from '../../../../lib/db';
import { roomRoute } from '../../../../lib/roomApi';
import { activePeers, isPeerId } from '../../../../lib/rooms';
import { lessonPagesOn } from '../../../../lib/settings';

/* POST { peerId, lines: [{ text, t }] } → what this person said, as text.
   Each browser turns only its own microphone into text, so every line is
   already labelled tutor or student. Lines are kept only until the final
   lesson page is written, then deleted. Accepted only while the lesson page
   is on (in this room and site-wide) and everyone in the room has agreed. */
export default roomRoute(['POST'], async (req, res, { room, role, user }) => {
  if (room.status !== 'open') return res.status(410).json({ error: 'This session has ended.' });
  if (!room.notesOn) return res.status(409).json({ error: 'paused' });
  if (!(await lessonPagesOn())) return res.status(409).json({ error: 'off' });
  const { peerId, lines } = req.body || {};
  if (!isPeerId(peerId) || !Array.isArray(lines)) return res.status(400).json({ error: 'Bad request' });
  const mine = (await prisma.$queryRaw`SELECT "notesConsent" FROM "room_peers" WHERE "roomId" = ${room.id} AND "peerId" = ${peerId} AND "userId" = ${user.id}`) as { notesConsent: boolean }[];
  if (!mine[0]?.notesConsent) return res.status(409).json({ error: 'consent' });
  const peers = await activePeers(room.id);
  if (peers.some((p) => !p.notesConsent)) return res.status(409).json({ error: 'consent' });

  const started = room.startedAt ? new Date(room.startedAt).getTime() : Date.now();
  const rows = lines.slice(0, 40)
    .map((l: any) => ({ text: typeof l?.text === 'string' ? l.text.replace(/\s+/g, ' ').trim().slice(0, 600) : '', t: Number(l?.t) }))
    .filter((l) => l.text.length > 1);
  for (const l of rows) {
    const t = Number.isFinite(l.t) && Math.abs(l.t - Date.now()) < 10 * 60_000 ? l.t : Date.now();
    const at = Math.max(0, Math.round((t - started) / 1000));
    await prisma.$executeRaw`INSERT INTO "room_transcript" ("roomId", "role", "text", "at") VALUES (${room.id}, ${role}, ${l.text}, ${at})`;
  }
  return res.json({ saved: rows.length });
});
