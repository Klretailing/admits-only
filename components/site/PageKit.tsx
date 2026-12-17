import type { ReactNode } from 'react';
import { CountUp, Reveal } from '../home/fx';
import type { Tone } from '../icons';

/* The homepage's look, in parts, for the other public pages (About,
   Consulting, Programs, FAQ, Contact). It reuses styles/home.css: the
   drifting highlighter wash behind the hero, the light closing panel, the
   pastel tones. Nothing here is hidden waiting for JavaScript. */

/** The soft colour wash behind a hero (four drifting highlighter clouds). */
export function Wash() {
  return (
    <div className="home-wash" aria-hidden>
      <span className="w1" /><span className="w2" /><span className="w3" /><span className="w4" />
    </div>
  );
}

/** A page's opening: small pill, big headline, a line under it, actions.
    Put `<Swipe>` around the one word that should get the highlighter.
    `aside` sits to the right on large screens. */
export function PageHero({ pill, title, lead, children, aside }: {
  pill: string; title: ReactNode; lead?: ReactNode; children?: ReactNode; aside?: ReactNode;
}) {
  return (
    <section className="home-hero overflow-hidden">
      <Wash />
      <div className={`max-w-6xl mx-auto px-6 pt-12 pb-12 lg:pt-20 lg:pb-16 ${aside ? 'grid gap-10 lg:gap-14 lg:grid-cols-[1.1fr_0.9fr] items-center' : ''}`}>
        <div className="min-w-0 max-w-3xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-card/80 px-3 py-1 text-[13px] font-medium text-slate-700">
            <span className="w-2 h-2 rounded-full bg-[#ffd43b] ring-[3px] ring-[#ffd43b]/30" aria-hidden />
            {pill}
          </p>
          <h1 className="mt-5 text-[2.35rem] sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.06] text-primary">{title}</h1>
          {lead && <p className="mt-5 text-lg text-slate-600 leading-relaxed max-w-2xl">{lead}</p>}
          {children}
        </div>
        {aside && <div className="min-w-0">{aside}</div>}
      </div>
    </section>
  );
}

/** The highlighter pulled across a word (animates once, on load). */
export function Swipe({ children }: { children: ReactNode }) {
  return <span className="home-swipe">{children}</span>;
}

/** A section's heading: an optional pencil note above, the title, a line. */
export function SectionHead({ note, title, text, center = false, className = '' }: {
  note?: string; title: ReactNode; text?: ReactNode; center?: boolean; className?: string;
}) {
  return (
    <div className={`${center ? 'text-center mx-auto' : ''} max-w-2xl ${className}`}>
      {note && <span className="note text-[22px] text-slate-600">{note}</span>}
      <h2 className={`${note ? 'mt-2' : ''} text-3xl sm:text-4xl lg:text-[2.6rem] font-semibold leading-tight`}>{title}</h2>
      {text && <p className="mt-3 text-lg text-slate-600 leading-relaxed">{text}</p>}
    </div>
  );
}

/** A small pastel label (replaces the old outlined grey badges). */
export function ToneChip({ tone, children, className = '' }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={`home-tint tone-${tone} inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold text-primary ${className}`}>
      {children}
    </span>
  );
}

export function Tick({ className = '' }: { className?: string }) {
  return (
    <svg className={`w-4 h-4 text-green-pencil flex-none ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/** A list with green pencil ticks. */
export function TickList({ items, className = '' }: { items: ReactNode[]; className?: string }) {
  return (
    <ul className={`space-y-3 ${className}`}>
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 items-start text-[15px] text-slate-700 leading-relaxed">
          <span className="mt-1"><Tick /></span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** A row of figures that count up when they scroll into view. */
export function StatGrid({ stats, cols = 4, className = '' }: {
  stats: { n: number; pre?: string; suf?: string; label: string }[]; cols?: 2 | 4; className?: string;
}) {
  return (
    <dl className={`grid grid-cols-2 ${cols === 4 ? 'lg:grid-cols-4' : ''} gap-px rounded-3xl overflow-hidden border border-ink/[0.08] bg-ink/[0.08] ${className}`}>
      {stats.map((s) => (
        <div key={s.label} className="bg-card px-5 py-5 sm:py-6 text-center">
          <dt className="font-display text-3xl sm:text-4xl font-bold leading-none">{s.pre}<CountUp value={s.n} />{s.suf}</dt>
          <dd className="mt-2 text-[13.5px] text-slate-600 leading-snug">{s.label}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The light closing panel every page ends on (instead of a dark band). */
export function PageFinale({ title, text, children }: { title: ReactNode; text?: ReactNode; children?: ReactNode }) {
  return (
    <section className="max-w-6xl mx-auto px-6 pt-6 pb-20 lg:pb-28">
      <Reveal className="home-finale rounded-[32px] border border-ink/[0.08] px-6 py-14 sm:px-12 sm:py-16 text-center">
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold leading-tight max-w-3xl mx-auto">{title}</h2>
        {text && <p className="mt-4 text-lg text-slate-700 max-w-xl mx-auto leading-relaxed">{text}</p>}
        {children && <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>}
      </Reveal>
    </section>
  );
}

/** Text for an arrow that leans in when its link is hovered. */
export function Arrow({ dir = 'right' }: { dir?: 'right' | 'down' }) {
  return <span className="home-arrow" aria-hidden>{dir === 'down' ? '↓' : '→'}</span>;
}
