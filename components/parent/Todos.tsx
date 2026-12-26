import { useRef, useState } from 'react';
import { todoActions } from '../../hooks/useFamily';
import { daysUntilDay } from '../../lib/dateOnly';
import type { ParentTodo, Suggestion } from '../../lib/family';
import { DayBadge, field, shortDay } from './ui';

/** One item: tick it, change it, date it, or delete it. The buttons are
    always visible, because hover doesn't exist on a phone. */
export function TodoRow({ todo, editable = false }: { todo: ParentTodo; editable?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(todo.label);
  const [due, setDue] = useState(todo.dueDate || '');

  if (editing) {
    return (
      <li className="py-3">
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!label.trim()) return; setEditing(false); todoActions.update(todo.id, { label: label.trim(), dueDate: due || null }); }}>
          <input autoFocus aria-label="To-do" maxLength={200} value={label} onChange={(e) => setLabel(e.target.value)} className={`${field} flex-1 !min-w-[12rem]`} />
          <input type="date" aria-label="Due date" value={due} onChange={(e) => setDue(e.target.value)} className={`${field} !w-auto`} />
          <button type="submit" className="btn-primary px-4">Save</button>
          <button type="button" className="btn-secondary px-4" onClick={() => { setEditing(false); setLabel(todo.label); setDue(todo.dueDate || ''); }}>Cancel</button>
        </form>
      </li>
    );
  }

  const days = daysUntilDay(todo.dueDate);
  return (
    <li className={`py-2.5 ${todo.done ? 'is-done' : ''}`}>
      <div className="flex items-start gap-2">
        <label className="flex-1 min-w-0 flex items-start gap-3 cursor-pointer py-1">
          <input type="checkbox" checked={todo.done} onChange={(e) => todoActions.update(todo.id, { done: e.target.checked })} className="peer sr-only" />
          <span aria-hidden className={`home-check mt-0.5 w-[22px] h-[22px] flex-none rounded-[7px] border-[1.5px] flex items-center justify-center peer-focus-visible:ring-2 peer-focus-visible:ring-ink/40 peer-focus-visible:ring-offset-2 ${todo.done ? 'bg-green-pencil border-green-pencil text-paper' : 'border-ink/35 bg-card'}`}>
            {todo.done && <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
          </span>
          <span className="min-w-0 text-[15px] leading-snug text-primary break-words"><span className="home-strike">{todo.label}</span></span>
        </label>
        {!todo.done && todo.dueDate && days !== null && (days < 0 || days <= 14 ? <span className="mt-0.5"><DayBadge days={days} /></span> : <span className="mt-1.5 text-[13px] text-slate-600 whitespace-nowrap">{shortDay(todo.dueDate)}</span>)}
        {editable && (
          <span className="flex flex-none">
            {!todo.done && <button type="button" onClick={() => setEditing(true)} aria-label={`Edit: ${todo.label}`} className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:text-primary hover:bg-ink/[0.05]">
              <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>
            </button>}
            <button type="button" onClick={() => todoActions.remove(todo.id)} aria-label={`Delete: ${todo.label}`} className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:text-red-pencil hover:bg-ink/[0.05]">
              <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7" /></svg>
            </button>
          </span>
        )}
      </div>
    </li>
  );
}

export function AddTodo({ studentId, withDate = false }: { studentId: string | null; withDate?: boolean }) {
  const [label, setLabel] = useState('');
  const [due, setDue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLInputElement>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || busy) return;
    setBusy(true); setError('');
    try { await todoActions.add({ label: label.trim(), dueDate: due || null, studentId }); setLabel(''); setDue(''); box.current?.focus(); }
    catch (err) { setError((err as Error).message); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit}>
      <div className="flex flex-wrap gap-2">
        <input ref={box} aria-label="Add a to-do" placeholder={withDate ? 'Add something to your list' : 'Add a to-do'} maxLength={200} value={label} onChange={(e) => setLabel(e.target.value)} className={`${field} ${withDate ? 'basis-full sm:basis-0 sm:flex-1' : 'flex-1 !min-w-[9rem]'}`} />
        {withDate && <input type="date" aria-label="Due date, optional" value={due} onChange={(e) => setDue(e.target.value)} className={`${field} !w-auto flex-1 sm:flex-none`} />}
        <button type="submit" disabled={!label.trim() || busy} className="btn-primary px-5 disabled:opacity-50">Add</button>
      </div>
      {error && <p role="alert" className="mt-2 text-[13px] font-medium text-red-pencil">{error}</p>}
    </form>
  );
}

export function SuggestionRow({ s, studentId }: { s: Suggestion; studentId: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <li className="py-3.5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-primary leading-snug">{s.label}</p>
        <p className="mt-0.5 text-sm text-slate-600 leading-relaxed">{s.why}</p>
        {error && <p role="alert" className="mt-1 text-[13px] font-medium text-red-pencil">{error}</p>}
      </div>
      <button type="button" disabled={busy} aria-label={`Add to your list: ${s.label}`}
        onClick={async () => { setBusy(true); setError(''); try { await todoActions.addSuggestion(s, studentId); } catch (e) { setError((e as Error).message); setBusy(false); } }}
        className="btn-secondary !px-4 !py-2 text-sm flex-none disabled:opacity-50">Add</button>
    </li>
  );
}
