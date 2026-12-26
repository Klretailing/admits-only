import Head from 'next/head';
import Link from 'next/link';
import { Ico, Users, GraduationCap } from '../components/icons';
import HeroPreview from '../components/home/HeroPreview';
import YearTimeline from '../components/home/YearTimeline';
import InsideTabs from '../components/home/InsideTabs';
import EssayDemo from '../components/home/EssayDemo';
import { Reveal, CountUp } from '../components/home/fx';

/* ══════════════════════════════════════════════════════════════════════
   HOME — "the notebook for all four years of high school"

   Positioning: AdmitsOnly is not a college-admissions tool that happens to
   have extras; it is where a student keeps high school organized, and
   college is the senior-year chapter. The page follows a student's years
   (the timeline) and groups the tools by four plain verbs (Write, Plan,
   Explore, Together).

   Look: the app is graphite; the front page brings out the highlighters
   (styles/home.css). Interactive pieces are real features: the hero's
   checklist ticks off, and the essay demo runs the essay checker's own
   engine in the browser.

   Claims are product facts that can be checked in the code (170 colleges
   in lib/colleges.ts, 55 majors in lib/majors.ts, 7 Common App prompts on
   the essay checker). Unverifiable outcome claims are left out on purpose.
   ══════════════════════════════════════════════════════════════════════ */

const SITE = 'https://www.admitsonly.com';

const FACTS: { n: number; pre?: string; label: string }[] = [
  { n: 170, label: 'colleges on the College Map' },
  { n: 55, label: 'majors to match colleges on' },
  { n: 4, label: 'years of tools, one login' },
  { n: 0, pre: '$', label: 'to start, no card needed' },
];

