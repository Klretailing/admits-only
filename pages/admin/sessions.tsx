import { useState } from 'react';
import { AdminPage, FilterTabs, LoadNote, useAdminData } from '../../components/admin/ui';
import { Card } from '../../components/parent/ui';

interface Row { id: string; title: string; date: string; duration: number; status: string; amount: number; paid: boolean; tutor: string; student: string }

export default function AdminSessions() {
  const { data, failed, retry } = useAdminData<{ sessions: Row[] }>('/api/admin/sessions');
  const [tab, setTab] = useState<'coming' | 'past'>('coming');
  const ends = (r: Row) => new Date(r.date).getTime() + r.duration * 60_000;
  const all = data?.sessions || [];
  const coming = all.filter((r) => r.status === 'scheduled' && ends(r) >= Date.now()).reverse();
  const past = all.filter((r) => !coming.includes(r));
  const rows = tab === 'coming' ? coming : past;
  return (
    <AdminPage title="Sessions" text="Sessions tutors have booked with their students. Tutors book and change them from their own schedule.">
      {!data ? <LoadNote failed={failed} retry={retry} /> : (
        <div className="space-y-5">
          <FilterTabs label="Which sessions" value={tab} onChange={setTab} tabs={[{ key: 'coming', label: `Coming up (${coming.length})` }, { key: 'past', label: `Past (${past.length})` }]} />
          <Card>
            {rows.length ? (
              <ul className="divide-y divide-ink/[0.07]">{rows.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <div className="min-w-0"><p className="text-[15px] font-semibold text-primary break-words">{r.title}</p><p className="text-sm text-slate-600">{r.tutor}{r.student ? ` with ${r.student}` : ''}</p></div>
                  <p className="text-sm text-slate-600 sm:text-right"><span className="font-semibold text-primary">{new Date(r.date).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>, {r.duration} min{r.status === 'cancelled' ? ', cancelled' : r.amount > 0 ? `, $${r.amount} ${r.paid ? 'paid' : 'not paid'}` : ''}</p>
                </li>
              ))}</ul>
            ) : <p className="text-[15px] text-slate-600">{tab === 'coming' ? 'No sessions are booked right now.' : 'No past sessions yet.'}</p>}
          </Card>
        </div>
      )}
    </AdminPage>
  );
}
