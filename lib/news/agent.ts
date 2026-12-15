/* ══════════════════════════════════════════════════════════════════════
   Sunday Notes research run (server only).

   Once a week (Sunday, see vercel.json) each news category goes through
   two steps, all categories side by side:

   1. Research. Claude searches the open web and reads pages with
      Anthropic's server-side web search and web fetch tools (results come
      from Anthropic's search provider, so we never scrape Google ourselves,
      which its terms forbid and which gets blocked). It writes a research
      memo: the week's strongest stories, with numbers, dates and links.
      Every link the search and fetch tools return is recorded.
   2. Writing. A second call, with no tools, turns the memo into short
      pieces for high school students, as JSON that must follow
      PIECES_SCHEMA. Then lib/news/shared.ts cleanPieces keeps only links
      the research step really saw, so every piece points to a real page.

   The steps are separate because structured output can't be combined with
   the citations web search produces. Research notes are saved before
   writing starts, so a run cut off by the time limit resumes at writing.

   Settings (environment variables):
     NEWS_MODEL            default claude-opus-5-5
     NEWS_RESEARCH_EFFORT  default high   (how hard it digs)
     NEWS_WRITE_EFFORT     default medium
     NEWS_MAX_SEARCHES     default 8 per category
     NEWS_MAX_FETCHES      default 6 per category

   Models that support it get the server-side refusal fallback, so a
   declined request is finished by another model instead of failing.
   ══════════════════════════════════════════════════════════════════════ */

import Anthropic from '@anthropic-ai/sdk';
import { getAIClient } from '../ai';
import { costMicros } from '../lessonPageAI';
import {
  PIECES_SCHEMA, addDays, categoryById, cleanPieces, collectSeenUrls, editionSunday,
  type NewsCategoryId,
} from './shared';
import {
  claimRuns, failRun, getOrCreateEdition, publishIfComplete, recentTitles, saveResearch, savePieces,
  type RunRow, type StepUsage,
} from './store';

export const NEWS_MODEL = process.env.NEWS_MODEL || 'claude-opus-5-5';
const RESEARCH_EFFORT = process.env.NEWS_RESEARCH_EFFORT || 'high';
const WRITE_EFFORT = process.env.NEWS_WRITE_EFFORT || 'medium';
const MAX_SEARCHES = Math.max(1, Number(process.env.NEWS_MAX_SEARCHES) || 8);
const MAX_FETCHES = Math.max(0, Number(process.env.NEWS_MAX_FETCHES) || 6);

/** Models that accept the server-side refusal fallback (`fallbacks: "default"`). */
const HAS_SERVER_FALLBACK = /^claude-(opus-5|sonnet-5-5|fable-5|mythos-5)/;
/** Web search is billed per search ($10 per 1,000) on top of tokens; web fetch only as tokens. */
const SEARCH_MICROS = 10_000;
/** Ours is a weekly digest, not a copy of someone else's: other admissions
 *  newsletters are left out of the research so stories come from the
 *  original reporting or the official source. */
const BLOCKED_DOMAINS = ['deweysmart.com'];

/* What each category looks for. */
const BRIEFS: Record<NewsCategoryId, string> = {
  'admissions-data': 'Admissions numbers released or reported in the window: early decision and early action results and acceptance rates, applicant pool sizes, yield, waitlist numbers, profiles of admitted classes, and newly published Common Data Set figures. Give the school, the round, the number, and the comparison with last year when the source gives one.',
  deadlines: 'Concrete dates high school students need in the next 8 weeks: regular decision and scholarship deadlines, FAFSA and CSS Profile dates and state aid priority deadlines, SAT, ACT and AP test and registration dates, decision release dates colleges have announced, and summer program application deadlines. Every story must give the exact date and the official page that states it. A date that was changed or newly announced in the window is the strongest kind of story here.',
  programs: 'New or newly open opportunities for high school students: summer programs, research programs, competitions, scholarships, dual-enrollment and early-college programs, and new majors, degrees or pathways that colleges announced. Give who can apply, what it costs (or that it is free), and the deadline.',
  schools: 'Developments at individual colleges and universities that matter to applicants: changes to testing or essay requirements, new supplemental essay prompts, financial aid or free-tuition announcements, tuition changes, new campuses or programs, and policy changes (for example on early decision, legacy preference, or AI use in applications). Name the school in every story.',
  trends: 'Reporting and research on where admissions is heading: what this cycle\'s applicant numbers show, test-optional and test-required shifts, demographic and enrollment trends, AI in applications, and new studies about admissions. Report what the data or study found, with figures; opinion alone is not a story.',
  policy: 'Government and regional changes: federal financial aid (FAFSA, Pell Grants, student loans), state programs (guaranteed or automatic admission, free community college, state scholarships), laws that affect admissions, and policy for international students and student visas. Always say which state or country it applies to.',
  sector: 'The bigger picture in higher education: college closures and mergers, budget cuts or growth that change programs, enrollment and cost trends, major rankings releases, and accreditation news. Focus on what changes for future students.',
};

