import { useState } from 'react';
import type { GetStaticProps } from 'next';
import Link from 'next/link';
import Seo, { breadcrumbs, faqLd } from '../components/site/Seo';
import Faqs from '../components/site/Faqs';
import { Reveal } from '../components/home/fx';
import { PageHero, SectionHead, StatGrid, Swipe, PageFinale, Arrow, TickList } from '../components/site/PageKit';
import { EXCERPT_PAGES } from '../lib/essayExcerpts';

/* The essay library, described in public: what is in it, what is free and
   what the rest costs. The short excerpts are on the pages it links to
   (lib/essayExcerpts.ts has the rules for choosing them). */

interface Props {
  total: number; free: number;
  schools: { name: string; count: number }[];
  tiers: { id: string; name: string; price: number; includes: string }[];
  excerpts: { slug: string; name: string; count: number; quote: string }[];
}

const CARD_TONES = ['butter', 'sky', 'mint'];

const faqs = (p: Props) => [
  { q: 'Are the example essays free?', a: `${p.free} of the ${p.total} are free with a free account: at least one for every college, and three for the University of California. The rest open with a single payment.` },
  { q: 'How much does the full library cost?', a: `${p.tiers.map((t) => `${t.name}: $${t.price.toFixed(2)}`).join('. ')}. You pay once through PayPal. It isn’t a subscription. If the buyer is under 18, a parent or guardian needs to make the purchase, and can do it from their own parent account.` },
  { q: 'Did these essays get the students in?', a: 'They were written by students who were admitted. No essay does it alone, though: colleges read it next to grades, classes and activities. Some students applied to several colleges, so the college an essay is filed under is the one that asked the question.' },
  { q: 'Can I copy or reuse an essay?', a: 'No. Colleges check for copied writing, and a borrowed story won’t sound like you. Read for how an essay opens, what it leaves out and how it ends, then close it and write your own.' },
  { q: 'Do the essays include names?', a: 'No. Names have been removed.' },
];

