import Head from 'next/head';
import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import AdminLayout from '../AdminLayout';
import PageHeader from '../PageHeader';
import { useAdminGuard } from '../../hooks/useAdminGuard';

/* The frame every rebuilt admin page shares: guard, title, load states. */
export function AdminPage({ title, text, actions, children }: { title: string; text: string; actions?: ReactNode; children: ReactNode }) {
  const { loading } = useAdminGuard();
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-surface"><p className="text-slate-500">Loading…</p></div>;
  return (
    <AdminLayout>
      <Head><title>{`${title} | AdmitsOnly admin`}</title></Head>
      <div className="space-y-6">
      <PageHeader eyebrow="Admin" title={title} subtitle={text} actions={actions} />
      {children}
      </div>
    </AdminLayout>
  );
}

/** GET a JSON endpoint once. `failed` is true when it couldn't be read. */
export function useAdminData<T>(url: string): { data: T | null; failed: boolean; retry: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d) => { if (live) setData(d); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [url, turn]);
  return { data, failed, retry: () => setTurn((t) => t + 1) };
}

export function LoadNote({ failed, retry }: { failed: boolean; retry: () => void }) {
  return failed
    ? <p role="alert" className="text-sm text-slate-700">This didn&apos;t load. <button type="button" onClick={retry} className="font-semibold underline underline-offset-4">Try again</button></p>
    : <p className="text-sm text-slate-500">Loading…</p>;
}

export function Figure({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="rounded-[20px] border border-ink/[0.08] bg-card p-5">
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className="mt-1.5 font-display text-[1.75rem] font-semibold leading-none text-primary tabular-nums">{value}</p>
      {note && <p className="mt-2 text-[13px] text-slate-500">{note}</p>}
    </div>
  );
}

export function FilterTabs<K extends string>({ tabs, value, onChange, label }: { tabs: { key: K; label: string }[]; value: K; onChange: Dispatch<SetStateAction<K>>; label: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.key} type="button" aria-pressed={value === t.key} onClick={() => onChange(t.key)}
          className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${value === t.key ? 'bg-ink text-paper' : 'border border-ink/12 bg-card text-slate-600 hover:text-primary'}`}>{t.label}</button>
      ))}
    </div>
  );
}

export const usd = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0 });
