import Head from 'next/head';
import Link from 'next/link';
import TestimonialCarousel from '../components/TestimonialCarousel';
import ServiceShowcase from '../components/ServiceShowcase';
import { Ico, GraduationCap, CalendarCheck, UsersThree, ChartLineUp, type Tone } from '../components/icons';
import { Reveal, spotlight } from '../components/home/fx';
import { PageHero, Swipe, SectionHead, StatGrid, ToneChip, PageFinale, Tick, Arrow } from '../components/site/PageKit';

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

const PILLARS: { icon: typeof CalendarCheck; tone: Tone; text: string }[] = [
  { icon: CalendarCheck, tone: 'butter', text: 'Concierge scheduling, feedback loops, and premium client touchpoints at every step.' },
  { icon: UsersThree, tone: 'sky', text: 'Flexible delivery: 1-on-1, small cohorts, immersive retreats, or hybrid combinations.' },
  { icon: ChartLineUp, tone: 'mint', text: 'Measurement-driven growth plans with quarterly impact reports for full transparency.' },
];

const journey: { step: string; tone: Tone; title: string; description: string }[] = [
  {
    step: '01',
    tone: 'butter',
    title: 'Initial Conversation',
    description: 'We start by listening. A free strategy call helps us understand your student\'s strengths, challenges, and goals so we can recommend the right path forward.',
  },
  {
    step: '02',
    tone: 'sky',
    title: 'Personalized Plan',
    description: 'Based on what we learn, we build a tailored plan (mentoring, admissions support, test prep, or a combination) with clear milestones and regular check-ins.',
  },
  {
    step: '03',
    tone: 'mint',
    title: 'Ongoing Support & Results',
    description: 'We walk alongside your family every step of the way. Progress is tracked, plans adapt as needed, and we celebrate every milestone together.',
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
      <Head>
        <title>Tutoring &amp; Consulting | AdmitsOnly — One-on-One Mentors for High School</title>
        <meta name="description" content="Work one-on-one with an AdmitsOnly mentor: writing, SAT/ACT prep, career exploration and college admissions strategy, for students in grades 9 through 12." />
      </Head>

      <PageHero
        pill="Premium college admissions consulting"
        title={<>A mentor for <Swipe>every year</Swipe> of high school</>}
        lead="Personalized academic coaching, expert admissions strategy, and immersive programs, from educators whose students have been admitted to some of the best universities in the world."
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

      {/* ─── WHY ADMITSONLY ─── */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-24">
        <div className="grid gap-10 lg:gap-14 lg:grid-cols-2 items-center">
          <Reveal>
            <SectionHead
              note="why AdmitsOnly"
              title="An end-to-end college admissions ecosystem built for results"
              text="From initial diagnostic to acceptance letter, every touchpoint is designed to maximize your child's potential. We blend data-driven assessments with human mentorship so families feel supported at every milestone."
            />
            <div className="mt-6 flex flex-wrap gap-2">
              <ToneChip tone="lavender">White-glove onboarding</ToneChip>
              <ToneChip tone="sky">Outcome-driven dashboards</ToneChip>
              <ToneChip tone="mint">Accountability &amp; community</ToneChip>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <div className="rounded-[28px] home-tint tone-lavender p-7 sm:p-8">
              <h3 className="text-xl font-semibold">Experience pillars</h3>
              <ul className="mt-5 space-y-4">
                {PILLARS.map((p) => (
                  <li key={p.text} className="flex gap-4 items-start rounded-2xl bg-card p-4">
                    <span className={`home-tile tone-${p.tone} w-10 h-10 rounded-xl`}><Ico icon={p.icon} size={20} /></span>
                    <span className="text-slate-700 leading-relaxed">{p.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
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
            text="Real stories from parents and students who transformed their academic journey with AdmitsOnly."
          />
        </Reveal>
        <div className="mt-10 lg:mt-12">
          <TestimonialCarousel />
        </div>
      </section>

      <PageFinale
        title={<>Ready to transform your child&apos;s academic <Swipe>future</Swipe>?</>}
        text="Schedule a free strategy call to discuss your family's goals and discover how AdmitsOnly's personalized approach can help your student gain admission to their dream university."
      >
        <Link href="/contact" className="btn-primary text-base !px-6 !py-3 inline-flex items-center gap-2">Book a free strategy call <Arrow /></Link>
        <Link href="/services" className="btn-secondary text-base !px-6 !py-3">View programs</Link>
      </PageFinale>
    </>
  );
}
