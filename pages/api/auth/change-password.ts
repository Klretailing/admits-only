import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { compare, hash } from 'bcryptjs';
import { authOptions } from '../../../lib/auth';
import { prisma } from '../../../lib/db';
import { clientIp, underLimit } from '../../../lib/rateLimit';
import { isInternalEmail } from '../../../lib/passwordReset';
import { endAllSessions } from '../../../lib/sessionGuard';
import { passwordProblem } from '../../../lib/passwordPolicy';

/* Change the signed-in user's password. Requires the current password, so a
   session left open on a shared computer cannot be used to take the account. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await getServerSession(req, res, authOptions);
  const userId = (session?.user as any)?.id as string | undefined;
  if (!userId) return res.status(401).json({ error: 'Please sign in again.' });

  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    return res.status(400).json({ error: 'Enter your current password and a new one.' });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return res.status(401).json({ error: 'Please sign in again.' });

  // Demo logins are shared: a visitor must not be able to lock everyone out.
  if (user.role !== 'admin' && isInternalEmail(user.email)) {
    return res.status(403).json({ error: 'This is a shared demo account, so its password can’t be changed.' });
  }
  // Someone at an open computer shouldn't be able to guess here either.
  if (!(await underLimit(`pwchange:${userId}`, 8)) || !(await underLimit(`pwchange-ip:${clientIp(req.headers)}`, 30))) {
    return res.status(429).json({ error: 'Too many tries. Wait 15 minutes and try again.' });
  }

  const minLength = user.role === 'admin' ? 12 : 8;
  if (newPassword.length < minLength) {
    return res.status(400).json({ error: `Use at least ${minLength} characters.` });
  }
  const issue = passwordProblem(newPassword, user.email, user.name);
  if (issue) return res.status(400).json({ error: issue });
  if (newPassword === currentPassword) {
    return res.status(400).json({ error: 'Choose a password different from your current one.' });
  }
  if (!(await compare(currentPassword, user.password))) {
    return res.status(400).json({ error: 'Your current password is not right.' });
  }

  await prisma.user.update({ where: { id: user.id }, data: { password: await hash(newPassword, 12) } });
  // Every sign-in made with the old password ends, this one included; the
  // form signs this browser back in with the new password.
  await endAllSessions(user.id);
  return res.json({ ok: true });
}
