import type { GetStaticPaths, GetStaticProps } from 'next';
import Link from 'next/link';
import Seo, { SITE, ORGANIZATION, breadcrumbs, faqLd } from '../../components/site/Seo';
import Faqs from '../../components/site/Faqs';
import { rich } from '../../components/site/GuideBody';
import { Arrow, TickList, Wash } from '../../components/site/PageKit';
import type { Tone } from '../../components/icons';
import { EXCERPT_PAGES, checkExcerpt, excerptPage, type ExcerptPage } from '../../lib/essayExcerpts';
import { prettyDate } from '../../lib/guides';

/* Short excerpts from the library with a note on each. The quotes, and the
   rules for choosing them, are in lib/essayExcerpts.ts. */

type Page = Omit<ExcerptPage, 'match'>;
interface Props { page: Page; lengths: Record<string, number>; total: number; free: number; others: { slug: string; title: string }[] }

const TONES: Tone[] = ['butter', 'sky', 'mint', 'peach', 'lavender', 'blush'];

export default function ExcerptsPage({ page, lengths, total, free, others }: Props) {
  const url = `/essay-examples/${page.slug}`;
  return (
    <>
      <Seo
        title={`${page.search} | AdmitsOnly`}
        heading={page.title}
        description={page.description}
        type="article"
        jsonLd={[
          {
            '@context': 'https://schema.org', '@type': 'Article', headline: page.title, description: page.description,
            dateModified: page.updated, mainEntityOfPage: `${SITE}${url}`, author: ORGANIZATION, publisher: ORGANIZATION,
          },
          breadcrumbs([['Home', '/'], ['Essay examples', '/essay-examples'], [page.name, url]]),
          faqLd(page.faqs),
        ]}
      />
      <header className="home-hero overflow-hidden">
        <Wash />
        <div className="mx-auto max-w-3xl px-6 pb-10 pt-10 lg:pb-14 lg:pt-16">
          <nav aria-label="Breadcrumb" className="text-[14px] text-slate-600">
            <Link href="/essay-examples" className="underline underline-offset-4">Essay examples</Link> <span aria-hidden>/</span> {page.name}
          </nav>
          <h1 className="mt-4 text-[2.1rem] font-semibold leading-[1.1] text-primary sm:text-[2.9rem]">{page.title}</h1>
          <p className="mt-4 text-[14px] text-slate-600">Updated {prettyDate(page.updated)} · {page.excerpts.length} short excerpts by admitted students, names removed</p>
          <div className="mt-7 rounded-[24px] border border-ink/[0.08] bg-card p-6">
            <p className="note text-[21px] leading-none text-slate-600">the short answer</p>
            <p className="mt-2 text-[17.5px] leading-relaxed text-primary">{page.answer}</p>
          </div>
        </div>
      </header>

      <article className="mx-auto max-w-3xl px-6 pb-14">
        <nav aria-label="On this page" className="border-b border-ink/[0.08] pb-6">
          <ul className="flex flex-wrap gap-2 text-[14px]">
            {page.excerpts.map((x) => (
              <li key={x.id}><a href={`#${x.id}`} className="inline-block rounded-full border border-ink/10 bg-card px-3 py-1.5 text-slate-700 transition-colors hover:border-ink/30">{x.label}</a></li>
            ))}
          </ul>
        </nav>

        {page.excerpts.map((x, i) => (
          <section key={x.id} id={x.id} className="scroll-mt-24 pt-12">
            <p className="text-[14px] font-semibold text-slate-600">{x.label}</p>
            <h2 className="mt-1 text-[1.7rem] font-semibold leading-tight sm:text-3xl">{x.title}</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{x.prompt}</p>
            <figure className={`home-tint tone-${TONES[i % TONES.length]} mt-5 rounded-[24px] p-6 sm:p-7`}>
              <blockquote className="space-y-3 text-[18px] leading-relaxed text-primary sm:text-[19px]">
                {x.quote.split('\n\n').map((p) => <p key={p}>{p}</p>)}
              </blockquote>
              <figcaption className="mt-4 text-[14px] text-slate-700">From a {lengths[x.id]}-word essay</figcaption>
            </figure>
            <dl className="mt-5 space-y-4 text-[17px] leading-relaxed text-slate-700">
              <div><dt className="font-semibold text-primary">What it does</dt><dd className="mt-0.5">{x.does}</dd></div>
              <div><dt className="font-semibold text-primary">Try it</dt><dd className="mt-0.5">{x.tryIt}</dd></div>
            </dl>
          </section>
        ))}

        <section className="pt-14">
          <h2 className="text-[1.7rem] font-semibold leading-tight sm:text-3xl">{page.lessons.h}</h2>
          <TickList items={page.lessons.points.map((t) => rich(t))} className="mt-5 [&_li]:text-[16.5px]" />
        </section>

        <aside className="home-tint tone-mint mt-12 rounded-[28px] p-7 sm:p-8">
          <p className="text-xl font-semibold leading-snug text-primary">The library has {total} {page.libraryName}. {free} of them {free === 1 ? 'is' : 'are'} free to read in full with a free account.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/auth/register?next=/dashboard/essay-library" className="btn-primary inline-flex items-center gap-2 !px-6 !py-3 text-base">Read the free ones <Arrow /></Link>
            <Link href="/essay-checker" className="btn-secondary !px-6 !py-3 text-base">Check my own draft</Link>
          </div>
        </aside>

        <section className="pt-12">
          <h2 className="mb-5 text-[1.7rem] font-semibold sm:text-3xl">Common questions</h2>
          <Faqs items={page.faqs} />
          <p className="mt-6 text-[15px] leading-relaxed text-slate-600">Did you write one of these and want it taken down? <Link href="/contact" className="font-medium underline underline-offset-4">Tell us</Link> and we’ll remove it.</p>
        </section>

        {page.sources && (
          <section className="pt-10">
            <h2 className="text-lg font-semibold">Sources</h2>
            <ul className="mt-3 space-y-2 text-[15px]">
              {page.sources.map(([name, href]) => (
                <li key={href}><a href={href} target="_blank" rel="noopener noreferrer" className="break-words text-slate-700 underline underline-offset-4">{name}</a></li>
              ))}
            </ul>
          </section>
        )}

        <section className="pt-12">
          <h2 className="mb-5 text-[1.7rem] font-semibold sm:text-3xl">Read next</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[...others.map((o) => ({ href: `/essay-examples/${o.slug}`, title: o.title })), { href: '/guides/common-app-essay', title: 'How to write your Common App essay' }].map((r) => (
              <li key={r.href}>
                <Link href={r.href} className="block h-full rounded-[20px] border border-ink/[0.08] bg-card p-5 font-semibold leading-snug text-primary transition-colors hover:border-ink/25">{r.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      </article>
    </>
  );
}

export const getStaticPaths: GetStaticPaths = () => ({ paths: EXCERPT_PAGES.map((p) => ({ params: { slug: p.slug } })), fallback: false });

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  const found = excerptPage(String(params?.slug));
  if (!found) return { notFound: true };
  const { match, ...page } = found;
  const { essays } = (await import('../../data/sampleEssays.json')).default as { essays: { id: string; schoolSlug: string; essay: string; wordCount: number; promptLabel?: string; prompt?: string }[] };
  const { buildPremiumMap } = await import('../../lib/essayAccess');
  const premium = buildPremiumMap(essays);
  const byId = new Map(essays.map((e) => [e.id, e]));
  for (const x of page.excerpts) checkExcerpt(x, byId.get(x.id)?.essay);
  const mine = essays.filter((e) => match(e.schoolSlug));
  return { props: {
    page,
    lengths: Object.fromEntries(page.excerpts.map((x) => [x.id, byId.get(x.id)!.wordCount])),
    total: mine.length,
    free: mine.filter((e) => !premium.get(e.id)).length,
    others: EXCERPT_PAGES.filter((p) => p.slug !== page.slug).map(({ slug, title }) => ({ slug, title })),
  } };
};
