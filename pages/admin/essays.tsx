import { useState } from 'react';
import { AdminPage, FilterTabs, LoadNote, useAdminData } from '../../components/admin/ui';
import { Card } from '../../components/parent/ui';

interface Row { id: string; status: string; priority: string; submittedAt: string; reviewedAt: string | null; title: string; student: string; tutor: string }
const isDone = (r: Row) => !!r.reviewedAt || ['reviewed', 'completed', 'complete'].includes(r.status);
const day = (d: string) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export default function AdminEssays() {
  const { data, failed, retry } = useAdminData<{ reviews: Row[] }>('/api/admin/essay-reviews');
  const [tab, setTab] = useState<'waiting' | 'done'>('waiting');
  const waiting = (data?.reviews || []).filter((r) => !isDone(r)).reverse();
  const done = (data?.reviews || []).filter(isDone);
  const rows = tab === 'waiting' ? waiting : done;
  return (
    <AdminPage title="Essay reviews" text="Essays students have sent to a tutor. What an essay says stays between the student and the tutor.">
      {!data ? <LoadNote failed={failed} retry={retry} /> : (
        <div className="space-y-5">
          <FilterTabs label="Which reviews" value={tab} onChange={setTab} tabs={[{ key: 'waiting', label: `Waiting (${waiting.length})` }, { key: 'done', label: `Reviewed (${done.length})` }]} />
          <Card>
            {rows.length ? (
              <ul className="divide-y divide-ink/[0.07]">{rows.map((r) => {
                const days = Math.floor((Date.now() - new Date(r.submittedAt).getTime()) / 864e5);
                return (
                  <li key={r.id} className="flex flex-col gap-1 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                    <div className="min-w-0"><p className="text-[15px] font-semibold text-primary break-words">{r.title || 'Untitled essay'}</p><p className="text-sm text-slate-600">{r.student}{r.tutor ? `, sent to ${r.tutor}` : ', no tutor yet'}</p></div>
                    <p className="flex-none text-sm text-slate-600">{tab === 'done' ? `Reviewed ${r.reviewedAt ? day(r.reviewedAt) : ''}` : <><span className={`${days >= 3 ? 'tint-red' : 'bg-ink/[0.06]'} rounded-full px-2.5 py-1 text-[12.5px] font-semibold`}>{days < 1 ? 'Sent today' : `Waiting ${days} day${days === 1 ? '' : 's'}`}</span></>}</p>
                  </li>
                );
              })}</ul>
            ) : <p className="text-[15px] text-slate-600">{tab === 'waiting' ? 'Nothing is waiting for a tutor.' : 'No finished reviews yet.'}</p>}
          </Card>
        </div>
      )}
    </AdminPage>
  );
}
