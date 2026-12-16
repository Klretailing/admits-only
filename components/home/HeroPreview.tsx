import { useState } from 'react';
import { Ico, CalendarCheck, ChartLineUp, PenNib } from '../icons';
import { prefersReducedMotion } from './fx';

/* The hero's "notebook": a small, working slice of the student dashboard.
   Every piece is a real feature (activity log, essays, study pods, essay
   samples, the application tracker, GPA, the essay coach); the names and
   numbers are an example student's. The checklist really ticks off. */

type Item = { id: string; label: string; tag: string; tone: string };
const WEEK: Item[] = [
  { id: 'robotics', label: 'Log robotics hours', tag: 'Activities', tone: 'tone-mint' },
  { id: 'essay', label: 'Draft UCLA insight question #2', tag: 'Essays', tone: 'tone-butter' },
  { id: 'pod', label: 'Chem study pod, Thu 7pm', tag: 'Pods', tone: 'tone-lavender' },
  { id: 'samples', label: 'Read 2 sample essays', tag: 'Samples', tone: 'tone-sky' },
];

const BURST = ['--hl-butter', '--hl-mint', '--hl-sky', '--hl-lavender', '--hl-peach', '--hl-blush'];

function Ring({ done, total }: { done: number; total: number }) {
  const r = 15, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 36 36" className="home-ring w-9 h-9 -rotate-90" aria-hidden>
      <circle cx="18" cy="18" r={r} fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth={3.5} />
      <circle cx="18" cy="18" r={r} fill="none" stroke="rgb(var(--green-pencil))" strokeWidth={3.5} strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - done / total)} />
    </svg>
  );
}

