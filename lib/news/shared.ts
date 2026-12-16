/* ══════════════════════════════════════════════════════════════════════
   Sunday Notes: the weekly admissions news feed (shared by the server,
   the pages and the tests; nothing here touches the database or the API).

   Every Sunday a research run (lib/news/agent.ts) reads the week's
   admissions and education news on the open web, one category at a time,
   and writes short pieces for high school students in our own words. Each
   piece links the pages it came from. This file holds the categories, the
   shape of a piece, the JSON schema the writing step must follow, and the
   checks every piece passes before it is stored.
   ══════════════════════════════════════════════════════════════════════ */

export type Tone = 'mint' | 'sky' | 'lavender' | 'butter' | 'peach' | 'blush';

export const NEWS_CATEGORIES = [
  { id: 'admissions-data', label: 'Admit rates & numbers', short: 'Numbers', tone: 'sky', blurb: 'Acceptance rates, early-round results, applicant counts and class profiles.' },
  { id: 'deadlines', label: 'Dates & deadlines', short: 'Dates', tone: 'peach', blurb: 'Application, financial aid, testing and scholarship dates coming up.' },
  { id: 'programs', label: 'Programs & opportunities', short: 'Programs', tone: 'mint', blurb: 'New summer programs, competitions, scholarships, majors and pathways.' },
  { id: 'schools', label: 'School updates', short: 'Schools', tone: 'butter', blurb: 'What changed at individual colleges: policies, essays, tuition, campuses.' },
  { id: 'trends', label: 'Trends & analysis', short: 'Trends', tone: 'lavender', blurb: 'What the numbers and the experts say about where admissions is heading.' },
  { id: 'policy', label: 'Policy & regions', short: 'Policy', tone: 'blush', blurb: 'Federal, state and international changes, from FAFSA to state admission guarantees.' },
  { id: 'sector', label: 'Higher-ed world', short: 'Sector', tone: 'sky', blurb: 'The bigger picture: enrollment, costs, closures, mergers and rankings.' },
] as const satisfies readonly { id: string; label: string; short: string; tone: Tone; blurb: string }[];

export type NewsCategoryId = (typeof NEWS_CATEGORIES)[number]['id'];
export const CATEGORY_IDS = NEWS_CATEGORIES.map((c) => c.id) as NewsCategoryId[];
export const categoryById = (id: string) => NEWS_CATEGORIES.find((c) => c.id === id);

export const AUDIENCES = ['Everyone', 'Seniors', 'Juniors', 'Freshmen & sophomores'] as const;
export type Audience = (typeof AUDIENCES)[number];

export interface NewsSource { url: string; title: string; publisher: string }
export interface KeyDate { date: string; label: string }   // date is YYYY-MM-DD

/** One piece as the writing step returns it, after clean-up. */
export interface NewsPiece {
  title: string;
  dek: string;              // one line under the title
  summary: string;          // 2-3 short paragraphs, separated by blank lines
  whyItMatters: string;     // speaks to the student directly
  audience: Audience;
  region: string;           // "National", "California", "International"…
  schools: string[];
  keyDates: KeyDate[];
  sources: NewsSource[];
  importance: number;       // 1 (worth knowing) to 3 (top story)
}

/** A stored piece, as the feed API returns it. */
export interface NewsItem extends NewsPiece {
  id: string;
  category: NewsCategoryId;
  forYou?: boolean;         // names a school on the student's list
  hidden?: boolean;         // admin only
}

export const LIMITS = { title: 120, dek: 200, summary: 1600, why: 500, region: 60, school: 80, schools: 6, dates: 4, dateLabel: 120, sources: 4, sourceTitle: 160, publisher: 60, pieces: 5 };

/* The writing step's reply is constrained to this schema (structured
   outputs: every object closed, every field required). Lengths are asked
   for in the prompt and enforced in cleanPieces below. */
