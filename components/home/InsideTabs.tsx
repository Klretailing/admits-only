import Link from 'next/link';
import { useState } from 'react';
import {
  Ico, PenNib, CalendarCheck, Compass, UsersThree, TextAlignLeft, BookOpenText, Lightbulb, IdentificationCard,
  EnvelopeSimple, Path, MapTrifold, ChatsCircle, Users, VideoCamera, type PhosphorIcon,
} from '../icons';
import { spotlight, tabKeys } from './fx';

/* "What's inside": the four kinds of help as tabs, one open at a time.
   All four panels are in the HTML (inactive ones `hidden`) for search
   engines and visitors without JavaScript. */

type Tool = { name: string; body: string; href: string; icon: PhosphorIcon; tag?: string };
const SECTIONS: { verb: string; line: string; icon: PhosphorIcon; tone: string; tools: Tool[] }[] = [
  {
    verb: 'Write', line: 'Feedback that makes the next draft easier.', icon: PenNib, tone: 'tone-butter',
    tools: [
      { name: 'Essay coach', body: 'Live notes on structure, rhythm, tone and word choice while you write.', href: '/dashboard/essays', icon: PenNib },
      { name: 'Essay checker', body: 'Paste a draft, get feedback in seconds. No account needed.', href: '/essay-checker', icon: TextAlignLeft, tag: 'free' },
      { name: 'Essay samples', body: 'Real essays, organized by the school and prompt they answered.', href: '/dashboard/essay-library', icon: BookOpenText },
      { name: 'Story builder', body: 'Stuck on a topic? Find the stories only you can tell.', href: '/dashboard/story-builder', icon: Lightbulb },
    ],
  },
  {
    verb: 'Plan', line: 'Know what is due, and what comes next.', icon: CalendarCheck, tone: 'tone-sky',
    tools: [
      { name: 'Profile & activities', body: 'GPA, test scores (optional) and every activity, with a read on breadth and depth.', href: '/dashboard/profile', icon: IdentificationCard },
      { name: 'Application tracker', body: 'Deadlines for 170 colleges, with a checklist for each school.', href: '/dashboard/progress', icon: CalendarCheck },
      { name: 'Reminders', body: 'A short email before a deadline. Never twice, never nagging.', href: '/dashboard/settings', icon: EnvelopeSimple },
    ],
  },
  {
    verb: 'Explore', line: 'See what is out there before you have to choose.', icon: Compass, tone: 'tone-mint',
    tools: [
      { name: 'Career roadmap', body: 'Pick a major, see the careers it leads to and the path to get there.', href: '/dashboard/career-roadmap', icon: Path },
      { name: 'College map', body: 'Reach, match and safety schools from your grades and your major, across 55 fields.', href: '/dashboard/college-heatmap', icon: MapTrifold },
    ],
  },
  {
    verb: 'Together', line: 'Nobody should do high school alone.', icon: UsersThree, tone: 'tone-lavender',
    tools: [
      { name: 'Study pods', body: 'Small groups with chat, shared files and a focus timer.', href: '/dashboard/pods', icon: UsersThree },
      { name: 'Community channels', body: '#CollegeEssays and #CollegeDecisions, open to every student.', href: '/dashboard/pods', icon: ChatsCircle },
      { name: 'Tutor sessions', body: 'Meet your tutor by video right in the notebook. No separate meeting app.', href: '/dashboard/sessions', icon: VideoCamera },
      { name: 'Parents & tutors', body: 'Share progress with the people helping you, without screenshots.', href: '/dashboard/settings#share', icon: Users },
    ],
  },
];

export default function InsideTabs() {
  const [i, setI] = useState(0);

  return (
    <div className="grid gap-5 lg:gap-8 lg:grid-cols-[17rem_1fr] items-start">
      <div role="tablist" aria-label="Kinds of help" aria-orientation="vertical"
        className="home-tabs grid grid-cols-4 gap-1.5 lg:grid-cols-1 lg:gap-2">
        {SECTIONS.map((s, n) => {
          const on = n === i;
          return (
            <button key={s.verb} type="button" role="tab" id={`inside-tab-${n}`} aria-selected={on} aria-controls={`inside-panel-${n}`}
              tabIndex={on ? 0 : -1} onClick={() => setI(n)} onKeyDown={(e) => tabKeys(e, n, SECTIONS.length, setI)}
              className={`${s.tone} group flex flex-col lg:flex-row items-center lg:items-start gap-1.5 lg:gap-3 rounded-2xl px-2 py-3 lg:p-4 text-center lg:text-left border transition-colors ${
                on ? 'bg-card border-ink/10 shadow-[0_10px_24px_-16px_rgb(28_27_25/0.4)]' : 'border-transparent hover:bg-ink/[0.03]'}`}>
              <span className={`home-tile ${s.tone} w-10 h-10 rounded-xl transition-transform ${on ? '' : 'opacity-70 group-hover:opacity-100'}`}>
                <Ico icon={s.icon} size={21} />
              </span>
              <span className="min-w-0">
                <span className={`block font-display text-[15px] lg:text-xl font-semibold leading-tight ${on ? '' : 'text-slate-600'}`}>{s.verb}</span>
                <span className="hidden lg:block mt-1 text-[13.5px] text-slate-500 leading-snug">{s.line}</span>
              </span>
            </button>
          );
        })}
      </div>

      {SECTIONS.map((s, n) => (
        <div key={s.verb} role="tabpanel" id={`inside-panel-${n}`} aria-labelledby={`inside-tab-${n}`} hidden={n !== i}
          className={`${n === i ? 'home-in' : ''} rounded-[28px] home-tint ${s.tone} p-5 sm:p-8`}>
          <div className="flex items-baseline justify-between gap-4 flex-wrap">
            <h3 className="text-2xl sm:text-3xl font-semibold">{s.verb}</h3>
            <p className="lg:hidden text-[14px] text-slate-600">{s.line}</p>
          </div>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {s.tools.map((t) => (
              <li key={t.name}>
                <Link href={t.href} onPointerMove={spotlight}
                  className={`home-spot ${s.tone} h-full flex flex-col rounded-2xl border border-ink/[0.08] bg-card p-5`}>
                  <span className="flex items-center gap-3">
                    <span className={`home-tile ${s.tone} w-10 h-10 rounded-xl`}><Ico icon={t.icon} size={20} /></span>
                    <span className="font-semibold">{t.name}</span>
                    {t.tag && <span className="note text-[19px] text-slate-700">{t.tag}!</span>}
                  </span>
                  <span className="mt-3 text-[14.5px] text-slate-600 leading-snug flex-1">{t.body}</span>
                  <span className="mt-4 text-[13px] font-semibold inline-flex items-center gap-1 text-slate-700">
                    Open <span className="home-arrow" aria-hidden>&rarr;</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