const RESEARCH_SYSTEM = `You are the research desk for Sunday Notes, the weekly admissions news brief on AdmitsOnly, a college-prep notebook for high school students (ages 13 to 18) and their families. Each week you research one section of the brief on the open web and hand a research memo to the writer.

How to research
- Use web search to find what happened in the date window given in the request. Search from several angles: outlets that cover education (for example Inside Higher Ed, The Chronicle of Higher Education, The Hechinger Report, EdSource, Chalkbeat, Education Week, and the education desks of national and regional newspapers), colleges' own newsrooms and admissions blogs, government and agency sites (studentaid.gov, ed.gov, state education and higher-education agencies), and testing and application organizations (College Board, ACT, Common App).
- Prefer primary sources. When a story rests on a number or a date, open the primary page with web fetch and check it there. If sources disagree, say so in the memo.
- Only real, dated developments. Leave out rumors, forum posts, advertising and sponsored content, and evergreen advice articles. Leave out anything you can't tie to a dated source.
- Don't use another admissions newsletter's or consulting company's summary as the source of a story; find the original reporting or the official source.

What to hand back
A memo of the 3 to 6 strongest stories for this section, most important first. For each story:
- what happened, in 2 to 4 plain sentences, with the exact numbers and dates from the source;
- who it affects (which students, schools, states or countries);
- why a high school student or their family should care;
- the source pages, as full URLs exactly as they appeared in your search results or fetched pages, each with the publisher's name.
If the window was quiet for this section, return fewer stories rather than padding. If there is nothing at all, say "No stories this week."`;

const WRITE_SYSTEM = `You write Sunday Notes, the weekly admissions news brief on AdmitsOnly, for high school students (ages 13 to 18) and their families. You get a research memo for one section of the brief and the list of source pages the researcher actually opened or found. Turn the strongest stories into short pieces.

Voice
- Plain, friendly and precise, like a well-informed older friend who reads the news for you. Short sentences. Explain a term a 15-year-old might not know (for example "yield" or "Common Data Set") in a few words the first time it appears.
- Your own words. Never copy sentences from the sources. A quote of a few words is fine when the exact wording matters, in quotation marks, saying who said it.
- Facts only from the memo. Keep every number, date and name exactly as the memo gives it. If the memo says sources disagree, say so. Add no facts, predictions or advice the memo doesn't support.
- Calm and useful. No hype and no pressure: never "act now", "don't miss out", "shocking" or similar.
- No names of private individuals. Public officials and college leaders named in the news are fine.

Each piece
- title: a clear headline of at most 12 words. No clickbait.
- dek: one sentence under the headline that adds the key fact, at most 25 words.
- summary: 2 or 3 short paragraphs, 90 to 160 words in total, separated by a blank line.
- whyItMatters: 1 or 2 sentences that speak to the student directly ("you") about what it means for them or what they could do.
- audience: who it matters to most.
- region: "National" for the whole US, a US state's name, "International", or a country's name.
- schools: the full official names of the colleges the piece is about (for example "University of Michigan"), or [] if none.
- keyDates: upcoming dates from the memo that a student could act on, as YYYY-MM-DD with a short label; [] if none. Never invent a date.
- sources: 1 to 3 pages from the provided list that support the piece: the URL copied exactly from the list, the page title, and the publisher's name. Only URLs from the list.
- importance: 3 for a story most students in its audience should know this week, 2 for a solid story, 1 for worth knowing.

Return 2 to 5 pieces, most important first. Fewer strong pieces are better than more weak ones. If the memo has nothing usable, return an empty list.`;

