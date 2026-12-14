/* ══════════════════════════════════════════════════════════════════════
   Tutor plans. The tutor pays; students never do.

   Video rooms are free on every plan (they run peer to peer, so a session
   costs us next to nothing). What a plan buys is lesson-page time: the
   minutes of a session during which the page is being written, which is
   where the AI cost is. With live updates on Haiku and the final page on
   Sonnet that is roughly $0.10 an hour (an estimate; measure it with
   npm run lesson:compare), so even a Studio tutor who uses every hour
   costs about $8 a month. Hours are set for a real teaching week:
   30 hours is about 7 hours of sessions a week.

   Everything else for tutors (students, schedule, essay reviews, session
   notes, earnings) is on every plan.

   Billing isn't live yet, so during the beta every tutor gets Pro (see
   BETA_EVERYONE_PRO). Flip it off when subscriptions launch.
   ══════════════════════════════════════════════════════════════════════ */

export type PlanId = 'starter' | 'pro' | 'studio';

export interface Plan {
  id: PlanId;
  name: string;
  price: number;          // USD per month
  yearly: number;         // USD per year when paid yearly (0 for free)
  pageHours: number;      // lesson-page hours included each month
  studentsPerRoom: number;
  blurb: string;
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  starter: {
    id: 'starter', name: 'Starter', price: 0, yearly: 0, pageHours: 3, studentsPerRoom: 1,
    blurb: 'Try it with a few students.',
    features: ['Unlimited video sessions', '3 hours of lesson pages a month', 'Review and share pages; students can save them as PDFs'],
  },
  pro: {
    id: 'pro', name: 'Pro', price: 12, yearly: 120, pageHours: 30, studentsPerRoom: 1,
    blurb: 'For a regular weekly schedule.',
    features: ['Everything in Starter', '30 hours of lesson pages a month (about 7 a week)'],
  },
  studio: {
    id: 'studio', name: 'Studio', price: 29, yearly: 290, pageHours: 80, studentsPerRoom: 3,
    blurb: 'For full-time tutors and small groups.',
    features: ['Everything in Pro', '80 hours of lesson pages a month', 'Small groups: up to 3 students in a room'],
  },
};

export const PLAN_ORDER: PlanId[] = ['starter', 'pro', 'studio'];

/** What every plan includes besides lesson pages. */
export const EVERY_PLAN = 'Students, schedule, essay reviews, session notes and earnings tracking are on every plan.';

/** During the beta (no billing yet) every tutor gets at least Pro. */
export const BETA_EVERYONE_PRO = true;

export function effectivePlan(stored: string | null | undefined): Plan {
  const p = PLANS[(stored as PlanId) || 'starter'] || PLANS.starter;
  if (BETA_EVERYONE_PRO && p.id === 'starter') return PLANS.pro;
  return p;
}
