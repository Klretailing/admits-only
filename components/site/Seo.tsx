import Head from 'next/head';

export const SITE = 'https://www.admitsonly.com';

/** Everything a search result or a link preview needs for one page. The
    layout sets site-wide defaults; the matching keys here replace them.
    `title` is the search-result title, `heading` a shorter one for previews. */
export default function Seo({ title, description, heading, type = 'website', jsonLd, noindex }: {
  title: string; description: string; heading?: string; type?: 'website' | 'article'; jsonLd?: object | object[]; noindex?: boolean;
}) {
  const preview = heading || title;
  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />
      {noindex && <meta name="robots" content="noindex" />}
      <meta property="og:type" key="og:type" content={type} />
      <meta property="og:title" key="og:title" content={preview} />
      <meta property="og:description" key="og:description" content={description} />
      <meta name="twitter:title" key="twitter:title" content={preview} />
      <meta name="twitter:description" key="twitter:description" content={description} />
      {jsonLd && <script type="application/ld+json" key="jsonld" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />}
    </Head>
  );
}

/** The company, for structured data. Only facts the owner has confirmed. */
export const ORGANIZATION = {
  '@type': 'EducationalOrganization',
  '@id': `${SITE}/#organization`,
  name: 'AdmitsOnly',
  url: SITE,
  logo: `${SITE}/apple-touch-icon.png`,
  email: 'info@admitsonly.com',
  areaServed: 'US',
  description: 'A free college planner for grades 9 to 12, and one-on-one college consulting for families.',
};

export const breadcrumbs = (items: [string, string][]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${path}` })),
});

export const faqLd = (faqs: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});
