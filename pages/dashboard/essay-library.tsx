import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useEffect, useState, useMemo, useRef } from 'react';
import Head from 'next/head';
import DashboardLayout from '../../components/DashboardLayout';
import PageHeader from '../../components/PageHeader';
import EssayCheckout from '../../components/EssayCheckout';
import { useEscapeKey } from '../../hooks/useEscapeKey';

/* ── Types (mirror /api/sample-essays) ── */
interface EssayMeta {
  id: string;
  school: string;
  schoolSlug: string;
  essayType: string;
  promptLabel: string;
  prompt: string;
  wordCount: number;
  preview: string;
  premium?: boolean;
  locked?: boolean;
}
interface SchoolBucket {
  school: string;
  schoolSlug: string;
  count: number;
  essays: EssayMeta[];
}
interface FullEssay extends EssayMeta {
  essay: string;
}
interface AccessInfo {
  all: boolean;
  schools: string[];
}
/* Reader response wrapper from /api/sample-essays?id= */
interface ReaderDoc {
  essay: FullEssay;
  locked: boolean;
  unlocked?: boolean;
  previewFraction?: number;
  fullWordCount?: number;
}
const UC_SLUG = 'university-of-california';

const TYPE_COLORS: Record<string, string> = {
  'Personal Statement': 'bg-indigo-50 text-indigo-600',
  'UC Personal Insight': 'bg-amber-50 text-amber-600',
  'Supplemental Essay': 'bg-emerald-50 text-emerald-600',
  'Short Answer': 'bg-sky-50 text-sky-600',
};

function typeColor(t: string): string {
  return TYPE_COLORS[t] || 'bg-slate-100 text-slate-500';
}