export default function HeroPreview() {
  const [done, setDone] = useState<Record<string, boolean>>({ robotics: true });
  const [burst, setBurst] = useState(0);
  const count = WEEK.filter((w) => done[w.id]).length;
  const all = count === WEEK.length;

  function toggle(id: string) {
    const next = { ...done, [id]: !done[id] };
    setDone(next);
    if (WEEK.every((w) => next[w.id]) && !prefersReducedMotion()) setBurst((b) => b + 1);
  }

  return (
    <div className="relative mx-auto w-full max-w-[34rem] lg:max-w-none pt-8 pb-2 lg:pl-4">
      {/* A margin note pointing at the list. */}
      <span className="note hidden lg:block absolute -top-2 left-2 text-[24px] text-slate-600 leading-none" aria-hidden>
        go on, tick one off
      </span>
      <svg className="hidden lg:block absolute top-1 left-[10.75rem] w-9 h-12 text-slate-500" viewBox="0 0 36 48" fill="none"
        stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 6C22 6 30 20 24 42" /><path d="M17 36l7 7 5-9" />
      </svg>

      {/* Floating chip: a study pod about to start. */}
      <div className="home-float late hidden sm:flex absolute -top-1 -right-2 lg:-right-5 z-20 items-center gap-2.5 rounded-full border border-ink/10 bg-card pl-1.5 pr-4 py-1.5 shadow-sm"
        style={{ ['--r' as string]: '2deg' }} aria-hidden>
        <span className="flex -space-x-2">
          {[['J', 'tone-mint'], ['A', 'tone-sky'], ['R', 'tone-peach']].map(([n, t]) => (
            <span key={n} className={`home-tile ${t} w-7 h-7 rounded-full text-[11px] font-bold ring-2 ring-[rgb(var(--card))]`}>{n}</span>
          ))}
        </span>
        <span className="text-[13px] font-semibold">Chem pod starts in 10 min</span>
      </div>

      <section aria-label="Example notebook" className="home-window relative z-10 rounded-[22px] border border-ink/10 bg-card overflow-hidden">
        {/* Title bar */}
        <div className="flex items-center gap-3 px-5 py-3.5 border-b border-ink/[0.07]">
          <span className="home-tile tone-lavender w-8 h-8 rounded-full text-sm font-bold" aria-hidden>M</span>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold leading-tight">Maya&apos;s notebook</p>
            <p className="text-[12px] text-slate-500 leading-tight">11th grade · this week</p>
          </div>
          <div className="ml-auto flex items-center gap-2 relative">
            <span className="text-[12px] font-medium text-slate-600 tabular-nums" aria-live="polite">
              {all ? 'Week done!' : `${count} of ${WEEK.length} done`}
            </span>
            <Ring done={count} total={WEEK.length} />
            {burst > 0 && (
              <span key={burst} className="home-burst" aria-hidden>
                {Array.from({ length: 16 }, (_, i) => {
                  const a = (i / 16) * Math.PI * 2;
                  const d = 34 + (i % 3) * 14;
                  return (
                    <i key={i} style={{
                      ['--c' as string]: `var(${BURST[i % BURST.length]})`,
                      ['--dx' as string]: `${Math.cos(a) * d}px`, ['--dy' as string]: `${Math.sin(a) * d}px`,
                      ['--rot' as string]: `${(i % 2 ? 1 : -1) * (90 + i * 20)}deg`,
                    }} />
                  );
                })}
              </span>
            )}
          </div>
        </div>

        <div className="grid sm:grid-cols-[1.35fr_1fr]">
          {/* This week */}
          <div className="p-5 sm:border-r border-ink/[0.07]">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">This week</p>
            <ul className="mt-2 space-y-1">
              {WEEK.map((w) => {
                const isDone = !!done[w.id];
                return (
                  <li key={w.id}>
                    <button type="button" onClick={() => toggle(w.id)} aria-pressed={isDone}
                      className={`group w-full flex items-start gap-3 rounded-xl px-2 py-2 -mx-2 text-left hover:bg-ink/[0.035] transition-colors ${isDone ? 'is-done' : ''}`}>
                      <span className={`home-check mt-0.5 w-[18px] h-[18px] rounded-[5px] border-[1.5px] flex items-center justify-center flex-shrink-0 ${isDone ? 'bg-ink border-ink' : 'border-ink/30 group-hover:border-ink/60'}`} aria-hidden>
                        {isDone && (
                          <svg className="w-3 h-3 text-paper" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12.5l4.5 4.5L19 7.5" />
                          </svg>
                        )}
                      </span>
                      <span className="min-w-0 flex-1 text-[14.5px] leading-snug">
                        <span className="home-strike">{w.label}</span>
                        <span className="block mt-1"><span className={`hl-tag ${w.tone}`}>{w.tag}</span></span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Side widgets */}
          <div className="p-5 grid gap-3 content-start border-t sm:border-t-0 border-ink/[0.07]">
            <div className="rounded-2xl home-tint tone-peach p-3.5">
              <div className="flex items-center gap-2 text-[12px] font-medium text-slate-700">
                <span className="home-tile-plain w-6 h-6 rounded-lg"><Ico icon={CalendarCheck} tone="peach" size={14} /></span>
                Next deadline
              </div>
              <p className="mt-2 font-semibold text-[15px] leading-tight">UC application</p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-[13px] text-slate-600">Nov 30</span>
                <span className="tint-amber rounded-full border px-2 py-0.5 text-[11px] font-semibold">12 days</span>
              </div>
            </div>
            <div className="rounded-2xl home-tint tone-mint p-3.5">
              <div className="flex items-center gap-2 text-[12px] font-medium text-slate-700">
                <span className="home-tile-plain w-6 h-6 rounded-lg"><Ico icon={ChartLineUp} tone="mint" size={14} /></span>
                GPA
              </div>
              <div className="mt-1 flex items-end justify-between gap-2">
                <span className="font-display text-[28px] font-bold leading-none">3.91</span>
                <svg viewBox="0 0 120 40" className="w-24 h-8" fill="none" stroke="rgb(var(--green-pencil))" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path className="home-draw" pathLength={1} d="M3 33 C 20 30, 26 26, 40 27 S 62 18, 76 16 S 100 9, 117 6" />
                </svg>
              </div>
              <p className="mt-1 text-[12px] text-green-pencil font-medium">up from 3.82 in fall</p>
            </div>
            <div className="rounded-2xl home-tint tone-butter p-3.5">
              <div className="flex items-center gap-2 text-[12px] font-medium text-slate-700">
                <span className="home-tile-plain w-6 h-6 rounded-lg"><Ico icon={PenNib} tone="butter" size={14} /></span>
                Essay coach
              </div>
              <p className="mt-2 text-[13px] leading-snug text-slate-700">
                <span className="line-through decoration-[1.5px] text-slate-500">elucidate</span> &rarr; <b className="text-ink">explain</b>.
                Plain words read as more confident.
              </p>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
