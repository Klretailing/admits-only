/* Sunday Notes tests: npm run test:news
   No network and no API calls: the model is replaced by a fake that
   returns realistic replies. Part 1 tests the pure rules (links, dates,
   schema, school matching). Part 2 runs whole weeks against the database
   when DATABASE_URL is set: research, pause and resume, writing, made-up
   links dropped, failures retried, publishing, and cost recorded. */
import {
  PIECES_SCHEMA, categoryById, cleanPieces, collectSeenUrls, editionSunday, namesSchool, normalizeUrl, CATEGORY_IDS,
} from '../../lib/news/shared';
import type { CreateFn } from '../../lib/news/agent';

let fails = 0;
const check = (ok: boolean, msg: string) => { if (!ok) { fails++; console.log(`  ✗ ${msg}`); } else console.log(`  ✓ ${msg}`); };

console.log('rules');

// the schema: every object closed and every field required (structured outputs need both)
const problems: string[] = [];
(function walk(n: any, path: string) {
  if (!n || typeof n !== 'object') return;
  if (n.type === 'object') {
    if (n.additionalProperties !== false) problems.push(`${path}: additionalProperties`);
    const keys = Object.keys(n.properties || {});
    if (JSON.stringify([...(n.required || [])].sort()) !== JSON.stringify(keys.sort())) problems.push(`${path}: required`);
  }
  for (const [k, v] of Object.entries(n)) if (v && typeof v === 'object') walk(v, `${path}.${k}`);
})(PIECES_SCHEMA, 'pieces');
check(problems.length === 0, `schema objects are closed and fully required${problems.length ? ` (${problems.join('; ')})` : ''}`);

check(normalizeUrl('https://WWW.Example.edu/news/story/?utm_source=x&id=4#top') === 'https://example.edu/news/story?id=4', 'links are compared without www, tracking, fragment or trailing slash');
check(normalizeUrl('javascript:alert(1)') === null && normalizeUrl('ftp://x.org/a') === null && normalizeUrl('https://user:pw@x.org/') === null, 'only plain http(s) links are accepted');

check(editionSunday(new Date('2026-12-13T11:00:00Z')) === '2026-12-13', 'a Sunday run names the edition after that Sunday');
check(editionSunday(new Date('2026-12-16T09:00:00Z')) === '2026-12-13', 'a mid-week run belongs to the Sunday before');

const reply = [
  { type: 'server_tool_use', id: 's1', name: 'web_fetch', input: { url: 'https://invented.example.com/asked-for' } },
  { type: 'web_search_tool_result', tool_use_id: 's0', content: [
    { type: 'web_search_result', url: 'https://www.college.example.edu/news/ed-results?utm_campaign=z', title: 'Early decision results', encrypted_content: 'abc' },
  ] },
  { type: 'web_fetch_tool_result', tool_use_id: 's1', content: { type: 'web_fetch_result', url: 'https://studentaid.gov/announcements/fafsa', content: { type: 'document', title: 'FAFSA update', source: { type: 'text', data: 'see https://linked-from-page.example.org' } } } },
  { type: 'code_execution_tool_result', content: { type: 'code_execution_result', stdout: 'kept: https://news.example.org/story-1 (Story one)', stderr: '', return_code: 0 } },
  { type: 'text', text: 'Memo citing https://made-up.example.com/fake', citations: [{ type: 'web_search_result_location', url: 'https://cited.example.org/a', title: 'Cited page', cited_text: '...' }] },
];
const seen = collectSeenUrls(reply);
check(seen.has('https://college.example.edu/news/ed-results') && seen.get('https://college.example.edu/news/ed-results') === 'Early decision results', 'search results count as seen, with their titles');
check(seen.has('https://studentaid.gov/announcements/fafsa'), 'fetched pages count as seen');
check(seen.has('https://news.example.org/story-1'), 'links printed by the search filtering code count as seen');
check(seen.has('https://cited.example.org/a'), 'citations count as seen');
check(!seen.has('https://made-up.example.com/fake'), 'a link the model only wrote in its memo does not count');
check(!seen.has('https://invented.example.com/asked-for'), 'a link the model asked to fetch does not count until it comes back');
check(!seen.has('https://linked-from-page.example.org'), 'links inside a fetched page’s text do not count');

