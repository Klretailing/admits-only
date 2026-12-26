import Link from 'next/link';
import { useMemo, useState } from 'react';
import { NEWS_CATEGORIES } from '../../lib/news/shared';
import { Ico, Newspaper } from '../icons';
import { CategoryTag, ForYouBadge, dayLabel, rankItems, useDrawer, useNewsFeed } from './NewsBits';

/* The small news column on the student and parent overviews: this week's Sunday Notes,
   five stories at a time, filterable by category. A story opens in a
   drawer; "All news" goes to the full page. */
export default function NewsColumn({ base = '/dashboard/news' }: { base?: string }) {
  const { feed, failed } = useNewsFeed();
  const [cat, setCat] = useState<string>('all');

  const items = useMemo(() => rankItems(feed?.items || []), [feed]);
  const cats = useMemo(() => NEWS_CATEGORIES.filter((c) => items.some((i) => i.category === c.id)), [items]);
  const shown = useMemo(() => (cat === 'all' ? items : items.filter((i) => i.category === cat)).slice(0, 5), [items, cat]);
  const { open, drawer } = useDrawer(shown);

  if (failed) return null;

  return (
    <section aria-labelledby="news-col-title" className="bg-white rounded-2xl border border-slate-100 surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl sticker-butter flex items-center justify-center flex-shrink-0"><Newspaper size={18} weight="duotone" aria-hidden="true" /></span>
          <div className="min-w-0">
            <h3 id="news-col-title" className="text-base font-bold font-display text-primary leading-tight">Sunday Notes</h3>
            <p className="text-xs text-slate-500">
              {feed?.edition ? `Week of ${dayLabel(feed.edition.weekOf)} · ${items.length} stories` : 'Admissions news, every Sunday'}
            </p>
          </div>
        </div>
        {feed?.edition && <Link href={base} className="text-sm font-semibold text-accent hover:underline flex-shrink-0">All news</Link>}
      </div>

      {!feed ? (
        <div className="mt-4 space-y-3" aria-hidden="true">
          {[0, 1, 2].map((i) => <div key={i} className="h-12 rounded-lg bg-slate-100 animate-pulse" />)}
        </div>
      ) : !feed.edition ? (
        <p className="mt-4 text-sm text-slate-500 leading-relaxed">
          Each Sunday this column fills with the week&apos;s admissions news, in plain words: admit rates, deadlines, new programs and what changed at colleges. The first edition is on its way.
        </p>
      ) : (
        <>
          {cats.length > 1 && (
            <div className="mt-4 -mx-1 px-1 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="News categories">
              {[{ id: 'all', short: 'All' }, ...cats].map((c) => (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={cat === c.id}
                  onClick={() => setCat(c.id)}
                  className={`text-xs font-semibold rounded-full px-2.5 py-1 border whitespace-nowrap transition-colors ${cat === c.id ? 'bg-ink text-paper border-ink' : 'border-slate-200 text-slate-600 hover:border-slate-400'}`}
                >
                  {c.short}
                </button>
              ))}
            </div>
          )}
          <ul className="mt-3 divide-y divide-slate-100">
            {shown.map((it) => (
              <li key={it.id}>
                <button onClick={() => open(it.id)} className="w-full text-left py-3 group">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CategoryTag category={it.category} short />
                    {it.forYou && <ForYouBadge />}
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-primary leading-snug group-hover:underline line-clamp-2">{it.title}</p>
                  {it.dek && <p className="mt-0.5 text-xs text-slate-500 leading-snug line-clamp-2">{it.dek}</p>}
                </button>
              </li>
            ))}
          </ul>
          {items.length > shown.length && (
            <Link href={cat === 'all' ? base : `${base}?c=${cat}`} className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary">
              <Ico icon={Newspaper} size={14} /> {cat === 'all' ? `See all ${items.length} stories` : 'More in this category'}
            </Link>
          )}
        </>
      )}
      {drawer}
    </section>
  );
}
