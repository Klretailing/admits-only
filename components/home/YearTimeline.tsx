import Link from 'next/link';
import { useState } from 'react';
import {
  Ico, ListChecks, ChartLineUp, UsersThree, Path, PenNib, Gauge, MapTrifold, Lightbulb, CalendarCheck, ChatsCircle,
  type PhosphorIcon,
} from '../icons';
import { spotlight, tabKeys } from './fx';

/* "Built for every year": one grade at a time on a timeline, instead of
   four cards side by side. Every panel is in the HTML (inactive ones are
   `hidden`), so search engines and no-JS visitors still get all four. */

type Tool = { name: string; body: string; href: string; icon: PhosphorIcon };
const YEARS: { grade: string; label: string; title: string; body: string; tone: string; tools: Tool[] }[] = [
  {
    grade: '9th', label: 'Freshman', title: 'Find your footing', tone: 'tone-mint',
    body: 'Start good habits early. Log activities as they happen, keep an eye on your grades, and find a study group that keeps you going.',
    tools: [
      { name: 'Activity tracker', body: 'Clubs, jobs and service, logged as they happen instead of remembered in senior fall.', href: '/dashboard/profile', icon: ListChecks },
      { name: 'GPA & grades', body: 'Every class and grade, with your GPA worked out for you.', href: '/dashboard/profile', icon: ChartLineUp },
      { name: 'Study pods', body: 'A small group with chat, shared files and a focus timer.', href: '/dashboard/pods', icon: UsersThree },
    ],
  },
  {
    grade: '10th', label: 'Sophomore', title: 'Find your thing', tone: 'tone-sky',
    body: 'Try things on. Explore careers by major, go deeper in the activities you love, and practice the kind of writing colleges ask for later.',
    tools: [
      { name: 'Career roadmap', body: 'Pick a major and see the careers it leads to, and the path there.', href: '/dashboard/career-roadmap', icon: Path },
      { name: 'Essay coach', body: 'Notes on structure, rhythm and tone while you write.', href: '/dashboard/essays', icon: PenNib },
      { name: 'Activity tracker', body: 'See where you have breadth, and where you are going deep.', href: '/dashboard/profile', icon: ListChecks },
    ],
  },
  {
    grade: '11th', label: 'Junior', title: 'Get strategic', tone: 'tone-lavender',
    body: 'Turn interests into a plan. Track test scores, build a college list that fits your major, and find the story you want to tell.',
    tools: [
      { name: 'Test scores', body: 'SAT and ACT in one place, and always optional.', href: '/dashboard/profile', icon: Gauge },
      { name: 'College map', body: 'Reach, match and safety schools from your grades and your major.', href: '/dashboard/college-heatmap', icon: MapTrifold },
      { name: 'Story builder', body: 'Stuck on a topic? Find the stories only you can tell.', href: '/dashboard/story-builder', icon: Lightbulb },
    ],
  },
  {
    grade: '12th', label: 'Senior', title: 'Apply with a clear head', tone: 'tone-butter',
    body: 'Every deadline, essay and decision in one place, with honest feedback on your writing before you press submit.',
    tools: [
      { name: 'Application tracker', body: 'Deadlines and a checklist for each of 170 colleges.', href: '/dashboard/progress', icon: CalendarCheck },
      { name: 'Essay coach', body: 'Line-by-line feedback before anything goes out.', href: '/dashboard/essays', icon: PenNib },
      { name: 'Decisions channel', body: 'Share results and cheer each other on in #CollegeDecisions.', href: '/dashboard/pods', icon: ChatsCircle },
    ],
  },
];

export default function YearTimeline() {
  const [i, setI] = useState(0);
  const active = YEARS[i];

  return (
    <div>
      {/* The timeline: four stops on one line, filled up to the chosen year. */}
      <div className="relative">
        <div className="absolute left-[12.5%] right-[12.5%] top-[1.6rem] sm:top-[2.05rem] h-[3px] rounded-full bg-ink/10" aria-hidden>
          <div className={`home-track-fill h-full rounded-full ${active.tone}`} style={{ width: `${(i / (YEARS.length - 1)) * 100}%`, backgroundColor: 'rgb(var(--tone))' }} />
        </div>
        <div role="tablist" aria-label="Pick a grade" className="relative grid grid-cols-4">
          {YEARS.map((y, n) => {
            const on = n === i;
            const passed = n <= i;
            return (
              <button key={y.grade} type="button" role="tab" id={`year-tab-${n}`} aria-selected={on} aria-controls={`year-panel-${n}`}
                tabIndex={on ? 0 : -1} onClick={() => setI(n)} onKeyDown={(e) => tabKeys(e, n, YEARS.length, setI)}
                className={`group flex flex-col items-center gap-2 pb-3 rounded-2xl outline-offset-4 ${y.tone}`}>
                <span className={`home-stop mt-4 sm:mt-5 w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 ${on ? 'scale-125 border-ink' : passed ? 'border-ink/70' : 'border-ink/20 bg-card group-hover:border-ink/50'}`}
                  style={passed ? { backgroundColor: 'rgb(var(--tone))' } : undefined} aria-hidden />
                <span className={`font-display text-2xl sm:text-4xl font-bold leading-none transition-colors ${on ? 'text-ink' : 'text-slate-400 group-hover:text-slate-600'}`}>{y.grade}</span>
                <span className={`hidden sm:block text-[13px] font-medium ${on ? 'text-slate-700' : 'text-slate-400'}`}>{y.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {YEARS.map((y, n) => (
        <div key={y.grade} role="tabpanel" id={`year-panel-${n}`} aria-labelledby={`year-tab-${n}`} hidden={n !== i}
          className={`${n === i ? 'home-in grid' : 'hidden'} mt-6 rounded-[28px] home-tint ${y.tone} p-6 sm:p-9 gap-8 lg:grid-cols-[1fr_1.15fr] items-start`}>
          <div className="lg:pt-2">
            <span className="note text-[22px] text-slate-700">{y.grade} grade</span>
            <h3 className="mt-2 text-3xl sm:text-4xl font-semibold leading-tight">{y.title}</h3>
            <p className="mt-3 text-[17px] text-slate-700 leading-relaxed max-w-md">{y.body}</p>
            <Link href="/auth/register" className="mt-6 inline-flex items-center gap-1.5 font-semibold underline underline-offset-4 decoration-[1.5px]">
              Start in {y.grade} grade <span className="home-arrow" aria-hidden>&rarr;</span>
            </Link>
          </div>
          <ul className="grid gap-3">
            {y.tools.map((t) => (
              <li key={t.name}>
                <Link href={t.href} onPointerMove={spotlight}
                  className={`home-spot ${y.tone} flex items-start gap-4 rounded-2xl border border-ink/[0.08] bg-card p-4 sm:p-5`}>
                  <span className={`home-tile ${y.tone} w-11 h-11 rounded-xl`}><Ico icon={t.icon} size={22} /></span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{t.name}</span>
                    <span className="block mt-0.5 text-[14.5px] text-slate-600 leading-snug">{t.body}</span>
                  </span>
                  <span className="home-arrow ml-auto self-center text-slate-400" aria-hidden>&rarr;</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
