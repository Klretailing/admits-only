import type { ReactNode } from 'react';
import { daysUntilDay, parseDay } from '../../lib/dateOnly';
import { TYPE_NAME, type AppStatus } from '../../lib/family';
import type { Tone } from '../icons';

/* The parent pages' parts, in the homepage's look (styles/home.css): white
   rounded cards, pastel tints, one highlighter stroke per page. */

export const card = 'rounded-[24px] border border-ink/[0.08] bg-card';

export function Card({ children, className = '', as: As = 'section', ...rest }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article'; id?: string; 'aria-label'?: string; 'aria-labelledby'?: string }) {
  return <As className={`${card} p-5 sm:p-6 ${className}`} {...rest}>{children}</As>;
}

export function CardHead({ title, text, action, id }: { title: ReactNode; text?: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 id={id} className="text-xl font-semibold leading-tight">{title}</h2>
        {text && <p className="mt-1 text-sm text-slate-600 leading-relaxed">{text}</p>}
      </div>
      {action && <div className="flex-none">{action}</div>}
    </div>
  );
}

/* ─── where an application stands ─── */
const STATUS: Record<AppStatus, { label: string; tone: Tone | null; dot: string }> = {
  not_started: { label: 'Not started', tone: null, dot: 'bg-slate-400' },
  in_progress: { label: 'Working on it', tone: 'butter', dot: 'bg-amber-pencil' },
  submitted: { label: 'Sent', tone: 'sky', dot: 'bg-blue-pencil' },
  accepted: { label: 'Admitted', tone: 'mint', dot: 'bg-green-pencil' },
  rejected: { label: 'Not admitted', tone: null, dot: 'bg-slate-500' },
  waitlisted: { label: 'Waitlisted', tone: 'lavender', dot: 'bg-slate-700' },
  deferred: { label: 'Deferred', tone: 'lavender', dot: 'bg-slate-700' },
};
export const statusLabel = (s: AppStatus) => STATUS[s].label;

export function StatusChip({ status }: { status: AppStatus }) {
  const s = STATUS[status];
  return (
    <span className={`${s.tone ? `home-tint tone-${s.tone}` : 'bg-ink/[0.06]'} inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-primary whitespace-nowrap`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} aria-hidden />{s.label}
    </span>
  );
}

export function TypeChip({ type }: { type: string }) {
  if (!type) return null;
  return <span title={TYPE_NAME[type]} className="rounded-full border border-ink/15 px-2 py-0.5 text-[12px] font-medium text-slate-600 whitespace-nowrap">{type}</span>;
}

/* ─── dates ─── */
export function shortDay(iso: string, opts: { weekday?: boolean; year?: boolean } = {}): string {
  if (!iso) return 'No date yet';
  const d = parseDay(iso);
  if (Number.isNaN(d.getTime())) return 'No date yet';
  const year = opts.year ?? d.getFullYear() !== new Date().getFullYear();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(opts.weekday ? { weekday: 'short' } : {}), ...(year ? { year: 'numeric' } : {}) });
}
export const inDays = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n < 0 ? `${-n} days ago` : `${n} days`);

/** "3 days", tinted by how close it is. Colour never carries it alone. */
export function DayBadge({ date, days: given }: { date?: string; days?: number }) {
  const n = given ?? daysUntilDay(date);
  if (n === null || n === undefined) return null;
  const cls = n < 0 ? 'tint-red' : n <= 3 ? 'tint-red' : n <= 10 ? 'tint-amber' : 'bg-ink/[0.06] text-slate-700';
  return <span className={`${cls} inline-block rounded-full px-2.5 py-1 text-[12.5px] font-semibold tabular-nums whitespace-nowrap`}>{inDays(n)}</span>;
}

/** A calendar-leaf date: month over day. */
export function DateLeaf({ date, tone = 'sky' }: { date: string; tone?: Tone }) {
  const d = parseDay(date);
  return (
    <span className={`home-tint tone-${tone} flex-none w-12 rounded-xl py-1.5 text-center text-primary`} aria-hidden>
      <span className="block text-[11px] font-semibold leading-none">{d.toLocaleDateString('en-US', { month: 'short' })}</span>
      <span className="block mt-1 font-display text-lg font-bold leading-none tabular-nums">{d.getDate()}</span>
    </span>
  );
}

export function Meter({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="home-bar h-2 rounded-full bg-ink/[0.08] overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={total || 1} aria-valuenow={done} aria-label={label}>
      <i className={pct === 100 ? 'bg-green-pencil' : 'bg-ink/70'} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ─── form pieces ─── */
export const field = 'w-full min-w-0 rounded-xl border border-ink/15 bg-card px-3.5 py-2.5 text-[15px] text-primary placeholder:text-slate-400 focus:outline-none focus:border-ink/50 focus:ring-2 focus:ring-ink/10';

export function Field({ label, hint, children, className = '' }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-sm font-semibold text-primary">{label}</span>
      <span className="block mt-1.5">{children}</span>
      {hint && <span className="block mt-1.5 text-[13px] text-slate-500 leading-snug">{hint}</span>}
    </label>
  );
}

/** Whole dollars. Shows commas, keeps a plain number, empty means zero. */
export function MoneyInput({ value, onChange, placeholder = '0', label, id }: { value: number; onChange: (n: number) => void; placeholder?: string; label?: string; id?: string }) {
  return (
    <span className="relative block">
      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-[15px]" aria-hidden>$</span>
      <input
        id={id} aria-label={label} inputMode="numeric" autoComplete="off" placeholder={placeholder}
        value={value ? value.toLocaleString('en-US') : ''}
        onChange={(e) => onChange(Math.min(9_999_999, Number(e.target.value.replace(/[^\d]/g, '')) || 0))}
        className={`${field} pl-7 tabular-nums`}
      />
    </span>
  );
}

export function Pills<T extends string>({ items, value, onChange, label }: { items: { id: T; label: string; n?: number }[]; value: T; onChange: (id: T) => void; label: string }) {
  return (
    <div className="home-tabs -mx-1 px-1 flex gap-2 overflow-x-auto pb-1" role="group" aria-label={label}>
      {items.map((i) => (
        <button key={i.id} type="button" aria-pressed={value === i.id} onClick={() => onChange(i.id)}
          className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors ${value === i.id ? 'bg-ink text-paper border-ink' : 'bg-card border-ink/15 text-slate-700 hover:border-ink/40'}`}>
          {i.label}{i.n !== undefined && <span className={`ml-1.5 tabular-nums ${value === i.id ? 'opacity-70' : 'text-slate-500'}`}>{i.n}</span>}
        </button>
      ))}
    </div>
  );
}

export function Empty({ title, text, children }: { title: string; text: ReactNode; children?: ReactNode }) {
  return (
    <div className="py-8 text-center max-w-md mx-auto">
      <p className="font-display text-lg font-semibold">{title}</p>
      <p className="mt-1.5 text-[15px] text-slate-600 leading-relaxed">{text}</p>
      {children && <div className="mt-4 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
