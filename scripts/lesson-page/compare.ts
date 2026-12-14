/* Compare model setups for lesson pages on the sample sessions.

     npm run lesson:compare                     every setup below
     npm run lesson:compare -- --setups=haiku+sonnet,opus
     npm run lesson:try                         just the default setup

   Needs an Anthropic API key (ANTHROPIC_API_KEY). A full run costs well
   under $1. Each session is fed to the live model in 5-minute pieces, as in
   a real session, then the final pass reads the whole transcript. It prints
   the cost and time of every call, a few automatic checks, and writes
   scripts/lesson-page/out/compare.html with the finished pages side by side
   so you can judge them yourself. */
import fs from 'fs';
import path from 'path';
import { updateLessonPage, finalizeLessonPage, LIVE_MODEL, FINAL_MODEL, type TranscriptLine, type CallUsage } from '../../lib/lessonPageAI';
import { EMPTY_PAGE, pageText, wordCount, type Block, type LessonPage } from '../../lib/lessonPage';
import { QUADRATICS, PHOTOSYNTHESIS, STOICHIOMETRY } from './samples';

const SETUPS: Record<string, { live: string; final: string }> = {
  'haiku+sonnet': { live: 'claude-haiku-5-5', final: 'claude-sonnet-5-5' },
  'haiku+opus': { live: 'claude-haiku-5-5', final: 'claude-opus-5-5' },
  sonnet: { live: 'claude-sonnet-5-5', final: 'claude-sonnet-5-5' },
  opus: { live: 'claude-opus-5-5', final: 'claude-opus-5-5' },
};
const SAMPLES: Record<string, TranscriptLine[]> = { stoichiometry: STOICHIOMETRY, quadratics: QUADRATICS, photosynthesis: PHOTOSYNTHESIS };

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const pick = <T,>(all: Record<string, T>, list?: string) => (list ? list.split(',').filter((k) => all[k]) : Object.keys(all));
const usd = (micros: number) => `$${(micros / 1e6).toFixed(micros < 10_000 ? 4 : 3)}`;

/* automatic checks on the long sample: the corrected slip, the misheard word, the small talk */
function checks(sample: string, page: LessonPage): string[] {
  if (sample !== 'stoichiometry') return [];
  const t = pageText(page).toLowerCase();
  const out: string[] = [];
  out.push(/oxygen[^.\n]{0,80}limit|limit\w*[^.\n]{0,60}oxygen|o2[^.\n]{0,60}limit/.test(t) ? '✓ oxygen is the limiting reactant' : '✗ does not say oxygen limits');
  out.push(/hydrogen[^.\n]{0,30}(is|was) the limiting/.test(t) ? '✗ repeats the tutor’s slip (hydrogen limits)' : '✓ the tutor’s slip is not repeated');
  out.push(/\bmalls?\b/.test(t) ? '✗ kept the misheard “malls”' : '✓ “malls” fixed to moles');
  out.push(/robotics|competition/.test(t) ? '✗ small talk on the page' : '✓ small talk left off');
  out.push(/32/.test(t) ? '✓ O2 molar mass (32 g/mol) mistake noted' : '· O2 molar mass mistake not mentioned');
  out.push(/85\s?%|85 percent|eighty.five/.test(t) ? '✓ percent-yield example kept' : '· percent-yield example missing');
  return out;
}

async function run(setupName: string, sampleName: string) {
  const { live, final } = SETUPS[setupName];
  const lines = SAMPLES[sampleName];
  const minutes = (lines[lines.length - 1].at - lines[0].at) / 60;
  // 5-minute pieces, joined while too little was said (the app skips those too)
  const pieces: TranscriptLine[][] = [];
  let cur: TranscriptLine[] = [], start = 0;
  for (const l of lines) {
    if (l.at - start >= 300 && wordCount(cur.map((c) => c.text).join(' ')) >= 25) { pieces.push(cur); cur = []; start = l.at; }
    cur.push(l);
  }
  if (cur.length) pieces.push(cur);

  let page: LessonPage = EMPTY_PAGE;
  const calls: (CallUsage & { kind: string })[] = [];
  for (const p of pieces) {
    const r = await updateLessonPage(page, p, { model: live });
    if (r.usage) calls.push({ kind: 'live', ...r.usage });
    if (r.page) page = r.page;
    else console.log(`    (no live update for the piece at ${p[0].at}s)`);
  }
  const draft = page;
  const f = await finalizeLessonPage(draft, lines, { model: final, timeoutMs: 120_000 });
  if (f.usage) calls.push({ kind: 'final', ...f.usage });
  const polished = !!f.page;
  if (f.page) page = f.page;

  const cost = calls.reduce((a, c) => a + c.costMicros, 0);
  const fin = calls.find((c) => c.kind === 'final');
  return { setupName, sampleName, minutes, calls, cost, perHour: (cost * 60) / minutes, finalMs: fin?.ms ?? null, polished, draft, page, checks: checks(sampleName, page) };
}

