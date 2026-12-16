import { useEffect, useRef, useState } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { categoryById, hostOf, type NewsItem } from '../../lib/news/shared';
import { Ico, ArrowSquareOut, CalendarBlank, GraduationCap, MapPin, X } from '../icons';

/* Pieces shared by the dashboard news column, the News page and the admin
   page: the category tag, date wording, the feed fetch, and the drawer a
   story opens in. */

export interface NewsFeed { edition: { weekOf: string; publishedAt: string | null } | null; editions: string[]; items: NewsItem[] }

/** "Dec 13" (or "Dec 13, 2025" when it isn't this year). Dates are calendar days, read in UTC. */
export function dayLabel(day: string, opts: { weekday?: boolean } = {}): string {
  const d = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return day;
  const sameYear = d.getUTCFullYear() === new Date().getUTCFullYear();
  return d.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }), ...(opts.weekday ? { weekday: 'short' } : {}) });
}

export function CategoryTag({ category, short = false }: { category: string; short?: boolean }) {
  const c = categoryById(category);
  if (!c) return null;
  return <span className={`hl-tag tone-${c.tone}`}>{short ? c.short : c.label}</span>;
}

export function ForYouBadge() {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink border border-ink/30 rounded-md px-1.5 leading-[1.35rem]">
      <Ico icon={GraduationCap} size={12} /> On your list
    </span>
  );
}

/** Most useful first: stories about the student's own schools, then the
 *  top stories, then the rest in category order. */
export function rankItems(items: NewsItem[]): NewsItem[] {
  return items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => Number(!!b.it.forYou) - Number(!!a.it.forYou) || b.it.importance - a.it.importance || a.i - b.i)
    .map((x) => x.it);
}

export function useNewsFeed(week?: string) {
  const [feed, setFeed] = useState<NewsFeed | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setFailed(false);
    fetch(week ? `/api/news?week=${encodeURIComponent(week)}` : '/api/news')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: NewsFeed) => { if (live) setFeed(d); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [week]);
  return { feed, failed };
}

/** One story, opened from the column or the News page. */
export function NewsDrawer({ item, onClose, onPrev, onNext }: { item: NewsItem | null; onClose: () => void; onPrev?: () => void; onNext?: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  useEscapeKey(!!item, onClose);
  useEffect(() => { if (item) panel.current?.focus(); }, [item]);
  if (!item) return null;
  const paragraphs = item.summary.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <>
      <div className="modal-backdrop z-40 transition-opacity" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="news-drawer-title"
        className="news-drawer fixed right-0 top-0 bottom-0 w-full max-w-xl bg-white z-50 slideover-panel overflow-y-auto outline-none"
      >
        <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-3 z-10 flex items-center justify-between gap-3">
          <CategoryTag category={item.category} />
          <div className="flex items-center gap-1">
            {onPrev && <button onClick={onPrev} className="px-2 py-1 rounded-lg text-xs font-semibold text-slate-500 hover:bg-slate-100">← Previous</button>}
            {onNext && <button onClick={onNext} className="px-2 py-1 rounded-lg text-xs font-semibold text-slate-500 hover:bg-slate-100">Next →</button>}
            <button aria-label="Close" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-700">
              <Ico icon={X} size={18} />
            </button>
          </div>
        </div>

        <article className="px-6 py-6 space-y-5">
          <header>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1"><Ico icon={MapPin} size={13} /> {item.region}</span>
              <span>For {item.audience === 'Everyone' ? 'everyone' : item.audience.toLowerCase()}</span>
              {item.forYou && <ForYouBadge />}
            </div>
            <h2 id="news-drawer-title" className="mt-2 text-xl sm:text-2xl font-bold font-display text-primary leading-snug">{item.title}</h2>
            {item.dek && <p className="mt-2 text-[15px] text-slate-600 leading-relaxed">{item.dek}</p>}
          </header>

          <div className="space-y-3 text-[15px] leading-relaxed text-slate-700">
            {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          </div>

          {item.whyItMatters && (
            <div className="why-note rounded-r-xl px-4 py-3">
              <p className="note text-[18px] text-slate-600 leading-none">Why it matters to you</p>
              <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{item.whyItMatters}</p>
            </div>
          )}

          {item.keyDates.length > 0 && (
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Key dates</h3>
              <ul className="space-y-1.5">
                {item.keyDates.map((d) => (
                  <li key={d.date + d.label} className="flex items-start gap-2.5 text-sm">
                    <Ico icon={CalendarBlank} size={16} tone="peach" className="mt-0.5 flex-shrink-0" />
                    <span><span className="font-semibold text-primary">{dayLabel(d.date, { weekday: true })}</span> <span className="text-slate-600">· {d.label}</span></span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {item.schools.length > 0 && (
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Schools</h3>
              <div className="flex flex-wrap gap-1.5">
                {item.schools.map((s) => <span key={s} className="text-xs font-medium text-slate-600 border border-slate-200 rounded-md px-2 py-0.5">{s}</span>)}
              </div>
            </section>
          )}

          <section>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Read the sources</h3>
            <ul className="space-y-2">
              {item.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-2.5 rounded-xl border border-slate-100 px-3 py-2.5 hover:border-slate-300">
                    <Ico icon={ArrowSquareOut} size={16} className="mt-0.5 flex-shrink-0 text-slate-400" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-primary group-hover:underline line-clamp-2">{s.title || hostOf(s.url)}</span>
                      <span className="block text-xs text-slate-500">{s.publisher || hostOf(s.url)}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <p className="text-xs text-slate-400 leading-relaxed border-t border-slate-100 pt-4">
            Summarized with AI from the sources above and written for students. Dates and numbers can change, so check the official page before you act on them.
          </p>
        </article>
      </div>
    </>
  );
}

/** Drawer state plus previous/next within a list. */
export function useDrawer(list: NewsItem[]) {
  const [openId, setOpenId] = useState<string | null>(null);
  const idx = openId ? list.findIndex((i) => i.id === openId) : -1;
  return {
    open: (id: string) => setOpenId(id),
    drawer: (
      <NewsDrawer
        item={idx >= 0 ? list[idx] : null}
        onClose={() => setOpenId(null)}
        onPrev={idx > 0 ? () => setOpenId(list[idx - 1].id) : undefined}
        onNext={idx >= 0 && idx < list.length - 1 ? () => setOpenId(list[idx + 1].id) : undefined}
      />
    ),
  };
}
