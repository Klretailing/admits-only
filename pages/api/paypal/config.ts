import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '../../../lib/auth';
import { getEntitlements } from '../../../lib/essayAccess';
import { ownStudentId } from '../../../lib/familyServer';
import {
  isPaypalConfigured,
  paypalClientId,
  paypalEnv,
  ESSAY_TIERS,
} from '../../../lib/paypal';

/*
 * PayPal client config — GET
 * ──────────────────────────
 * Auth: any logged-in user.
 * Returns everything the browser needs to render the checkout UI (and to load
 * the PayPal JS SDK with the PUBLIC client id). The client SECRET is NEVER
 * returned. When PayPal is not configured, `configured` is false and
 * `clientId` is null, but price/productName are still populated so the UI can
 * show a "checkout coming soon" state.
 *
 * Response:
 *   {
 *     configured: boolean,
 *     clientId: string | null,      // PUBLIC PayPal client id, or null
 *     env: 'sandbox' | 'live',
 *     price: number,                // e.g. 19
 *     currency: 'USD',
 *     productName: string
 *   }
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ error: 'Unauthorized' });

  const configured = isPaypalConfigured();

  const tiers = [ESSAY_TIERS.uc, ESSAY_TIERS.all].map((t) => ({
    id: t.id,
    name: t.name,
    scope: t.scope,
    price: t.priceUsd,
    includes: t.includes,
    currency: t.currency,
  }));

  // What is already unlocked: for the person asking, or for a parent's student.
  const me = (session.user as any).id as string;
  let owner: string | null = me;
  if (req.query.studentId) owner = (session.user as any).role === 'parent' ? await ownStudentId(me, req.query.studentId) : null;
  if (!owner) return res.status(403).json({ error: 'Not your student' });

  return res.status(200).json({
    owned: await getEntitlements(owner),
    configured,
    clientId: configured ? paypalClientId() : null,
    env: paypalEnv(),
    currency: 'USD',
    tiers,
    // Back-compat: keep a single `price` (full access) for any old client.
    price: ESSAY_TIERS.all.priceUsd,
  });
}