export const PIECES_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['pieces'],
  properties: {
    pieces: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'dek', 'summary', 'whyItMatters', 'audience', 'region', 'schools', 'keyDates', 'sources', 'importance'],
        properties: {
          title: { type: 'string' },
          dek: { type: 'string' },
          summary: { type: 'string' },
          whyItMatters: { type: 'string' },
          audience: { type: 'string', enum: [...AUDIENCES] },
          region: { type: 'string' },
          schools: { type: 'array', items: { type: 'string' } },
          keyDates: {
            type: 'array',
            items: { type: 'object', additionalProperties: false, required: ['date', 'label'], properties: { date: { type: 'string' }, label: { type: 'string' } } },
          },
          sources: {
            type: 'array',
            items: { type: 'object', additionalProperties: false, required: ['url', 'title', 'publisher'], properties: { url: { type: 'string' }, title: { type: 'string' }, publisher: { type: 'string' } } },
          },
          importance: { type: 'integer', enum: [1, 2, 3] },
        },
      },
    },
  },
} as const;

/* ── URLs ─────────────────────────────────────────────────────────────── */

const TRACKING = /^(utm_[a-z]+|fbclid|gclid|mc_cid|mc_eid|ref|cmpid|ocid|sr_share)$/i;

/** One spelling per page, so a link the writer copies can be matched to a
 *  page the research step actually opened: no fragment, no tracking
 *  parameters, lower-case host without "www.", no trailing slash. Returns
 *  null for anything that is not a plain http(s) link. */
export function normalizeUrl(raw: string): string | null {
  let u: URL;
  try { u = new URL(String(raw).trim()); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  u.hash = '';
  for (const k of Array.from(u.searchParams.keys())) if (TRACKING.test(k)) u.searchParams.delete(k);
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const path = u.pathname.replace(/\/+$/, '') || '';
  const q = u.searchParams.toString();
  return `https://${host}${path}${q ? `?${q}` : ''}`;
}

export const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

const URL_IN_TEXT = /https?:\/\/[^\s"'<>()\]\\]+/g;

/** Every link the API itself handed back during the research step: search
 *  results, fetched pages, citations, and links printed by the search
 *  filtering code. The model's own prose is skipped, so a link it made up
 *  never counts as seen. Keys are normalized; values keep a page title
 *  when the result had one. */
export function collectSeenUrls(content: unknown[], into: Map<string, string> = new Map()): Map<string, string> {
  const add = (url: unknown, title?: unknown) => {
    if (typeof url !== 'string') return;
    const n = normalizeUrl(url.replace(/[.,;:]+$/, ''));
    if (!n) return;
    const t = typeof title === 'string' ? title.trim().slice(0, LIMITS.sourceTitle) : '';
    if (!into.has(n) || (!into.get(n) && t)) into.set(n, t);
  };
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    const o = node as Record<string, unknown>;
    if (o.type === 'text') {
      // The model's words: only its citations (made by the API) count.
      if (Array.isArray(o.citations)) for (const c of o.citations) { const cc = c as Record<string, unknown>; add(cc.url, cc.title); }
      return;
    }
    if (o.type === 'thinking' || o.type === 'redacted_thinking' || o.type === 'server_tool_use' || o.type === 'tool_use') return;
    if ('url' in o) add(o.url, o.title);
    for (const [k, v] of Object.entries(o)) {
      if (k === 'url' || k === 'encrypted_content' || k === 'encrypted_index' || k === 'input' || k === 'source') continue;
      // Search filtering code prints the results it kept to stdout.
      if (typeof v === 'string') { if (k === 'stdout' && v.includes('http')) for (const m of v.match(URL_IN_TEXT) || []) add(m); }
      else walk(v);
    }
  };
  for (const block of content) walk(block);
  return into;
}

/* ── dates ────────────────────────────────────────────────────────────── */

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
export const isIsoDay = (s: string) => ISO_DAY.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

/** The Sunday an edition is named after: today if today is Sunday (UTC),
 *  otherwise the Sunday just gone. */
export function editionSunday(now: Date = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/* ── clean-up ─────────────────────────────────────────────────────────── */

const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\u0000/g, '').trim().slice(0, n) : '');
const oneLine = (v: unknown, n: number) => clip(typeof v === 'string' ? v.replace(/\s+/g, ' ') : v, n);

export interface CleanReport { kept: NewsPiece[]; dropped: { title: string; reason: string }[] }