/* ── calling the API ──────────────────────────────────────────────────── */

/** The one API call this file makes; tests swap in a fake. */
export type CreateFn = (params: Record<string, unknown>, opts: { timeout: number; maxRetries: number }) => Promise<unknown>;

const defaultCreate: CreateFn = async (params, opts) => {
  const client = getAIClient();
  if (!client) throw new Error('ANTHROPIC_API_KEY is not set');
  // Fields newer than the installed SDK's types (effort, structured output,
  // the web tools, fallbacks, container) are passed through as-is. Thinking
  // is adaptive by default on Claude Opus 5.5 (it can't be turned off).
  return client.beta.messages.create(params as unknown as Anthropic.Beta.Messages.MessageCreateParamsNonStreaming, opts);
};

interface ApiReply {
  model?: string; stop_reason: string; content: Record<string, unknown>[]; container?: { id?: string } | null;
  usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null;
    server_tool_use?: { web_search_requests?: number | null; web_fetch_requests?: number | null } | null };
}

function usageOf(res: ApiReply, model: string, ms: number): StepUsage {
  const served = res.model || model;
  const u = res.usage || ({} as ApiReply['usage']);
  const t = { input: u.input_tokens || 0, output: u.output_tokens || 0, cacheRead: u.cache_read_input_tokens || 0, cacheWrite: u.cache_creation_input_tokens || 0 };
  const searches = u.server_tool_use?.web_search_requests || 0;
  const fetches = u.server_tool_use?.web_fetch_requests || 0;
  return { model: served, input: t.input + t.cacheRead + t.cacheWrite, output: t.output, searches, fetches, costMicros: costMicros(served, t) + searches * SEARCH_MICROS, ms };
}
const sum = (a: StepUsage, b: StepUsage): StepUsage => ({ model: b.model || a.model, input: a.input + b.input, output: a.output + b.output, searches: a.searches + b.searches, fetches: a.fetches + b.fetches, costMicros: a.costMicros + b.costMicros, ms: a.ms + b.ms });
const ZERO: StepUsage = { input: 0, output: 0, searches: 0, fetches: 0, costMicros: 0, ms: 0 };

function describe(e: unknown, timeoutMs: number): string {
  if (e instanceof Anthropic.APIConnectionTimeoutError) return `took longer than ${Math.round(timeoutMs / 1000)}s`;
  if (e instanceof Anthropic.RateLimitError) return 'rate limited by the API';
  if (e instanceof Anthropic.AuthenticationError) return 'the API key was refused';
  if (e instanceof Anthropic.BadRequestError) return `request rejected: ${e.message}`.slice(0, 300);
  if (e instanceof Anthropic.APIError) return `API error ${e.status ?? ''}: ${e.message}`.slice(0, 300);
  return (e as Error)?.message || String(e);
}

class StepError extends Error { constructor(msg: string, public usage: StepUsage) { super(msg); } }

const withFallback = (model: string, params: Record<string, unknown>) => {
  if (HAS_SERVER_FALLBACK.test(model)) { params.betas = ['server-side-fallback-2026-07-01']; params.fallbacks = 'default'; }
  return params;
};

/* ── step 1: research ─────────────────────────────────────────────────── */

export interface ResearchInput { category: NewsCategoryId; today: string; recent: string[] }
export interface ResearchResult { memo: string; seen: Map<string, string>; usage: StepUsage }

