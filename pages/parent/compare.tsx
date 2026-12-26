import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import ParentPage from '../../components/parent/ParentPage';
import { Card, CardHead, Empty, StatusChip, shortDay } from '../../components/parent/ui';
import { Swipe } from '../../components/site/PageKit';
import { schoolCost, usd, type CostMap } from '../../lib/collegeCosts';
import { TYPE_NAME, firstNameOf, isSent, type FamilyApp, type FamilyStudent } from '../../lib/family';

const MAX = 4;
const none = <span className="text-slate-500">Not listed</span>;

function Compare({ student }: { student: FamilyStudent }) {
  const apps = student.applications;
  const [picked, setPicked] = useState<string[]>(() => {
    // Offers first: that's when families compare. Otherwise the first few.
    const yes = apps.filter((a) => a.status === 'accepted');
    return [...yes, ...apps.filter((a) => a.status !== 'accepted' && a.status !== 'rejected')].slice(0, 3).map((a) => a.id);
  });
  const [plan, setPlan] = useState<{ homeState: string | null; costs: CostMap } | null>(null);
  const [costsFailed, setCostsFailed] = useState(false);
  useEffect(() => {
    let live = true;
    fetch(`/api/parent/financial?studentId=${encodeURIComponent(student.id)}`).then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (live) setPlan(d.plan); }).catch(() => { if (live) setCostsFailed(true); });
    return () => { live = false; };
  }, [student.id]);

  const cols = useMemo(() => picked.map((id) => apps.find((a) => a.id === id)).filter((a): a is FamilyApp => !!a), [picked, apps]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX ? p : [...p, id]));

  if (apps.length === 0) return <Card><Empty title="Nothing to compare yet" text={`Once ${firstNameOf(student.name)} has colleges on the list, line them up here.`} /></Card>;

  const rows: { label: string; cell: (a: FamilyApp) => ReactNode }[] = [
    { label: 'Status', cell: (a) => <StatusChip status={a.status} /> },
    { label: 'Deadline', cell: (a) => (a.deadline ? <>{shortDay(a.deadline)}{a.type && <span className="block text-[13.5px] text-slate-600">{TYPE_NAME[a.type] || a.type}</span>}</> : <span className="text-slate-500">Not set</span>) },
    { label: 'Checklist', cell: (a) => { const n = a.tasks.filter((t) => !t.done).length; return !a.tasks.length ? <span className="text-slate-500">None</span> : n === 0 || isSent(a.status) ? 'Done' : `${n} step${n === 1 ? '' : 's'} left`; } },
    {
      label: 'Price per year', cell: (a) => {
        if (costsFailed) return <span className="text-slate-500">Didn’t load</span>;
        if (!plan) return <span className="text-slate-500">Loading…</span>;
        const c = schoolCost(a, plan.homeState, plan.costs);
        return c.annual === null ? <Link href="/parent/financial" className="underline underline-offset-2">Add in Costs</Link> : <><span className="font-semibold tabular-nums">{usd(c.annual)}</span><span className="block text-[13.5px] text-slate-600">{c.basis === 'offer' ? 'Award letter' : c.basis === 'estimate' ? 'Your estimate' : c.publishedLabel}</span></>;
      },
    },
    { label: 'Location', cell: (a) => a.college?.location || none },
    { label: 'Kind', cell: (a) => (a.college ? `${a.college.type}, ${a.college.size.toLowerCase()}` : none) },
    { label: 'Admits', cell: (a) => (a.college ? `About ${Math.round(a.college.admitRate) || '<1'} in 100` : none) },
    { label: 'Middle half of SATs', cell: (a) => (a.college ? <span className="tabular-nums">{a.college.sat[0]}–{a.college.sat[1]}</span> : none) },
    { label: 'Known for', cell: (a) => (a.college?.strengths.length ? a.college.strengths.join(', ') : none) },
  ];

  return (
    <div className="grid grid-cols-1 gap-5">
      <Card aria-labelledby="pick">
        <CardHead id="pick" title="Pick up to four" text={picked.length >= MAX ? 'That’s four. Take one out to add another.' : undefined} />
        <div className="mt-4 flex flex-wrap gap-2">
          {apps.map((a) => {
            const on = picked.includes(a.id);
            return (
              <button key={a.id} type="button" aria-pressed={on} disabled={!on && picked.length >= MAX} onClick={() => toggle(a.id)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold text-left transition-colors disabled:opacity-45 ${on ? 'bg-ink text-paper border-ink' : 'bg-card border-ink/15 text-slate-700 hover:border-ink/40'}`}>{a.name}</button>
            );
          })}
        </div>
      </Card>
      {cols.length === 0 ? <Card><Empty title="Pick a college above" text="Two or three side by side is easiest to read." /></Card> : (
        <Card className="!p-0 overflow-hidden" aria-label="Side by side">
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Comparison table, scrolls sideways">
            <table className="w-full text-left text-[15px]" style={{ minWidth: `${7.5 + cols.length * 10.5}rem` }}>
              <thead>
                <tr className="align-bottom">
                  <th scope="col" className="sticky left-0 z-10 bg-card w-[7.5rem] sm:w-44 p-4 sm:pl-6"><span className="sr-only">Fact</span></th>
                  {cols.map((a) => <th key={a.id} scope="col" className="p-4 font-display text-[17px] font-semibold leading-snug">{a.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label} className="border-t border-ink/[0.07] align-top">
                    <th scope="row" className="sticky left-0 z-10 bg-card p-4 sm:pl-6 text-sm font-semibold text-slate-600">{r.label}</th>
                    {cols.map((a) => <td key={a.id} className="p-4 text-primary leading-snug">{r.cell(a)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <section className="home-tint tone-butter rounded-[24px] p-5 sm:p-7">
        <h2 className="text-xl font-semibold">What a table can’t tell you</h2>
        <p className="mt-2 text-[15.5px] text-slate-700 leading-relaxed max-w-3xl">Ask {firstNameOf(student.name)}: Where could you see yourself on a bad day, not just a good one? Who would you talk to there? What would you do on a Sunday? The answers usually matter more than ten points of SAT.</p>
      </section>
      <p className="text-sm text-slate-600">Admit rates and SAT ranges are recent published figures and change every year. Check each college’s site before you rely on one.</p>
    </div>
  );
}

export default function ParentCompare() {
  return (
    <ParentPage title="Compare" wide heading={<>Colleges, <Swipe>side by side</Swipe></>} lead="Price, place and odds in one table, using the same numbers as Costs.">
      {({ student }) => <Compare key={student.id} student={student} />}
    </ParentPage>
  );
}
