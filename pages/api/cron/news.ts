import type { NextApiRequest, NextApiResponse } from 'next';
import { timingSafeEqual } from 'crypto';
import { isAIEnabled } from '../../../lib/ai';
import { newsAgentOn } from '../../../lib/settings';
import { runNewsStep } from '../../../lib/news/agent';

/* The weekly Sunday Notes research run (see lib/news/agent.ts). Vercel calls
   this on Sunday morning, then again two hours later to finish anything
   the first call couldn't (vercel.json). Each call does as much as fits in
   its time limit; a finished week is left alone.

   It spends money on every call, so it runs only for a request carrying
   CRON_SECRET (Vercel sends it as a Bearer token). Without the secret set,
   it refuses everything: unlike the email cron there is no header fallback,
   because a header anyone can add would let anyone start a paid run. */

export const config = { maxDuration: 300 };

function sameSecret(given: string | undefined, secret: string): boolean {
  const a = Buffer.from(given || '');
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET is not set, so the news run is off.' });
  if (!sameSecret(req.headers.authorization, secret)) return res.status(401).json({ error: 'Unauthorized' });
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!isAIEnabled()) return res.status(503).json({ error: 'ANTHROPIC_API_KEY is not set.' });
  if (!(await newsAgentOn())) return res.json({ skipped: 'paused by an admin' });

  try {
    // Leave about 30 seconds of the 300 for saving and publishing.
    const report = await runNewsStep({ budgetMs: 265_000 });
    console.log(`news run ${report.weekOf}: ${report.status}, ${report.items} pieces, ${report.remaining} categories left`, JSON.stringify(report.worked));
    return res.json(report);
  } catch (e) {
    console.error('news run failed:', (e as Error).message);
    return res.status(500).json({ error: 'The news run failed. See the server log.' });
  }
}
