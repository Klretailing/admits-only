import { useEffect, useState } from 'react';
import ChangePasswordForm from '../../components/ChangePasswordForm';
import SetupList from '../../components/admin/SetupList';
import { AdminPage, LoadNote, useAdminData } from '../../components/admin/ui';
import { Card, CardHead } from '../../components/parent/ui';
import type { SetupItem } from '../api/admin/setup';

/* Everything on this page is real: a switch that saves, a check that runs, or
   the state of a setting. (It used to show a "Stripe: Connected" card, an API
   key and a dozen switches that did nothing.) */

function Toggle({ enabled, onChange, label, description }: { enabled: boolean; onChange: (v: boolean) => void; label: string; description: string }) {
  return (
    <div className="flex items-start gap-4">
      <button type="button" role="switch" aria-checked={enabled} aria-label={label} onClick={() => onChange(!enabled)}
        className={`relative mt-0.5 h-7 w-12 flex-none rounded-full transition-colors ${enabled ? 'bg-green-pencil' : 'bg-ink/25'}`}>
        <span aria-hidden="true" className={`absolute left-0 top-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${enabled ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
      </button>
      <div><p className="text-[15px] font-semibold text-primary">{label}</p>{description && <p className="mt-0.5 text-[13px] text-slate-500">{description}</p>}</div>
    </div>
  );
}

function LessonPagesCard() {
  const [d, setD] = useState<{ on: boolean; changedAt: string | null; models: { live: string; final: string }; month: { sessions: number; tutors: number; pageHours: number; aiCostUsd: number } } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { fetch('/api/admin/lesson-pages').then((r) => (r.ok ? r.json() : null)).then(setD).catch(() => setErr('Couldn’t load lesson page settings.')); }, []);
  const flip = async () => {
    if (!d) return;
    setBusy(true); setErr('');
    const r = await fetch('/api/admin/lesson-pages', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on: !d.on }) }).catch(() => null);
    setBusy(false);
    if (r?.ok) setD({ ...d, on: !d.on, changedAt: new Date().toISOString() });
    else setErr('Couldn’t save. Try again.');
  };
  const name = (m: string) => m.replace(/^claude-/, '').replace(/-(\d)-(\d)$/, ' $1.$2').replace(/^./, (c) => c.toUpperCase());
  return (
    <Card aria-labelledby="lesson">
      <CardHead id="lesson" title="Lesson pages" text="The AI study notes written during tutor sessions. Pausing stops new pages within about 15 seconds. Video sessions keep working." />
      {d ? (
        <>
          <div className="mt-4">
            <Toggle enabled={d.on} onChange={() => { if (!busy) flip(); }} label={d.on ? 'Lesson pages are on' : 'Lesson pages are paused'} description={d.changedAt ? `Last changed ${new Date(d.changedAt).toLocaleString()}` : 'On since launch'} />
          </div>
          <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div><dt className="text-[13px] text-slate-500">Sessions this month</dt><dd className="font-semibold text-primary tabular-nums">{d.month.sessions}</dd></div>
            <div><dt className="text-[13px] text-slate-500">Tutors</dt><dd className="font-semibold text-primary tabular-nums">{d.month.tutors}</dd></div>
            <div><dt className="text-[13px] text-slate-500">Page hours</dt><dd className="font-semibold text-primary tabular-nums">{d.month.pageHours.toFixed(1)}</dd></div>
            <div><dt className="text-[13px] text-slate-500">AI cost</dt><dd className="font-semibold text-primary tabular-nums">${d.month.aiCostUsd.toFixed(2)}</dd></div>
          </dl>
          <p className="text-[13px] text-slate-500 mt-3">Live updates: {name(d.models.live)} · final page: {name(d.models.final)}</p>
        </>
      ) : !err && <p className="text-sm text-slate-500">Loading…</p>}
      {err && <p role="alert" className="text-sm text-red-700 mt-2">{err}</p>}
    </Card>
  );
}

interface Health { status: string; title: string; detail: string }

/** Runs a real check against the service, on request. */
function Check({ label, url }: { label: string; url: string }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Health | null>(null);
  const run = async () => {
    setBusy(true); setResult(null);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error();
      setResult(await r.json());
    } catch { setResult({ status: 'error', title: 'The check didn’t run', detail: 'Wait a moment and try again.' }); }
    setBusy(false);
  };
  const good = result?.status === 'connected';
  const partly = result?.status === 'sandbox' || result?.status === 'rate_limited';
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-4"><p className="text-[15px] font-semibold text-primary">{label}</p><button type="button" onClick={run} disabled={busy} className="btn-secondary !px-4 !py-2 text-sm">{busy ? 'Checking…' : 'Check now'}</button></div>
      <div aria-live="polite">{result && <div className={`${good ? 'tint-green' : partly ? 'tint-amber' : 'tint-red'} mt-3 rounded-[16px] p-4`}><p className="text-[15px] font-semibold">{result.title}</p><p className="mt-1 text-sm leading-relaxed">{result.detail}</p></div>}</div>
    </div>
  );
}

export default function AdminSettings() {
  const { data, failed, retry } = useAdminData<{ items: SetupItem[] }>('/api/admin/setup');
  return (
    <AdminPage title="Settings" text="What's switched on, and the few things you can change here.">
      <div className="max-w-3xl space-y-6">
        <Card aria-labelledby="services"><CardHead id="services" title="Services" text="Set in Vercel, under the project's Environment Variables. Redeploy after changing one." /><div className="mt-5">{data ? <SetupList items={data.items} /> : <LoadNote failed={failed} retry={retry} />}</div></Card>
        <Card aria-labelledby="checks"><CardHead id="checks" title="Test a connection" text="Contacts the service with your keys. Nothing is charged." /><div className="mt-5 divide-y divide-ink/[0.07]"><Check label="PayPal" url="/api/admin/paypal-health" /><Check label="Adam (Anthropic)" url="/api/admin/adam-health" /></div></Card>
        <LessonPagesCard />
        <Card aria-labelledby="password"><CardHead id="password" title="Password" text="The ADMIN_PASSWORD set in Vercel always works for the admin account too." /><div className="mt-4"><ChangePasswordForm minLength={12} /></div></Card>
      </div>
    </AdminPage>
  );
}
