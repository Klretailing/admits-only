import { useState } from 'react';
import { AdminPage, FilterTabs, LoadNote, useAdminData } from '../../components/admin/ui';
import { Card } from '../../components/parent/ui';

interface UserRow { id: string; name: string; email: string; role: string; source: string; staff: boolean; essays: number; createdAt: string; lastLoginAt: string | null }
const ROLE: Record<string, string> = { student: 'Student', parent: 'Parent', educator: 'Tutor', admin: 'Admin' };
type Filter = 'all' | 'student' | 'parent' | 'educator' | 'staff';
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Not yet');

export default function AdminUsers() {
  const { data, failed, retry } = useAdminData<{ users: UserRow[] }>('/api/admin/users');
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const users = data?.users || [];
  const real = users.filter((u) => !u.staff);
  const count = (f: Filter) => (f === 'staff' ? users.length - real.length : f === 'all' ? real.length : real.filter((u) => u.role === f).length);
  const q = search.trim().toLowerCase();
  const rows = (filter === 'staff' ? users.filter((u) => u.staff) : real).filter((u) => (filter === 'all' || filter === 'staff' || u.role === filter) && (!q || `${u.name} ${u.email}`.toLowerCase().includes(q)));
  const tabs = ([['all', 'Everyone'], ['student', 'Students'], ['parent', 'Parents'], ['educator', 'Tutors'], ['staff', 'Demo and staff']] as [Filter, string][]).map(([key, label]) => ({ key, label: `${label} (${count(key)})` }));

  return (
    <AdminPage title="Users" text="Everyone with an account. Demo and staff accounts have their own tab.">
      {!data ? <LoadNote failed={failed} retry={retry} /> : (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <FilterTabs label="Which accounts" value={filter} onChange={setFilter} tabs={tabs} />
            <input type="search" aria-label="Search by name or email" placeholder="Search by name or email" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full rounded-full border border-ink/15 bg-card px-5 py-2.5 text-[15px] lg:w-72" />
          </div>
          <Card>
            {rows.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-[15px]">
                  <thead><tr className="text-left text-[13px] text-slate-500">{['Name', 'Role', 'From', 'Essays', 'Last signed in', 'Joined'].map((h) => <th key={h} className="pb-3 pr-4 font-medium last:pr-0">{h}</th>)}</tr></thead>
                  <tbody>{rows.map((u) => (
                    <tr key={u.id} className="border-t border-ink/[0.07] align-top">
                      <td className="py-3 pr-4"><p className="font-semibold text-primary">{u.name}</p><p className="text-[13px] text-slate-500">{u.email}</p></td>
                      <td className="py-3 pr-4 text-slate-700">{ROLE[u.role] || u.role}</td><td className="py-3 pr-4 text-slate-700">{u.source || 'Not recorded'}</td><td className="py-3 pr-4 tabular-nums text-slate-700">{u.essays}</td>
                      <td className="py-3 pr-4 whitespace-nowrap text-slate-700">{day(u.lastLoginAt)}</td><td className="py-3 whitespace-nowrap text-slate-700">{day(u.createdAt)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <p className="text-[15px] text-slate-600">{q ? 'Nobody matches that search.' : 'Nobody here yet.'}</p>}
          </Card>
        </div>
      )}
    </AdminPage>
  );
}
