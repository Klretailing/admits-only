import { useEffect, useMemo, useState } from 'react';
import { tabKeys } from '../home/fx';
import { PLANNER } from '../../lib/planner';

const KEY = 'ao-planner';

/** The grade-by-grade checklist. Every grade is in the page's HTML (the ones
    you aren't looking at are `hidden`), and ticks stay in this browser. */
export default function PlannerBoard() {
  const [i, setI] = useState(0);
  const [done, setDone] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (Array.isArray(saved)) setDone(saved.filter((x) => typeof x === 'string'));
    } catch { /* private window or old data: start fresh */ }
  }, []);

  const toggle = (id: string) => setDone((cur) => {
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* still works for this visit */ }
    return next;
  });

  const counts = useMemo(() => PLANNER.map((y) => {
    const ids = y.seasons.flatMap((s) => s.tasks.map(([id]) => id));
    return { done: ids.filter((id) => done.includes(id)).length, all: ids.length };
  }), [done]);

  return (
    <div>
      <div role="tablist" aria-label="Pick a grade" className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-4 sm:gap-3">
        {PLANNER.map((y, n) => (
          <button key={y.grade} type="button" role="tab" id={`plan-tab-${n}`} aria-selected={n === i} aria-controls={`plan-panel-${n}`} tabIndex={n === i ? 0 : -1}
            onClick={() => setI(n)} onKeyDown={(e) => tabKeys(e, n, PLANNER.length, setI)}
            className={`tone-${y.tone} rounded-[20px] border px-1 py-3 sm:px-2 text-center transition-colors sm:py-4 ${n === i ? 'home-tint border-ink/25' : 'border-ink/[0.08] bg-card hover:border-ink/25'}`}>
            <span className="block font-display text-2xl font-bold leading-none text-primary sm:text-3xl">{y.grade}th</span>
            <span className="mt-1.5 block text-[11px] tracking-tight text-slate-600 min-[400px]:text-[12.5px] sm:text-[14px]">{y.label}</span>
          </button>
        ))}
      </div>

      {PLANNER.map((y, n) => (
        <div key={y.grade} role="tabpanel" id={`plan-panel-${n}`} aria-labelledby={`plan-tab-${n}`} hidden={n !== i} className="mt-6">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="max-w-xl">
              <h3 className="text-2xl font-semibold sm:text-[1.75rem]">{y.label} year</h3>
              <p className="mt-1 text-[16.5px] text-slate-600">{y.goal}</p>
            </div>
            <p className="text-[14.5px] font-medium text-slate-700" aria-live="polite">{counts[n].done} of {counts[n].all} done</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/[0.08]" aria-hidden>
            <div className={`tone-${y.tone} h-full rounded-full transition-[width] duration-300`} style={{ width: `${(counts[n].done / counts[n].all) * 100}%`, backgroundColor: 'rgb(var(--tone))' }} />
          </div>
          <div className={`mt-6 grid grid-cols-1 gap-4 ${y.seasons.length === 3 ? 'lg:grid-cols-3' : 'md:grid-cols-2'}`}>
            {y.seasons.map((s) => (
              <fieldset key={s.name} className="min-w-0 rounded-[24px] border border-ink/[0.08] bg-card p-5 sm:p-6">
                <legend className="float-left mb-3 w-full font-display text-lg font-semibold text-primary">{s.name}</legend>
                <ul className="clear-both space-y-1">
                  {s.tasks.map(([id, text]) => {
                    const on = done.includes(id);
                    return (
                      <li key={id}>
                        <label className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-ink/[0.04]">
                          <input type="checkbox" checked={on} onChange={() => toggle(id)} className="mt-1 h-[18px] w-[18px] flex-none accent-[#1f8a4c]" />
                          <span className={`text-[15.5px] leading-relaxed ${on ? 'text-slate-500 line-through' : 'text-slate-700'}`}>{text}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            ))}
          </div>
        </div>
      ))}
      <p className="mt-5 text-[14px] text-slate-600">Your ticks are saved in this browser only. We don’t see them.</p>
    </div>
  );
}
