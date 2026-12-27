import type { GetServerSideProps } from 'next';
import { GUIDES } from '../lib/guides';
import { EXCERPT_PAGES } from '../lib/essayExcerpts';

/* The list of pages we want search engines to visit. Guides add themselves,
   with the day each one was last updated. */
const SITE = 'https://www.admitsonly.com';
const PAGES = ['/', '/college-planner', '/essay-checker', '/essay-examples', '/guides', '/consulting', '/services', '/contact', '/about', '/faq', '/newsletter', '/auth/register', '/privacy', '/terms'];

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const urls = [
    ...PAGES.map((p) => `  <url><loc>${SITE}${p}</loc></url>`),
    ...EXCERPT_PAGES.map((p) => `  <url><loc>${SITE}/essay-examples/${p.slug}</loc><lastmod>${p.updated}</lastmod></url>`),
    ...GUIDES.map((g) => `  <url><loc>${SITE}/guides/${g.slug}</loc><lastmod>${g.updated}</lastmod></url>`),
  ];
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=86400');
  res.write(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
  res.end();
  return { props: {} };
};

export default function Sitemap() { return null; }
