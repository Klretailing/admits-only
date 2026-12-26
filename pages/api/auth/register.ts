import { createHash, timingSafeEqual } from 'crypto';
import type { NextApiRequest, NextApiResponse } from 'next';
import { createUser } from '../../../lib/auth';
import { prisma } from '../../../lib/db';
import { clientIp, underLimit } from '../../../lib/rateLimit';
import { cleanSource } from '../../../lib/signupSource';
import { linkInvite } from '../../../lib/invites';
import { sendWelcomeEmail } from '../../../lib/email';
import { checkSignupAge } from '../../../lib/age';
import { passwordProblem } from '../../../lib/passwordPolicy';

/** Compares without giving away, by timing, how much of the key was right. */
const sameSecret = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { name, email, password, role, inviteToken, dateOfBirth } = req.body || {};

  if (!name || !email || !password || !role || typeof name !== 'string' || typeof email !== 'string') {
    return res.status(400).json({ error: 'All fields are required' });
  }

  const cleanName = name.replace(/\s+/g, ' ').trim();
  if (!cleanName || cleanName.length > 100) return res.status(400).json({ error: 'Enter your name, up to 100 characters.' });
  if (email.length > 254 || !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email.trim())) return res.status(400).json({ error: 'Enter a valid email address.' });

  if (!['student', 'parent', 'educator', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  // Age gate (lib/age.ts). Checked on the server, so it can't be skipped from
  // the browser. An under-13 attempt is refused before anything is stored.
  const age = checkSignupAge(role, dateOfBirth);
  if (!age.ok) {
    return res.status(age.status).json({ error: age.error, code: age.code });
  }

  const pwIssue = passwordProblem(password, email, name);
  if (pwIssue) {
    return res.status(400).json({ error: pwIssue });
  }

  // Admin registration requires a secret key to prevent unauthorized admin accounts
  if (role === 'admin') {
    const adminKey = req.body.adminKey || req.headers['x-admin-key'];
    // Fail closed: with ADMIN_SECRET_KEY unset, a request with no key used to
    // match `undefined === undefined` and create an admin.
    if (!process.env.ADMIN_SECRET_KEY || typeof adminKey !== 'string' || !sameSecret(adminKey, process.env.ADMIN_SECRET_KEY)) {
      return res.status(403).json({ error: 'Unauthorized: invalid admin key' });
    }
  }

  // A family or a classroom can sign up together; a script can't run all day.
  if (!(await underLimit(`signup:${clientIp(req.headers)}`, 40))) {
    return res.status(429).json({ error: 'Too many new accounts from this connection. Wait 15 minutes and try again.' });
  }

  let user;
  try {
    user = await createUser(cleanName, email, password, role, age.birthMonth);
  } catch (err: any) {
    if (err?.message === 'User already exists') return res.status(409).json({ error: 'There is already an account with this email. Sign in instead, or reset your password.' });
    console.error('Sign-up failed:', err?.message);
    return res.status(500).json({ error: 'We couldn’t create your account. Try again in a minute.' });
  }

  // How they found us, for the owner's own numbers. Never blocks sign-up.
  const source = cleanSource(req.body.source);
  if (source) {
    try { await prisma.$executeRaw`UPDATE "users" SET "source" = ${source} WHERE "id" = ${user.id}`; } catch { /* not worth failing over */ }
  }

  // Link the new student to the inviting educator — never block account creation
  if (role === 'student' && inviteToken) {
    try {
      await linkInvite(inviteToken, user.id, cleanName, email);
    } catch (e: any) {
      console.error('Invite link error (non-fatal):', e.message);
    }
  }

  // Never blocks sign-up: give the mail service a few seconds, then move on.
  await Promise.race([
    sendWelcomeEmail({ to: email.trim(), name: cleanName, role }).catch(() => 'failed'),
    new Promise((done) => setTimeout(done, 4000)),
  ]);

  return res.status(201).json({ user });
}
