import type { NextApiRequest, NextApiResponse } from 'next';
import { DISTRICTS, INTERESTS, REGIONS, has, isGrade } from '../../lib/newsletter';
import { clientIp, underLimit } from '../../lib/rateLimit';

/* Newsletter sign-up. Beehiiv keeps the list and sends the emails. */

const PUBLICATION = process.env.BEEHIIV_PUB_ID || 'pub_ca9aad2c-57c8-49f0-9975-bae892918bdf';

const line = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

const send = (payload: Record<string, unknown>) =>
  fetch(`https://api.beehiiv.com/v2/publications/${PUBLICATION}/subscriptions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.BEEHIIV_API_KEY}` },
    body: JSON.stringify(payload),
  });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const body = req.body || {};
  // A box people can't see. Only form-filling robots put anything in it.
  if (line(body.website, 10)) return res.status(200).json({ success: true });

  const name = line(body.name, 100);
  const email = line(body.email, 254);
  if (!name || !email) return res.status(400).json({ error: 'Add your name and email.' });
  if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)) return res.status(400).json({ error: 'That email address doesn’t look right.' });
  if (!isGrade(body.grade) || !has(REGIONS, body.region)) return res.status(400).json({ error: 'Choose a grade and a region.' });
  const texts = body.texts === true;
  const phone = texts ? line(body.phone, 40) : '';
  if (texts && phone.replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'Add the phone number to text, or untick text alerts.' });

  // Every sign-up sends a welcome email, so this could be used to pester someone.
  if (!(await underLimit(`subscribe:${clientIp(req.headers)}`, 6))) {
    return res.status(429).json({ error: 'That’s a lot of sign-ups. Wait 15 minutes and try again.' });
  }
  const down = 'Newsletter sign-up isn’t working right now. Email info@admitsonly.com and we’ll add you.';
  if (!process.env.BEEHIIV_API_KEY) {
    console.error('Newsletter: BEEHIIV_API_KEY is not set');
    return res.status(503).json({ error: down });
  }

  const [first, ...rest] = name.split(' ');
  const fields: [string, string][] = [
    ['first_name', first], ['last_name', rest.join(' ')], ['grade', body.grade], ['subscriber_region', body.region],
    ['district', has(DISTRICTS[body.region] || [], body.district) ? body.district : ''],
    ['interest', has(INTERESTS, body.interest) ? body.interest : ''],
    ['phone', phone], ['consent_contact', body.contact === true ? 'yes' : 'no'], ['consent_sms', texts ? 'yes' : 'no'],
  ];
  const base = { email, reactivate_existing: true, send_welcome_email: true, utm_source: 'website_form', referring_site: 'https://www.admitsonly.com/newsletter' };

  try {
    let r = await send({ ...base, custom_fields: fields.filter(([, value]) => value).map(([n, value]) => ({ name: n, value })) });
    // Beehiiv refuses fields that were never set up in its dashboard. The email matters most, so try without them.
    if (r.status >= 400 && r.status < 500) {
      console.warn('Newsletter: retrying without the extra fields:', r.status);
      r = await send(base);
    }
    if (r.ok) return res.status(200).json({ success: true });
    console.error('Newsletter: Beehiiv answered', r.status);
  } catch (e) {
    console.error('Newsletter sign-up failed:', (e as Error).message);
  }
  return res.status(502).json({ error: down });
}
