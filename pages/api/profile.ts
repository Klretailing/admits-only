import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../lib/auth';
import { prisma, ensureSchema } from '../../lib/db';
import { computeHolisticScore } from '../../lib/scoring';
import { newId } from '../../lib/ids';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ error: 'Unauthorized' });

  await ensureSchema();
  const userId = (session.user as any).id as string;

  if (req.method === 'GET') {
    const profile = await prisma.studentProfile.findUnique({ where: { userId } });
    return res.json({ profile });
  }

  if (req.method === 'PUT') {
    const body = req.body || {};
    // Whatever arrives, only sensible numbers are stored. Text in a number
    // field used to reach the database as NaN and fail the whole save.
    const num = (v: unknown, lo: number, hi: number) => {
      const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
      return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
    };
    const whole = (v: unknown, lo: number, hi: number) => { const n = num(v, lo, hi); return n === null ? null : Math.round(n); };
    const gpaScale: '4.0' | '5.0' = body.gpaScale === '5.0' ? '5.0' : '4.0';
    const gpa = num(body.gpa, 0, 5), gpaWeighted = num(body.gpaWeighted, 0, 6);
    const satMath = whole(body.satMath, 200, 800), satRW = whole(body.satRW, 200, 800), actScore = whole(body.actScore, 1, 36);
    const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
    const extracurriculars = (Array.isArray(body.extracurriculars) ? body.extracurriculars : [])
      .filter((e: any) => e && typeof e === 'object').slice(0, 60).map((e: any) => ({
        ...e, id: text(e.id, 80) || newId('ec'), name: text(e.name, 200), role: text(e.role, 200), description: text(e.description, 2000),
        category: text(e.category, 60), years: num(e.years, 0, 20) ?? 0, hoursPerWeek: num(e.hoursPerWeek, 0, 168) ?? 0,
      }));
    if (JSON.stringify(extracurriculars).length > 200_000) return res.status(400).json({ error: 'That is more than we can save.' });

    const scores = computeHolisticScore({ gpa: gpa ?? 0, gpaScale, gpaWeighted, satMath: satMath ?? 0, satRW: satRW ?? 0, actScore, extracurriculars });

    const data = {
      gpa, gpaScale, gpaWeighted, satMath, satRW, actScore, extracurriculars,
      holisticScore: scores.holistic,
      percentile: null,
      gpaScore: scores.gpaScore,
      satScore: scores.satScore,
      ecScore: scores.ecScore,
    };

    const profile = await prisma.studentProfile.upsert({
      where: { userId },
      update: data,
      create: { userId, ...data },
    });

    return res.json({ profile });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
