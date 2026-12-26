import { createHash } from 'crypto';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';
import { prisma, ensureSchema } from '../../../lib/db';
import { newId } from '../../../lib/ids';
import { cleanDay, cleanText, oneOf, ownStudentId } from '../../../lib/familyServer';
import { cleanCosts, STATES } from '../../../lib/collegeCosts';

/* The family's cost plan, one per student.
     GET    ?studentId=                                → { plan, scholarships }
     PUT    { studentId, annualBudget, savings, homeState, costs } → { ok, plan }
     POST   { studentId, name, amount, per, status, schoolName, deadline } → { ok, scholarship }
     PATCH  { id, ...same fields }                     → { ok, scholarship }
     DELETE { id }                                     → { ok }
   Rows are scoped to the signed-in person, and a studentId counts only if
   that student is connected to them. */

const STATUSES = ['potential', 'applied', 'awarded', 'rejected'] as const;
const PER = ['year', 'total'] as const;

const money = (v: unknown, max = 5_000_000) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; };

function planOut(row: any) {
  return {
    annualBudget: Number(row?.annualBudget) || 0,
    savings: Number(row?.savings) || 0,
    homeState: STATES.includes(row?.homeState) ? row.homeState : null,
    costs: cleanCosts(row?.netCostOverrides),
  };
}
const awardOut = (r: any) => ({
  id: r.id, name: r.name, amount: Number(r.amount) || 0, per: r.per === 'year' ? 'year' : 'total',
  status: oneOf(r.status, STATUSES, 'potential'), schoolName: r.schoolName || null, deadline: r.deadline || null,
});

/** This student's plan, or the one saved before plans were per student. */
async function planRow(userId: string, studentId: string | null) {
  const rows = await prisma.$queryRaw<any[]>`
    SELECT * FROM "parent_financial_plan"
     WHERE "userId" = ${userId} AND ("studentId" IS NOT DISTINCT FROM ${studentId}::text OR "studentId" IS NULL)
     ORDER BY ("studentId" IS NULL) ASC, "updatedAt" DESC LIMIT 1`;
  return rows[0] || null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ error: 'Unauthorized' });
  const userId = (session.user as any).id as string;
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  res.setHeader('Cache-Control', 'private, no-store');

  try {
    await ensureSchema();

    if (req.method === 'GET') {
      const studentId = await ownStudentId(userId, req.query.studentId);
      const [plan, scholarships] = await Promise.all([
        planRow(userId, studentId),
        prisma.$queryRaw<any[]>`
          SELECT * FROM "parent_scholarships"
           WHERE "userId" = ${userId} AND ("studentId" IS NULL OR "studentId" = ${studentId})
           ORDER BY "createdAt" ASC`,
      ]);
      return res.json({ plan: planOut(plan), scholarships: scholarships.map(awardOut) });
    }

    if (req.method === 'PUT') {
      const studentId = await ownStudentId(userId, b.studentId);
      const homeState = STATES.includes(b.homeState) ? b.homeState : null;
      const costs = JSON.stringify(cleanCosts(b.costs));
      // One fixed id per parent and student, so two quick saves update the
      // same row instead of racing to create two.
      const id = `pfp_${createHash('sha256').update(`${userId}|${studentId || ''}`).digest('hex').slice(0, 24)}`;
      const rows = await prisma.$queryRaw<any[]>`
        INSERT INTO "parent_financial_plan" ("id", "userId", "studentId", "annualBudget", "savings", "homeState", "netCostOverrides")
        VALUES (${id}, ${userId}, ${studentId}, ${money(b.annualBudget)}, ${money(b.savings)}, ${homeState}, ${costs}::jsonb)
        ON CONFLICT ("id") DO UPDATE SET
          "annualBudget" = EXCLUDED."annualBudget", "savings" = EXCLUDED."savings", "homeState" = EXCLUDED."homeState",
          "netCostOverrides" = EXCLUDED."netCostOverrides", "updatedAt" = CURRENT_TIMESTAMP
        RETURNING *`;
      // The row just written replaces any older plan saved for this student.
      await prisma.$executeRaw`
        DELETE FROM "parent_financial_plan"
         WHERE "userId" = ${userId} AND "studentId" IS NOT DISTINCT FROM ${studentId}::text AND "id" <> ${id}`;
      return res.json({ ok: true, plan: planOut(rows[0]) });
    }

    if (req.method === 'POST' || req.method === 'PATCH') {
      const name = cleanText(b.name, 200);
      if (!name) return res.status(400).json({ error: 'Give it a name first.' });
      const amount = money(b.amount);
      const per = oneOf(b.per, PER, 'total');
      const status = oneOf(b.status, STATUSES, 'potential');
      const schoolName = cleanText(b.schoolName, 200) || null;
      const deadline = cleanDay(b.deadline);
      if (req.method === 'POST') {
        const studentId = await ownStudentId(userId, b.studentId);
        const [{ n }] = await prisma.$queryRaw<any[]>`SELECT COUNT(*)::int AS n FROM "parent_scholarships" WHERE "userId" = ${userId}`;
        if (n >= 200) return res.status(400).json({ error: 'That is the most this list can hold. Delete a few first.' });
        const rows = await prisma.$queryRaw<any[]>`
          INSERT INTO "parent_scholarships" ("id", "userId", "studentId", "name", "amount", "per", "status", "schoolName", "deadline")
          VALUES (${newId('psch')}, ${userId}, ${studentId}, ${name}, ${amount}, ${per}, ${status}, ${schoolName}, ${deadline})
          RETURNING *`;
        return res.json({ ok: true, scholarship: awardOut(rows[0]) });
      }
      const rows = await prisma.$queryRaw<any[]>`
        UPDATE "parent_scholarships" SET "name" = ${name}, "amount" = ${amount}, "per" = ${per}, "status" = ${status},
               "schoolName" = ${schoolName}, "deadline" = ${deadline}, "updatedAt" = CURRENT_TIMESTAMP
         WHERE "id" = ${String(b.id || '')} AND "userId" = ${userId} RETURNING *`;
      if (!rows[0]) return res.status(404).json({ error: 'That one is no longer on your list.' });
      return res.json({ ok: true, scholarship: awardOut(rows[0]) });
    }

    if (req.method === 'DELETE') {
      await prisma.$executeRaw`DELETE FROM "parent_scholarships" WHERE "id" = ${String(b.id || '')} AND "userId" = ${userId}`;
      return res.json({ ok: true });
    }

    res.setHeader('Allow', 'GET, PUT, POST, PATCH, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('Parent financial error:', (e as Error).message);
    return res.status(500).json({ error: 'That did not save. Please try again.' });
  }
}
