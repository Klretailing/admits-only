import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import EducatorDashboardLayout from '../../components/EducatorDashboardLayout';
import { PLANS, PLAN_ORDER, BETA_EVERYONE_PRO } from '../../lib/tutorPlans';

/* Tutor: start a session, see recent ones and their lesson pages, and the plan. */

interface RoomRow { id: string; title: string; status: string; pageStatus: string; createdAt: string; startedAt: string | null; endedAt: string | null; sharedAt: string | null; studentName: string | null }
interface Usage { plan: { id: string; name: string; pageHours: number }; usedSeconds: number; limitSeconds: number; leftSeconds: number }

const fmtH = (s: number) => (s >= 3600 ? `${(s / 3600).toFixed(1)} h` : `${Math.round(s / 60)} min`);

export default function LessonPagesPage() {
  const { status } = useSession();
  const router = useRouter();
  const [rooms, setRooms] = useState<RoomRow[] | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [starting, setStarting] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (status === 'unauthenticated') router.push('/auth/login'); }, [status, router]);
  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/rooms').then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { setRooms(d.rooms || []); setUsage(d.usage || null); }).catch(() => setRooms([]));
  }, [status]);

  const start = async () => {
    setStarting(true); setErr('');
    const r = await fetch('/api/rooms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Tutoring session' }) }).catch(() => null);
    // a full page load: the room's camera and microphone permission comes from its own page headers
    if (r?.ok) { const d = await r.json(); window.location.assign(d.link); return; }
    setStarting(false); setErr('The session couldn’t be started. Try again.');
  };

  const badge = (r: RoomRow) => r.status === 'open'
    ? (r.startedAt ? ['Live now', 'bg-emerald-50 text-emerald-800'] : ['Ready', 'bg-slate-100 text-slate-600'])
    : r.pageStatus === 'draft' ? ['Page to review', 'bg-amber-50 text-amber-800']
    : r.pageStatus === 'shared' ? ['Shared', 'bg-blue-50 text-blue-800'] : ['Ended', 'bg-slate-100 text-slate-500'];
  const pct = usage ? Math.min(100, Math.round((usage.usedSeconds / Math.max(1, usage.limitSeconds)) * 100)) : 0;

  return (
    <EducatorDashboardLayout>
      <Head><title>Lesson Pages | AdmitsOnly Educator</title></Head>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="note text-xl text-slate-500 leading-none">sessions</p>
            <h1 className="text-2xl font-bold font-display text-primary mt-1">Lesson Pages</h1>
            <p className="text-sm text-slate-500 mt-1 max-w-xl">Meet your student here instead of Zoom. While you teach, a lesson page writes itself: key ideas, diagrams, worked examples. You review it, then share it.</p>
          </div>
          <button onClick={start} disabled={starting} className="btn-primary text-sm !px-5 !py-3 flex-shrink-0 disabled:opacity-60">{starting ? 'Opening…' : 'Start a session now'}</button>
        </div>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}

        <div className="bg-white rounded-2xl border border-slate-100 p-5" aria-busy={!usage}>
            <div className="flex items-center justify-between gap-3 text-sm min-h-[1.25rem]">
              {usage ? <>
                <span className="font-semibold text-primary">{usage.plan.name} plan</span>
                <span className="text-slate-500 tabular-nums">{fmtH(usage.usedSeconds)} of {usage.plan.pageHours} h of lesson pages used this month</span>
              </> : <span className="h-3.5 w-40 rounded bg-slate-100 animate-pulse" />}
            </div>
            <div className="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Lesson-page hours used">
              <div className={`h-full rounded-full ${pct >= 90 ? 'bg-amber-500' : 'bg-ink'}`} style={{ width: `${pct}%` }} />
            </div>
            <p className="text-xs text-slate-500 mt-2">Video sessions are unlimited on every plan. Only the time a lesson page is being written counts.</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100">
          <h2 className="px-5 pt-5 pb-3 text-base font-bold text-primary">Recent sessions</h2>
          {rooms === null ? (
              <ul className="divide-y divide-slate-100" aria-label="Loading sessions">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="px-5 py-3.5 flex items-center gap-3">
                    <div className="flex-1"><span className="block h-4 w-48 rounded bg-slate-100 animate-pulse" /><span className="block mt-1.5 h-3 w-24 rounded bg-slate-100 animate-pulse" /></div>
                  </li>
                ))}
              </ul>
            )
            : rooms.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-slate-500">No sessions yet. Start one now, or pick <b>AdmitsOnly Room</b> when you schedule a session and your student gets the link automatically.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {rooms.map((r) => {
                  const [label, cls] = badge(r);
                  return (
                    <li key={r.id} className="px-5 py-3.5 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-primary truncate">{r.title}{r.studentName ? <span className="font-normal text-slate-500"> · {r.studentName}</span> : null}</p>
                        <p className="text-xs text-slate-400">{new Date(r.startedAt || r.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>
                      </div>
                      <span className={`text-[11px] font-semibold px-2 py-1 rounded-full ${cls}`}>{label}</span>
                      {r.status === 'open'
                        ? <a href={`/room/${r.id}`} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-ink text-paper">Join</a>
                        : r.pageStatus !== 'none' ? <Link href={`/room/${r.id}/notes`} className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50">{r.pageStatus === 'draft' ? 'Review' : 'Open'}</Link> : <span className="w-14" />}
                    </li>
                  );
                })}
              </ul>
            )}
        </div>

        <div>
          <h2 className="text-base font-bold text-primary">Plans</h2>
          <p className="text-sm text-slate-500 mt-1">{BETA_EVERYONE_PRO ? 'During the beta every tutor gets Pro free. Billing opens soon; we’ll email you first.' : 'Pick the plan that fits your schedule.'}</p>
          <div className="mt-3 grid md:grid-cols-3 gap-4">
            {PLAN_ORDER.map((id) => {
              const p = PLANS[id], current = usage?.plan.id === id;
              return (
                <div key={id} className={`rounded-2xl border-[1.5px] bg-white p-5 ${current ? 'border-ink' : 'border-slate-200'}`}>
                  <div className="flex items-baseline justify-between">
                    <p className="font-bold text-primary">{p.name}</p>
                    {current && <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-ink text-paper">Your plan</span>}
                  </div>
                  <p className="mt-2"><span className="text-3xl font-bold font-display">{p.price ? `$${p.price}` : 'Free'}</span>{p.price ? <span className="text-sm text-slate-500"> / month</span> : null}</p>
                  <p className="text-sm text-slate-500 mt-1">{p.blurb}</p>
                  <ul className="mt-3 space-y-1.5 text-sm">{p.features.map((f) => <li key={f} className="flex gap-2"><span aria-hidden className="text-emerald-700">✓</span>{f}</li>)}</ul>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </EducatorDashboardLayout>
  );
}
