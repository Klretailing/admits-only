import Link from 'next/link';
import TestimonialCarousel from '../components/TestimonialCarousel';
import ServiceShowcase from '../components/ServiceShowcase';
import Seo, { SITE, ORGANIZATION, breadcrumbs, faqLd } from '../components/site/Seo';
import Faqs from '../components/site/Faqs';
import { Ico, GraduationCap, CalendarCheck, ChartLineUp, PenNib, ListChecks, type Tone } from '../components/icons';
import { Reveal, spotlight } from '../components/home/fx';
import { PageHero, Swipe, SectionHead, StatGrid, PageFinale, Tick, Arrow } from '../components/site/PageKit';

/* ──────────────────────── DATA ──────────────────────── */

/* Schools a current AdmitsOnly student was actually admitted to, as
   confirmed by the owner (Nov 2026). This is a factual claim about real
   students: add a school only when an admit is confirmed, never as
   aspiration or example. */
const RECENT_ADMITS = ['Stanford', 'Northeastern', 'Georgia Tech', 'University of Michigan'];

const TONES: Tone[] = ['mint', 'sky', 'lavender', 'butter', 'peach', 'blush'];

/* The four figures the owner has confirmed (marketing/README.md). */
const STATS = [
  { n: 98, suf: '%', label: 'Family retention' },
  { n: 500, suf: '+', label: 'Families served' },
  { n: 12, suf: '+', label: 'Years of experience' },
  { n: 15, suf: '+', label: 'States nationwide' },
];

const HELP: { icon: typeof CalendarCheck; tone: Tone; title: string; text: string }[] = [
  { icon: ChartLineUp, tone: 'mint', title: 'College planning', text: 'Classes, activities and a year-by-year plan that starts from where the student is now.' },
  { icon: GraduationCap, tone: 'sky', title: 'Applications', text: 'A balanced college list, which round to apply in, and a calendar for every deadline.' },
  { icon: PenNib, tone: 'lavender', title: 'Essays and writing', text: 'Questions and honest feedback. The student writes every word.' },
  { icon: ListChecks, tone: 'butter', title: 'SAT and ACT', text: 'Which test to take, when to take it, and practice that fits around school.' },
];

/* Answers only say what the owner has confirmed. Prices are not published,
   so the pricing answer says how to get one. */
const FAQS = [
  { q: 'What does a college consultant do?', a: 'A college consultant helps a student plan classes and activities, build a college list, write strong applications and keep up with deadlines. At AdmitsOnly that happens one-on-one with a mentor. No consultant can promise admission, and we never will.' },
  { q: 'What grades do you work with?', a: 'Grades 9 through 12. Ninth and tenth graders mostly work on classes, activities and writing. Juniors and seniors spend more time on the college list, tests, essays and applications.' },
  { q: 'How much does it cost?', a: 'It depends on the student’s grade and how much help they want. The first call is free and lasts 30 minutes. Ask for the full price on that call, including what is and isn’t covered, before you decide anything.' },
  { q: 'Do you write essays for students?', a: 'No. We ask questions, point out what works and what doesn’t, and the student does the writing. That is what colleges expect, and it makes for better essays.' },
  { q: 'Is it online?', a: 'Yes, mentors can meet students by video, inside the same notebook that holds their essays and deadlines. Ask on the call about other formats.' },
  { q: 'We only need a little help. Is that all right?', a: 'Yes. Start with the free tools: the college planner, the essay checker and our guides. If one part still feels stuck, tell us which, and we’ll talk about just that.' },
];

const journey: { step: string; tone: Tone; title: string; description: string }[] = [
  {
    step: '01',
    tone: 'butter',
    title: 'A first conversation',
    description: 'We start by listening. A free strategy call helps us understand your student\'s strengths, challenges, and goals so we can recommend the right path forward.',
  },
  {
    step: '02',
    tone: 'sky',
    title: 'A plan that fits',
    description: 'We turn what we learn into a plan (mentoring, applications, test prep, or a mix) with clear steps and regular check-ins.',
  },
  {
    step: '03',
    tone: 'mint',
    title: 'Ongoing support',
    description: 'Your student meets with their mentor, the plan changes when life does, and you always know where things stand.',
  },
];

/* ──────────────────────── PIECES ──────────────────────── */

