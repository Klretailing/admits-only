import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import type { CraftReport, CraftMetric } from '../../lib/essayCraft';
import { Ico, TextAlignLeft } from '../icons';
import { useOnceInView, useTween } from './fx';

/* The essay checker, live on the homepage. The scores below are computed by
   the same engine the checker uses (lib/essayCraft.ts), in the visitor's
   browser, on this sample paragraph. Fixing a flagged word re-runs it, so
   the numbers that move are the checker's own, not animation. The engine
   loads only when this section gets close to the screen. */

type Swap = { id: string; from: string; to: string };
const PARTS: (string | Swap)[] = [
  'Every Saturday my grandmother wakes at four and pushes her cart three miles to the market. I ',
  { id: 'commenced', from: 'commenced', to: 'began' },
  ' helping her when I was seven. At first I only held the bags. Now I count the change, haggle over tomatoes, and ',
  { id: 'utilize', from: 'utilize', to: 'use' },
  ' the long walk home to practice my Spanish. She never says much. But last spring, when I stalled on a word, she stopped, set down the cart, and waited. That was when I understood that patience is ',
  { id: 'myriad', from: 'a myriad of', to: 'many' },
  ' small decisions.',
];
const SWAPS = PARTS.filter((p): p is Swap => typeof p !== 'string');

function Dial({ m, ready }: { m?: CraftMetric; ready: boolean }) {
  const value = useTween(ready && m ? m.value : 0);
  const color = !m ? 'rgb(var(--ink) / 0.2)' : m.status === 'good' ? 'rgb(var(--green-pencil))' : m.status === 'warn' ? 'rgb(var(--amber-pencil))' : 'rgb(var(--red-pencil))';
  return (
    <div className="rounded-xl border border-ink/[0.08] bg-card px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] text-slate-600">{m?.label ?? '…'}</span>
        <span className="font-display text-xl font-bold tabular-nums">{ready && m ? value : '–'}</span>
      </div>
      <div className="home-bar mt-2 h-1.5 rounded-full bg-ink/[0.08] overflow-hidden" aria-hidden>
        <i style={{ width: `${ready && m ? m.value : 0}%`, backgroundColor: color }} />
      </div>
      <p className="mt-1.5 text-[11.5px] text-slate-500 leading-tight min-h-[1.2em]">{ready && m ? m.hint : ''}</p>
    </div>
  );
}

export default function EssayDemo() {
  const [fixed, setFixed] = useState<Record<string, boolean>>({});
  const [last, setLast] = useState<string | null>(null);
  const engine = useRef<null | ((t: string) => CraftReport)>(null);
  const [loaded, setLoaded] = useState(false);
  const ref = useOnceInView<HTMLDivElement>(() => {
    import('../../lib/essayCraft').then((m) => { engine.current = m.analyzeCraft; setLoaded(true); }).catch(() => {});
  }, '600px');

  const text = PARTS.map((p) => (typeof p === 'string' ? p : fixed[p.id] ? p.to : p.from)).join('');
  const report = useMemo(() => (loaded && engine.current ? engine.current(text) : null), [loaded, text]);
  const metric = (k: CraftMetric['key']) => report?.metrics.find((m) => m.key === k);
  const flagFor = (s: Swap) => report?.vocab?.flags.find((f) => s.from.toLowerCase().includes(f.word.toLowerCase()));
  const count = SWAPS.filter((s) => fixed[s.id]).length;

  function fix(s: Swap) {
    setFixed((f) => ({ ...f, [s.id]: true }));
    setLast(s.id);
  }

  return (
    <div ref={ref} className="home-window rounded-[24px] border border-ink/10 bg-card overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-3.5 border-b border-ink/[0.07]">
        <span className="home-tile tone-butter w-8 h-8 rounded-lg"><Ico icon={TextAlignLeft} size={17} /></span>
        <div className="min-w-0">
          <p className="text-[14px] font-semibold leading-tight">Essay checker</p>
          <p className="text-[12px] text-slate-500 leading-tight">Sample paragraph · scored in your browser</p>
        </div>
        {count > 0 && (
          <button type="button" onClick={() => { setFixed({}); setLast(null); }}
            className="ml-auto text-[13px] font-medium text-slate-600 hover:text-ink underline underline-offset-4 decoration-[1.5px]">
            Start over
          </button>
        )}
      </div>

      <div className="p-5 sm:p-6">
        <p className="student-page text-[15.5px] sm:text-[16.5px] leading-[1.75] text-slate-800">
          {PARTS.map((p, n) => {
            if (typeof p === 'string') return <span key={n}>{p}</span>;
            if (fixed[p.id]) return <span key={n} className={last === p.id ? 'home-fixed' : ''}>{p.to}</span>;
            const f = flagFor(p);
            return (
              <button key={n} type="button" onClick={() => fix(p)} className="home-flag font-[inherit] text-[inherit]"
                aria-label={`“${p.from}”: swap for “${p.to}”`} title={f?.simpler ? `Try “${f.simpler}”` : `Try “${p.to}”`}>
                {p.from}
              </button>
            );
          })}
        </p>

        <div className="mt-4 flex items-center gap-2 text-[13px] min-h-[1.5rem]" aria-live="polite">
          {count === SWAPS.length ? (
            <span className="tint-green rounded-full border px-2.5 py-0.5 font-semibold whitespace-nowrap">Every word lands</span>
          ) : (
            <>
              <span className="tint-amber rounded-full border px-2.5 py-0.5 font-semibold whitespace-nowrap">
                {SWAPS.length - count} word{SWAPS.length - count === 1 ? '' : 's'} to check
              </span>
              <span className="text-slate-500">Tap a wavy word<span className="hidden sm:inline"> to swap in the plain one</span>.</span>
            </>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {(['readability', 'rhythm', 'tone', 'narrative'] as const).map((k) => (
            <Dial key={k} m={metric(k)} ready={!!report?.ready} />
          ))}
        </div>

        <div className="mt-5 pt-4 border-t border-dashed border-ink/15 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-slate-500">The full checker takes a whole draft and any of the 7 Common App prompts.</p>
          <Link href="/essay-checker" className="text-[14px] font-semibold inline-flex items-center gap-1.5">
            Try yours <span className="home-arrow" aria-hidden>&rarr;</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
