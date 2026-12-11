/* Run the real lesson-page engine on the sample sessions:
     ANTHROPIC_API_KEY=… npm run lesson:try
   Feeds each transcript in ~5-minute chunks, then the final pass, and prints
   the page as text with the tokens used. Costs a few cents per run. */
import { updateLessonPage, finalizeLessonPage, LESSON_MODEL, type TranscriptLine } from '../../lib/lessonPageAI';
import { EMPTY_PAGE, pageText, type LessonPage } from '../../lib/lessonPage';
import { QUADRATICS, PHOTOSYNTHESIS } from './samples';
import fs from 'fs';

async function session(name: string, lines: TranscriptLine[]) {
  let page: LessonPage = EMPTY_PAGE, input = 0, output = 0;
  const chunks: TranscriptLine[][] = [];
  for (const l of lines) { const k = Math.floor(l.at / 180); (chunks[k] ||= []).push(l); } // 3-minute chunks for short samples
  for (const c of chunks.filter(Boolean)) {
    const r = await updateLessonPage(page, c);
    if (!r) { console.log(`  (no update for chunk at ${c[0].at}s)`); continue; }
    page = r.page; input += r.usage.input; output += r.usage.output;
    console.log(`  chunk → ${page.sections.length} sections (${r.usage.input} in / ${r.usage.output} out)`);
  }
  const f = await finalizeLessonPage(page, []);
  if (f) { page = f.page; input += f.usage.input; output += f.usage.output; }
  console.log(`\n=== ${name} · ${LESSON_MODEL} · ${input} input + ${output} output tokens ===\n${pageText(page)}\n`);
  fs.mkdirSync('scripts/lesson-page/out', { recursive: true });
  fs.writeFileSync(`scripts/lesson-page/out/${name}.json`, JSON.stringify(page, null, 2));
}

(async () => {
  if (!process.env.ANTHROPIC_API_KEY) { console.log('Set ANTHROPIC_API_KEY to run the engine.'); process.exit(1); }
  await session('quadratics', QUADRATICS);
  await session('photosynthesis', PHOTOSYNTHESIS);
})();
