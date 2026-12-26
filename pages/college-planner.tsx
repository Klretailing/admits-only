import Link from 'next/link';
import Seo, { SITE, ORGANIZATION, breadcrumbs, faqLd } from '../components/site/Seo';
import Faqs from '../components/site/Faqs';
import PlannerBoard from '../components/site/PlannerBoard';
import { Reveal } from '../components/home/fx';
import { PageHero, SectionHead, Swipe, PageFinale, Arrow, Tick } from '../components/site/PageKit';
import { Ico, CalendarCheck, MapTrifold, PenNib, ListChecks, Coins, UsersThree, type PhosphorIcon, type Tone } from '../components/icons';

const INSIDE: { icon: PhosphorIcon; tone: Tone; title: string; text: string }[] = [
  { icon: CalendarCheck, tone: 'butter', title: 'Application tracker', text: 'Every college on your list with its dates, tasks and where it stands.' },
  { icon: MapTrifold, tone: 'sky', title: 'College Map', text: '170 colleges sorted into reach, match and safety from your own grades.' },
  { icon: PenNib, tone: 'lavender', title: 'Essays', text: 'Write, get feedback as you type, and keep every draft.' },
  { icon: ListChecks, tone: 'mint', title: 'Activities and grades', text: 'Log them as they happen, so senior fall is a copy and paste.' },
  { icon: UsersThree, tone: 'peach', title: 'A view for parents', text: 'Dates and progress, with the student’s permission.' },
  { icon: Coins, tone: 'blush', title: 'College costs', text: 'Parents can compare what each college would leave them to pay.' },
];

const FAQS = [
  { q: 'Is the college planner free?', a: 'Yes. The checklist on this page needs no account. The full planner, with your college list, dates and essays, is free to start and asks for no card.' },
  { q: 'When should I start planning for college?', a: 'Ninth grade is a good time to begin keeping a record of activities and grades. The planning itself gets serious in junior year. If you’re already a senior, open the senior tab and start with the first thing you haven’t done.' },
  { q: 'Can parents use it?', a: 'Yes. Parents can use this checklist, and can open a free parent account that connects to their student’s once the student agrees.' },
  { q: 'Are the college dates in the planner official?', a: 'They are there to help you plan, and colleges change them from year to year. Always confirm a date on the college’s own admissions site before you rely on it.' },
];

export default function CollegePlanner() {
  return (
    <>
      <Seo
        title="Free College Planner for Grades 9–12 | AdmitsOnly"
        heading="A free college planner for all four years"
        description="A free college planner with a checklist for every grade and season of high school. Tick things off as you go, then keep your list, dates and essays in one place."
        jsonLd={[
          breadcrumbs([['Home', '/'], ['College planner', '/college-planner']]),
          faqLd(FAQS),
          { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'AdmitsOnly college planner', url: `${SITE}/college-planner`, applicationCategory: 'EducationalApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: ORGANIZATION },
        ]}
      />
      <PageHero
        pill="Free, no account needed"
        title={<>Your college planner, <Swipe>grade by grade</Swipe></>}
        lead="What to do each season of high school, in order. Pick your grade, tick things off, and come back whenever you like."
      >
        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-slate-600">
          <li className="flex items-center gap-1.5"><Tick />Grades 9 to 12</li>
          <li className="flex items-center gap-1.5"><Tick />Works for parents too</li>
          <li className="flex items-center gap-1.5"><Tick />Saves in your browser</li>
        </ul>
      </PageHero>

      <section className="mx-auto max-w-5xl px-6 pb-14 lg:pb-20" aria-label="Checklist by grade"><PlannerBoard /></section>

      <section className="mx-auto max-w-6xl px-6 py-12 lg:py-16">
        <Reveal><SectionHead note="when you want more than a checklist" title="Keep the whole plan in one notebook" text="A free account holds the parts a checklist can’t: your colleges, your dates and your writing." /></Reveal>
        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {INSIDE.map((x) => (
            <li key={x.title} className="flex gap-4 rounded-[24px] border border-ink/[0.08] bg-card p-6">
              <span className={`home-tile tone-${x.tone} h-11 w-11 flex-none rounded-xl`}><Ico icon={x.icon} tone={x.tone} size={22} /></span>
              <span><span className="block font-semibold text-primary">{x.title}</span><span className="mt-1 block text-[15px] leading-relaxed text-slate-600">{x.text}</span></span>
            </li>
          ))}
        </ul>
        <Link href="/auth/register" className="btn-primary mt-8 inline-flex items-center gap-2 !px-6 !py-3 text-base">Start your notebook, free <Arrow /></Link>
      </section>

      <section className="mx-auto max-w-3xl px-6 py-12 lg:py-16">
        <h2 className="mb-6 text-3xl font-semibold sm:text-4xl">Questions about planning</h2>
        <Faqs items={FAQS} />
        <p className="mt-6 text-slate-700">Want the detail behind the checklist? Read our <Link href="/guides" className="font-medium underline underline-offset-4">college advice guides</Link>.</p>
      </section>

      <PageFinale title={<>Want someone to plan it <Swipe>with you</Swipe>?</>} text="Our mentors work one-on-one with students in grades 9 to 12. The first call is free and lasts 30 minutes.">
        <Link href="/contact" className="btn-primary inline-flex items-center gap-2 !px-6 !py-3 text-base">Book a free call <Arrow /></Link>
        <Link href="/consulting" className="btn-secondary !px-6 !py-3 text-base">How consulting works</Link>
      </PageFinale>
    </>
  );
}
