import { useMemo, useState } from 'react';
import Link from 'next/link';
import ParentPage from '../../components/parent/ParentPage';
import { DayBadge, Empty, Meter, Pills, StatusChip, TypeChip, card, shortDay } from '../../components/parent/ui';
import { Swipe } from '../../components/site/PageKit';
import { daysUntilDay } from '../../lib/dateOnly';
import { TYPE_NAME, firstNameOf, isSent, stageOf, type FamilyApp, type FamilyStudent, type Stage } from '../../lib/family';

type Filter = 'all' | Stage;
type Sort = 'date' | 'name';

/* Unsent first, soonest first; past-due unsent ones lead, because those are
   the ones worth a conversation. Everything already sent follows. */
const byDate = (a: FamilyApp, b: FamilyApp) =>
  Number(isSent(a.status)) - Number(isSent(b.status)) || (a.deadline || '9999').localeCompare(b.deadline || '9999') || a.name.localeCompare(b.name);

function AppCard({ app }: { app: FamilyApp }) {
  const [open, setOpen] = useState(false);
  const done = app.tasks.filter((t) => t.done).length;
  const left = app.tasks.filter((t) => !t.done);
  const days = daysUntilDay(app.deadline);
  const live = !isSent(app.status);
  const panel = `steps-${app.id}`;
  return (
    <li className={`${card} overflow-hidden`}>
      <h2 className="font-sans">
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)} className="w-full text-left p-5 sm:px-6 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto] items-center hover:bg-ink/[0.02] transition-colors">
          <span className="min-w-0">
            <span className="font-display text-[17px] font-semibold text-primary leading-snug">{app.name}</span>
            <span className="mt-1.5 flex flex-wrap items-center gap-2 text-sm font-normal text-slate-600">
              <TypeChip type={app.type} />
              {live && days !== null && days < 0 ? <>was due {shortDay(app.deadline)}</> : app.deadline ? <>{live ? 'due' : 'deadline'} {shortDay(app.deadline)}</> : 'no deadline yet'}
              {live && days !== null && days >= 0 && days <= 30 && <DayBadge days={days} />}
            </span>
          </span>
          <span className="min-w-0 block font-normal">
            {app.tasks.length > 0 ? (
              <>
                <span className="flex justify-between text-[13.5px] text-slate-600 mb-1.5"><span>{left.length ? `${left.length} step${left.length === 1 ? '' : 's'} left` : 'All steps done'}</span><span className="tabular-nums">{done} of {app.tasks.length}</span></span>
                <Meter done={done} total={app.tasks.length} label={`${app.name} checklist`} />
              </>
            ) : <span className="text-[13.5px] text-slate-500">No checklist</span>}
          </span>
          <span className="flex items-center justify-between sm:justify-end gap-3 sm:w-40">
            <StatusChip status={app.status} />
            <svg className={`w-5 h-5 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
          </span>
        </button>
      </h2>
      {open && (
        <div id={panel} className="home-in px-5 sm:px-6 pb-6 border-t border-ink/[0.07]">
          <div className="pt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold font-sans text-slate-600">Still to do</h3>
              {left.length ? <ul className="mt-2 space-y-2 text-[15px] text-primary">{left.map((t) => <li key={t.id} className="flex gap-3"><span className="mt-0.5 w-5 h-5 flex-none rounded-md border-[1.5px] border-ink/30" aria-hidden />{t.label}</li>)}</ul>
                : <p className="mt-2 text-[15px] text-slate-600">{app.tasks.length ? 'Nothing. The checklist is finished.' : 'No checklist for this one.'}</p>}
            </div>
            {done > 0 && (
              <div>
                <h3 className="text-sm font-semibold font-sans text-slate-600">Done</h3>
                <ul className="mt-2 space-y-2 text-[15px] text-slate-600">{app.tasks.filter((t) => t.done).map((t) => <li key={t.id} className="flex gap-3"><span className="mt-0.5 w-5 h-5 flex-none rounded-md bg-green-pencil text-paper flex items-center justify-center" aria-hidden><svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>{t.label}</li>)}</ul>
              </div>
            )}
          </div>
          <p className="mt-5 text-sm text-slate-600">
            {[TYPE_NAME[app.type], app.college?.location, app.college && `${app.college.type.toLowerCase()} college`].filter(Boolean).join(' · ')}
            {app.college && <> · <Link href="/parent/financial" className="font-semibold text-primary underline underline-offset-2">What it might cost</Link></>}
          </p>
        </div>
      )}
    </li>
  );
}

function List({ student }: { student: FamilyStudent }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('date');
  const apps = student.applications;
  const n = (s: Stage) => apps.filter((a) => stageOf(a) === s).length;
  const shown = useMemo(() => apps.filter((a) => filter === 'all' || stageOf(a) === filter).sort(sort === 'name' ? (a, b) => a.name.localeCompare(b.name) : byDate), [apps, filter, sort]);
  const first = firstNameOf(student.name);
  if (!apps.length) return <div className={`${card} p-6`}><Empty title="No colleges yet" text={`When ${first} adds a college to their tracker, it appears here with its deadline and checklist.`} /></div>;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pills<Filter> label="Show" value={filter} onChange={setFilter} items={[
          { id: 'all', label: 'All', n: apps.length }, { id: 'planning', label: 'Planning', n: n('planning') }, { id: 'working', label: 'Working on', n: n('working') },
          { id: 'sent', label: 'Sent', n: n('sent') }, { id: 'answer', label: 'Answers in', n: n('answer') },
        ]} />
        <label className="text-sm text-slate-600">Sort by{' '}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="ml-1 rounded-full border border-ink/15 bg-card px-3 py-1.5 text-sm font-semibold text-primary"><option value="date">deadline</option><option value="name">name</option></select>
        </label>
      </div>
      {shown.length ? <ul className="mt-4 grid grid-cols-1 gap-3">{shown.map((a) => <AppCard key={a.id} app={a} />)}</ul>
        : <div className={`${card} mt-4 p-6`}><Empty title="Nothing here right now" text="Pick another group above." /></div>}
      <p className="mt-6 text-sm text-slate-600">This is a view of {first}’s own tracker. Only {first} can change it.</p>
    </>
  );
}

export default function ParentApplications() {
  return (
    <ParentPage title="Applications"
      heading={(f) => (f.student ? <>{firstNameOf(f.student.name)}’s <Swipe>applications</Swipe></> : <>Applications</>)}
      lead="Every college on the list, how far along it is, and what’s left.">
      {({ student }) => <List key={student.id} student={student} />}
    </ParentPage>
  );
}