export default function EssaySamples() {
  const { data: session, status } = useSession();
  // PayPal account holders must be 18+. Students under 18 confirm a parent or
  // guardian is completing (or allowing) the purchase before buttons appear.
  const buyerIsMinor = !!(session?.user as any)?.minor;
  const [guardianOk, setGuardianOk] = useState(false);
  const router = useRouter();
  const [buckets, setBuckets] = useState<SchoolBucket[]>([]);
  const [total, setTotal] = useState(0);
  const [access, setAccess] = useState<AccessInfo>({ all: false, schools: [] });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [showAll, setShowAll] = useState<Record<string, boolean>>({});
  const PAGE = 24; // cap rendered cards per bucket to keep the DOM light

  const [reader, setReader] = useState<ReaderDoc | null>(null);
  useEscapeKey(!!reader, () => setReader(null));
  const [loadingDoc, setLoadingDoc] = useState(false);

  const [purchased, setPurchased] = useState(false); // just-purchased confirmation
  const [purchasedScope, setPurchasedScope] = useState<string>('all');
  const [plans, setPlans] = useState(false); // the "open the whole library" window
  useEscapeKey(plans && !reader, () => setPlans(false));

  /* Read inside the payment callback, which outlives a render */
  const readerRef = useRef<ReaderDoc | null>(null);

  const applyReader = (doc: ReaderDoc | null) => {
    readerRef.current = doc;
    setReader(doc);
  };

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/login');
  }, [status, router]);

  const loadIndex = async () => {
    const r = await fetch('/api/sample-essays');
    const d = await r.json();
    setBuckets(d.buckets || []);
    setTotal(d.total || 0);
    if (d.access) setAccess(d.access);
    return d;
  };

  useEffect(() => {
    if (status !== 'authenticated') return;
    loadIndex()
      // Schools start closed: opening the first one by default put 100+
      // essay cards above the list of schools, and the search box finds
      // anything faster than scrolling.
      .then(() => {})
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [status]);

  const openEssay = async (id: string) => {
    setLoadingDoc(true);
    setPurchased(false);
    try {
      const res = await fetch(`/api/sample-essays?id=${encodeURIComponent(id)}`);
      const data = await res.json();
      if (data.essay) applyReader(data as ReaderDoc);
    } catch {
      /* silent */
    }
    setLoadingDoc(false);
  };

  const closeReader = () => {
    applyReader(null);
    setPurchased(false);
  };

  /* After a payment: refresh what is open, and reopen the essay being read. */
  const onBought = async (scope: string) => {
    setPlans(false);
    setPurchased(true);
    setPurchasedScope(scope);
    setAccess((a) => (scope === 'all' ? { ...a, all: true } : { ...a, schools: Array.from(new Set([...(a.schools || []), scope])) }));
    try { await loadIndex(); } catch { /* ignore */ }
    const cur = readerRef.current;
    if (!cur?.essay?.id) return;
    try {
      const d = await (await fetch(`/api/sample-essays?id=${encodeURIComponent(cur.essay.id)}`)).json();
      if (d.essay) applyReader(d as ReaderDoc);
    } catch { /* ignore */ }
  };

  // Filter buckets/essays by the search query
  const filtered = useMemo(() => {
    if (!search.trim()) return buckets;
    const q = search.toLowerCase();
    return buckets
      .map((b) => {
        const schoolHit = b.school.toLowerCase().includes(q);
        const essays = schoolHit
          ? b.essays
          : b.essays.filter(
              (e) =>
                e.essayType.toLowerCase().includes(q) ||
                e.promptLabel.toLowerCase().includes(q) ||
                e.prompt.toLowerCase().includes(q) ||
                e.preview.toLowerCase().includes(q),
            );
        return { ...b, essays, count: essays.length };
      })
      .filter((b) => b.essays.length > 0);
  }, [buckets, search]);

  // When searching, expand everything that matched
  const isExpanded = (slug: string) => (search.trim() ? true : !!expanded[slug]);

  if (status !== 'authenticated') return null;

  const readerIsUc = reader?.essay?.schoolSlug === UC_SLUG;
  const openCount = buckets.reduce((n, b) => n + b.essays.filter((e) => !e.locked).length, 0);

  return (
    <DashboardLayout>
      <Head><title>Essay Samples | AdmitsOnly</title></Head>

      <div className="space-y-6">
        <PageHeader
          eyebrow="Essays"
          title="Essay Samples"
          subtitle={<>
            Real admissions essays with the names removed, sorted by the college and prompt each was written for.
          </>}
          actions={access.all ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              Full access
            </span>
          ) : undefined}
        />

        {purchased && !reader && (
          <p className="home-tint tone-mint rounded-[20px] px-5 py-4 text-[15px] font-semibold text-primary" role="status">
            {purchasedScope === 'all' ? 'Thank you. Every essay in the library is open.' : 'Thank you. Every University of California essay is open.'}
          </p>
        )}

        {/* What is free, what isn't, and the price, before anyone opens a locked essay. */}
        {!loading && total > 0 && !access.all && (
          <section aria-labelledby="library-plans" className="home-tint tone-lavender rounded-[24px] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <h2 id="library-plans" className="text-xl font-semibold">{openCount} of {total} essays are open to you</h2>
              <p className="mt-1 text-[15px] text-slate-700 leading-relaxed">Read those first. If they help, you can open the rest with one payment. No subscription.</p>
            </div>
            <button type="button" onClick={() => setPlans(true)} className="btn-primary">See prices</button>
          </section>
        )}

        {/* Search */}
        <div className="relative">
          <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by school, prompt, or topic…"
            className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
          />
        </div>

        {/* Body */}
        {loading ? (
          <div className="text-center py-16 text-slate-400 text-sm">Loading essay samples…</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-accent/10 flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
            </div>
            <h3 className="text-lg font-bold text-primary">
              {search ? 'No essays match your search' : 'Essay samples coming soon'}
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              {search ? 'Try a different school or topic.' : 'A curated library of successful essays will appear here shortly.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((bucket) => {
              const open = isExpanded(bucket.schoolSlug);
              return (
                <div key={bucket.schoolSlug} className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                  {/* Accordion header */}
                  <button
                    onClick={() => setExpanded((p) => ({ ...p, [bucket.schoolSlug]: !p[bucket.schoolSlug] }))}
                    className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="w-9 h-9 rounded-xl bg-accent/10 flex items-center justify-center flex-shrink-0">
                      <svg className="w-4.5 h-4.5 text-accent" width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M12 14l9-5-9-5-9 5 9 5z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M12 14l6.16-3.42A12 12 0 0112 21a12 12 0 01-6.16-10.42L12 14z" /></svg>
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-primary truncate">{bucket.school}</h3>
                      <p className="text-xs text-slate-400">{bucket.count} {bucket.count === 1 ? 'essay' : 'essays'}</p>
                    </div>
                    <svg className={`w-5 h-5 text-slate-300 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                  </button>

                  {/* Accordion body — cap rendered cards to keep the DOM light on big buckets */}
                  {open && (() => {
                    const all = showAll[bucket.schoolSlug] || search.trim();
                    const visible = all ? bucket.essays : bucket.essays.slice(0, PAGE);
                    return (
                      <div className="px-3 pb-3">
                        <div className="grid gap-2 sm:grid-cols-2">
                          {visible.map((e) => {
                            const locked = !!e.locked;
                            const premium = !!e.premium;
                            return (
                              <button
                                key={e.id}
                                onClick={() => openEssay(e.id)}
                                className="text-left bg-white rounded-xl border border-slate-100 p-4 hover:border-accent/30 hover:shadow-sm transition-all group"
                              >
                                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${typeColor(e.essayType)}`}>{e.essayType}</span>
                                  {premium && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-600">
                                      {locked && (
                                        <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                                      )}
                                      Premium
                                    </span>
                                  )}
                                  <span className="text-[10px] text-slate-300 font-medium ml-auto">{e.wordCount} words</span>
                                </div>
                                {e.promptLabel && <h4 className="text-xs font-bold text-primary group-hover:text-accent transition-colors line-clamp-1">{e.promptLabel}</h4>}
                                <p className="text-[11px] text-slate-400 mt-1 line-clamp-3 leading-relaxed">{e.preview}</p>
                              </button>
                            );
                          })}
                        </div>
                        {!all && bucket.essays.length > PAGE && (
                          <button
                            onClick={() => setShowAll((p) => ({ ...p, [bucket.schoolSlug]: true }))}
                            className="mt-3 w-full py-2 text-xs font-semibold text-accent hover:bg-accent/5 rounded-lg transition-colors"
                          >
                            Show all {bucket.essays.length} essays
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        )}

        {/* Reader modal (view-only) */}
        {reader && (
          <div className="fixed inset-0 z-50 bg-slate-900/30 flex items-center justify-center p-4" onClick={closeReader}>
            <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
              <div className="p-6 border-b border-slate-100 flex-shrink-0">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 bg-accent/10 text-accent text-xs font-bold rounded-full">{reader.essay.school}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${typeColor(reader.essay.essayType)}`}>{reader.essay.essayType}</span>
                      {reader.locked && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-600">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                          Premium
                        </span>
                      )}
                    </div>
                    {reader.essay.prompt && <p className="text-xs text-slate-500 mt-2 italic leading-relaxed">&ldquo;{reader.essay.prompt}&rdquo;</p>}
                    <p className="text-[11px] text-slate-300 mt-2">
                      {reader.locked && reader.fullWordCount ? `${reader.fullWordCount} words` : `${reader.essay.wordCount} words`}
                    </p>
                  </div>
                  <button aria-label="Close essay" onClick={closeReader} className="text-slate-400 hover:text-slate-600 flex-shrink-0">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                {/* Just-purchased confirmation */}
                {purchased && !reader.locked && (
                  <div className="mx-6 mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3">
                    <svg className="w-4 h-4 text-emerald-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    <p className="text-xs font-semibold text-emerald-700">
                      {purchasedScope === 'all'
                        ? 'You now have full access to every essay. Enjoy the complete library.'
                        : 'Your UC Essay Vault is unlocked. Every University of California essay is now open.'}
                    </p>
                  </div>
                )}

                {/* Essay text (preview when locked, full otherwise) */}
                <div className="p-6 select-none">
                  <div className={reader.locked ? 'relative' : 'max-w-none'}>
                    {reader.essay.essay.split('\n').map((para, i) =>
                      para.trim() ? (
                        <p key={i} className="student-page text-[15px] text-slate-800 leading-[1.75] mb-4">{para}</p>
                      ) : null,
                    )}
                    {/* Functional fade-mask over the tail of the preview */}
                    {reader.locked && (
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-white" />
                    )}
                  </div>
                </div>

                {reader.locked && (
                  <div className="px-6 pb-6">
                    <EssayCheckout
                      title="Keep reading"
                      text={`This is the first ${Math.round((reader.previewFraction ?? 0.25) * 100)}% of the essay. Open the rest, with a copy to download, in one of two ways.`}
                      essay={{ school: reader.essay.school, uc: readerIsUc }}
                      minor={buyerIsMinor}
                      onBought={onBought}
                    />
                  </div>
                )}
              </div>

              <div className="px-6 py-3 border-t border-slate-100 flex-shrink-0">
                {reader.locked ? (
                  <p className="text-[11px] text-slate-400 text-center">
                    Anonymized sample · written for {reader.essay.school} · preview
                  </p>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] text-slate-400 truncate">
                      Anonymized sample · written for {reader.essay.school} · view only
                    </p>
                    <a
                      href={`/api/sample-essays/download?id=${encodeURIComponent(reader.essay.id)}`}
                      download
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:border-accent/30 hover:text-accent hover:bg-accent/5 transition-colors flex-shrink-0"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 4v12m0 0l-4-4m4 4l4-4M4 20h16" /></svg>
                      Download
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {plans && !reader && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setPlans(false)}>
            <div role="dialog" aria-modal="true" aria-label="Essay library prices" className="bg-card rounded-[28px] max-w-2xl w-full max-h-[88vh] overflow-y-auto p-5 sm:p-7" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-end -mb-6"><button type="button" aria-label="Close" onClick={() => setPlans(false)} className="relative z-10 h-10 w-10 rounded-full text-xl leading-none text-slate-600 hover:bg-ink/[0.06]">&times;</button></div>
              <EssayCheckout title="Open the library" text="Pay once and keep it. The free essays stay free." minor={buyerIsMinor} onBought={onBought} />
            </div>
          </div>
        )}

        {loadingDoc && (
          <div className="fixed inset-0 z-50 bg-slate-900/30 flex items-center justify-center">
            <div className="bg-white rounded-xl px-6 py-4 shadow-sm">
              <p className="text-sm text-slate-500">Loading essay…</p>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