/* ─── a plain HTML view of a page, enough to judge content and choice of visuals ─── */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
const li = (xs: string[]) => `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
function blockHtml(b: Block): string {
  switch (b.type) {
    case 'points': return li(b.items);
    case 'term': return `<p><b>${esc(b.term)}</b>: ${esc(b.meaning)}</p>`;
    case 'steps': return `<p class="k">steps${b.title ? ` · ${esc(b.title)}` : ''}</p><ol>${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`;
    case 'flow': return `<p class="flow">${b.items.map(esc).join(' <span>→</span> ')}</p>`;
    case 'map': return `<div class="map"><p class="k">concept map</p><p class="c">${esc(b.center)}</p><ul>${b.branches.map((br) => `<li><b>${esc(br.label)}</b>${br.children.length ? `: ${br.children.map(esc).join(' · ')}` : ''}</li>`).join('')}</ul></div>`;
    case 'table': return `<table><tr>${b.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
    case 'compare': return `<div class="cmp"><div><b>${esc(b.left.title)}</b>${li(b.left.items)}</div><div><b>${esc(b.right.title)}</b>${li(b.right.items)}</div></div>`;
    case 'example': return `<div class="ex"><p class="k">worked example</p><p><b>${esc(b.prompt)}</b></p>${b.work.map((w) => `<p class="mono">${esc(w)}</p>`).join('')}<p class="ans">${esc(b.answer)}</p></div>`;
    case 'formula': return `<p class="mono f">${esc(b.expression)}</p><p class="muted">${esc(b.meaning)}</p>`;
    case 'remember': return `<p class="rem"><span class="k">remember</span> ${esc(b.text)}</p>`;
    case 'mistake': return `<p class="mis"><span class="k">watch out</span> ${esc(b.text)}</p>`;
    case 'check': return `<details><summary><span class="k">check yourself</span> ${esc(b.question)}</summary><p>${esc(b.answer)}</p></details>`;
  }
}
const pageHtml = (p: LessonPage) => `<p class="k">${esc(p.subject)}</p><h2>${esc(p.title)}</h2><p class="muted">${esc(p.summary)}</p>`
  + p.sections.map((s) => `<h3>${esc(s.heading)}</h3>${s.blocks.map(blockHtml).join('')}`).join('')
  + (p.next.length ? `<h3>Next</h3>${li(p.next)}` : '');

