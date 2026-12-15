import Head from 'next/head';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { useEffect, useMemo, useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import PageHeader from '../../components/PageHeader';
import { Ico, CalendarBlank, MapPin, Newspaper } from '../../components/icons';
import { CategoryTag, ForYouBadge, dayLabel, rankItems, useDrawer, useNewsFeed } from '../../components/news/NewsBits';
import { NEWS_CATEGORIES, type NewsItem } from '../../lib/news/shared';

/* Sunday Notes, the whole edition: every story by category, earlier weeks
   one menu away. A story opens in the same drawer as on the overview. */

function StoryCard({ item, onOpen, big = false }: { item: NewsItem; onOpen: () => void; big?: boolean }) {
  const next = item.keyDates[0];
  return (
    <button onClick={onOpen} className="w-full h-full text-left bg-white rounded-2xl border border-slate-100 surface surface-interactive p-5 group flex flex-col">
      <div className="flex flex-wrap items-center gap-1.5">
        <CategoryTag category={item.category} short />
        {item.importance === 3 && <span className="text-[11px] font-semibold text-slate-500">Top story</span>}
        {item.forYou && <ForYouBadge />}
      </div>
      <h3 className={`mt-2 font-bold font-display text-primary leading-snug group-hover:underline ${big ? 'text-lg' : 'text-[15px]'}`}>{item.title}</h3>
      {item.dek && <p className="mt-1 text-sm text-slate-600 leading-relaxed line-clamp-3">{item.dek}</p>}
      <div className="mt-auto pt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1"><Ico icon={MapPin} size={12} /> {item.region}</span>
        {next && <span className="inline-flex items-center gap-1"><Ico icon={CalendarBlank} size={12} /> {dayLabel(next.date)}: {next.label}</span>}
      </div>
    </button>
  );
}

export default function NewsPage() {
  const { status } = useSession();
  const router = useRouter();
  const [week, setWeek] = useState<string | undefined>(undefined);
  const { feed, failed } = useNewsFeed(week);
  const cat = typeof router.query.c === 'string' ? router.query.c : 'all';

  useEffect(() => { if (status === 'unauthenticated') router.push('/auth/login'); }, [status, router]);

  const items = useMemo(() => feed?.items || [], [feed]);
  const cats = useMemo(() => NEWS_CATEGORIES.filter((c) => items.some((i) => i.category === c.id)), [items]);
  const mine = useMemo(() => items.filter((i) => i.forYou), [items]);
  const top = useMemo(() => rankItems(items).filter((i) => i.importance === 3 && !i.forYou).slice(0, 2), [items]);

  // The order the drawer steps through matches what's on screen.
  const ordered = useMemo(() => {
    if (cat === 'mine') return mine;
    if (cat !== 'all') return items.filter((i) => i.category === cat);
    const seen = new Set<string>();
    const out: NewsItem[] = [];
    for (const i of [...mine, ...top, ...cats.flatMap((c) => items.filter((x) => x.category === c.id))]) if (!seen.has(i.id)) { seen.add(i.id); out.push(i); }
    return out;
  }, [cat, items, mine, top, cats]);
  const { open, drawer } = useDrawer(ordered);

  const setCat = (c: string) => router.replace({ pathname: '/dashboard/news', query: c === 'all' ? {} : { c } }, undefined, { shallow: true });
  const shownIds = new Set<string>();
  const section = (title: string, blurb: string | null, list: NewsItem[], big = false) => {
    const fresh = list.filter((i) => !shownIds.has(i.id));
    fresh.forEach((i) => shownIds.add(i.id));
    if (!fresh.length) return null;
    return (
      <section key={title} className="space-y-3">
        <div>
          <h2 className="text-lg font-bold font-display text-primary">{title}</h2>
          {blurb && <p className="text-sm text-slate-500">{blurb}</p>}
        </div>
        <div className={`grid gap-4 ${big ? 'md:grid-cols-2' : 'md:grid-cols-2 2xl:grid-cols-3'}`}>
          {fresh.map((i) => <StoryCard key={i.id} item={i} big={big} onOpen={() => open(i.id)} />)}
        </div>
      </section>
    );
  };

  return (
    <DashboardLayout>
      <Head><title>News | AdmitsOnly</title></Head>
      <PageHeader
        eyebrow="Sunday Notes"
        title="This week in admissions"
        icon={<Ico icon={Newspaper} size={22} />}
        subtitle={feed?.edition
          ? `Week of ${dayLabel(feed.edition.weekOf)} · ${items.length} stories · a new edition every Sunday morning`
          : 'Admit rates, deadlines, new programs and what changed at colleges, every Sunday.'}
        actions={feed && feed.editions.length > 1 ? (
          <label className="flex items-center gap-2 text-sm text-slate-500">
            <span>Edition</span>
            <select
              value={feed.edition?.weekOf || ''}
              onChange={(e) => setWeek(e.target.value === feed.editions[0] ? undefined : e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-primary"
            >
              {feed.editions.map((w, i) => <option key={w} value={w}>{i === 0 ? `This week (${dayLabel(w)})` : `Week of ${dayLabel(w)}`}</option>)}
            </select>
          </label>
        ) : undefined}
      />

      {failed ? (
        <p className="text-sm text-slate-500">The news didn&apos;t load. Refresh the page to try again.</p>
      ) : !feed ? (
        <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="h-40 rounded-2xl bg-slate-100 animate-pulse" />)}</div>
      ) : !feed.edition ? (
        <div className="bg-white rounded-2xl border border-slate-100 surface p-8 text-center max-w-xl">
          <span className="mx-auto w-12 h-12 rounded-xl sticker-butter flex items-center justify-center"><Newspaper size={22} weight="duotone" aria-hidden="true" /></span>
          <h2 className="mt-4 text-lg font-bold font-display text-primary">The first edition is on its way</h2>
          <p className="mt-2 text-sm text-slate-500 leading-relaxed">Every Sunday morning we read the week&apos;s admissions and education news and write it up for students, with links to every source. It will appear here and on your overview.</p>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="-mx-1 px-1 flex gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible pb-1" role="tablist" aria-label="News categories">
            {[{ id: 'all', short: 'All stories', n: items.length }, ...(mine.length ? [{ id: 'mine', short: 'Your schools', n: mine.length }] : []), ...cats.map((c) => ({ id: c.id, short: c.label, n: items.filter((i) => i.category === c.id).length }))].map((c) => (
              <button
                key={c.id}
                role="tab"
                aria-selected={cat === c.id}
                onClick={() => setCat(c.id)}
                className={`text-sm font-semibold rounded-full px-3 py-1.5 border whitespace-nowrap transition-colors ${cat === c.id ? 'bg-ink text-paper border-ink' : 'border-slate-200 text-slate-600 hover:border-slate-400 bg-white'}`}
              >
                {c.short} <span className={cat === c.id ? 'opacity-70' : 'text-slate-400'}>{c.n}</span>
              </button>
            ))}
          </div>

          {cat === 'all' ? (
            <>
              {section('About your schools', 'Stories that name a college on your application list.', mine, true)}
              {section('Top stories', null, top, true)}
              {cats.map((c) => section(c.label, c.blurb, items.filter((i) => i.category === c.id)))}
            </>
          ) : cat === 'mine' ? (
            section('About your schools', 'Stories that name a college on your application list.', mine, true)
          ) : (
            (() => { const c = NEWS_CATEGORIES.find((x) => x.id === cat); return c ? section(c.label, c.blurb, items.filter((i) => i.category === c.id)) : <p className="text-sm text-slate-500">Nothing in that category this week.</p>; })()
          )}

          <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
            Sunday Notes is researched and summarized with AI from public news and official sources, and every story links to them. Dates and numbers can change, so check the official page before you act on them.
          </p>
        </div>
      )}
      {drawer}
    </DashboardLayout>
  );
}
