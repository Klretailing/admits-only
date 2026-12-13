/* ══════════════════════════════════════════════════════════════════════
   Tutor plans. The tutor pays; students never do.

   Video rooms are free on every plan (they run peer to peer, so a session
   costs us next to nothing). What a plan buys is lesson-page time: the
   minutes of a session during which the page is being written, which is
   where the AI cost is. Hours are generous enough for a working tutor and
   priced to cover the measured cost per hour with margin; adjust here.

   Billing isn't live yet, so during the beta every tutor gets Pro (see
   BETA_EVERYONE_PRO). Flip it off when subscriptions launch.
   ══════════════════════════════════════════════════════════════════════ */

export type PlanId = 'starter' | 'pro' | 'studio';

export interface Plan {
  id: PlanId;
  name: string;
  price: number;          // USD per month
  pageHours: number;      // lesson-page hours included each month
  studentsPerRoom: number;
  blurb: string;
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  starter: {
    id: 'starter', name: 'Starter', price: 0, pageHours: 2, studentsPerRoom: 1,
    blurb: 'Try it with a few students.',
    features: ['Unlimited video sessions', '2 hours of lesson pages a month', 'Review and share pages with students'],
  },
  pro: {
    id: 'pro', name: 'Pro', price: 9.99, pageHours: 10, studentsPerRoom: 1,
    blurb: 'For a regular weekly schedule.',
    features: ['Everything in Starter', '10 hours of lesson pages a month', 'PDF lesson pages with your name'],
  },
  studio: {
    id: 'studio', name: 'Studio', price: 24.99, pageHours: 25, studentsPerRoom: 3,
    blurb: 'For full-time tutors and small groups.',
    features: ['Everything in Pro', '25 hours of lesson pages a month', 'Small groups: up to 3 students in a room'],
  },
};

export const PLAN_ORDER: PlanId[] = ['starter', 'pro', 'studio'];

/** During the beta (no billing yet) every tutor gets at least Pro. */
export const BETA_EVERYONE_PRO = true;

export function effectivePlan(stored: string | null | undefined): Plan {
  const p = PLANS[(stored as PlanId) || 'starter'] || PLANS.starter;
  if (BETA_EVERYONE_PRO && p.id === 'starter') return PLANS.pro;
  return p;
}