export function researchPrompt(r: ResearchInput): string {
  const c = categoryById(r.category)!;
  const since = addDays(r.today, -7);
  const lines = [
    `Section: ${c.label}`,
    BRIEFS[r.category],
    '',
    `Window: news published or announced from ${since} to ${r.today} (today is ${r.today}). For upcoming dates, anything from ${r.today} to ${addDays(r.today, 60)}.`,
  ];
  if (r.recent.length) {
    lines.push('', 'Already covered in recent weeks (leave these out unless there is genuinely new information):');
    for (const t of r.recent.slice(0, 25)) lines.push(`- ${t}`);
  }
  lines.push('', 'Research this section now and write the memo.');
  return lines.join('\n');
}

export async function research(input: ResearchInput, opts: { create?: CreateFn; deadline: number; model?: string }): Promise<ResearchResult> {
  const create = opts.create || defaultCreate;
  const model = opts.model || NEWS_MODEL;
  const messages: { role: 'user' | 'assistant'; content: unknown }[] = [{ role: 'user', content: researchPrompt(input) }];
  const seen = new Map<string, string>();
  const texts: string[] = [];
  let usage = ZERO;
  let container: string | undefined;

  // A long search session can pause (stop_reason "pause_turn"); sending the
  // paused turn back unchanged lets the server carry on where it stopped.
  for (let turn = 0; turn < 4; turn++) {
    const left = opts.deadline - Date.now();
    if (left < 20_000) throw new StepError('ran out of time while researching', usage);
    const timeout = Math.min(left - 5_000, 240_000);
    const params = withFallback(model, {
      model,
      max_tokens: 20000,
      output_config: { effort: RESEARCH_EFFORT },
      system: [{ type: 'text', text: RESEARCH_SYSTEM, cache_control: { type: 'ephemeral' } }],
      cache_control: { type: 'ephemeral' },
      tools: [
        { type: 'web_search_20260318', name: 'web_search', max_uses: MAX_SEARCHES, blocked_domains: BLOCKED_DOMAINS, user_location: { type: 'approximate', country: 'US' } },
        ...(MAX_FETCHES > 0 ? [{ type: 'web_fetch_20260318', name: 'web_fetch', max_uses: MAX_FETCHES, blocked_domains: BLOCKED_DOMAINS, max_content_tokens: 12000 }] : []),
      ],
      messages: [...messages],
      ...(container ? { container } : {}),
    });
    const started = Date.now();
    let res: ApiReply;
    try {
      res = (await create(params, { timeout, maxRetries: 0 })) as ApiReply;
    } catch (e) {
      throw new StepError(`research: ${describe(e, timeout)}`, usage);
    }
    usage = sum(usage, usageOf(res, model, Date.now() - started));
    if (res.container?.id) container = res.container.id;
    const content = Array.isArray(res.content) ? res.content : [];
    collectSeenUrls(content, seen);
    for (const b of content) if (b.type === 'text' && typeof b.text === 'string') texts.push(b.text);

    if (res.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content }); continue; }
    if (res.stop_reason === 'refusal') throw new StepError('research: the model declined this request', usage);
    const memo = texts.join('').trim();
    if (res.stop_reason === 'max_tokens' && memo.length < 400) throw new StepError('research: the memo was cut off before it was written', usage);
    if (!memo) throw new StepError('research: no memo came back', usage);
    return { memo, seen, usage };
  }
  throw new StepError('research: still searching after 4 rounds', usage);
}

/* ── step 2: writing ──────────────────────────────────────────────────── */

export function writePrompt(category: NewsCategoryId, edition: string, memo: string, seen: Map<string, string>): string {
  const c = categoryById(category)!;
  const list = Array.from(seen.entries()).slice(0, 120).map(([u, t]) => `- ${u}${t ? ` (${t})` : ''}`).join('\n');
  return `Section: ${c.label} (${c.blurb})\nEdition: week of ${edition}\n\nResearch memo:\n${memo}\n\nSource pages the researcher opened or found (use only these URLs):\n${list || '- (none)'}\n\nWrite the pieces.`;
}

