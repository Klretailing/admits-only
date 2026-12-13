/* Lesson page tests: npm run test:lesson
   The clean-up and merge rules, the schema the model must follow, and the
   sample page surviving a round trip. No network. */
import { PAGE_SCHEMA, cleanPage, applyUpdate, pageText, cleanBlock, EMPTY_PAGE, LIMITS } from '../../lib/lessonPage';
import { transcriptText } from '../../lib/lessonPageAI';
import { SAMPLE_PAGE, QUADRATICS } from './samples';

let fails = 0;
const check = (ok: boolean, msg: string) => { if (!ok) { fails++; console.log(`  ✗ ${msg}`); } else console.log(`  ✓ ${msg}`); };

// 1 · the schema: every object closed and every field required (structured outputs need both)
const problems: string[] = [];
(function walk(n: any, path: string) {
  if (!n || typeof n !== 'object') return;
  if (n.type === 'object') {
    if (n.additionalProperties !== false) problems.push(`${path}: additionalProperties`);
    const keys = Object.keys(n.properties || {});
    if (JSON.stringify([...(n.required || [])].sort()) !== JSON.stringify(keys.sort())) problems.push(`${path}: required`);
  }
  for (const [k, v] of Object.entries(n)) if (v && typeof v === 'object') walk(v, `${path}.${k}`);
})(PAGE_SCHEMA, 'page');
check(problems.length === 0, `schema objects are closed and fully required${problems.length ? ` (${problems.join('; ')})` : ''}`);

// 2 · the sample page survives clean-up unchanged
check(JSON.stringify(cleanPage(SAMPLE_PAGE)) === JSON.stringify(SAMPLE_PAGE), 'a well-formed page is stored exactly as given');

// 3 · junk is dropped, not stored
const junk = cleanPage({ title: 'x'.repeat(500), sections: [
  { id: 's1', heading: 'Real', blocks: [{ type: 'points', items: ['ok', 42, ''] }, { type: 'evil', html: '<script>' }, { type: 'map', center: 'c', branches: [{ label: 'only one' }] }] },
  { id: 'bad id!', heading: '', blocks: [{ type: 'points', items: ['a'] }] },
  { heading: 'No blocks', blocks: [] },
] });
check(junk.title.length === LIMITS.short, 'long titles are clipped');
check(junk.sections.length === 1 && junk.sections[0].blocks.length === 1, 'unknown blocks, one-branch maps and empty sections are dropped');
check(JSON.stringify(junk.sections[0].blocks[0]) === JSON.stringify({ type: 'points', items: ['ok'] }), 'non-text items are dropped');
check(cleanBlock({ type: 'table', columns: ['a', 'b'], rows: [['1']] }) !== null && (cleanBlock({ type: 'table', columns: ['a', 'b'], rows: [['1']] }) as any).rows[0].length === 2, 'short table rows are padded to the column count');
check(cleanPage(null).sections.length === 0 && cleanPage('nonsense').title === '', 'garbage input gives an empty page');

// 4 · updates replace by id, append new, keep fields left blank
const upd = applyUpdate(SAMPLE_PAGE, { title: '', subject: '', summary: 'New summary', next: [], sections: [
  { id: 's2', heading: 'Factoring (revised)', blocks: [{ type: 'points', items: ['Look for two numbers'] }] },
  { id: 's9', heading: 'Vertex form', blocks: [{ type: 'term', term: 'Vertex', meaning: 'The turning point of a parabola' }] },
] });
check(upd.title === SAMPLE_PAGE.title && upd.subject === SAMPLE_PAGE.subject, 'blank title and subject keep the current ones');
check(upd.summary === 'New summary', 'a new summary replaces the old one');
check(upd.sections.length === 5 && upd.sections[1].heading === 'Factoring (revised)' && upd.sections[4].id === 's9', 'a known id replaces in place; a new id is appended');
check(JSON.stringify(upd.next) === JSON.stringify(SAMPLE_PAGE.next), 'empty next keeps the existing next steps');
check(applyUpdate(EMPTY_PAGE, { sections: [] }).sections.length === 0, 'an update with nothing new changes nothing');
const many = Array.from({ length: 20 }, (_, i) => ({ id: `n${i}`, heading: `H${i}`, blocks: [{ type: 'points', items: ['x'] }] }));
check(applyUpdate(EMPTY_PAGE, { sections: many }).sections.length === LIMITS.sections, `pages are capped at ${LIMITS.sections} sections`);

// 5 · text export and transcript formatting
const t = pageText(SAMPLE_PAGE);
check(t.includes('THE DISCRIMINANT') && t.includes('Factoring → ') === false && t.includes('Answer: x = 2 or x = 3') && t.includes('Problems 12–20'), 'plain-text export carries every part');
const tt = transcriptText(QUADRATICS.slice(0, 2));
check(tt.startsWith('[0:05] Tutor: ') && tt.includes('[0:40] Tutor: '), 'transcript lines carry time and speaker');

console.log(fails ? `\n${fails} check(s) failed` : '\nAll lesson-page checks passed.');
process.exit(fails ? 1 : 0);