const piece = (over: Record<string, unknown>) => ({
  title: 'Big State U admits 9% early', dek: 'Down from 11%.', summary: 'Para one.\n\nPara two.', whyItMatters: 'If you applied…', audience: 'Seniors',
  region: 'National', schools: ['Big State University'], keyDates: [], importance: 2,
  sources: [{ url: 'https://college.example.edu/news/ed-results', title: 'ED results', publisher: 'Big State' }], ...over,
});
const c1 = cleanPieces({ pieces: [
  piece({ sources: [{ url: 'https://www.college.example.edu/news/ed-results/?utm_source=nl', title: 't', publisher: 'p' }, { url: 'https://made-up.example.com/fake', title: 'x', publisher: 'y' }] }),
  piece({ title: 'Only a made-up source', sources: [{ url: 'https://made-up.example.com/fake', title: 'x', publisher: 'y' }] }),
  piece({ title: 'Dates', keyDates: [{ date: '2026-12-01', label: 'already passed' }, { date: '2027-02-30', label: 'not a day' }, { date: '2027-01-15', label: 'RD deadline' }, { date: '2026-12-20', label: 'soon' }] }),
  piece({ title: 'big state u admits 9% EARLY!', summary: 'dup' }),
  piece({ title: '', summary: 'no title' }),
  piece({ title: 'Odd fields', audience: 'Parents', importance: 9, region: '' }),
] }, seen, { edition: '2026-12-13' });
check(c1.kept.length === 3, `kept the 3 usable pieces (kept ${c1.kept.length})`);
check(c1.kept[0].sources.length === 1 && c1.kept[0].sources[0].url === 'https://college.example.edu/news/ed-results', 'a made-up source is removed and a seen one kept in its clean form');
check(c1.dropped.some((d) => d.title === 'Only a made-up source' && /no source/.test(d.reason)), 'a piece left with no seen source is dropped');
const dates = c1.kept.find((p) => p.title === 'Dates')!.keyDates;
check(dates.map((d) => d.date).join(',') === '2026-12-20,2027-01-15', `past and impossible dates removed, the rest in order (${dates.map((d) => d.date).join(',')})`);
check(c1.dropped.some((d) => d.reason === 'duplicate'), 'a repeated headline is dropped');
const odd = c1.kept.find((p) => p.title === 'Odd fields')!;
check(odd.audience === 'Everyone' && odd.importance === 1 && odd.region === 'National', 'unknown values fall back to safe defaults');
check(cleanPieces({ pieces: [piece({})] }, seen, { edition: '2026-12-13', existingTitles: ['Big State U admits 9% early'] }).kept.length === 0, 'a story already run in a recent week is not repeated');
check(cleanPieces('not json', seen, { edition: '2026-12-13' }).kept.length === 0 && cleanPieces({ pieces: 'x' }, seen, { edition: '2026-12-13' }).kept.length === 0, 'junk replies store nothing');

check(namesSchool(['University of Michigan'], ['Michigan']) && namesSchool(['The University of Texas at Austin'], ['University of Texas Austin']), 'school names match without filler words');
check(!namesSchool(['Michigan State University'], ['University of Michigan']), 'different schools with a shared word do not match');

/* ── part 2: whole weeks against the database ─────────────────────────── */

