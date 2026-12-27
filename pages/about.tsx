import Head from 'next/head';
import Link from 'next/link';
import { Ico, Student, Users, Sparkle, ChartLineUp, type Tone } from '../components/icons';
import { Reveal, spotlight } from '../components/home/fx';
import { PageHero, Swipe, SectionHead, StatGrid, PageFinale, Arrow } from '../components/site/PageKit';

/* About: the consulting practice's story. The figures are the four the
   owner has confirmed (marketing/README.md); add a milestone only when it
   is a fact about the practice. The owner confirmed the timeline on
   2026-12-26. */

const values: { icon: typeof Student; tone: Tone; title: string; description: string }[] = [
  {
    icon: Student,
    tone: 'mint',
    title: 'Student-Centered Design',
    description: 'Every program, lesson, and interaction revolves around the individual learner. We listen first, then design pathways aligned with each student\'s strengths, interests, and ambitions.',
  },
  {
    icon: Users,
    tone: 'peach',
    title: 'Family Partnership',
    description: 'Parents are essential partners in the learning process. Our Family Progress Hub keeps families informed and involved with weekly insights and coaching recommendations.',
  },
  {
    icon: Sparkle,
    tone: 'butter',
    title: 'Excellence Without Compromise',
    description: 'From our curated faculty network to proprietary curricula, every element of our programs is held to the highest standard. Quality is non-negotiable.',
  },
  {
    icon: ChartLineUp,
    tone: 'sky',
    title: 'Measurable Outcomes',
    description: 'Growth is only meaningful when it can be tracked. We use data-driven diagnostics and quarterly impact reports to ensure every student is on track.',
  },
];

const TONES: Tone[] = ['mint', 'sky', 'lavender', 'butter', 'peach', 'blush'];

const milestones = [
  { year: '2012', event: 'Founded as a boutique tutoring practice serving families in the San Francisco Bay Area.' },
  { year: '2015', event: 'Expanded to hybrid delivery, combining in-person intensives with online cohort-based learning.' },
  { year: '2018', event: 'Launched the Scholarship-Ready Academy and STEM Innovators Lab signature programs.' },
  { year: '2020', event: 'Transitioned to a fully hybrid model, reaching families in 15+ states nationwide.' },
  { year: '2023', event: 'Introduced the Adaptive Learning Studio with AI-supported diagnostic assessments.' },
  { year: '2025', event: 'Surpassed 98% family retention with 500+ families served across the country.' },
  { year: '2026', event: 'Opened the AdmitsOnly notebook: free online tools for all four years of high school, alongside one-on-one mentoring.' },
];

const stats = [
  { n: 98, suf: '%', label: 'Family retention rate' },
  { n: 12, suf: '+', label: 'Years of coaching' },
  { n: 15, suf: '+', label: 'States served' },
  { n: 500, suf: '+', label: 'Families served' },
];

export default function About() {
  return (
    <>
      <Head>
        <title>About AdmitsOnly | The Team Behind the High School Notebook</title>
        <meta name="description" content="Meet the people behind AdmitsOnly: free tools for all four years of high school, and one-on-one college mentors for families who want them." />
      </Head>

      <PageHero
        pill="Our story"
        title={<>Mentorship that makes the <Swipe>difference</Swipe></>}
        lead="College admissions is more complex than ever. AdmitsOnly was founded on a simple conviction: every student deserves a dedicated team that understands their potential and knows how to unlock it."
      />

      {/* ─── MISSION + FIGURES ─── */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-20">
        <div className="grid gap-10 lg:gap-14 lg:grid-cols-[1.1fr_0.9fr] items-center">
          <Reveal>
            <SectionHead
              note="our mission"
              title="Democratizing access to premium college admissions coaching"
              text="AdmitsOnly combines the personalized attention of private tutoring with the rigor of institutional programs, creating a learning collective where ambitious students thrive regardless of background."
            />
            <p className="mt-4 text-lg text-slate-600 leading-relaxed max-w-2xl">
              Our approach goes beyond test scores and GPAs. We develop the whole student, building confidence, critical
              thinking, and leadership skills that serve them well beyond admissions season and into successful college
              careers and professional lives.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <StatGrid stats={stats} cols={2} />
          </Reveal>
        </div>
      </section>

      {/* ─── VALUES ─── */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-20">
        <Reveal>
          <SectionHead
            center
            note="core values"
            title="What we stand for as education leaders"
            text="Our values shape every interaction, program design, and student outcome we deliver."
          />
        </Reveal>
        <div className="mt-10 lg:mt-12 grid gap-4 sm:grid-cols-2">
          {values.map((v, i) => (
            <Reveal key={v.title} delay={(i % 2) * 100} className="h-full">
              <div onPointerMove={spotlight} className={`home-spot tone-${v.tone} h-full rounded-[24px] border border-ink/[0.08] bg-card p-7 sm:p-8`}>
                <span className={`home-tile tone-${v.tone} w-12 h-12 rounded-2xl`}><Ico icon={v.icon} size={24} /></span>
                <h3 className="mt-5 text-xl font-semibold">{v.title}</h3>
                <p className="mt-2 text-slate-600 leading-relaxed">{v.description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ─── JOURNEY ─── */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16 lg:py-20">
        <div className="grid gap-10 lg:gap-16 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal className="lg:sticky lg:top-28 self-start">
            <SectionHead
              note="our journey"
              title="12+ years of transforming student outcomes"
              text="From a small Bay Area practice to families in more than fifteen states."
            />
          </Reveal>
          <ol className="relative">
            {milestones.map((m, i) => (
              <li key={m.year} className="relative pl-12 pb-9 last:pb-0">
                {i < milestones.length - 1 && <span className="absolute left-[13px] top-8 bottom-0 w-px bg-ink/10" aria-hidden />}
                <span className={`home-tile tone-${TONES[i % TONES.length]} absolute left-0 top-0.5 w-7 h-7 rounded-full ring-4 ring-[rgb(var(--paper))]`} aria-hidden />
                <Reveal delay={60}>
                  <p className="font-display text-2xl font-bold leading-none">{m.year}</p>
                  <p className="mt-2 text-slate-600 leading-relaxed max-w-xl">{m.event}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <PageFinale
        title={<>Join the AdmitsOnly <Swipe>community</Swipe></>}
        text="Whether you're a parent exploring college admissions options or a student ready to level up, we'd love to hear from you."
      >
        <Link href="/contact" className="btn-primary text-base !px-6 !py-3 inline-flex items-center gap-2">Get in touch <Arrow /></Link>
        <Link href="/services" className="btn-secondary text-base !px-6 !py-3">Explore programs</Link>
      </PageFinale>
    </>
  );
}
