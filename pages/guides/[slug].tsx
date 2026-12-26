import type { GetStaticPaths, GetStaticProps } from 'next';
import Link from 'next/link';
import Seo, { SITE, ORGANIZATION, breadcrumbs, faqLd } from '../../components/site/Seo';
import Faqs from '../../components/site/Faqs';
import GuideBody from '../../components/site/GuideBody';
import { Arrow, Wash } from '../../components/site/PageKit';
import { GUIDES, guideBySlug, minutesToRead, prettyDate, type Guide } from '../../lib/guides';

const anchor = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function GuidePage({ guide, related }: { guide: Guide; related: Pick<Guide, 'slug' | 'title' | 'short'>[] }) {
  const url = `/guides/${guide.slug}`;
  return (
    <>
      <Seo
        title={`${guide.search} | AdmitsOnly`}
        heading={guide.title}
        description={guide.description}
        type="article"
        jsonLd={[
          {
            '@context': 'https://schema.org', '@type': 'Article', headline: guide.title, description: guide.description,
            dateModified: guide.updated, mainEntityOfPage: `${SITE}${url}`, author: ORGANIZATION, publisher: ORGANIZATION,
          },
          breadcrumbs([['Home', '/'], ['College advice', '/guides'], [guide.title, url]]),
          faqLd(guide.faqs),
        ]}
      />
      <header className="home-hero overflow-hidden">
        <Wash />
        <div className="mx-auto max-w-3xl px-6 pb-10 pt-10 lg:pb-14 lg:pt-16">
          <nav aria-label="Breadcrumb" className="text-[14px] text-slate-600">
            <Link href="/guides" className="underline underline-offset-4">College advice</Link> <span aria-hidden>/</span> {guide.topic}
          </nav>
          <h1 className="mt-4 text-[2.1rem] font-semibold leading-[1.1] text-primary sm:text-[2.9rem]">{guide.title}</h1>
          <p className="mt-4 text-[14px] text-slate-600">Updated {prettyDate(guide.updated)} · {minutesToRead(guide)} minute read</p>
          <div className="mt-7 rounded-[24px] border border-ink/[0.08] bg-card p-6">
            <p className="note text-[21px] leading-none text-slate-600">the short answer</p>
            <p className="mt-2 text-[17.5px] leading-relaxed text-primary">{guide.answer}</p>
          </div>
        </div>
      </header>

      <article className="mx-auto max-w-3xl px-6 pb-14">
        <nav aria-label="On this page" className="border-b border-ink/[0.08] pb-6">
          <ul className="flex flex-wrap gap-2 text-[14px]">
            {guide.sections.map((s) => (
              <li key={s.h}><a href={`#${anchor(s.h)}`} className="inline-block rounded-full border border-ink/10 bg-card px-3 py-1.5 text-slate-700 transition-colors hover:border-ink/30">{s.h}</a></li>
            ))}
          </ul>
        </nav>

        {guide.sections.map((s) => (
          <section key={s.h} id={anchor(s.h)} className="scroll-mt-24 pt-10">
            <h2 className="text-[1.7rem] font-semibold leading-tight sm:text-3xl">{s.h}</h2>
            <GuideBody blocks={s.body} />
          </section>
        ))}

        <aside className="home-tint tone-mint mt-12 rounded-[28px] p-7 sm:p-8">
          <p className="text-xl font-semibold leading-snug text-primary">{guide.next.text}</p>
          <Link href={guide.next.href} className="btn-primary mt-5 inline-flex items-center gap-2 !px-6 !py-3 text-base">{guide.next.label} <Arrow /></Link>
        </aside>

        <section className="pt-12">
          <h2 className="mb-5 text-[1.7rem] font-semibold sm:text-3xl">Common questions</h2>
          <Faqs items={guide.faqs} />
        </section>

        {guide.sources && (
          <section className="pt-10">
            <h2 className="text-lg font-semibold">Sources</h2>
            <ul className="mt-3 space-y-2 text-[15px]">
              {guide.sources.map(([name, href]) => (
                <li key={href}><a href={href} target="_blank" rel="noopener noreferrer" className="break-words text-slate-700 underline underline-offset-4">{name}</a></li>
              ))}
            </ul>
          </section>
        )}

        <section className="pt-12">
          <h2 className="mb-5 text-[1.7rem] font-semibold sm:text-3xl">Read next</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={`/guides/${r.slug}`} className="block h-full rounded-[20px] border border-ink/[0.08] bg-card p-5 transition-colors hover:border-ink/25">
                  <span className="block font-semibold leading-snug text-primary">{r.title}</span>
                  <span className="mt-1.5 block text-[14.5px] text-slate-600">{r.short}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </article>
    </>
  );
}

export const getStaticPaths: GetStaticPaths = () => ({ paths: GUIDES.map((g) => ({ params: { slug: g.slug } })), fallback: false });

export const getStaticProps: GetStaticProps = ({ params }) => {
  const guide = guideBySlug(String(params?.slug));
  if (!guide) return { notFound: true };
  const related = guide.related.map((s) => guideBySlug(s)).filter((g): g is Guide => !!g).map(({ slug, title, short }) => ({ slug, title, short }));
  return { props: { guide, related } };
};
