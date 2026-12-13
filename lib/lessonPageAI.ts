/* ══════════════════════════════════════════════════════════════════════
   Lesson page updates from the live session transcript (server only).

   Every ~5 minutes the room sends the newest transcript lines and the page
   so far; Claude returns only the sections that are new or changed, as
   typed blocks (see lib/lessonPage.ts), constrained by a JSON schema so the
   reply always parses. When the session ends, one final pass rewrites the
   whole page cleanly. Sending only new lines and getting back only changed
   sections keeps each update small: that is most of what keeps the cost
   per tutoring hour low.

   Model: Claude Opus 5.5 by default (LESSON_PAGE_MODEL to override), with
   the server-side refusal fallback on, so a declined request is re-run on a
   fallback model instead of leaving the page blank.
   ══════════════════════════════════════════════════════════════════════ */

import Anthropic from '@anthropic-ai/sdk';
import { getAIClient } from './ai';
import { PAGE_SCHEMA, applyUpdate, cleanPage, type LessonPage } from './lessonPage';

export const LESSON_MODEL = process.env.LESSON_PAGE_MODEL || 'claude-opus-5-5';
const EFFORT = process.env.LESSON_PAGE_EFFORT || 'medium';

export interface TranscriptLine { role: 'tutor' | 'student'; text: string; at: number }

const SYSTEM = `You keep the lesson page for a live tutoring session on AdmitsOnly, a study notebook for high school students (ages 13 to 18). Every few minutes you get the newest part of the session transcript and the page so far. The page is the student's study notes: what they would want in front of them the night before a test.

What goes on the page
- Only what was actually taught or worked through: concepts, methods, worked problems, vocabulary, mistakes the tutor corrected, and what to do next. Greetings, scheduling, tech checks and off-topic chat stay off the page.
- Short, plain, student-friendly wording. The transcript comes from speech recognition: fix obvious mishearings (for example "sign" for "sine" in a trigonometry lesson), but never add facts that were not taught. If something was said wrong and then corrected, keep only the correction.
- Pick the block that shows each idea best: "map" for how ideas connect around a central idea, "flow" for a process or cause and effect, "steps" for a method in order, "table" for organized facts, "compare" for two things that are easy to mix up, "example" for a worked problem (keep the numbers used in the session), "formula" for an equation and what it means, "term" for vocabulary, "remember" for a memory hook, "mistake" for a trap the student fell into or was warned about, "check" for a quick self-test question with its answer, and "points" for anything else.
- Prefer one strong visual block over several lists. Use 1 to 4 blocks per section.
- No names, contact details, grades, or personal or family information. Refer to people as "your tutor" and "you".

Updating the page
- Sections have ids. Return only sections that are new, or that the new transcript changes or extends. Reuse an existing id to replace that section; give a new section a new id like "s7". If nothing worth noting was taught in the new transcript, return no sections.
- title: the topic in a few words (for example "Solving quadratic equations"). subject: the school subject. summary: one or two sentences on the session so far. Return "" for any of these to keep the current value.
- next: homework or next steps only if they were mentioned; otherwise return [].`;

const FINAL = `The session has ended. Rewrite the whole page as the final version the student will keep: merge overlapping sections, order them the way the lesson built up, keep the best visual for each idea, use 3 to 8 sections, include 2 or 3 "check" questions covering the main ideas if there are none, and write a summary of the whole session. Return every section.`;

export function transcriptText(lines: TranscriptLine[]): string {
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  return lines.map((l) => `[${mmss(l.at)}] ${l.role === 'tutor' ? 'Tutor' : 'Student'}: ${l.text}`).join('\n');
}

export interface AIResult { page: LessonPage; usage: { input: number; output: number; cacheRead: number } }

async function ask(user: string): Promise<{ raw: unknown; usage: AIResult['usage'] } | null> {
  const client = getAIClient();
  if (!client) return null;
  // Fields newer than the installed SDK's types (structured outputs, effort,
  // fallbacks) are passed through as-is.
  const params = {
    model: LESSON_MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: EFFORT, format: { type: 'json_schema', schema: PAGE_SCHEMA } },
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: user }],
  } as unknown as Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
  try {
    const res = (await client.beta.messages.create(params)) as unknown as {
      stop_reason: string; content: { type: string; text?: string }[];
      usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number };
    };
    if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') {
      console.warn('lesson page: no update, stop_reason', res.stop_reason);
      return null;
    }
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text || '').join('');
    return { raw: JSON.parse(text), usage: { input: res.usage.input_tokens, output: res.usage.output_tokens, cacheRead: res.usage.cache_read_input_tokens || 0 } };
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) console.warn('lesson page: rate limited');
    else if (e instanceof Anthropic.APIError) console.error(`lesson page: API error ${e.status}:`, e.message);
    else if (e instanceof SyntaxError) console.error('lesson page: reply was not JSON');
    else console.error('lesson page:', (e as Error).message);
    return null;
  }
}

/** A 5-minute update: merge the new and changed sections into the page. */
export async function updateLessonPage(page: LessonPage, lines: TranscriptLine[]): Promise<AIResult | null> {
  if (!lines.length) return null;
  const from = lines[0].at, to = lines[lines.length - 1].at;
  const user = `Page so far (JSON):\n${JSON.stringify(page)}\n\nNew transcript, ${Math.floor(from / 60)} to ${Math.ceil(to / 60)} minutes into the session:\n${transcriptText(lines)}\n\nReturn the update.`;
  const r = await ask(user);
  return r ? { page: applyUpdate(page, r.raw), usage: r.usage } : null;
}

/** End of session: one pass over the page (and any lines not yet used) that returns the final page. */
export async function finalizeLessonPage(page: LessonPage, unusedLines: TranscriptLine[]): Promise<AIResult | null> {
  if (!page.sections.length && !unusedLines.length) return null;
  const user = `Page so far (JSON):\n${JSON.stringify(page)}\n\n${unusedLines.length ? `Transcript since the last update:\n${transcriptText(unusedLines)}\n\n` : ''}${FINAL}`;
  const r = await ask(user);
  if (!r) return null;
  const final = cleanPage(r.raw);
  return final.sections.length ? { page: final, usage: r.usage } : null;
}
