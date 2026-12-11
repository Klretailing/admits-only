import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Block, LessonPage, Section } from '../../lib/lessonPage';

/* Draws a lesson page in the notebook style. Every block type has its own
   look: a concept map, a flow of arrows, a worked example with the answer
   boxed, a sticky note for a memory hook, a red-pencil "watch out". With
   `editable`, any text can be corrected in place (the tutor's review), and
   sections can be removed. */

type Edit = (sectionId: string, next: Section | null) => void;

export default function LessonPageView({
  page, fresh = [], editable = false, onSection, onMeta, compact = false,
}: {
  page: LessonPage;
  /** ids of sections that just appeared or changed, to highlight them */
  fresh?: string[];
  editable?: boolean;
  onSection?: Edit;
  onMeta?: (patch: Partial<Pick<LessonPage, 'title' | 'summary'>>) => void;
  /** the narrow in-room panel */
  compact?: boolean;
}) {
  return (
    <article className={`lesson-page ${compact ? 'text-[13.5px]' : 'text-[15px]'} leading-relaxed text-primary`}>
      <header className="mb-4">
        <p className="note text-lg text-slate-500 leading-none">{page.subject || 'lesson page'}</p>
        <h2 className={`font-display font-bold ${compact ? 'text-xl' : 'text-3xl'} mt-1`}>
          <Txt value={page.title || 'Today’s lesson'} editable={editable} onChange={(v) => onMeta?.({ title: v })} />
        </h2>
        {(page.summary || editable) && (
          <p className="mt-2 text-slate-600"><Txt value={page.summary} placeholder="A sentence or two on the session" editable={editable} onChange={(v) => onMeta?.({ summary: v })} /></p>
        )}
      </header>
      <div className="space-y-5">
        {page.sections.map((s) => (
          <SectionView key={s.id} s={s} fresh={fresh.includes(s.id)} editable={editable} onChange={(next) => onSection?.(s.id, next)} compact={compact} />
        ))}
      </div>
      {page.next.length > 0 && (
        <div className="mt-6 rounded-xl border-[1.5px] border-dashed border-slate-300 px-4 py-3">
          <p className="note text-lg leading-none text-slate-600">next time</p>
          <ul className="mt-2 space-y-1">{page.next.map((n, i) => <li key={i} className="flex gap-2"><span aria-hidden>→</span><span>{n}</span></li>)}</ul>
        </div>
      )}
    </article>
  );
}

