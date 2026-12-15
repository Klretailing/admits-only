import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import EducatorDashboardLayout from '../../components/EducatorDashboardLayout';
import TutorPlanCards from '../../components/TutorPlanCards';
import { BETA_EVERYONE_PRO } from '../../lib/tutorPlans';

/* Tutor billing: the plan you're on, how much of its lesson-page time is
   used, and the plans (the same cards as on Video Sessions, from
   lib/tutorPlans.ts). Nothing is charged yet. */

interface Usage { plan: { id: string; name: string; pageHours: number }; usedSeconds: number; limitSeconds: number; leftSeconds: number }

const ComingSoonChip = () => (
  <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
    Coming soon
  </span>
);

const fmtH = (s: number) => (s >= 3600 ? `${(s / 3600).toFixed(1)} h` : `${Math.round(s / 60)} min`);

export default function EducatorBilling() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [usage, setUsage] = useState<Usage | null | undefined>(undefined);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/login');
    if (status === 'authenticated' && !['educator','admin'].includes((session?.user as any)?.role)) router.push('/dashboard');
  }, [status, session, router]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/rooms').then((r) => (r.ok ? r.json() : null)).then((d) => setUsage(d?.usage || null)).catch(() => setUsage(null));
  }, [status]);

  if (status === 'loading' || status === 'unauthenticated') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <svg className="w-6 h-6 animate-spin text-emerald-500" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      </div>
    );
  }

  const pct = usage ? Math.min(100, Math.round((usage.usedSeconds / Math.max(1, usage.limitSeconds)) * 100)) : 0;

  return (
    <EducatorDashboardLayout>
      <Head><title>Billing &amp; Payouts | AdmitsOnly Educator</title></Head>

      <div className="max-w-4xl space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold font-display text-primary">Billing &amp; Payouts</h1>
          <p className="mt-1 text-sm text-slate-500">Your plan and payout preferences. Nothing to pay today.</p>
        </div>

        {/* Current plan card */}
        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6" aria-busy={usage === undefined}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center flex-shrink-0">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-h-[1.75rem]">
                  {usage === undefined
                    ? <span className="h-5 w-48 rounded bg-slate-100 animate-pulse" />
                    : <h2 className="text-lg font-bold text-primary">You&apos;re on {usage ? usage.plan.name : BETA_EVERYONE_PRO ? 'Pro' : 'Starter'}</h2>}
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">{BETA_EVERYONE_PRO ? 'Free during the beta' : 'Active'}</span>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {usage
                    ? `${fmtH(usage.usedSeconds)} of ${usage.plan.pageHours} h of lesson pages used this month.`
                    : 'Video sessions are unlimited; lesson-page hours reset each month.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <ComingSoonChip />
              <button
                disabled
                className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white opacity-50 cursor-not-allowed"
              >
                Change plan
              </button>
            </div>
          </div>
          {usage && (
            <div className="mt-4 h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Lesson-page hours used">
              <div className={`h-full rounded-full ${pct >= 90 ? 'bg-amber-500' : 'bg-ink'}`} style={{ width: `${pct}%` }} />
            </div>
          )}
          {usage && <p className="text-xs text-slate-500 mt-2">Video sessions are unlimited on every plan. Only the time a lesson page is being written counts.</p>}
        </section>

        {/* Plan comparison */}
        <section>
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-1">Plans</h2>
          <TutorPlanCards currentId={usage?.plan.id} />
        </section>

        {/* Payouts section */}
        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M5 6h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z" />
              </svg>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-primary">Payouts</h2>
                <ComingSoonChip />
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Connecting a payout method lets you accept student payments directly in-app. This is coming soon.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                For now, your earnings are tracked manually on the{' '}
                <Link href="/educator/earnings" className="font-semibold text-emerald-600 hover:text-emerald-700">
                  Earnings page
                </Link>
                .
              </p>
              <button
                disabled
                className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 opacity-50 cursor-not-allowed"
              >
                Connect payout account
              </button>
            </div>
          </div>
        </section>

        {/* Footer note */}
        <p className="text-xs text-slate-400">
          No charges today. We&apos;ll email you before any billing goes live.
        </p>
      </div>
    </EducatorDashboardLayout>
  );
}
