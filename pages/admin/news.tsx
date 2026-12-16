import Head from 'next/head';
import { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/AdminLayout';
import { useAdminGuard } from '../../hooks/useAdminGuard';
import { CategoryTag, dayLabel } from '../../components/news/NewsBits';
import { categoryById, type NewsItem } from '../../lib/news/shared';

/* Admin → News: the weekly Sunday Notes run. Pause or resume it, see each
   category's progress, cost and errors, run it by hand, and hide a story
   students shouldn't see. */

interface RunInfo {
  category: string; status: string; attempts: number; error: string | null; model: string | null;
  searches: number; fetches: number; inputTokens: number; outputTokens: number; costUsd: number; seconds: number;
  sourcesSeen: number; dropped: { title: string; reason: string }[]; memo: string | null; updatedAt: string;
}
interface AdminNews {
  on: boolean; changedAt: string | null; ready: { apiKey: boolean; cronSecret: boolean }; model: string; thisWeek: string;
  maxAttempts: number; monthCostUsd: number;
  editions: { weekOf: string; status: string; publishedAt: string | null }[];
  current: null | { weekOf: string; status: string; publishedAt: string | null; runs: RunInfo[]; items: NewsItem[] };
}

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Waiting', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  running: { label: 'Running', cls: 'tint-blue' },
  researched: { label: 'Researched', cls: 'tint-amber' },
  done: { label: 'Done', cls: 'tint-green' },
  failed: { label: 'Failed', cls: 'tint-red' },
};