function RecentAdmits() {
  return (
    <div className="relative">
      <div className="rounded-[28px] border border-ink/[0.08] bg-card home-window p-6 sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold">Recent admits</p>
          <span className="text-[13px] text-slate-500">our students</span>
        </div>
        <ul className="mt-3 divide-y divide-ink/[0.06]" aria-label="Schools our students were recently admitted to">
          {RECENT_ADMITS.map((school, i) => (
            <li key={school} className="flex items-center gap-3 py-3">
              <span className={`home-tile tone-${TONES[i % TONES.length]} w-10 h-10 rounded-xl`}><Ico icon={GraduationCap} size={20} /></span>
              <span className="font-semibold text-primary">{school}</span>
              <span className="ml-auto inline-flex items-center gap-1 text-[13px] font-semibold text-green-pencil"><Tick />Admitted</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="home-float absolute -bottom-5 left-4 sm:-left-6 [--r:-2deg]" aria-hidden>
        <div className="inline-flex items-center gap-2.5 rounded-full border border-ink/[0.08] bg-card px-3.5 py-2 text-[13.5px] font-semibold home-window">
          <span className="home-tile tone-butter w-7 h-7 rounded-full"><Ico icon={CalendarCheck} size={15} /></span>
          Free 30-minute strategy call
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────── PAGE ──────────────────────── */

export default function Consulting() {
  return (
    <>
      <Seo
        title="College Consulting & Advising, One-on-One | AdmitsOnly"
        heading="One-on-one college consulting for grades 9 to 12"
        description="One-on-one college consulting and advising for grades 9 to 12: planning, college lists, essays, SAT/ACT and applications. Start with a free 30-minute call."
        jsonLd={[
          {
            '@context': 'https://schema.org', '@type': 'Service', name: 'College consulting', serviceType: 'College admissions consulting',
            url: `${SITE}/consulting`, provider: ORGANIZATION, areaServed: 'US',
            audience: { '@type': 'EducationalAudience', educationalRole: 'student' },
            description: 'One-on-one help with college planning, college lists, essays, tests and applications for students in grades 9 to 12.',
          },
          breadcrumbs([['Home', '/'], ['College consulting', '/consulting']]),
          faqLd(FAQS),
        ]}
      />

      <PageHero
        pill="College consulting, grades 9 to 12"
        title={<>College consulting that <Swipe>knows your student</Swipe></>}
        lead="One mentor who works with your student one-on-one: planning high school, choosing colleges, writing essays and getting applications in on time."
        aside={<RecentAdmits />}
      >
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/contact" className="btn-primary text-base !px-6 !py-3 inline-flex items-center gap-2">Book a free strategy call <Arrow /></Link>
          <Link href="/services" className="btn-secondary text-base !px-6 !py-3">Explore programs</Link>
        </div>
      </PageHero>

      <div className="max-w-6xl mx-auto px-6 pb-4">
        <StatGrid stats={STATS} />
      </div>

      {/* ─── WHAT WE HELP WITH ─── */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-24">
        <Reveal>
          <SectionHead
            note="what we help with"
            title="College advising from first plan to final application"
            text="Some families want help with everything. Others want one good conversation about one hard part. Both are fine."
          />
        </Reveal>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HELP.map((p, i) => (
            <Reveal key={p.title} delay={i * 80} className="h-full">
              <div onPointerMove={spotlight} className={`home-spot tone-${p.tone} h-full rounded-[24px] border border-ink/[0.08] bg-card p-6`}>
                <span className={`home-tile tone-${p.tone} w-11 h-11 rounded-xl`}><Ico icon={p.icon} tone={p.tone} size={22} /></span>
                <h3 className="mt-4 text-lg font-semibold">{p.title}</h3>
                <p className="mt-1.5 text-[15.5px] text-slate-600 leading-relaxed">{p.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <p className="mt-7 text-slate-700">
          Comparing options? Read <Link href="/guides/choosing-a-college-consultant" className="font-medium underline underline-offset-4">how to choose a college consultant</Link>, and bring the ten questions to our call.
        </p>
      </section>

      {/* ─── SERVICES ─── */}
      <ServiceShowcase />

      {/* ─── HOW IT WORKS ─── */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-24">
        <Reveal>
          <SectionHead
            center
            note="how it works"
            title="Getting started is straightforward"
            text="No pressure, no commitment upfront. We start with a conversation and build from there."
          />
        </Reveal>
        <div className="mt-10 lg:mt-12 grid gap-4 md:grid-cols-3">
          {journey.map((step, i) => (
            <Reveal key={step.step} delay={i * 110} className="h-full">
              <div onPointerMove={spotlight} className={`home-spot tone-${step.tone} h-full rounded-[24px] border border-ink/[0.08] bg-card p-7`}>
                <span className={`home-tile tone-${step.tone} w-12 h-12 rounded-2xl font-display text-lg font-bold`}>{step.step}</span>
                <h3 className="mt-5 text-xl font-semibold">{step.title}</h3>
                <p className="mt-2 text-slate-600 leading-relaxed">{step.description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ─── TESTIMONIALS ─── */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-20">
        <Reveal>
          <SectionHead
            center
            note="what families are saying"
            title="Trusted by 500+ families across the country"
            text="What parents and students have told us, in their own words."
          />
        </Reveal>
        <div className="mt-10 lg:mt-12">
          <TestimonialCarousel />
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-6 py-12 lg:py-16">
        <h2 className="mb-6 text-3xl sm:text-4xl font-semibold">Questions families ask</h2>
        <Faqs items={FAQS} />
      </section>

      <PageFinale
        title={<>Start with a <Swipe>conversation</Swipe></>}
        text="Thirty minutes, free. Tell us where your student is and what worries you, and we'll tell you honestly what would help."
      >
        <Link href="/contact" className="btn-primary text-base !px-6 !py-3 inline-flex items-center gap-2">Book a free strategy call <Arrow /></Link>
        <Link href="/services" className="btn-secondary text-base !px-6 !py-3">View programs</Link>
      </PageFinale>
    </>
  );
}
