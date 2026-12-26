import { useMemo, useState } from 'react';
import ParentPage from '../../components/parent/ParentPage';
import { Card, CardHead, DateLeaf, DayBadge, Empty } from '../../components/parent/ui';
import { Swipe } from '../../components/site/PageKit';
import { daysUntilDay, parseDay } from '../../lib/dateOnly';
import { downloadIcs } from '../../lib/ics';
import { TYPE_NAME, familyKeyDates, firstNameOf, isSent, type FamilyStudent, type MoneyDate, type ParentTodo } from '../../lib/family';
import type { Tone } from '../../components/icons';

type Kind = 'deadline' | 'todo' | 'scholarship' | 'key';
interface Entry { key: string; date: string; title: string; detail: string; kind: Kind; done: boolean }

const KINDS: { id: Kind; label: string; tone: Tone }[] = [
  { id: 'deadline', label: 'Applications', tone: 'sky' }, { id: 'todo', label: 'Your list', tone: 'butter' },
  { id: 'scholarship', label: 'Scholarships', tone: 'mint' }, { id: 'key', label: 'Key dates', tone: 'lavender' },
];
const toneOf = (k: Kind) => KINDS.find((x) => x.id === k)!.tone;

function entriesFor(student: FamilyStudent, todos: ParentTodo[], money: MoneyDate[]): Entry[] {
  return [
    ...student.applications.filter((a) => a.deadline).map((a): Entry => ({ key: `a-${a.id}`, date: a.deadline, title: a.name, kind: 'deadline', done: isSent(a.status), detail: `${TYPE_NAME[a.type] || 'Application'} ${isSent(a.status) ? '· sent' : 'deadline'}` })),
    ...todos.filter((t) => t.dueDate).map((t): Entry => ({ key: `t-${t.id}`, date: t.dueDate!, title: t.label, kind: 'todo', done: t.done, detail: t.done ? 'Your list · done' : 'Your list' })),
    ...money.filter((m) => m.deadline).map((m): Entry => ({ key: `s-${m.id}`, date: m.deadline!, title: m.name, kind: 'scholarship', done: m.status === 'awarded' || m.status === 'rejected', detail: 'Scholarship deadline' })),
    ...familyKeyDates(student.applications).map((k): Entry => ({ key: `k-${k.date}`, date: k.date, title: k.label, kind: 'key', done: false, detail: k.note })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

function Calendar({ student, todos, money }: { student: FamilyStudent; todos: ParentTodo[]; money: MoneyDate[] }) {
  const all = useMemo(() => entriesFor(student, todos, money), [student, todos, money]);
  const [off, setOff] = useState<Kind[]>([]);
  const now = new Date();
  const [month, setMonth] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [day, setDay] = useState<string | null>(null);
  const shown = all.filter((e) => !off.includes(e.kind));
  const today = iso(now.getFullYear(), now.getMonth(), now.getDate());

  const first = new Date(month.y, month.m, 1);
  const lead = first.getDay();
  const length = new Date(month.y, month.m + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => { const d = i - lead + 1; return d >= 1 && d <= length ? d : null; });
  const move = (by: number) => { const d = new Date(month.y, month.m + by, 1); setMonth({ y: d.getFullYear(), m: d.getMonth() }); setDay(null); };
  const here = month.y === now.getFullYear() && month.m === now.getMonth();

  const agenda = day ? shown.filter((e) => e.date === day) : shown.filter((e) => !e.done && (daysUntilDay(e.date) ?? -1) >= 0).slice(0, 12);
  const toExport = shown.filter((e) => !e.done && (daysUntilDay(e.date) ?? -1) >= 0);
  const kinds = KINDS.filter((k) => all.some((e) => e.kind === k.id));
  const who = firstNameOf(student.name);

  if (!all.length) return <Card><Empty title="No dates yet" text={`Deadlines ${who} adds, and dates on your own list, will show up here.`} /></Card>;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-start">
      <Card aria-label="Month">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold" aria-live="polite">{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
          <div className="flex items-center gap-1.5">
            {!here && <button type="button" onClick={() => { setMonth({ y: now.getFullYear(), m: now.getMonth() }); setDay(null); }} className="rounded-full border border-ink/15 px-3 py-1.5 text-sm font-semibold hover:border-ink/40">Today</button>}
            {([['Previous month', -1, 'M15 6l-6 6 6 6'], ['Next month', 1, 'M9 6l6 6-6 6']] as const).map(([label, by, d]) => (
              <button key={label} type="button" aria-label={label} onClick={() => move(by)} className="w-10 h-10 rounded-full border border-ink/15 flex items-center justify-center hover:border-ink/40">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-7 text-center text-[13px] font-semibold text-slate-500" aria-hidden>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <span key={d} className="pb-2"><span className="sm:hidden">{d[0]}</span><span className="hidden sm:inline">{d}</span></span>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d) return <span key={i} className="min-h-[3.1rem] sm:min-h-[5.6rem]" />;
            const date = iso(month.y, month.m, d);
            const list = shown.filter((e) => e.date === date);
            const cls = `min-h-[3.1rem] sm:min-h-[5.6rem] rounded-xl p-1 sm:p-1.5 text-left align-top flex flex-col gap-1 border min-w-0 ${day === date ? 'border-ink' : date === today ? 'border-ink/30' : 'border-transparent'}`;
            const num = <span className={`self-center sm:self-start text-[13.5px] tabular-nums leading-6 min-w-[1.5rem] text-center rounded-full ${date === today ? 'bg-ink text-paper font-bold' : list.length ? 'font-semibold text-primary' : 'text-slate-500'}`}>{d}</span>;
            if (!list.length) return <span key={i} className={cls}>{num}</span>;
            return (
              <button key={i} type="button" aria-pressed={day === date} onClick={() => setDay(day === date ? null : date)}
                aria-label={`${parseDay(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}: ${list.map((e) => e.title).join(', ')}`} className={`${cls} bg-ink/[0.03] hover:bg-ink/[0.06]`}>
                {num}
                <span className="sm:hidden flex justify-center gap-0.5 flex-wrap" aria-hidden>{list.slice(0, 4).map((e) => <i key={e.key} className={`home-tile tone-${toneOf(e.kind)} w-2 h-2 rounded-full ${e.done ? 'opacity-50' : ''}`} />)}</span>
                <span className="hidden sm:grid gap-1 min-w-0" aria-hidden>
                  {list.slice(0, 2).map((e) => <span key={e.key} className={`home-tint tone-${toneOf(e.kind)} rounded-md px-1.5 py-0.5 text-[11.5px] leading-tight font-medium truncate text-primary ${e.done ? 'line-through opacity-60' : ''}`}>{e.title}</span>)}
                  {list.length > 2 && <span className="text-[11.5px] text-slate-600 px-1">+{list.length - 2} more</span>}
                </span>
              </button>
            );
          })}
        </div>
        {kinds.length > 1 && (
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Show on the calendar">
            {kinds.map((k) => {
              const on = !off.includes(k.id);
              return (
                <button key={k.id} type="button" aria-pressed={on} onClick={() => setOff(on ? [...off, k.id] : off.filter((x) => x !== k.id))}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13.5px] font-medium ${on ? 'border-ink/20 text-primary' : 'border-ink/10 text-slate-500 line-through'}`}>
                  <i className={`home-tile tone-${k.tone} w-2.5 h-2.5 rounded-full ${on ? '' : 'opacity-40'}`} aria-hidden />{k.label}
                </button>
              );
            })}
          </div>
        )}
      </Card>
      <div className="grid grid-cols-1 gap-5">
        <Card aria-label="Dates">
          <CardHead title={day ? parseDay(day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : 'Coming up'}
            action={day ? <button type="button" onClick={() => setDay(null)} className="text-sm font-semibold underline underline-offset-4 decoration-ink/25 hover:decoration-ink">Show all</button> : undefined} />
          {agenda.length ? (
            <ul className="mt-2 divide-y divide-ink/[0.07]">
              {agenda.map((e) => (
                <li key={e.key} className="py-3 flex items-start gap-3.5">
                  <DateLeaf date={e.date} tone={toneOf(e.kind)} />
                  <div className="min-w-0 flex-1"><p className="text-[15px] font-semibold text-primary leading-snug break-words">{e.title}</p><p className="mt-0.5 text-sm text-slate-600 leading-snug">{e.detail}</p></div>
                  {!e.done && <DayBadge date={e.date} />}
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-[15px] text-slate-600">Nothing else is due.</p>}
        </Card>
        {toExport.length > 0 && (
          <section className="home-tint tone-sky rounded-[24px] p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Put these on your own calendar</h2>
            <p className="mt-1.5 text-[15px] text-slate-700 leading-relaxed">Downloads a file that Apple, Google and Outlook calendars can open. It’s a snapshot, so download it again if dates change.</p>
            <button type="button" onClick={() => downloadIcs(toExport.map((e) => ({ uid: e.key, date: e.date, title: e.kind === 'deadline' ? `${e.title} deadline (${who})` : e.title, detail: e.detail })), `${who}’s college dates`, 'college-dates.ics')} className="btn-secondary mt-4">Download {toExport.length} date{toExport.length === 1 ? '' : 's'}</button>
          </section>
        )}
      </div>
    </div>
  );
}

export default function ParentCalendar() {
  return (
    <ParentPage title="Calendar" wide heading={<>Every date, <Swipe>one place</Swipe></>} lead="Application deadlines, scholarship dates and the things on your own list.">
      {({ student, todos, money }) => <Calendar key={student.id} student={student} todos={todos} money={money} />}
    </ParentPage>
  );
}