export default function AdminNews() {
  const { loading } = useAdminGuard();
  const [d, setD] = useState<AdminNews | null>(null);
  const [week, setWeek] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [log, setLog] = useState<string[]>([]);

  const load = useCallback(async (w = week) => {
    const r = await fetch(`/api/admin/news${w ? `?week=${w}` : ''}`).catch(() => null);
    if (r?.ok) { setD(await r.json()); setErr(''); } else setErr('Couldn’t load the news run.');
  }, [week]);
  useEffect(() => { if (!loading) load(); }, [loading, load]);

  const flip = async () => {
    if (!d) return;
    setBusy('flip');
    const r = await fetch('/api/admin/news', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on: !d.on }) }).catch(() => null);
    setBusy('');
    if (r?.ok) setD({ ...d, on: !d.on, changedAt: new Date().toISOString() }); else setErr('Couldn’t save. Try again.');
  };

  const post = (body: unknown) => fetch('/api/admin/news', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  /** Run steps until the week is published or a step makes no progress. */
  const runNow = async (rebuild: boolean) => {
    if (rebuild && !window.confirm('Start this week’s edition over? Its stories are removed and every category is researched again, which costs about as much as the weekly run. Students see last week’s edition until it finishes.')) return;
    setBusy('run'); setErr(''); setLog([]);
    try {
      if (rebuild) await post({ action: 'rebuild' });
      for (let step = 1; step <= 4; step++) {
        setLog((l) => [...l, `Step ${step}: researching… (up to about 4½ minutes)`]);
        const r = await post({ action: 'run' });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { setErr(j.error || 'The run failed.'); break; }
        const worked = (j.worked || []) as { category: string; result: string; pieces?: number }[];
        setLog((l) => [...l, ...worked.map((w) => `  ${categoryById(w.category)?.label || w.category}: ${w.result}${w.pieces != null ? ` (${w.pieces} stories)` : ''}`)]);
        await load('');
        setWeek('');
        if (j.status === 'published') { setLog((l) => [...l, worked.length ? 'Published.' : 'This week is already published. Use “Start this week over” to redo it.']); break; }
        if (!worked.length) { setLog((l) => [...l, 'Nothing left that can be retried.']); break; }
      }
    } finally { setBusy(''); }
  };

  const hide = async (item: NewsItem, hidden: boolean) => {
    const r = await fetch('/api/admin/news', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ itemId: item.id, hidden }) }).catch(() => null);
    if (r?.ok && d?.current) setD({ ...d, current: { ...d.current, items: d.current.items.map((i) => (i.id === item.id ? { ...i, hidden } : i)) } });
    else setErr('Couldn’t change that story.');
  };

  if (loading) return null;
  const cur = d?.current;
  const total = cur ? cur.runs.reduce((a, r) => a + r.costUsd, 0) : 0;
  const thisWeekPublished = !!d && d.editions.some((e) => e.weekOf === d.thisWeek && e.status === 'published');

  return (
    <AdminLayout>
      <Head><title>News | Admin | AdmitsOnly</title></Head>
      <div className="space-y-6 max-w-5xl">
        <div>
          <h1 className="text-2xl font-bold font-display text-primary">Sunday Notes</h1>
          <p className="text-sm text-slate-500 mt-1">The weekly admissions news on the student dashboard. Every Sunday at 11:00 UTC (6 am Eastern) Claude researches seven categories on the web and writes the stories; a second pass at 13:00 UTC finishes anything left over.</p>
        </div>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}

        {d && (
          <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <button type="button" role="switch" aria-checked={d.on} aria-label="Weekly news run" disabled={busy === 'flip'} onClick={flip}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors ${d.on ? 'bg-accent' : 'bg-slate-200'}`}>
                  <span className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${d.on ? 'translate-x-5 ml-0.5' : 'translate-x-0.5'}`} />
                </button>
                <span>
                  <span className="block text-sm font-semibold text-primary">{d.on ? 'The weekly run is on' : 'The weekly run is paused'}</span>
                  <span className="block text-xs text-slate-400">{d.changedAt ? `Last changed ${new Date(d.changedAt).toLocaleString()}` : 'On since launch'}. Saves on its own. Students keep seeing the last published edition either way.</span>
                </span>
              </label>
              <div className="flex gap-2">
                <button disabled={!!busy || !d.ready.apiKey} onClick={() => runNow(false)} className="btn-primary text-sm px-4 py-2 rounded-xl disabled:opacity-50">{busy === 'run' ? 'Running…' : 'Run now'}</button>
                <button disabled={!!busy || !d.ready.apiKey} onClick={() => runNow(true)} className="text-sm px-4 py-2 rounded-xl border border-slate-200 font-semibold text-slate-600 hover:border-slate-400 disabled:opacity-50">Start this week over</button>
              </div>
            </div>
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div><dt className="text-xs text-slate-400">Claude API key</dt><dd className={`font-semibold ${d.ready.apiKey ? 'text-green-700' : 'text-red-700'}`}>{d.ready.apiKey ? 'Set' : 'Missing'}</dd></div>
              <div><dt className="text-xs text-slate-400">CRON_SECRET</dt><dd className={`font-semibold ${d.ready.cronSecret ? 'text-green-700' : 'text-red-700'}`}>{d.ready.cronSecret ? 'Set' : 'Missing: Sunday runs won’t start'}</dd></div>
              <div><dt className="text-xs text-slate-400">Model</dt><dd className="font-semibold text-primary">{d.model}</dd></div>
              <div><dt className="text-xs text-slate-400">Cost this month</dt><dd className="font-semibold text-primary tabular-nums">${d.monthCostUsd.toFixed(2)}</dd></div>
            </dl>
            {thisWeekPublished && <p className="text-xs text-slate-500">This week ({dayLabel(d.thisWeek)}) is already published, so “Run now” has nothing to do.</p>}
            {log.length > 0 && <pre className="text-xs bg-slate-50 border border-slate-100 rounded-xl p-3 whitespace-pre-wrap text-slate-600">{log.join('\n')}</pre>}
          </div>
        )}

        {d && !cur && <p className="text-sm text-slate-500">No editions yet. The first runs on Sunday, or press “Run now”.</p>}

        {d && cur && (
          <>
            <div className="bg-white rounded-2xl border border-slate-100 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-lg font-bold font-display text-primary">Week of {dayLabel(cur.weekOf)}</h2>
                  <p className="text-xs text-slate-400">{cur.status === 'published' ? `Published ${cur.publishedAt ? new Date(cur.publishedAt).toLocaleString() : ''}` : 'Not published yet'} · ${total.toFixed(2)} so far</p>
                </div>
                {d.editions.length > 1 && (
                  <select value={cur.weekOf} onChange={(e) => { setWeek(e.target.value); load(e.target.value); }} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm">
                    {d.editions.map((e) => <option key={e.weekOf} value={e.weekOf}>{dayLabel(e.weekOf)} · {e.status}</option>)}
                  </select>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-slate-400">
                    <th className="py-2 pr-3 font-medium">Category</th><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 pr-3 font-medium">Tries</th>
                    <th className="py-2 pr-3 font-medium">Searches</th><th className="py-2 pr-3 font-medium">Pages read</th><th className="py-2 pr-3 font-medium">Links seen</th>
                    <th className="py-2 pr-3 font-medium">Time</th><th className="py-2 font-medium text-right">Cost</th>
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {cur.runs.map((r) => {
                      const st = STATUS[r.status] || STATUS.pending;
                      return (
                        <tr key={r.category} className="align-top">
                          <td className="py-2.5 pr-3">
                            <CategoryTag category={r.category} />
                            {r.error && <p className="mt-1 text-xs text-red-700 max-w-xs">{r.error}</p>}
                            {r.dropped.length > 0 && <p className="mt-1 text-xs text-slate-400">{r.dropped.length} draft {r.dropped.length === 1 ? 'story' : 'stories'} left out: {r.dropped.map((x) => x.reason).join(', ')}</p>}
                            {r.memo && <details className="mt-1"><summary className="text-xs text-slate-500 cursor-pointer">Research notes</summary><pre className="mt-1 text-xs whitespace-pre-wrap text-slate-600 max-w-xl max-h-72 overflow-y-auto">{r.memo}</pre></details>}
                          </td>
                          <td className="py-2.5 pr-3"><span className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${st.cls}`}>{st.label}</span></td>
                          <td className="py-2.5 pr-3 tabular-nums">{r.attempts}/{d.maxAttempts}</td>
                          <td className="py-2.5 pr-3 tabular-nums">{r.searches}</td>
                          <td className="py-2.5 pr-3 tabular-nums">{r.fetches}</td>
                          <td className="py-2.5 pr-3 tabular-nums">{r.sourcesSeen}</td>
                          <td className="py-2.5 pr-3 tabular-nums">{r.seconds}s</td>
                          <td className="py-2.5 text-right tabular-nums">${r.costUsd.toFixed(2)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 p-6">
              <h2 className="text-lg font-bold font-display text-primary mb-1">Stories ({cur.items.length})</h2>
              <p className="text-xs text-slate-400 mb-4">Hide a story to take it off every student’s feed right away.</p>
              <ul className="divide-y divide-slate-100">
                {cur.items.map((it) => (
                  <li key={it.id} className={`py-3 flex items-start gap-3 ${it.hidden ? 'opacity-50' : ''}`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><CategoryTag category={it.category} short /><span className="text-xs text-slate-400">importance {it.importance} · {it.region} · {it.audience}</span></div>
                      <p className="mt-1 text-sm font-semibold text-primary">{it.title}</p>
                      <p className="text-xs text-slate-500">{it.dek}</p>
                      <p className="mt-1 text-xs text-slate-400 break-all">{it.sources.map((s) => s.url).join(' · ')}</p>
                    </div>
                    <button onClick={() => hide(it, !it.hidden)} className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-400 flex-shrink-0">{it.hidden ? 'Show' : 'Hide'}</button>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