/** Keep only what is safe and checkable to show a student:
 *  - every source must be a page the research step really opened or found
 *    (`seen`); unknown links are removed, and a piece left with no source
 *    is dropped, so nothing appears without a link to where it came from;
 *  - dates must be real calendar days, and a deadline already passed by the
 *    time the edition comes out is removed;
 *  - text is trimmed to length; empty or duplicate pieces are dropped. */
export function cleanPieces(raw: unknown, seen: Map<string, string>, opts: { edition: string; existingTitles?: string[] } ): CleanReport {
  const out: CleanReport = { kept: [], dropped: [] };
  const list = raw && typeof raw === 'object' && Array.isArray((raw as { pieces?: unknown }).pieces) ? (raw as { pieces: unknown[] }).pieces : [];
  const titles = new Set((opts.existingTitles || []).map((t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()));
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const p = r as Record<string, unknown>;
    const title = oneLine(p.title, LIMITS.title);
    const summary = clip(p.summary, LIMITS.summary).replace(/\n{3,}/g, '\n\n');
    if (!title || !summary) { out.dropped.push({ title: title || '(untitled)', reason: 'empty' }); continue; }
    const key = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (titles.has(key)) { out.dropped.push({ title, reason: 'duplicate' }); continue; }

    const sources: NewsSource[] = [];
    const urls = new Set<string>();
    for (const s of Array.isArray(p.sources) ? p.sources : []) {
      const so = (s || {}) as Record<string, unknown>;
      const n = typeof so.url === 'string' ? normalizeUrl(so.url) : null;
      if (!n || !seen.has(n) || urls.has(n)) continue;
      urls.add(n);
      sources.push({ url: n, title: oneLine(so.title, LIMITS.sourceTitle) || seen.get(n) || hostOf(n), publisher: oneLine(so.publisher, LIMITS.publisher) || hostOf(n) });
      if (sources.length >= LIMITS.sources) break;
    }
    if (!sources.length) { out.dropped.push({ title, reason: 'no source the research step opened' }); continue; }

    const keyDates: KeyDate[] = [];
    for (const d of Array.isArray(p.keyDates) ? p.keyDates : []) {
      const dd = (d || {}) as Record<string, unknown>;
      const date = oneLine(dd.date, 10);
      const label = oneLine(dd.label, LIMITS.dateLabel);
      if (!label || !isIsoDay(date) || date < opts.edition) continue;
      keyDates.push({ date, label });
      if (keyDates.length >= LIMITS.dates) break;
    }
    keyDates.sort((a, b) => a.date.localeCompare(b.date));

    const audience = (AUDIENCES as readonly string[]).includes(p.audience as string) ? (p.audience as Audience) : 'Everyone';
    const imp = Number(p.importance);
    out.kept.push({
      title,
      dek: oneLine(p.dek, LIMITS.dek),
      summary,
      whyItMatters: clip(p.whyItMatters, LIMITS.why),
      audience,
      region: oneLine(p.region, LIMITS.region) || 'National',
      schools: Array.from(new Set((Array.isArray(p.schools) ? p.schools : []).map((s) => oneLine(s, LIMITS.school)).filter(Boolean))).slice(0, LIMITS.schools),
      keyDates,
      sources,
      importance: imp === 3 || imp === 2 ? imp : 1,
    });
    titles.add(key);
    if (out.kept.length >= LIMITS.pieces) break;
  }
  return out;
}

/* ── matching a student's schools ─────────────────────────────────────── */

const SCHOOL_NOISE = /\b(the|university|college|of|at|institute|school|campus)\b/g;
const schoolKey = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9 ]+/g, ' ').replace(SCHOOL_NOISE, ' ').replace(/\s+/g, ' ').trim();

/** True when a piece names one of the student's schools. Compared without
 *  filler words, so "University of Michigan" matches "Michigan" but
 *  "Michigan State University" does not match "University of Michigan". */
export function namesSchool(pieceSchools: string[], studentSchools: string[]): boolean {
  if (!pieceSchools.length || !studentSchools.length) return false;
  const mine = new Set(studentSchools.map(schoolKey).filter((k) => k.length >= 3));
  return pieceSchools.some((s) => mine.has(schoolKey(s)));
}