function SectionView({ s, fresh, editable, onChange, compact }: { s: Section; fresh: boolean; editable: boolean; onChange: (next: Section | null) => void; compact: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [glow, setGlow] = useState(fresh);
  useEffect(() => { if (fresh) { setGlow(true); const t = setTimeout(() => setGlow(false), 2400); return () => clearTimeout(t); } }, [fresh]);
  const setBlock = (i: number, b: Block | null) => {
    const blocks = s.blocks.slice();
    if (b) blocks[i] = b; else blocks.splice(i, 1);
    onChange(blocks.length ? { ...s, blocks } : null);
  };
  return (
    <section ref={ref} className={`lesson-section rounded-xl transition-colors duration-700 ${glow ? 'bg-amber-50/70' : ''} ${compact ? '' : 'break-inside-avoid'}`}>
      <div className="flex items-start gap-2">
        <h3 className={`flex-1 font-display font-bold ${compact ? 'text-base' : 'text-lg'} border-b-[1.5px] border-ink/80 pb-1 mb-2.5`}>
          <Txt value={s.heading} editable={editable} onChange={(v) => onChange({ ...s, heading: v })} />
        </h3>
        {editable && <button onClick={() => onChange(null)} className="no-print text-xs font-semibold text-slate-400 hover:text-red-600 mt-1" aria-label={`Remove section ${s.heading}`}>Remove</button>}
      </div>
      <div className="space-y-3">
        {s.blocks.map((b, i) => (
          <div key={i} className="relative group">
            <BlockView b={b} editable={editable} onChange={(nb) => setBlock(i, nb)} />
            {editable && s.blocks.length > 1 && <button onClick={() => setBlock(i, null)} className="no-print absolute -right-1 -top-1 hidden group-hover:block text-[11px] px-1.5 rounded bg-white border border-slate-200 text-slate-400 hover:text-red-600" aria-label="Remove this part">×</button>}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Inline text: plain when reading, editable in place when reviewing. */
function Txt({ value, editable, onChange, placeholder }: { value: string; editable?: boolean; onChange?: (v: string) => void; placeholder?: string }) {
  if (!editable) return <>{value}</>;
  return (
    <span
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={placeholder || 'Edit text'}
      data-placeholder={placeholder}
      className="outline-none rounded px-0.5 -mx-0.5 hover:bg-amber-50 focus:bg-amber-50 focus:ring-2 focus:ring-amber-200 empty:before:content-[attr(data-placeholder)] empty:before:text-slate-400"
      onBlur={(e) => { const v = (e.currentTarget.textContent || '').trim(); if (v !== value) onChange?.(v); }}
    >{value}</span>
  );
}

const PENCILS = ['rgb(var(--blue-pencil))', 'rgb(var(--green-pencil))', 'rgb(var(--amber-pencil))', 'rgb(176 58 46)', 'rgb(110 80 160)', 'rgb(70 110 120)'];

function BlockView({ b, editable, onChange }: { b: Block; editable: boolean; onChange: (b: Block | null) => void }) {
  const T = (value: string, set: (v: string) => void, placeholder?: string) => <Txt value={value} editable={editable} onChange={set} placeholder={placeholder} />;
  const setItem = (arr: string[], i: number, v: string) => { const a = arr.slice(); if (v) a[i] = v; else a.splice(i, 1); return a; };
  switch (b.type) {
    case 'points':
      return <ul className="space-y-1.5">{b.items.map((x, i) => <li key={i} className="flex gap-2.5"><span className="mt-[0.6em] w-1.5 h-1.5 rounded-full bg-ink flex-shrink-0" aria-hidden />{T(x, (v) => onChange({ ...b, items: setItem(b.items, i, v) }))}</li>)}</ul>;
    case 'term':
      return <p><mark className="bg-[linear-gradient(transparent_55%,#fde68a_55%)] bg-transparent font-semibold text-primary">{T(b.term, (v) => onChange({ ...b, term: v }))}</mark>: {T(b.meaning, (v) => onChange({ ...b, meaning: v }))}</p>;
    case 'steps':
      return (
        <div>
          {b.title && <p className="font-semibold mb-1.5">{T(b.title, (v) => onChange({ ...b, title: v }))}</p>}
          <ol className="space-y-2">{b.items.map((x, i) => (
            <li key={i} className="flex gap-3"><span className="w-6 h-6 rounded-full border-[1.5px] border-ink flex items-center justify-center text-xs font-bold flex-shrink-0">{i + 1}</span><span className="pt-0.5">{T(x, (v) => onChange({ ...b, items: setItem(b.items, i, v) }))}</span></li>
          ))}</ol>
        </div>
      );
    case 'flow':
      return (
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-1.5">
          {b.items.map((x, i) => (
            <div key={i} className="flex flex-col sm:flex-row items-center gap-1.5">
              <span className="rounded-lg border-[1.5px] border-ink bg-white px-3 py-1.5 text-center font-medium">{T(x, (v) => onChange({ ...b, items: setItem(b.items, i, v) }))}</span>
              {i < b.items.length - 1 && <span aria-hidden className="text-slate-500 rotate-90 sm:rotate-0">→</span>}
            </div>
          ))}
        </div>
      );
    case 'map':
      return <ConceptMap b={b} editable={editable} onChange={onChange} />;
    case 'table':
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[0.95em]">
            <thead><tr>{b.columns.map((c, i) => <th key={i} className="border-b-[1.5px] border-ink px-2 py-1.5 font-semibold text-[0.85em] uppercase tracking-wide">{T(c, (v) => onChange({ ...b, columns: b.columns.map((x, j) => (j === i ? v : x)) }))}</th>)}</tr></thead>
            <tbody>{b.rows.map((r, ri) => <tr key={ri} className="border-b border-slate-200">{r.map((c, ci) => <td key={ci} className="px-2 py-1.5 align-top">{T(c, (v) => onChange({ ...b, rows: b.rows.map((row, k) => (k === ri ? row.map((x, j) => (j === ci ? v : x)) : row)) }))}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    case 'compare':
      return (
        <div className="grid sm:grid-cols-2 gap-2.5">
          {(['left', 'right'] as const).map((side, k) => (
            <div key={side} className="rounded-xl border-[1.5px] px-3.5 py-2.5" style={{ borderColor: PENCILS[k] }}>
              <p className="font-bold" style={{ color: PENCILS[k] }}>{T(b[side].title, (v) => onChange({ ...b, [side]: { ...b[side], title: v } }))}</p>
              <ul className="mt-1 space-y-1">{b[side].items.map((x, i) => <li key={i} className="flex gap-2"><span aria-hidden>·</span>{T(x, (v) => onChange({ ...b, [side]: { ...b[side], items: setItem(b[side].items, i, v) } }))}</li>)}</ul>
            </div>
          ))}
        </div>
      );
    case 'example':
      return (
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
          <p className="note text-lg leading-none text-slate-500">worked example</p>
          <p className="mt-1.5 font-semibold">{T(b.prompt, (v) => onChange({ ...b, prompt: v }))}</p>
          {b.work.length > 0 && <ol className="mt-2 space-y-1 font-mono text-[0.9em] text-slate-700">{b.work.map((x, i) => <li key={i}>{T(x, (v) => onChange({ ...b, work: setItem(b.work, i, v) }))}</li>)}</ol>}
          {b.answer && <p className="mt-2 inline-block rounded-lg border-[1.5px] border-ink px-2.5 py-1 font-semibold">{T(b.answer, (v) => onChange({ ...b, answer: v }))}</p>}
        </div>
      );
    case 'formula':
      return (
        <div className="text-center py-1">
          <p className="font-serif text-[1.35em]">{T(b.expression, (v) => onChange({ ...b, expression: v }))}</p>
          {b.meaning && <p className="text-slate-600 text-[0.92em] mt-0.5">{T(b.meaning, (v) => onChange({ ...b, meaning: v }))}</p>}
        </div>
      );
    case 'remember':
      return <div className="rounded-md bg-[#fff6bf] px-4 py-2.5 shadow-sm -rotate-[0.4deg]"><span className="note text-lg leading-none mr-1.5">remember</span>{T(b.text, (v) => onChange({ ...b, text: v }))}</div>;
    case 'mistake':
      return <p className="border-l-[3px] pl-3" style={{ borderColor: 'rgb(176 58 46)' }}><span className="font-semibold" style={{ color: 'rgb(176 58 46)' }}>Watch out: </span>{T(b.text, (v) => onChange({ ...b, text: v }))}</p>;
    case 'check':
      return (
        <details className="rounded-xl border-[1.5px] border-dashed border-slate-300 px-4 py-2.5 group/check" open={editable}>
          <summary className="cursor-pointer list-none"><span className="note text-lg leading-none mr-1.5">check yourself</span>{T(b.question, (v) => onChange({ ...b, question: v }))}<span className="no-print ml-2 text-xs font-semibold text-slate-400 group-open/check:hidden">Show answer</span></summary>
          <p className="mt-1.5 text-slate-700">{T(b.answer, (v) => onChange({ ...b, answer: v }))}</p>
        </details>
      );
  }
}

/* A concept map: the main idea in the middle, branches around it, each in
   its own pencil colour. Where the page is narrow (a phone, or the side
   panel during a session) it becomes an indented tree. */
const MAP_MIN_WIDTH = 540;
function ConceptMap({ b, editable, onChange }: { b: Extract<Block, { type: 'map' }>; editable: boolean; onChange: (b: Block) => void }) {
  const box = useRef<HTMLElement>(null);
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const check = () => setWide(el.clientWidth >= MAP_MIN_WIDTH);
    check();
    const ro = new ResizeObserver(check); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const n = b.branches.length;
  const pos = b.branches.map((_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n + (n % 2 === 0 ? Math.PI / n : 0);
    return { x: 50 + Math.cos(a) * 34, y: 50 + Math.sin(a) * 34 };
  });
  const T = (value: string, set: (v: string) => void) => <Txt value={value} editable={editable} onChange={set} />;
  const setBranch = (i: number, patch: Partial<{ label: string; children: string[] }>) =>
    onChange({ ...b, branches: b.branches.map((br, j) => (j === i ? { ...br, ...patch } : br)) });
  const center = <span className="inline-block rounded-full border-2 border-ink bg-white px-4 py-2 font-bold text-center shadow-sm">{T(b.center, (v) => onChange({ ...b, center: v }))}</span>;
  return (
    <figure ref={box} aria-label={`Concept map: ${b.center}`}>
      {wide ? (
      <div className="relative w-full" style={{ aspectRatio: n > 4 ? '16 / 11' : '16 / 9' }}>
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {pos.map((p, i) => <line key={i} x1="50" y1="50" x2={p.x} y2={p.y} stroke={PENCILS[i % PENCILS.length]} strokeWidth="0.5" strokeDasharray="1.4 0.9" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 1.6 }} />)}
        </svg>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-w-[34%] text-center">{center}</div>
        {b.branches.map((br, i) => (
          <div key={i} className="absolute -translate-x-1/2 -translate-y-1/2 w-[30%] rounded-xl border-[1.5px] bg-white px-2.5 py-1.5 text-center shadow-sm" style={{ left: `${pos[i].x}%`, top: `${pos[i].y}%`, borderColor: PENCILS[i % PENCILS.length] }}>
            <p className="font-semibold text-[0.95em]" style={{ color: PENCILS[i % PENCILS.length] }}>{T(br.label, (v) => setBranch(i, { label: v }))}</p>
            {br.children.length > 0 && <p className="text-[0.82em] text-slate-600 leading-snug mt-0.5">{br.children.map((c, k) => <span key={k}>{k > 0 && ' · '}{T(c, (v) => setBranch(i, { children: br.children.map((x, j) => (j === k ? v : x)).filter(Boolean) }))}</span>)}</p>}
          </div>
        ))}
      </div>
      ) : (
      <div>
        <div>{center}</div>
        <ul className="mt-2 space-y-2 border-l-2 border-ink/70 ml-5 pl-3.5">
          {b.branches.map((br, i) => (
            <li key={i} className="leading-snug">
              <span className="font-semibold" style={{ color: PENCILS[i % PENCILS.length] }}>{T(br.label, (v) => setBranch(i, { label: v }))}</span>
              {br.children.length > 0 && <span className="block text-[0.92em] text-slate-600">{br.children.map((c, k) => <span key={k}>{k > 0 && ' · '}{T(c, (v) => setBranch(i, { children: br.children.map((x, j) => (j === k ? v : x)).filter(Boolean) }))}</span>)}</span>}
            </li>
          ))}
        </ul>
      </div>
      )}
    </figure>
  );
}

export function EmptyPageHint({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border-[1.5px] border-dashed border-slate-300 px-5 py-8 text-center text-sm text-slate-500">{children}</div>;
}