type Result = Awaited<ReturnType<typeof run>>;
function report(results: Result[], setups: string[], samples: string[]): string {
  const css = `body{font:14px/1.5 system-ui,sans-serif;margin:24px;color:#1f1d1a;background:#f7f3ea}h1{font-size:22px}table.sum{border-collapse:collapse;background:#fff;margin:12px 0 28px}table.sum td,table.sum th{border:1px solid #ddd;padding:6px 10px;text-align:left}
  .grid{display:grid;grid-template-columns:repeat(${setups.length},minmax(300px,1fr));gap:14px;overflow-x:auto}.col{background:#fff;border:1px solid #ddd;border-radius:12px;padding:14px}.col>h4{margin:0 0 6px;font-size:13px;color:#666}
  h2{font-size:18px;margin:2px 0}h3{font-size:15px;margin:14px 0 4px;border-bottom:1px solid #ddd}.k{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#8a7f6e;margin:6px 0 2px}.muted{color:#5d574e}.mono{font-family:ui-monospace,monospace;margin:2px 0}.f{font-weight:600}.ans{display:inline-block;border:1.5px solid #1f1d1a;border-radius:6px;padding:2px 8px;font-weight:600}
  .ex,.map{background:#f6f8fb;border:1px solid #dde3ec;border-radius:8px;padding:6px 10px;margin:6px 0}.c{font-weight:700}.rem{background:#fff6c7;padding:6px 10px;border-radius:6px}.mis{background:#fde8e4;padding:6px 10px;border-radius:6px}.flow span{color:#b07b00}.cmp{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  table:not(.sum){border-collapse:collapse;margin:6px 0}table:not(.sum) td,table:not(.sum) th{border:1px solid #ccc;padding:3px 6px}.checks{font-size:12px;color:#444;margin:6px 0 10px}`;
  const rows = results.map((r) => `<tr><td>${r.setupName}</td><td>${r.sampleName} (${r.minutes.toFixed(0)} min)</td><td>${r.calls.filter((c) => c.kind === 'live').length}</td><td>${usd(r.cost)}</td><td>${usd(r.perHour)}</td><td>${r.finalMs == null ? '—' : `${(r.finalMs / 1000).toFixed(1)} s`}</td><td>${r.polished ? 'yes' : 'no, kept the live draft'}</td></tr>`).join('');
  const body = samples.map((sm) => `<h1>${sm}</h1><div class="grid">${setups.map((st) => {
    const r = results.find((x) => x.setupName === st && x.sampleName === sm);
    return r ? `<div class="col"><h4>${st} · ${usd(r.cost)} · ${usd(r.perHour)}/hour</h4>${r.checks.length ? `<div class="checks">${r.checks.map(esc).join('<br>')}</div>` : ''}${pageHtml(r.page)}</div>` : '';
  }).join('')}</div>`).join('');
  return `<!doctype html><meta charset="utf-8"><title>Lesson page model comparison</title><style>${css}</style>
  <h1>Lesson page model comparison</h1><p class="muted">Costs from the token counts each call reported. Per hour = this session's cost scaled to 60 minutes (short samples overstate it a little).</p>
  <table class="sum"><tr><th>Setup</th><th>Session</th><th>Live updates</th><th>Cost</th><th>Per hour</th><th>Final pass time</th><th>Final page written</th></tr>${rows}</table>${body}`;
}

(async () => {
  if (!process.env.ANTHROPIC_API_KEY) { console.log('Set ANTHROPIC_API_KEY to run this (ant auth login does not apply: the app reads the key).'); process.exit(1); }
  const defaultSetup = Object.keys(SETUPS).find((k) => SETUPS[k].live === LIVE_MODEL && SETUPS[k].final === FINAL_MODEL) || 'haiku+sonnet';
  const setups = pick(SETUPS, arg('setups') === 'default' ? defaultSetup : arg('setups'));
  const samples = pick(SAMPLES, arg('samples'));
  const results: Result[] = [];
  for (const sm of samples) {
    for (const st of setups) {
      process.stdout.write(`${st.padEnd(13)} ${sm.padEnd(15)}`);
      const r = await run(st, sm);
      results.push(r);
      console.log(`${usd(r.cost).padStart(9)}  (${usd(r.perHour)}/hour)  final ${r.finalMs == null ? '—' : `${(r.finalMs / 1000).toFixed(1)}s`}${r.polished ? '' : '  [final pass failed, kept the draft]'}`);
      for (const c of r.calls) console.log(`      ${c.kind.padEnd(5)} ${c.model.padEnd(18)} ${String(c.input + c.cacheRead + c.cacheWrite).padStart(6)} in ${String(c.output).padStart(6)} out  ${usd(c.costMicros)}  ${(c.ms / 1000).toFixed(1)}s`);
      for (const k of r.checks) console.log(`      ${k}`);
    }
  }
  const dir = path.join('scripts', 'lesson-page', 'out');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'compare.json'), JSON.stringify(results.map(({ draft, ...r }) => ({ ...r, draftSections: draft.sections.length })), null, 2));
  fs.writeFileSync(path.join(dir, 'compare.html'), report(results, setups, samples));
  for (const r of results.filter((x) => x.sampleName === 'stoichiometry')) fs.writeFileSync(path.join(dir, `${r.setupName}-stoichiometry.txt`), pageText(r.page));
  console.log(`\nPages side by side: ${path.join(dir, 'compare.html')}`);
})();
