import { prisma } from '../../../../lib/db';
import { roomRoute } from '../../../../lib/roomApi';
import { activePeers, isPeerId } from '../../../../lib/rooms';
import { lessonPagesOn } from '../../../../lib/settings';

/* The connection handshake between browsers (offer, answer, network
   candidates, goodbye). The video itself never passes through here: once two
   browsers have exchanged these few messages they talk to each other directly.
     POST { from, to, kind, payload }  send one message
     GET  ?peer=&after=                 messages for this tab since `after`,
                                        plus who is in the room (a heartbeat) */
const KINDS = new Set(['offer', 'answer', 'ice', 'bye']);

export default roomRoute(['GET', 'POST'], async (req, res, { room, user }) => {
  const me = req.method === 'GET' ? req.query.peer : req.body?.from;
  if (!isPeerId(me)) return res.status(400).json({ error: 'Bad peer id' });
  const mine = (await prisma.$queryRaw`SELECT 1 FROM "room_peers" WHERE "roomId" = ${room.id} AND "peerId" = ${me} AND "userId" = ${user.id} LIMIT 1`) as unknown[];
  if (!mine.length) return res.status(403).json({ error: 'Join the room first' });

  if (req.method === 'POST') {
    const { to, kind, payload } = req.body || {};
    if (!isPeerId(to) || !KINDS.has(kind)) return res.status(400).json({ error: 'Bad signal' });
    const json = JSON.stringify(payload ?? {});
    if (json.length > 64_000) return res.status(413).json({ error: 'Signal too large' });
    await prisma.$executeRaw`INSERT INTO "room_signals" ("roomId", "fromPeer", "toPeer", "kind", "payload") VALUES (${room.id}, ${me}, ${to}, ${kind}, ${json}::jsonb)`;
    // Handshake messages are only useful for a minute or two.
    if (Math.random() < 0.1) await prisma.$executeRaw`DELETE FROM "room_signals" WHERE "createdAt" < CURRENT_TIMESTAMP - INTERVAL '3 minutes'`;
    return res.status(201).json({ ok: true });
  }

  const after = Math.max(0, parseInt(String(req.query.after || '0'), 10) || 0);
  await prisma.$executeRaw`UPDATE "room_peers" SET "lastSeen" = CURRENT_TIMESTAMP WHERE "roomId" = ${room.id} AND "peerId" = ${me}`;
  const signals = (await prisma.$queryRaw`
    SELECT "id", "fromPeer" AS "from", "kind", "payload" FROM "room_signals"
    WHERE "roomId" = ${room.id} AND "toPeer" = ${me} AND "id" > ${after}
    ORDER BY "id" LIMIT 200`) as { id: bigint; from: string; kind: string; payload: unknown }[];
  return res.json({
    signals: signals.map((s) => ({ ...s, id: Number(s.id) })),
    peers: await activePeers(room.id),
    room: { status: room.status, notesOn: room.notesOn, pageStatus: room.pageStatus, pageUpdatedAt: room.pageUpdatedAt, siteOn: await lessonPagesOn() },
  });
});
