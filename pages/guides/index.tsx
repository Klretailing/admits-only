import Link from 'next/link';
import Seo, { SITE, breadcrumbs } from '../../components/site/Seo';
import { Reveal, spotlight } from '../../components/home/fx';
import { PageHero, Swipe, PageFinale, Arrow } from '../../components/site/PageKit';
import { Ico, ChatsCircle, CalendarCheck, PenNib, Coins, type PhosphorIcon, type Tone } from '../../components/icons';
import { GUIDES, minutesToRead, type Guide } from '../../lib/guides';

const TOPICS: { name: Guide['topic']; icon: PhosphorIcon; tone: Tone; line: string }[] = [
  { name: 'Getting help', icon: ChatsCircle, tone: 'peach', line: 'Who can help, what it costs, and what to do if you’re starting late.' },
  { name: 'Applying', icon: CalendarCheck, tone: 'sky', line: 'Your list, your deadlines, and which round to apply in.' },
  { name: 'Essays', icon: PenNib, tone: 'lavender', line: 'Writing something that sounds like you.' },
  { name: 'Paying for it', icon: Coins, tone: 'mint', line: 'Aid forms, dates, and comparing offers.' },
];

export default function Guides() {
  return (
    <>
      <Seo
        title="College Advice: Free, Plain-Spoken Guides | AdmitsOnly"
        heading="College advice, in plain words"
        description="Free college advice for students and parents: building a college list, early decision, essays, financial aid, and how to choose a college advisor."
        jsonLd={[
          breadcrumbs([['Home', '/'], ['College advice', '/guides']]),
          { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: GUIDES.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/guides/${g.slug}`, name: g.title })) },
        ]}
      />
      <PageHero
        pill="Free guides"
        title={<>College advice, in <Swipe>plain words</Swipe></>}
        lead="Short guides for students and parents. Each one opens with the answer, then explains it. No sign-up needed."
      />
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-6 pb-14 lg:grid-cols-2 lg:gap-x-8 lg:gap-y-16 lg:pb-20">
        {TOPICS.map((t) => {
          const guides = GUIDES.filter((g) => g.topic === t.name);
          return (
          <section key={t.name} className={guides.length > 1 ? 'lg:col-span-2' : ''}>
            <div className="flex items-center gap-4">
              <span className={`home-tile tone-${t.tone} h-12 w-12 flex-none rounded-2xl`}><Ico icon={t.icon} tone={t.tone} size={24} /></span>
              <div>
                <h2 className="text-2xl font-semibold leading-tight sm:text-3xl">{t.name}</h2>
                <p className="mt-0.5 text-slate-600">{t.line}</p>
              </div>
            </div>
            <div className={`mt-6 grid grid-cols-1 gap-4 ${guides.length > 1 ? 'md:grid-cols-2 lg:grid-cols-3' : ''}`}>
              {guides.map((g, i) => (
                <Reveal key={g.slug} delay={i * 80} className="h-full">
                  <Link href={`/guides/${g.slug}`} onPointerMove={spotlight} className={`home-spot tone-${t.tone} flex h-full flex-col rounded-[24px] border border-ink/[0.08] bg-card p-6`}>
                    <span className="font-display text-xl font-semibold leading-snug text-primary">{g.title}</span>
                    <span className="mt-2 flex-1 text-[15.5px] leading-relaxed text-slate-600">{g.short}</span>
                    <span className="mt-4 text-[14px] font-medium text-slate-700">{minutesToRead(g)} minute read <Arrow /></span>
                  </Link>
                </Reveal>
              ))}
            </div>
          </section>
          );
        })}
      </div>
      <PageFinale title={<>Rather ask a <Swipe>person</Swipe>?</>} text="Book a free 30-minute call. We’ll listen first, and tell you honestly if you don’t need us.">
        <Link href="/contact" className="btn-primary inline-flex items-center gap-2 !px-6 !py-3 text-base">Book a free call <Arrow /></Link>
        <Link href="/college-planner" className="btn-secondary !px-6 !py-3 text-base">See the free planner</Link>
      </PageFinale>
    </>
  );
}
