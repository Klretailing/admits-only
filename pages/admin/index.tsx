import Link from 'next/link';
import AudienceInsights from '../../components/AudienceInsights';
import SetupList from '../../components/admin/SetupList';
import { AdminPage, Figure, LoadNote, useAdminData, usd } from '../../components/admin/ui';
import { Card, CardHead } from '../../components/parent/ui';
import type { SetupItem } from '../api/admin/setup';

interface Stats {
  people: { total: number; students: number; parents: number; tutors: number; last30: number; before30: number };
  funnel: { label: string; count: number }[];
  sales: { count: number; cents: number; monthCount: number; monthCents: number };
  messages: { unread: number; month: number };
  signupsByMonth: { month: string; count: number }[];
  sources: { source: string; count: number; bought: number }[];
  recent: { id: string; name: string; role: string; source: string; createdAt: string }[];
}
const ROLE: Record<string, string> = { student: 'Student', parent: 'Parent', educator: 'Tutor', admin: 'Admin' };
const monthName = (key: string) => new Date(`${key}-15T12:00:00`).toLocaleDateString('en-US', { month: 'short' });

function Funnel({ steps }: { steps: Stats['funnel'] }) {
  const max = Math.max(...steps.map((s) => s.count), 1);
  return (
    <ol className="mt-5 space-y-3.5">
      {steps.map((s, i) => (
        <li key={s.label}>
          <p className="flex items-baseline justify-between gap-3 text-[15px] text-slate-700"><span>{s.label}</span><strong className="tabular-nums text-primary">{s.count.toLocaleString()}</strong></p>
          <span aria-hidden="true" className="mt-1.5 block h-2.5 rounded-full bg-ink/[0.06]"><span className="block h-full rounded-full fam-1" style={{ width: `${(s.count / max) * 100}%`, minWidth: s.count ? 6 : 0 }} /></span>
          {i > 0 && i < 3 && steps[i - 1].count > 0 && s.count <= steps[i - 1].count && <span className="mt-1 block text-[13px] text-slate-500">{((s.count / steps[i - 1].count) * 100).toFixed(1)}% of the step above</span>}
        </li>
      ))}
    </ol>
  );
}

function Months({ data }: { data: Stats['signupsByMonth'] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  return (
    <ol className="mt-6 flex items-end gap-1.5 sm:gap-2.5">
      {data.map((d) => (
        <li key={d.month} className="flex min-w-0 flex-1 flex-col items-center" title={`${monthName(d.month)} ${d.month.slice(0, 4)}: ${d.count}`}>
          <span className="text-[13px] font-semibold tabular-nums text-primary">{d.count}</span>
          <span className="mt-1 flex h-28 w-full items-end" aria-hidden="true"><span className="block w-full rounded-t-[4px] fam-1" style={{ height: `${(d.count / max) * 100}%`, minHeight: d.count ? 4 : 1 }} /></span>
          <span className="mt-1.5 text-[12px] text-slate-500">{monthName(d.month)}</span>
        </li>
      ))}
    </ol>
  );
}

export default function AdminHome() {
  const { data: s, failed, retry } = useAdminData<Stats>('/api/admin/stats');
  const { data: setup } = useAdminData<{ items: SetupItem[] }>('/api/admin/setup');
  const waiting = setup?.items.filter((i) => i.state !== 'on') || [];

  return (
    <AdminPage title="Command Center" text="Real people only. Demo and staff accounts are left out of every number."
      actions={<Link href="/admin/demos" className="btn-secondary !px-4 !py-2 text-sm">Demo walkthroughs</Link>}>
      {!s ? <LoadNote failed={failed} retry={retry} /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Figure label="New accounts, 30 days" value={s.people.last30} note={`${s.people.before30} in the 30 days before`} />
            <Figure label="All accounts" value={s.people.total} note={`${s.people.students} students, ${s.people.parents} parents, ${s.people.tutors} tutors`} />
            <Figure label="Essay sales, 30 days" value={usd(s.sales.monthCents)} note={`${usd(s.sales.cents)} in total, ${s.sales.count} sale${s.sales.count === 1 ? '' : 's'}`} />
            <Figure label="Messages to answer" value={s.messages.unread} note={`${s.messages.month} received in 30 days`} />
          </div>

          {waiting.length > 0 && (
            <Card aria-labelledby="setup">
              <CardHead id="setup" title="Not fully switched on" text="These settings decide whether people can pay you and hear from you." action={<Link href="/admin/settings" className="text-sm font-semibold underline underline-offset-4">All settings</Link>} />
              <div className="mt-5"><SetupList items={waiting} /></div>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card aria-labelledby="funnel">
              <CardHead id="funnel" title="From visit to purchase" text="The last 30 days. The biggest drop is the place to work on." />
              <Funnel steps={s.funnel} />
            </Card>
            <Card aria-labelledby="sources">
              <CardHead id="sources" title="Where sign-ups come from" text="The first site or link that brought each person here, over the past year." />
              {s.sources.length ? (
                <table className="mt-4 w-full text-[15px]">
                  <thead><tr className="text-left text-[13px] text-slate-500"><th className="pb-2 font-medium">Source</th><th className="pb-2 text-right font-medium">Sign-ups</th><th className="pb-2 pl-4 text-right font-medium">Bought</th></tr></thead>
                  <tbody>{s.sources.map((r) => (
                    <tr key={r.source} className="border-t border-ink/[0.07]"><td className="py-2.5 text-primary break-words">{r.source}</td><td className="py-2.5 text-right font-semibold tabular-nums">{r.count}</td><td className="py-2.5 pl-4 text-right tabular-nums">{r.bought}</td></tr>
                  ))}</tbody>
                </table>
              ) : <p className="mt-4 text-sm text-slate-600">No sign-ups in the past year.</p>}
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card aria-labelledby="months"><CardHead id="months" title="Sign-ups by month" /><Months data={s.signupsByMonth} /></Card>
            <Card aria-labelledby="recent">
              <CardHead id="recent" title="Newest accounts" action={<Link href="/admin/users" className="text-sm font-semibold underline underline-offset-4">All users</Link>} />
              {s.recent.length ? (
                <ul className="mt-4 divide-y divide-ink/[0.07]">{s.recent.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-4 py-2.5"><span className="min-w-0"><span className="block truncate text-[15px] font-semibold text-primary">{r.name}</span><span className="block truncate text-[13px] text-slate-500">{ROLE[r.role] || r.role}{r.source ? `, from ${r.source}` : ''}</span></span>
                    <time dateTime={r.createdAt} className="flex-none text-[13px] text-slate-500">{new Date(r.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</time></li>
                ))}</ul>
              ) : <p className="mt-4 text-sm text-slate-600">Nobody has signed up yet.</p>}
            </Card>
          </div>

          <AudienceInsights />
        </div>
      )}
    </AdminPage>
  );
}