async function dbTests() {
  const { runNewsStep } = await import('../../lib/news/agent');
  const store = await import('../../lib/news/store');
  const { prisma } = await import('../../lib/db');
  const TEST_WEEKS = ['2031-01-05', '2031-01-12'];
  const wipe = () => prisma.$executeRaw`DELETE FROM "news_editions" WHERE "weekOf" = ANY(${TEST_WEEKS}::date[])`;
  await store.ensureNewsSchema();
  await wipe();

  // A fake model: research pauses once, then returns a memo with search
  // results; writing returns three pieces, one citing a made-up link.
  const calls: { kind: 'research' | 'write'; params: Record<string, any> }[] = [];
  const mkFake = (opts: { failResearch?: string; failWriteOnce?: string } = {}): CreateFn => {
    const wroteOnce = new Set<string>();
    return async (params: Record<string, any>) => {
      const isResearch = Array.isArray(params.tools);
      const text = String(params.messages[0].content);
      const cat = CATEGORY_IDS.find((c) => text.includes(`Section: ${categoryById(c)!.label}`))!;
      calls.push({ kind: isResearch ? 'research' : 'write', params });
      const usage = { input_tokens: 1000, output_tokens: 200, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, server_tool_use: { web_search_requests: isResearch ? 2 : 0, web_fetch_requests: isResearch ? 1 : 0 } };
      if (isResearch) {
        if (opts.failResearch === cat) throw new Error('fake outage');
        if (params.messages.length === 1) {
          return { model: 'claude-opus-5-5', stop_reason: 'pause_turn', container: { id: `cntr_${cat}` }, usage,
            content: [{ type: 'server_tool_use', id: 'a', name: 'web_search', input: { query: cat } },
              { type: 'web_search_tool_result', tool_use_id: 'a', content: [{ type: 'web_search_result', url: `https://news.example.org/${cat}/1`, title: `${cat} one` }] }] };
        }
        return { model: 'claude-opus-5-5', stop_reason: 'end_turn', usage,
          content: [{ type: 'web_search_tool_result', tool_use_id: 'b', content: [{ type: 'web_search_result', url: `https://news.example.org/${cat}/2`, title: `${cat} two` }] },
            { type: 'text', text: `Memo for ${cat}: story one https://news.example.org/${cat}/1 and story two.` }] };
      }
      if (opts.failWriteOnce === cat && !wroteOnce.has(cat)) { wroteOnce.add(cat); throw new Error('fake writing outage'); }
      const wk = (text.match(/Edition: week of (\S+)/) || [])[1];
      const pieces = [1, 2].map((n) => ({ title: `${cat} story ${n} (${wk})`, dek: 'd', summary: 's', whyItMatters: 'w', audience: 'Everyone', region: 'National', schools: n === 1 ? ['University of Michigan'] : [], keyDates: [], importance: n === 1 ? 3 : 2, sources: [{ url: `https://news.example.org/${cat}/${n}`, title: 't', publisher: 'p' }] }))
        .concat([{ title: `${cat} invented`, dek: 'd', summary: 's', whyItMatters: 'w', audience: 'Everyone', region: 'National', schools: [], keyDates: [], importance: 1, sources: [{ url: 'https://made-up.example.com/x', title: 't', publisher: 'p' }] }]);
      return { model: 'claude-opus-5-5', stop_reason: 'end_turn', usage, content: [{ type: 'text', text: JSON.stringify({ pieces }) }] };
    };
  };

  console.log('\na whole week');
  try {
    const r1 = await runNewsStep({ budgetMs: 60_000, now: new Date('2031-01-05T11:00:00Z'), create: mkFake() });
    check(r1.status === 'published' && r1.items === CATEGORY_IDS.length * 2, `every category researched, written and published (${r1.status}, ${r1.items} pieces)`);
    const research = calls.filter((c) => c.kind === 'research');
    check(research.length === CATEGORY_IDS.length * 2, 'each category paused once and was resumed');
    const resumed = research.filter((c) => c.params.messages.length === 2);
    check(resumed.every((c) => c.params.messages[1].role === 'assistant' && String(c.params.container).startsWith('cntr_')), 'a paused turn is sent back unchanged, with its container');
    const p0 = research[0].params;
    check(p0.model === 'claude-opus-5-5' && p0.output_config?.effort && p0.fallbacks === 'default' && p0.betas?.includes('server-side-fallback-2026-07-01'), 'research uses Claude Opus 5.5 with effort set and the refusal fallback on');
    check(p0.tools.some((t: any) => t.type === 'web_search_20260318' && t.max_uses > 0) && p0.tools.some((t: any) => t.type === 'web_fetch_20260318'), 'research has web search and web fetch, with limits');
    check(p0.thinking === undefined && p0.tool_choice === undefined, 'no thinking setting or forced tool choice (both rejected on Opus 5.5)');
    const w0 = calls.find((c) => c.kind === 'write')!.params;
    check(w0.output_config?.format?.type === 'json_schema' && !w0.tools, 'writing is structured JSON with no tools');

    const ed = await store.findEdition('2031-01-05');
    const items = await store.editionItems(ed!.id, { includeHidden: true });
    check(!items.some((i) => i.title.includes('invented')), 'pieces citing a made-up link never reach students');
    const runs = await store.editionRuns(ed!.id);
    check(runs.every((r) => r.status === 'done' && r.searches === 4 && r.fetches === 2 && r.costMicros > 0), 'searches, pages read and cost are recorded per category');

    calls.length = 0;
    const r2 = await runNewsStep({ budgetMs: 60_000, now: new Date('2031-01-05T13:00:00Z'), create: mkFake() });
    check(r2.status === 'published' && calls.length === 0, 'the catch-up run leaves a finished week alone (no API calls)');

    await store.setItemHidden(items[0].id, true);
    const visible = await store.editionItems(ed!.id, { includeHidden: false });
    check(visible.length === items.length - 1, 'a hidden piece disappears from the student feed');

    console.log('\na week with failures');
    calls.length = 0;
    const now2 = new Date('2031-01-12T11:00:00Z');
    const f1 = await runNewsStep({ budgetMs: 60_000, now: now2, create: mkFake({ failResearch: 'policy', failWriteOnce: 'trends' }) });
    check(f1.status === 'building', 'the week is not published while a category can still be retried');
    const ed2 = await store.findEdition('2031-01-12');
    let runs2 = await store.editionRuns(ed2!.id);
    check(runs2.find((r) => r.category === 'policy')!.status === 'failed' && /fake outage/.test(runs2.find((r) => r.category === 'policy')!.error || ''), 'a failed search is recorded with its reason');
    check(runs2.find((r) => r.category === 'trends')!.status === 'researched', 'when only writing fails, the research notes are kept');

    calls.length = 0;
    await runNewsStep({ budgetMs: 60_000, now: now2, create: mkFake({ failResearch: 'policy' }) });
    const trendCalls = calls.filter((c) => String(c.params.messages[0].content).includes('Trends & analysis'));
    check(trendCalls.length === 1 && trendCalls[0].kind === 'write', 'the retry only rewrites, without searching again');
    const research2 = calls.find((c) => c.kind === 'research');
    check(!!research2 && String(research2.params.messages[0].content).includes('Already covered in recent weeks') && String(research2.params.messages[0].content).includes('(2031-01-05)'), 'research is told last week’s headlines so stories aren’t repeated');
    for (let i = 0; i < 3; i++) await runNewsStep({ budgetMs: 60_000, now: now2, create: mkFake({ failResearch: 'policy' }) });
    runs2 = await store.editionRuns(ed2!.id);
    const after = await store.findEdition('2031-01-12');
    const pol = runs2.find((r) => r.category === 'policy')!;
    check(pol.attempts === store.MAX_ATTEMPTS && after!.status === 'published', `after the last try the week publishes without the failing category (policy ${pol.status} ${pol.attempts}/${store.MAX_ATTEMPTS}, week ${after!.status}; ${runs2.map((r) => `${r.category}:${r.status}`).join(' ')})`);

    await store.resetEdition(ed2!.id);
    const reset = await store.findEdition('2031-01-12');
    const resetItems = await store.editionItems(ed2!.id, { includeHidden: true });
    check(reset!.status === 'building' && resetItems.length === 0 && (await store.editionRuns(ed2!.id)).every((r) => r.status === 'pending' && r.attempts === 0), 'starting a week over clears it for a fresh run');
  } finally {
    await wipe();
    await prisma.$disconnect();
  }
}

(async () => {
  if (process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL) await dbTests();
  else console.log('\n(skipping the database tests: set DATABASE_URL to run them)');
  console.log(fails ? `\n${fails} check(s) failed.` : '\nAll news checks passed.');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
