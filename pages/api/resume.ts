import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../lib/auth';
import { prisma, ensureSchema } from '../../lib/db';
import { sanitizeResume, mergeExtras, EMPTY_RESUME, type ResumeData } from '../../lib/resume';

/* The signed-in user's résumé settings (contact line, school, honors,
   skills, per-activity tweaks). Activities themselves come from the
   profile. Only ever reads or writes the caller's own row.
     GET                → { resume, account: { name, email } }
     PUT  { resume }    → save the whole résumé
     POST { merge }     → add honors/skills/school found by an import */

async function load(userId: string): Promise<ResumeData> {
  const rows = (await prisma.$queryRaw`SELECT "data" FROM "resumes" WHERE "userId" = ${userId}`) as { data: unknown }[];
  return rows[0] ? sanitizeResume(rows[0].data) : { ...EMPTY_RESUME };
}
async function save(userId: string, r: ResumeData) {
  const json = JSON.stringify(sanitizeResume(r));
  await prisma.$executeRaw`
    INSERT INTO "resumes" ("userId", "data", "updatedAt") VALUES (${userId}, ${json}::jsonb, CURRENT_TIMESTAMP)
    ON CONFLICT ("userId") DO UPDATE SET "data" = EXCLUDED."data", "updatedAt" = CURRENT_TIMESTAMP`;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  const userId = (session?.user as any)?.id as string | undefined;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  res.setHeader('Cache-Control', 'no-store');
  await ensureSchema();

  try {
    if (req.method === 'GET') {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
      return res.json({ resume: await load(userId), account: { name: user?.name || '', email: user?.email || '' } });
    }
    if (req.method === 'PUT') {
      if (!req.body || typeof req.body.resume !== 'object') return res.status(400).json({ error: 'Missing resume' });
      const r = sanitizeResume(req.body.resume);
      await save(userId, r);
      return res.json({ resume: r });
    }
    if (req.method === 'POST') {
      const m = req.body?.merge;
      if (!m || typeof m !== 'object') return res.status(400).json({ error: 'Missing merge' });
      const r = mergeExtras(await load(userId), {
        honors: Array.isArray(m.honors) ? m.honors.filter((x: unknown) => typeof x === 'string') : [],
        skills: Array.isArray(m.skills) ? m.skills.filter((x: unknown) => typeof x === 'string') : [],
        education: { school: typeof m.education?.school === 'string' ? m.education.school : undefined, gradYear: typeof m.education?.gradYear === 'string' ? m.education.gradYear : undefined },
      });
      await save(userId, r);
      return res.json({ resume: r });
    }
    res.setHeader('Allow', 'GET, PUT, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('resume API:', (e as Error).message);
    return res.status(500).json({ error: 'Could not save your résumé. Try again.' });
  }
}