export async function write(category: NewsCategoryId, edition: string, memo: string, seen: Map<string, string>, opts: { create?: CreateFn; deadline: number; model?: string; existingTitles?: string[] }) {
  const create = opts.create || defaultCreate;
  const model = opts.model || NEWS_MODEL;
  const left = opts.deadline - Date.now();
  if (left < 15_000) throw new StepError('ran out of time before writing (notes are saved; writing resumes next run)', ZERO);
  const timeout = Math.min(left - 3_000, 120_000);
  const params = withFallback(model, {
    model,
    max_tokens: 16000,
    output_config: { effort: WRITE_EFFORT, format: { type: 'json_schema', schema: PIECES_SCHEMA } },
    system: [{ type: 'text', text: WRITE_SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: writePrompt(category, edition, memo, seen) }],
  });
  const started = Date.now();
  let res: ApiReply;
  try {
    res = (await create(params, { timeout, maxRetries: left > 150_000 ? 1 : 0 })) as ApiReply;
  } catch (e) {
    throw new StepError(`writing: ${describe(e, timeout)}`, ZERO);
  }
  const usage = usageOf(res, model, Date.now() - started);
  if (res.stop_reason === 'refusal') throw new StepError('writing: the model declined this request', usage);
  if (res.stop_reason === 'max_tokens') throw new StepError('writing: the reply was cut off', usage);
  const text = (res.content || []).filter((b) => b.type === 'text').map((b) => String(b.text || '')).join('');
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new StepError('writing: the reply was not JSON', usage); }
  const report = cleanPieces(raw, seen, { edition, existingTitles: opts.existingTitles });
  return { ...report, usage };
}

/* ── one invocation ───────────────────────────────────────────────────── */

export interface StepReport {
  weekOf: string;
  status: 'published' | 'building';
  worked: { category: string; result: string; pieces?: number }[];
  remaining: number;
  items: number;
}

/** Do as much of this week's edition as fits in `budgetMs`: claim every
 *  category that still needs work, run them side by side, then publish the
 *  edition if nothing is left to try. Safe to call again (the weekly cron
 *  runs twice; the admin page can run it by hand). */
export async function runNewsStep(opts: { budgetMs: number; now?: Date; create?: CreateFn; model?: string }): Promise<StepReport> {
  const deadline = Date.now() + opts.budgetMs;
  const now = opts.now || new Date();
  const weekOf = editionSunday(now);
  const today = now.toISOString().slice(0, 10);
  const edition = await getOrCreateEdition(weekOf);
  if (edition.status === 'published') return { weekOf, status: 'published', worked: [], remaining: 0, items: -1 };

  const runs = await claimRuns(edition.id);
  const recent = runs.length ? await recentTitles(weekOf) : {};
  const worked = await Promise.all(runs.map((run) => workOn(run, { edition: edition.id, weekOf, today, recent: recent[run.category] || [], deadline, create: opts.create, model: opts.model })));
  const state = await publishIfComplete(edition.id);
  return { weekOf, status: state.published ? 'published' : 'building', worked, remaining: state.remaining, items: state.items };
}

async function workOn(run: RunRow, ctx: { edition: string; weekOf: string; today: string; recent: string[]; deadline: number; create?: CreateFn; model?: string }) {
  let memo = run.memo;
  let seen = new Map<string, string>(Object.entries(run.seen || {}));
  if (!memo) {
    try {
      const r = await research({ category: run.category, today: ctx.today, recent: ctx.recent }, ctx);
      await saveResearch(run.id, r.memo, r.seen, r.usage);
      memo = r.memo; seen = r.seen;
    } catch (e) {
      const err = e instanceof StepError ? e : new StepError(String((e as Error)?.message || e), ZERO);
      console.error(`news ${run.category}: ${err.message}`);
      await failRun(run.id, err.message, err.usage, false);
      return { category: run.category, result: `failed: ${err.message}` };
    }
  }
  try {
    const w = await write(run.category, ctx.weekOf, memo, seen, { ...ctx, existingTitles: ctx.recent });
    await savePieces(run, ctx.edition, w.kept, w.dropped, w.usage);
    return { category: run.category, result: 'done', pieces: w.kept.length };
  } catch (e) {
    const err = e instanceof StepError ? e : new StepError(String((e as Error)?.message || e), ZERO);
    console.error(`news ${run.category}: ${err.message}`);
    await failRun(run.id, err.message, err.usage, true);
    return { category: run.category, result: `failed: ${err.message}` };
  }
}
