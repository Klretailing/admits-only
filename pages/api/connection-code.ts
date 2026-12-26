import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../lib/auth';
import { prisma, ensureSchema } from '../../lib/db';
import { newId, newShareCode } from '../../lib/ids';
import { clientIp, isLocked, recordFailure } from '../../lib/rateLimit';

/* Guessing codes: 10 wrong ones in 15 minutes locks the account out of
   connecting until the window ends, and 40 from one address does the same. */
const WRONG_PER_ACCOUNT = 10;
const WRONG_PER_IP = 40;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ error: 'Unauthorized' });
  const userId = (session.user as any).id;
  const accountRole = (session.user as any).role as string;
  await ensureSchema();

  // GET — return user's own code + their connections
  if (req.method === 'GET') {
    // Get or create code
    let codeRow: any[] = await prisma.$queryRaw`SELECT * FROM "connection_codes" WHERE "userId" = ${userId}`;
    if (codeRow.length === 0) {
      // Two first visits at once: the loser's insert is a no-op on "userId"
      // and it reads the winner's row. A random code already taken by another
      // student raises a unique violation, so try a fresh one.
      for (let attempt = 0; attempt < 5 && codeRow.length === 0; attempt++) {
        const id = newId('cc');
        try {
          await prisma.$executeRaw`INSERT INTO "connection_codes" ("id", "userId", "code") VALUES (${id}, ${userId}, ${newShareCode()}) ON CONFLICT ("userId") DO NOTHING`;
        } catch { /* code collision: retry with a new code */ }
        codeRow = await prisma.$queryRaw`SELECT * FROM "connection_codes" WHERE "userId" = ${userId}`;
      }
      if (codeRow.length === 0) return res.status(500).json({ error: 'Could not create a connection code. Please try again.' });
    }

    // Get connections where I'm the student
    const asStudent: any[] = await prisma.$queryRaw`
      SELECT ac.*, u."name" as "connectedName", u."email" as "connectedEmail"
      FROM "account_connections" ac
      JOIN "users" u ON u."id" = ac."connectedUserId"
      WHERE ac."studentId" = ${userId}
    `;

    // Get connections where I'm the parent/tutor
    const asConnected: any[] = await prisma.$queryRaw`
      SELECT ac.*, u."name" as "studentName", u."email" as "studentEmail"
      FROM "account_connections" ac
      JOIN "users" u ON u."id" = ac."studentId"
      WHERE ac."connectedUserId" = ${userId}
    `;

    return res.json({
      code: codeRow[0].code,
      connectionsAsStudent: asStudent,
      connectionsAsParentOrTutor: asConnected,
    });
  }

  // POST — submit someone else's code to connect
  if (req.method === 'POST') {
    // The account decides what the connection is, not the request: a parent
    // account connects as a parent, a tutor's as a tutor. (A "tutor" sees
    // different things, so the browser doesn't get to pick.)
    if (accountRole === 'student') return res.status(403).json({ error: 'Student accounts share their code; parents and tutors enter it.' });
    const role = accountRole === 'parent' ? 'parent' : 'tutor';
    const code = typeof req.body?.code === 'string' || typeof req.body?.code === 'number' ? String(req.body.code) : '';
    // Match ignoring case, spaces and hyphens: "k7m2 9fpd" and "K7M29FPD"
    // are the same code as "K7M2-9FPD" (the parent form didn't add the hyphen).
    const typed = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 40);
    if (!typed) return res.status(400).json({ error: 'Enter the code from your student’s Settings page.' });

    const keys = [`code:${userId}`, `codeip:${clientIp(req.headers)}`];
    if ((await isLocked(keys[0])) || (await isLocked(keys[1]))) {
      return res.status(429).json({ error: 'Too many tries. Wait 15 minutes, then check the code with your student.' });
    }
    const codeRows: any[] = await prisma.$queryRaw`
      SELECT cc."userId", u."role" FROM "connection_codes" cc JOIN "users" u ON u."id" = cc."userId"
       WHERE REPLACE(UPPER(cc."code"), '-', '') = ${typed}`;
    if (codeRows.length === 0 || codeRows[0].role !== 'student') {
      await recordFailure(keys[0], WRONG_PER_ACCOUNT);
      await recordFailure(keys[1], WRONG_PER_IP);
      return res.status(404).json({ error: 'That code doesn’t match a student. Check it for typos: it has 8 characters.' });
    }

    const studentId = codeRows[0].userId;
    if (studentId === userId) return res.status(400).json({ error: 'That’s your own code.' });

    // Check if already connected
    const existing: any[] = await prisma.$queryRaw`SELECT 1 FROM "account_connections" WHERE "studentId" = ${studentId} AND "connectedUserId" = ${userId}`;
    if (existing.length > 0) return res.status(400).json({ error: 'You’re already connected to this student.' });

    await prisma.$executeRaw`
      INSERT INTO "account_connections" ("id", "studentId", "connectedUserId", "role")
      VALUES (${newId('ac')}, ${studentId}, ${userId}, ${role})
      ON CONFLICT ("studentId", "connectedUserId") DO NOTHING
    `;

    // Get student name
    const studentRows: any[] = await prisma.$queryRaw`SELECT "name" FROM "users" WHERE "id" = ${studentId}`;

    return res.json({ ok: true, studentName: studentRows[0]?.name || 'Student' });
  }

  // DELETE — remove a connection
  if (req.method === 'DELETE') {
    const connectionId = typeof req.body?.connectionId === 'string' ? req.body.connectionId : '';
    if (!connectionId) return res.status(400).json({ error: 'connectionId required' });

    // Only allow removing connections where the user is involved
    await prisma.$executeRaw`
      DELETE FROM "account_connections"
      WHERE "id" = ${connectionId}
      AND ("studentId" = ${userId} OR "connectedUserId" = ${userId})
    `;
    return res.json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
