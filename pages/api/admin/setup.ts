import type { NextApiRequest, NextApiResponse } from 'next';
import { requireAdmin } from '../../../lib/admin';
import { isPaypalConfigured, paypalEnv } from '../../../lib/paypal';

/* What this deployment has switched on. Says only whether a setting is
   present, never its value. */

export interface SetupItem { id: string; label: string; state: 'on' | 'test' | 'off'; text: string }

const has = (name: string) => !!process.env[name]?.trim();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!(await requireAdmin(req, res))) return;
  const paypal = isPaypalConfigured();
  const items: SetupItem[] = [
    { id: 'paypal', label: 'Payments (PayPal)', state: !paypal ? 'off' : paypalEnv() === 'live' ? 'on' : 'test',
      text: !paypal ? 'Nobody can buy anything. Add PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET in Vercel, and set PAYPAL_ENV to live.'
        : paypalEnv() === 'live' ? 'Real payments are on.' : 'Test mode: checkout runs but no real money moves. Set PAYPAL_ENV to live in Vercel.' },
    { id: 'email', label: 'Email (Resend)', state: has('RESEND_API_KEY') ? 'on' : 'off',
      text: has('RESEND_API_KEY') ? 'Password resets, reminders and contact-form alerts can be sent.' : 'No email goes out, password resets included. Add RESEND_API_KEY in Vercel.' },
    { id: 'ai', label: 'Adam and essay help (Anthropic)', state: has('ANTHROPIC_API_KEY') ? 'on' : 'off',
      text: has('ANTHROPIC_API_KEY') ? 'Adam, lesson pages and the news research can run.' : 'Adam, lesson pages and the news research are off. Add ANTHROPIC_API_KEY in Vercel.' },
    { id: 'cron', label: 'Scheduled jobs', state: has('CRON_SECRET') ? 'on' : 'off',
      text: has('CRON_SECRET') ? 'Daily reminders, Sunday emails and the Sunday news run on schedule, and nobody else can start them.' : 'The Sunday news doesn’t run, and reminder emails run without a lock. Add CRON_SECRET (a long random value) in Vercel.' },
    { id: 'newsletter', label: 'Newsletter (Beehiiv)', state: has('BEEHIIV_API_KEY') && has('BEEHIIV_PUB_ID') ? 'on' : 'off',
      text: has('BEEHIIV_API_KEY') && has('BEEHIIV_PUB_ID') ? 'Newsletter sign-ups reach Beehiiv.' : 'Newsletter sign-ups can’t reach Beehiiv. Add BEEHIIV_API_KEY and BEEHIIV_PUB_ID in Vercel.' },
    { id: 'turn', label: 'Video on strict networks', state: has('TURN_URLS') ? 'on' : 'off',
      text: has('TURN_URLS') ? 'Video sessions can connect from school and office networks.' : 'Video works on most home networks. Some school and office networks need a relay: add TURN_URLS, TURN_USERNAME and TURN_CREDENTIAL.' },
  ];
  return res.json({ items });
}
