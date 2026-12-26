import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../lib/auth';
import { prisma, ensureSchema } from '../../lib/db';
import { computeHolisticScore } from '../../lib/scoring';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ error: 'Unauthorized' });

  await ensureSchema();

  const userId = (session.user as any).id as string;

  const [profile, essays, user] = await Promise.all([
    prisma.studentProfile.findUnique({ where: { userId } }),
    prisma.essay.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' } }),
    prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } }),
  ]);
  // "Welcome back" is wrong on someone's first day.
  const firstDay = !!user && Date.now() - user.createdAt.getTime() < 24 * 60 * 60 * 1000;

  const totalSAT = profile ? ((profile.satMath || 0) + (profile.satRW || 0)) : 0;
  const essayCount = essays.length;
  const essaysInReview = essays.filter(e => e.status === 'In Review').length;
  const essaysComplete = essays.filter(e => e.status === 'Complete').length;

  // The draft to resume: most recently edited, not yet marked complete.
  const draft = essays.find(e => e.status !== 'Complete');
  const resume = draft ? {
    id: draft.id,
    title: draft.title || 'Untitled essay',
    words: (draft.content || '').trim() ? (draft.content || '').trim().split(/\s+/).length : 0,
    updatedAt: draft.updatedAt,
    status: draft.status,
  } : null;

  // Worked out the same way as on the Profile page, so the two always agree.
  const score = profile?.holisticScore != null ? computeHolisticScore({
    gpa: profile.gpa ?? 0, gpaScale: profile.gpaScale === '5.0' ? '5.0' : '4.0', gpaWeighted: profile.gpaWeighted,
    satMath: profile.satMath ?? 0, satRW: profile.satRW ?? 0, actScore: profile.actScore,
    extracurriculars: Array.isArray(profile.extracurriculars) ? (profile.extracurriculars as any) : [],
  }).holistic : null;

  return res.json({
    firstDay,
    resume,
    profile,
    stats: {
      satScore: totalSAT > 0 ? totalSAT.toString() : '—',
      essayCount: essayCount.toString(),
      // Previously "none yet" whenever nothing was in review, which printed
      // "2 · none yet" for a student with two drafts.
      essayStatus: essaysInReview > 0 ? `${essaysInReview} in review`
        : essaysComplete > 0 ? `${essaysComplete} complete`
        : essayCount > 0 ? 'in draft' : 'none yet',
      holisticScore: score != null ? String(score) : '—',
      gpa: profile?.gpa?.toFixed(2) || '—',
    },
  });
}
