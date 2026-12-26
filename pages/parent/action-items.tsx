import { useMemo } from 'react';
import ParentPage from '../../components/parent/ParentPage';
import { AddTodo, SuggestionRow, TodoRow } from '../../components/parent/Todos';
import { Card, CardHead, Empty } from '../../components/parent/ui';
import { Swipe } from '../../components/site/PageKit';
import { daysUntilDay } from '../../lib/dateOnly';
import { suggestTodos, type FamilyStudent, type ParentTodo } from '../../lib/family';

const GROUPS: { id: string; title: string; test: (days: number | null) => boolean }[] = [
  { id: 'late', title: 'Past its date', test: (d) => d !== null && d < 0 },
  { id: 'week', title: 'This week', test: (d) => d !== null && d >= 0 && d <= 7 },
  { id: 'later', title: 'Later', test: (d) => d !== null && d > 7 },
  { id: 'any', title: 'No date', test: (d) => d === null },
];

function Lists({ student, todos }: { student: FamilyStudent; todos: ParentTodo[] }) {
  const open = todos.filter((t) => !t.done).sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  const done = todos.filter((t) => t.done);
  const ideas = useMemo(() => suggestTodos(student, todos), [student, todos]);
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-start">
      <Card aria-label="Your list">
        <AddTodo studentId={student.id} withDate />
        {open.length === 0 && done.length === 0 && <Empty title="Your list is clear" text="Add something above, or start from an idea on this page." />}
        {open.length === 0 && done.length > 0 && <Empty title="All done" text="Everything on your list is ticked off." />}
        {GROUPS.map((g) => {
          const rows = open.filter((t) => g.test(daysUntilDay(t.dueDate)));
          return rows.length ? (
            <section key={g.id} className="mt-6">
              <h2 className="text-[17px] font-semibold">{g.title}</h2>
              <ul className="mt-1 divide-y divide-ink/[0.07]">{rows.map((t) => <TodoRow key={t.id} todo={t} editable />)}</ul>
            </section>
          ) : null;
        })}
        {done.length > 0 && (
          <details className="mt-6">
            <summary className="cursor-pointer text-[15px] font-semibold text-slate-700">Done ({done.length})</summary>
            <ul className="mt-1 divide-y divide-ink/[0.07]">{done.map((t) => <TodoRow key={t.id} todo={t} editable />)}</ul>
          </details>
        )}
      </Card>
      <div className="grid grid-cols-1 gap-5">
        {ideas.length > 0 && (
          <Card>
            <CardHead title="Worth adding" text="Based on this list of colleges and the time of year." />
            <ul className="mt-2 divide-y divide-ink/[0.07]">{ideas.map((s) => <SuggestionRow key={s.label} s={s} studentId={student.id} />)}</ul>
          </Card>
        )}
        <section className="home-tint tone-sky rounded-[24px] p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Yours, not theirs</h2>
          <p className="mt-1.5 text-[15px] text-slate-700 leading-relaxed">Only you see this list. Money forms, deposits and logistics are the parts a parent can take off a student’s plate. The essays and the checklist stay theirs.</p>
        </section>
      </div>
    </div>
  );
}

export default function ParentTodo() {
  return (
    <ParentPage title="To-do" heading={<>Your side of <Swipe>the work</Swipe></>} lead="The jobs that are easier for a parent: forms, fees, deposits and dates to remember.">
      {({ student, todos }) => <Lists key={student.id} student={student} todos={todos} />}
    </ParentPage>
  );
}
