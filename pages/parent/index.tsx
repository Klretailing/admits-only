import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useMemo } from 'react';
import ParentPage from '../../components/parent/ParentPage';
import { AddTodo, SuggestionRow, TodoRow } from '../../components/parent/Todos';
import { Card, CardHead, DateLeaf, DayBadge, Empty, StatusChip, shortDay } from '../../components/parent/ui';
import { Arrow, StatGrid, Swipe } from '../../components/site/PageKit';
import NewsColumn from '../../components/news/NewsColumn';
import { Reveal } from '../../components/home/fx';
import type { Family } from '../../hooks/useFamily';
import { daysUntilDay, parseDay } from '../../lib/dateOnly';
import { firstNameOf, helpTips, isSent, stageOf, suggestTodos, upcoming, type FamilyApp, type FamilyStudent, type MoneyDate, type ParentTodo, type Stage, type Upcoming } from '../../lib/family';
import type { Tone } from '../../components/icons';

const longDay = (iso: string) => parseDay(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Hello' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

/** The one line a parent came for. */
function headline(f: Family, me: string) {
  if (f.state !== 'ready') return <>Hello{me && `, ${me}`}</>;
  if (!f.student) return <>Follow along <Swipe>without asking</Swipe></>;
  const first = firstNameOf(f.student.name);
  const hi = `${greeting()}${me ? `, ${me}` : ''}.`;
  const apps = f.student.applications;
  if (!apps.length) return <>{hi} {first}’s list is <Swipe>still blank</Swipe></>;
  const due = upcoming(apps, [], []).filter((u) => u.kind === 'deadline');
  const week = due.filter((u) => u.days <= 7).length;
  if (week) return <>{hi} {first} has <Swipe>{plural(week, 'deadline')}</Swipe> this week</>;
  if (due[0]) return <>{hi} {first}’s next deadline is <Swipe>{due[0].days} days</Swipe> away</>;
  const waiting = apps.filter((a) => a.status === 'submitted').length;
  if (waiting) return <>{hi} {plural(waiting, 'answer')} <Swipe>still to come</Swipe></>;
  return <>{hi} Here’s where <Swipe>{first}</Swipe> stands</>;
}

function sentence(f: Family) {
  if (f.state !== 'ready') return 'Getting the latest…';
  if (!f.student) return 'Connect to your student and their deadlines, progress and decisions show up here. They stay in charge of what they write.';
  const first = firstNameOf(f.student.name);
  if (!f.student.applications.length) return `Once ${first} adds a college, its deadline and checklist appear here. Until then, there’s plenty worth talking about below.`;
  const next = upcoming(f.student.applications, [], []).find((u) => u.kind === 'deadline');
  if (!next) return 'Nothing is due. We’ll show each answer here as it comes in.';
  return `${next.title} is ${next.days === 0 ? 'due today' : next.days === 1 ? 'due tomorrow' : `next, on ${longDay(next.date)}`}${next.open ? `, with ${plural(next.open, 'step')} left on its checklist` : ', and its checklist is done'}.`;
}

const KIND_TONE: Record<Upcoming['kind'], Tone> = { deadline: 'sky', todo: 'butter', scholarship: 'mint', key: 'lavender' };

function NextUp({ student, todos, money }: { student: FamilyStudent; todos: ParentTodo[]; money: MoneyDate[] }) {
  const items = useMemo(() => upcoming(student.applications, todos, money).slice(0, 5), [student, todos, money]);
  const late = student.applications.filter((a) => !isSent(a.status) && (daysUntilDay(a.deadline) ?? 0) < 0);
  const first = firstNameOf(student.name);
  return (
    <Card aria-labelledby="next-up">
      <CardHead id="next-up" title="Next up" action={<Link href="/parent/calendar" className="text-sm font-semibold underline underline-offset-4 decoration-ink/25 hover:decoration-ink">Calendar</Link>} />
      {late.length > 0 && (
        <p className="mt-4 home-tint tone-peach rounded-2xl px-4 py-3 text-[15px] text-primary leading-relaxed">
          <strong className="font-semibold">{late.length === 1 ? late[0].name : `${late.length} colleges`}</strong> {late.length === 1 ? `was due ${shortDay(late[0].deadline)} and isn’t` : 'are past their dates and aren’t'} marked as sent. It may only need updating, so ask {first} before worrying.
        </p>
      )}
      {items.length ? (
        <ul className="mt-3 divide-y divide-ink/[0.07]">
          {items.map((u) => (
            <li key={u.key} className="py-3 flex items-center gap-4">
              <DateLeaf date={u.date} tone={KIND_TONE[u.kind]} />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-primary leading-snug break-words">{u.title}</p>
                <p className="mt-0.5 text-sm text-slate-600 leading-snug">{u.detail}</p>
              </div>
              <DayBadge days={u.days} />
            </li>
          ))}
        </ul>
      ) : <Empty title="Nothing on the calendar" text={`Deadlines ${first} adds, and dates on your own list, show up here.`} />}
    </Card>
  );
}

const LANES: { stage: Stage; title: string; tone: Tone }[] = [
  { stage: 'planning', title: 'Planning', tone: 'peach' },
  { stage: 'working', title: 'Working on', tone: 'butter' },
  { stage: 'sent', title: 'Sent', tone: 'sky' },
  { stage: 'answer', title: 'Answers in', tone: 'mint' },
];

function Lanes({ apps }: { apps: FamilyApp[] }) {
  return (
    <Card aria-labelledby="lanes">
      <CardHead id="lanes" title="Where each application stands" action={<Link href="/parent/progress" className="text-sm font-semibold underline underline-offset-4 decoration-ink/25 hover:decoration-ink">All {apps.length}</Link>} />
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {LANES.map((l) => {
          const list = apps.filter((a) => stageOf(a) === l.stage);
          return (
            <div key={l.stage} className={`home-tint tone-${l.tone} rounded-[20px] p-4`}>
              <h3 className="flex items-baseline justify-between text-[15px] font-semibold"><span>{l.title}</span><span className="font-display text-2xl font-bold leading-none tabular-nums">{list.length}</span></h3>
              {list.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {list.slice(0, 4).map((a) => (
                    <li key={a.id} className="rounded-xl bg-card px-3 py-2 flex items-center justify-between gap-2 text-sm text-primary">
                      <span className="min-w-0 truncate">{a.name}</span>
                      {l.stage === 'answer' && <StatusChip status={a.status} />}
                    </li>
                  ))}
                  {list.length > 4 && <li className="px-1 pt-0.5 text-[13.5px] text-slate-700">and {list.length - 4} more</li>}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Lately({ student }: { student: FamilyStudent }) {
  const rows = student.essays
    .filter((e) => { const n = daysUntilDay(e.updatedAt); return n !== null && n >= -14; })
    .slice(0, 4);
  if (!rows.length) return null;
  const done = (s: string) => /^(complete|final)$/i.test(s);
  return (
    <Card aria-labelledby="lately">
      <CardHead id="lately" title={`${firstNameOf(student.name)}’s essays lately`} text="Titles only. What they say stays between your student and the page." />
      <ul className="mt-3 divide-y divide-ink/[0.07]">
        {rows.map((e) => {
          const n = -(daysUntilDay(e.updatedAt) || 0);
          return (
            <li key={e.id} className="py-3 flex items-center justify-between gap-4 text-[15px]">
              <span className="min-w-0"><span className="block font-medium text-primary truncate">{e.title}</span><span className="text-sm text-slate-600">{n === 0 ? 'Today' : n === 1 ? 'Yesterday' : `${n} days ago`}</span></span>
              <span className={`${done(e.status) ? 'home-tint tone-mint' : 'home-tint tone-butter'} rounded-full px-2.5 py-1 text-[12.5px] font-semibold whitespace-nowrap`}>{done(e.status) ? 'Finished' : 'Being written'}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function MyList({ student, todos }: { student: FamilyStudent; todos: ParentTodo[] }) {
  const open = todos.filter((t) => !t.done).sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  const ideas = useMemo(() => suggestTodos(student, todos), [student, todos]);
  return (
    <Card aria-labelledby="my-list">
      <CardHead id="my-list" title="Your list" action={<Link href="/parent/action-items" className="text-sm font-semibold underline underline-offset-4 decoration-ink/25 hover:decoration-ink">Open</Link>} />
      {open.length > 0 && <ul className="mt-2 divide-y divide-ink/[0.07]">{open.slice(0, 5).map((t) => <TodoRow key={t.id} todo={t} />)}</ul>}
      {open.length === 0 && ideas.length > 0 && (
        <>
          <p className="mt-3 text-sm text-slate-600">A few things parents usually own right now:</p>
          <ul className="divide-y divide-ink/[0.07]">{ideas.slice(0, 2).map((s) => <SuggestionRow key={s.label} s={s} studentId={student.id} />)}</ul>
        </>
      )}
      <div className="mt-4"><AddTodo studentId={student.id} /></div>
    </Card>
  );
}

export default function ParentHome() {
  const { data: session } = useSession();
  const me = session?.user?.name ? firstNameOf(session.user.name, '') : '';
  return (
    <ParentPage title="Home" wide heading={(f) => headline(f, me)} lead={(f) => sentence(f)}
      actions={<Link href="/parent/progress" className="btn-primary inline-flex items-center gap-2">See applications <Arrow /></Link>}>
      {({ student, todos, money }) => {
        const apps = student.applications;
        const steps = apps.flatMap((a) => a.tasks);
        const tips = helpTips(student);
        return (
          <div className="grid grid-cols-1 gap-5">
            {apps.length > 0 && (
              <StatGrid stats={[
                { n: apps.length, label: apps.length === 1 ? 'college on the list' : 'colleges on the list' },
                { n: apps.filter((a) => isSent(a.status)).length, label: 'applications sent' },
                { n: apps.filter((a) => a.status === 'accepted').length, label: 'admitted so far' },
                { n: steps.filter((t) => t.done).length, suf: ` of ${steps.length}`, label: 'checklist steps done' },
              ]} />
            )}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-start">
              <div className="grid grid-cols-1 gap-5 min-w-0">
                <NextUp student={student} todos={todos} money={money} />
                {apps.length > 0 && <Lanes apps={apps} />}
                <Lately student={student} />
              </div>
              <div className="grid grid-cols-1 gap-5 min-w-0">
                <MyList student={student} todos={todos} />
                <section aria-labelledby="help" className="home-tint tone-butter rounded-[24px] p-5 sm:p-6">
                  <h2 id="help" className="text-xl font-semibold">Ways to help this week</h2>
                  <div className="mt-4 space-y-4">
                    {tips.map((t) => <div key={t.title}><h3 className="text-[15.5px] font-semibold">{t.title}</h3><p className="mt-1 text-[15px] text-slate-700 leading-relaxed">{t.text}</p></div>)}
                  </div>
                </section>
                <NewsColumn base="/parent/news" />
              </div>
            </div>
            <Reveal className="home-finale rounded-[28px] border border-ink/[0.08] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-5">
              <div className="max-w-xl">
                <h2 className="text-2xl font-semibold leading-tight">Questions the app can’t answer?</h2>
                <p className="mt-2 text-[15.5px] text-slate-700 leading-relaxed">Our counselors have worked with 500+ families over 12+ years. The first call is 30 minutes and free.</p>
              </div>
              <Link href="/consulting" className="btn-secondary inline-flex items-center gap-2">How counseling works <Arrow /></Link>
            </Reveal>
          </div>
        );
      }}
    </ParentPage>
  );
}
