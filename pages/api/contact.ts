import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma, ensureSchema } from '../../lib/db';
import { escapeHtml } from '../../lib/email';
import { clientIp, underLimit } from '../../lib/rateLimit';

type Message = { name: string; email: string; phone: string | null; message: string };

async function notifyOwner(m: Message) {
  const apiKey = process.env.RESEND_API_KEY;
  const notifyEmail = process.env.NOTIFICATION_EMAIL;
  if (!apiKey || !notifyEmail) return; // the message is still saved for the admin page

  try {
    // Everything a visitor typed is escaped: it is shown as text, never run as HTML.
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'AdmitsOnly <notifications@admitsonly.com>',
        to: [notifyEmail],
        reply_to: m.email,
        subject: `New message from ${m.name}`,
        html: `
          <h2>New message from the contact page</h2>
          <p><strong>Name:</strong> ${escapeHtml(m.name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(m.email)}</p>
          ${m.phone ? `<p><strong>Phone:</strong> ${escapeHtml(m.phone)}</p>` : ''}
          <hr />
          <p>${escapeHtml(m.message).replace(/\n/g, '<br />')}</p>
          <p>Reply to this email to answer them.</p>
        `,
      }),
    });
    if (!r.ok) console.error('Contact notification not sent:', r.status);
  } catch (e) {
    console.error('Contact notification failed:', (e as Error).message);
  }
}

/* The form's menus (same lists as pages/contact.tsx). Anything else is ignored. */
const CHOICES: [key: string, label: string, options: string[]][] = [
  ['role', 'From', ['Parent or guardian', 'Student', 'Counselor or school', 'Someone else']],
  ['grade', 'Student’s grade', ['8th', '9th', '10th', '11th', '12th', 'Already graduated']],
  ['topic', 'Most useful help', ['The whole plan', 'College list', 'Essays', 'SAT or ACT', 'Not sure yet']],
  ['time', 'Best time for a call', ['Weekday mornings', 'Weekday afternoons', 'Weekday evenings', 'Weekends', 'Just reply by email']],
];

const line = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const body = req.body || {};
  // A box people can't see. Only form-filling robots put anything in it.
  if (line(body.website, 10)) return res.status(201).json({ success: true });

  const m: Message = {
    name: line(body.name, 100),
    email: line(body.email, 254),
    phone: line(body.phone, 40) || null,
    message: typeof body.message === 'string' ? body.message.trim().slice(0, 5000) : '',
  };
  if (!m.name || !m.email || !m.message) return res.status(400).json({ error: 'Add your name, email and a message.' });
  if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(m.email)) return res.status(400).json({ error: 'That email address doesn’t look right.' });

  // The menus go above the message, so the admin page and the email both show them.
  const picked = CHOICES.filter(([key, , options]) => options.includes(body[key])).map(([key, label]) => `${label}: ${body[key]}`);
  if (picked.length) m.message = `${picked.join('\n')}\n\n${m.message}`;

  if (!(await underLimit(`contact:${clientIp(req.headers)}`, 6))) {
    return res.status(429).json({ error: 'That’s a lot of messages. Wait 15 minutes and try again.' });
  }

  try {
    await ensureSchema();
    await prisma.contactSubmission.create({ data: m });
  } catch (e) {
    console.error('Contact message not saved:', (e as Error).message);
    return res.status(500).json({ error: 'We couldn’t save your message. Try again in a minute.' });
  }
  // Awaited: on Vercel the function can stop as soon as it answers.
  await notifyOwner(m);
  return res.status(201).json({ success: true });
}