export default function EssayExamples(p: Props) {
  const top = p.schools.slice(0, 1)[0];
  const FAQS = faqs(p);
  // On a phone, one college to a line made a very long list.
  const [all, setAll] = useState(false);
  return (
    <>
      <Seo
        title={`${p.total} College Essays That Worked, by School | AdmitsOnly`}
        heading="College essays that worked, by school and prompt"
        description={`College essay examples by admitted students, sorted by school and prompt: UC questions, Common App and supplements. ${p.free} are free with an account.`}
        jsonLd={[breadcrumbs([['Home', '/'], ['Essay examples', '/essay-examples']]), faqLd(FAQS)]}
      />
      <PageHero
        pill="Essay library"
        title={<>College essays that worked, <Swipe>by school</Swipe></>}
        lead="Real essays by admitted students, with the names removed. Each is filed under the college and the prompt it answered. See how others handled the question you’re stuck on, then write your own."
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/auth/register?next=/dashboard/essay-library" className="btn-primary inline-flex items-center gap-2 !px-6 !py-3 text-base">Read the free ones <Arrow /></Link>
          <a href="#prices" className="btn-secondary !px-6 !py-3 text-base">See prices</a>
        </div>
      </PageHero>
      <div className="mx-auto max-w-6xl px-6 pb-4">
        <StatGrid stats={[
          { n: p.total, label: 'essays' }, { n: p.schools.length, label: 'colleges and applications' },
          { n: p.free, label: 'free with an account' }, { n: top.count, label: `for the ${top.name}` },
        ]} />
      </div>

      <section className="mx-auto max-w-6xl px-6 pt-12 lg:pt-16">
        <Reveal><SectionHead note="no account needed" title="Read a few lines first" text="Short excerpts, with a note on what each one does and how to try it in your own draft." /></Reveal>
        <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {p.excerpts.map((x, i) => (
            <li key={x.slug}>
              <Link href={`/essay-examples/${x.slug}`} className={`home-tint tone-${CARD_TONES[i % CARD_TONES.length]} flex h-full flex-col rounded-[24px] p-6`}>
                <span className="text-lg font-semibold leading-snug text-primary">{x.name}</span>
                <span className="mt-3 flex-1 text-[17px] leading-relaxed text-slate-700">“{x.quote}”</span>
                <span className="mt-5 inline-flex items-center gap-2 font-semibold text-primary">Read {x.count} excerpts <Arrow /></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-12 lg:py-16">
        <Reveal><SectionHead title="What’s in the library" text="The number beside each name is how many essays it has." /></Reveal>
        <ul className="mt-8 flex flex-wrap gap-2.5">
          {p.schools.map((s, i) => (
            <li key={s.name} className={`${i >= 10 && !all ? 'hidden sm:block ' : ''}rounded-full border border-ink/[0.1] bg-card px-4 py-2 text-[15px] text-slate-700`}>{s.name} <span className="font-semibold text-primary tabular-nums">{s.count}</span></li>
          ))}
        </ul>
        {!all && <button type="button" onClick={() => setAll(true)} className="btn-secondary mt-5 sm:hidden">Show all {p.schools.length}</button>}
      </section>

      <section id="prices" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-12 lg:py-16">
        <Reveal><SectionHead note="start free" title="What it costs" text="Make a free account, read the free essays, and decide afterwards." /></Reveal>
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="home-tint tone-mint flex flex-col rounded-[24px] p-6">
            <h3 className="text-xl font-semibold">Free</h3>
            <p className="mt-1 font-display text-4xl font-bold text-primary">$0</p>
            <TickList className="mt-4 flex-1" items={[`${p.free} essays, at least one per college`, 'The opening of every other essay', 'Essay checker, planner and the rest of the notebook']} />
          </div>
          {p.tiers.map((t) => (
            <div key={t.id} className="flex flex-col rounded-[24px] border border-ink/[0.1] bg-card p-6">
              <h3 className="text-xl font-semibold">{t.name}</h3>
              <p className="mt-1 font-display text-4xl font-bold text-primary">${t.price.toFixed(2)} <span className="font-sans text-base font-normal text-slate-600">once</span></p>
              <TickList className="mt-4 flex-1" items={[t.includes, 'Read online or download', 'No subscription']} />
            </div>
          ))}
        </div>
        <Link href="/auth/register?next=/dashboard/essay-library" className="btn-primary mt-8 inline-flex items-center gap-2 !px-6 !py-3 text-base">Make a free account <Arrow /></Link>
      </section>

      <section className="mx-auto max-w-3xl px-6 py-12 lg:py-16">
        <h2 className="mb-6 text-3xl font-semibold sm:text-4xl">Questions about the library</h2>
        <Faqs items={FAQS} />
        <p className="mt-6 text-slate-700">Writing yours now? Read <Link href="/guides/common-app-essay" className="font-medium underline underline-offset-4">how to write your Common App essay</Link>, then try the <Link href="/essay-checker" className="font-medium underline underline-offset-4">free essay checker</Link>.</p>
      </section>

      <PageFinale title={<>Then write <Swipe>your own</Swipe></>} text="Examples show what’s possible. A mentor can help you find the story only you can tell.">
        <Link href="/auth/register?next=/dashboard/essay-library" className="btn-primary inline-flex items-center gap-2 !px-6 !py-3 text-base">Read the free essays <Arrow /></Link>
        <Link href="/contact" className="btn-secondary !px-6 !py-3 text-base">Book a free call</Link>
      </PageFinale>
    </>
  );
}

/* One line from each page's excerpts, already checked there. */
const TEASERS: Record<string, string> = {
  'uc-personal-insight-questions': 'Fire has always terrified me.',
  'common-app': 'I wrote my first book in the second grade.',
  'supplemental-essays': 'I hate my alarm clock.',
};

export const getStaticProps: GetStaticProps<Props> = async () => {
  const data: any = (await import('../data/sampleEssays.json')).default;
  const { buildPremiumMap } = await import('../lib/essayAccess');
  const { ESSAY_TIERS } = await import('../lib/paypal');
  const essays: { id: string; school: string; schoolSlug: string; promptLabel?: string; prompt?: string }[] = Array.isArray(data) ? data : Array.isArray(data.essays) ? data.essays : Object.values(data).find(Array.isArray) as any;
  const counts = new Map<string, number>();
  for (const e of essays) counts.set(e.school, (counts.get(e.school) || 0) + 1);
  return { props: {
    total: essays.length,
    free: Array.from(buildPremiumMap(essays).values()).filter((premium) => !premium).length,
    schools: Array.from(counts, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    excerpts: EXCERPT_PAGES.map((x) => ({ slug: x.slug, name: x.name, count: x.excerpts.length, quote: TEASERS[x.slug] })),
    tiers: [ESSAY_TIERS.uc, ESSAY_TIERS.all].map((t) => ({ id: t.id, name: t.name, price: t.priceUsd, includes: t.includes })),
  } };
};