function Tick() {
  return (
    <svg className="w-4 h-4 text-green-pencil flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export default function Home() {
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'AdmitsOnly',
      url: SITE,
      description: 'The all-in-one notebook for high school students, grades 9 to 12.',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'AdmitsOnly',
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web',
      url: SITE,
      description: 'Plan classes and activities, track your GPA, get instant essay feedback, find study partners and build a college list, in one notebook for all four years of high school.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      audience: { '@type': 'EducationalAudience', educationalRole: 'student' },
    },
  ];

  return (
    <>
      <Head>
        <title>AdmitsOnly | Free College Planner &amp; High School Notebook</title>
        <meta
          name="description"
          content="A free college planner and notebook for grades 9 to 12: activities, GPA, essay feedback and your college list in one place. College consulting when you want it."
        />
        <meta property="og:title" key="og:title" content="AdmitsOnly | All four years of high school, in one notebook" />
        <meta name="twitter:title" key="twitter:title" content="AdmitsOnly | All four years of high school, in one notebook" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </Head>

      {/* ─── HERO ─── */}
      <section className="home-hero overflow-hidden">
        <div className="home-wash" aria-hidden><span className="w1" /><span className="w2" /><span className="w3" /><span className="w4" /></div>
        <div className="max-w-6xl mx-auto px-6 pt-12 pb-10 lg:pt-20 lg:pb-14 grid gap-10 lg:gap-14 lg:grid-cols-[1.02fr_1fr] items-center">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-card/80 px-3 py-1 text-[13px] font-medium text-slate-700">
              <span className="w-2 h-2 rounded-full bg-[#ffd43b] ring-[3px] ring-[#ffd43b]/30" aria-hidden />
              For grades 9 through 12
            </p>
            <h1 className="mt-5 text-[2.45rem] sm:text-6xl lg:text-[3.8rem] font-semibold leading-[1.04] text-primary">
              All four years of high school, <span className="sm:whitespace-nowrap">in <span className="home-swipe">one notebook</span>.</span>
            </h1>
            <p className="mt-6 text-lg text-slate-600 leading-relaxed max-w-xl">
              Track your classes and activities, get honest feedback on your writing, study with friends, and map out what
              comes after graduation. Free to start, in any grade.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/auth/register" className="btn-primary text-base !px-6 !py-3 inline-flex items-center gap-2">
                Start your notebook <span className="home-arrow" aria-hidden>&rarr;</span>
              </Link>
              <Link href="/essay-checker" className="btn-secondary text-base !px-6 !py-3">Check an essay, no sign-up</Link>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-slate-600">
              <li className="flex items-center gap-1.5"><Tick />Free to start, no card</li>
              <li className="flex items-center gap-1.5"><Tick />Any grade, 9 to 12</li>
              <li className="flex items-center gap-1.5"><Tick />Parents and tutors welcome</li>
            </ul>
          </div>
          <HeroPreview />
        </div>

        {/* Checkable product facts, not outcome claims. */}
        <div className="max-w-6xl mx-auto px-6 pb-8 lg:pb-12">
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px rounded-3xl overflow-hidden border border-ink/[0.08] bg-ink/[0.08]">
            {FACTS.map((f) => (
              <div key={f.label} className="bg-card px-5 py-5 sm:py-6 text-center">
                <dt className="font-display text-3xl sm:text-4xl font-bold leading-none">{f.pre}<CountUp value={f.n} /></dt>
                <dd className="mt-2 text-[13.5px] text-slate-600 leading-snug">{f.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ─── EVERY YEAR ─── */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-24">
        <Reveal className="max-w-2xl">
          <span className="note text-[22px] text-slate-600">four years, one notebook</span>
          <h2 className="mt-2 text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-tight">Built for every year, not just the last one</h2>
          <p className="mt-3 text-lg text-slate-600">
            Most college tools show up in senior fall. By then the most useful years are behind you.
          </p>
        </Reveal>
        <Reveal delay={120} className="mt-8 lg:mt-10">
          <YearTimeline />
        </Reveal>
      </section>

      {/* ─── WHAT'S INSIDE ─── (the nav's "What's inside" links to #inside) */}
      <section id="inside" className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-24 scroll-mt-20">
        <Reveal className="max-w-2xl">
          <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-tight">What&apos;s inside</h2>
          <p className="mt-3 text-lg text-slate-600">Four kinds of help, each one a page of the same notebook.</p>
        </Reveal>
        <Reveal delay={120} className="mt-8 lg:mt-10">
          <InsideTabs />
        </Reveal>
      </section>

      {/* ─── TRY IT ─── the free checker, live */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-24 grid gap-10 lg:gap-14 lg:grid-cols-[0.9fr_1.1fr] items-center">
        <Reveal>
          <span className="note text-[22px] text-slate-600">no account, no catch</span>
          <h2 className="mt-2 text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-tight">Watch the essay checker work</h2>
          <p className="mt-4 text-lg text-slate-600 leading-relaxed">
            This is the real checker, running on a sample paragraph. Tap a wavy word to swap in the plain one and watch
            the scores change. Then paste your own draft, a college essay or an English assignment. Your writing stays in
            your browser.
          </p>
          <Link href="/essay-checker" className="mt-7 btn-primary text-base !px-6 !py-3 inline-flex items-center gap-2">
            Open the essay checker <span className="home-arrow" aria-hidden>&rarr;</span>
          </Link>
        </Reveal>
        <Reveal delay={120}>
          <EssayDemo />
        </Reveal>
      </section>

      {/* ─── PARENTS & TUTORS ─── */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-20">
        <Reveal className="max-w-2xl">
          <h2 className="text-3xl sm:text-4xl font-semibold leading-tight">Bring the people helping you</h2>
          <p className="mt-3 text-lg text-slate-600">You decide what they see. Nobody needs screenshots.</p>
        </Reveal>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Reveal className="h-full">
            <div className="h-full rounded-[28px] home-tint tone-peach p-7 sm:p-8 flex flex-col">
              <span className="home-tile-plain w-12 h-12 rounded-2xl"><Ico icon={Users} tone="peach" size={24} /></span>
              <h3 className="mt-5 text-2xl font-semibold">For parents</h3>
              <p className="mt-2 text-slate-700 leading-relaxed flex-1">
                See deadlines and progress at a glance, with your student&apos;s permission, so the dinner-table
                conversation can be about something else.
              </p>
              <Link href="/auth/register?role=parent" className="mt-5 inline-flex items-center gap-1.5 font-semibold underline underline-offset-4 decoration-[1.5px]">
                Create a parent account <span className="home-arrow" aria-hidden>&rarr;</span>
              </Link>
            </div>
          </Reveal>
          <Reveal delay={100} className="h-full">
            <div className="h-full rounded-[28px] home-tint tone-sky p-7 sm:p-8 flex flex-col">
              <span className="home-tile-plain w-12 h-12 rounded-2xl"><Ico icon={GraduationCap} tone="sky" size={24} /></span>
              <h3 className="mt-5 text-2xl font-semibold">For tutors and counselors</h3>
              <p className="mt-2 text-slate-700 leading-relaxed flex-1">
                Review essays inline, meet students by video, keep session notes, and follow each student&apos;s progress, in
                the same notebook they already use.
              </p>
              <Link href="/auth/register?role=educator" className="mt-5 inline-flex items-center gap-1.5 font-semibold underline underline-offset-4 decoration-[1.5px]">
                Create a tutor account <span className="home-arrow" aria-hidden>&rarr;</span>
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ─── A PERSON, WHEN YOU WANT ONE ─── the same confirmed facts as /consulting */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-20">
        <Reveal>
          <div className="rounded-[32px] home-tint tone-lavender p-7 sm:p-10 lg:p-12 grid grid-cols-1 gap-8 lg:gap-12 lg:grid-cols-[1.1fr_0.9fr] items-center">
            <div>
              <span className="note text-[22px] text-slate-700">when you want a person</span>
              <h2 className="mt-2 text-3xl sm:text-4xl font-semibold leading-tight">One-on-one college consulting</h2>
              <p className="mt-4 text-lg text-slate-700 leading-relaxed">
                A mentor who gets to know your student and helps with the college list, essays, tests and applications.
                More than 500 families in 15 states, over 12 years.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/contact" className="btn-primary text-base !px-6 !py-3 inline-flex items-center gap-2">
                  Book a free 30-minute call <span className="home-arrow" aria-hidden>&rarr;</span>
                </Link>
                <Link href="/consulting" className="btn-secondary text-base !px-6 !py-3">How it works</Link>
              </div>
            </div>
            <div className="rounded-[24px] bg-card border border-ink/[0.08] p-6 sm:p-7">
              <p className="font-semibold">Our students were recently admitted to</p>
              <ul className="mt-4 space-y-2.5">
                {['Stanford', 'Northeastern', 'Georgia Tech', 'University of Michigan'].map((s) => (
                  <li key={s} className="flex items-center gap-2.5 text-[16px] text-slate-700"><Tick />{s}</li>
                ))}
              </ul>
              <p className="mt-5 border-t border-ink/[0.08] pt-4 text-[14px] text-slate-600">No one can promise admission. We promise honest advice.</p>
            </div>
          </div>
        </Reveal>
        <p className="mt-6 text-slate-700">
          Doing it yourself? Start with the <Link href="/college-planner" className="font-medium underline underline-offset-4">free college planner</Link> or
          our <Link href="/guides" className="font-medium underline underline-offset-4">college advice guides</Link>.
        </p>
      </section>

      {/* ─── START + NEWSLETTER ─── */}
      <section className="max-w-6xl mx-auto px-6 pt-8 pb-20 lg:pb-28">
        <Reveal>
          <div className="home-finale rounded-[32px] border border-ink/[0.08] px-6 py-14 sm:px-12 sm:py-20 text-center">
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-semibold leading-tight">Start where <span className="home-swipe">you are</span>.</h2>
            <p className="mt-4 text-lg text-slate-700 max-w-xl mx-auto">
              The first week of ninth grade or the night before a deadline. Either way, there&apos;s a page for it.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/auth/register" className="btn-primary text-base !px-6 !py-3 inline-flex items-center gap-2">
                Start your notebook, free <span className="home-arrow" aria-hidden>&rarr;</span>
              </Link>
              <Link href="/essay-checker" className="btn-secondary text-base !px-6 !py-3">Check an essay first</Link>
            </div>

            <div className="mt-12 pt-10 border-t border-ink/10 max-w-lg mx-auto">
              <h3 className="text-xl font-semibold">Learner&apos;s Edge Weekly</h3>
              <p className="mt-2 text-[15px] text-slate-700">
                Internships, volunteer events, study tips and admissions news for families, once a week.
              </p>
              <form action="/newsletter" className="mt-5 flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="home-newsletter" className="sr-only">Email address</label>
                <input
                  id="home-newsletter"
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  required
                  className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-card border border-ink/15 text-[15px] focus:outline-none"
                />
                <button type="submit" className="btn-primary text-sm !px-5 !py-3 whitespace-nowrap">Subscribe</button>
              </form>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
