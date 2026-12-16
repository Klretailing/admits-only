import { PLANS, PLAN_ORDER, EVERY_PLAN, BETA_EVERYONE_PRO, type PlanId } from '../lib/tutorPlans';

/* The tutor plans, from lib/tutorPlans.ts. Shown on Video Sessions and on
   Billing, so both always say the same thing. */

const money = (v: number) => (Number.isInteger(v) ? `$${v}` : `$${v.toFixed(2)}`);

export default function TutorPlanCards({ currentId }: { currentId?: string | null }) {
  return (
    <div>
      <p className="text-sm text-slate-500">
        {BETA_EVERYONE_PRO ? 'During the beta every tutor gets Pro free. Billing isn’t open yet; we’ll email you before it is.' : 'Pick the plan that fits your schedule.'}
      </p>
      <div className="mt-3 grid md:grid-cols-3 gap-4">
        {PLAN_ORDER.map((id: PlanId) => {
          const p = PLANS[id];
          const current = currentId === id;
          return (
            <div key={id} className={`rounded-2xl border-[1.5px] bg-white p-5 flex flex-col ${current ? 'border-ink' : 'border-slate-200'}`}>
              <div className="flex items-baseline justify-between">
                <p className="font-bold text-primary">{p.name}</p>
                {current && <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-ink text-paper">Your plan</span>}
              </div>
              <p className="mt-2">
                <span className="text-3xl font-bold font-display">{p.price ? money(p.price) : 'Free'}</span>
                {p.price ? <span className="text-sm text-slate-500"> / month</span> : null}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 min-h-[1rem]">{p.yearly ? `or ${money(p.yearly)} a year, paid yearly` : ''}</p>
              <p className="text-sm text-slate-500 mt-2">{p.blurb}</p>
              <ul className="mt-3 space-y-1.5 text-sm">
                {p.features.map((f) => <li key={f} className="flex gap-2"><span aria-hidden className="text-emerald-700">✓</span>{f}</li>)}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-slate-500 mt-3">{EVERY_PLAN}</p>
    </div>
  );
}
