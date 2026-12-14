/* ══════════════════════════════════════════════════════════════════════
   Lesson page updates from the live session transcript (server only).

   Two models, each where it pays off:
     • Live updates (every ~5 minutes during the session): a fast, low-cost
       model reads the newest transcript lines and the page so far and
       returns only the sections that are new or changed, as typed blocks
       (see lib/lessonPage.ts). Students glance at this draft while they
       learn. Default: Claude Haiku 5.5.
     • The final page (once, when the session ends): a stronger model reads
       the whole transcript plus the live draft and writes the page the
       tutor reviews and the student keeps. Default: Claude Sonnet 5.5.
   Both replies are constrained by a JSON schema, so they always parse.

   Settings (environment variables, no code change needed):
     LESSON_LIVE_MODEL   / LESSON_LIVE_EFFORT    default claude-haiku-5-5 / medium
     LESSON_FINAL_MODEL  / LESSON_FINAL_EFFORT   default claude-sonnet-5-5 / medium

   Models that support it get the server-side refusal fallback, so a
   declined request is re-run on another model instead of leaving the page
   blank. Claude Haiku 5.5 has no such fallback: a declined live update is
   skipped and the next one, five minutes later, tries again.

   Every call's cost is worked out from the token counts it reports and the
   price table below, and added to the room (rooms.aiCostMicros), so real
   costs can be read back per session and per month.
   ══════════════════════════════════════════════════════════════════════ */

import Anthropic from '@anthropic-ai/sdk';
import { getAIClient } from './ai';
import { PAGE_SCHEMA, applyUpdate, cleanPage, type LessonPage } from './lessonPage';

export const LIVE_MODEL = process.env.LESSON_LIVE_MODEL || 'claude-haiku-5-5';
export const FINAL_MODEL = process.env.LESSON_FINAL_MODEL || 'claude-sonnet-5-5';
const LIVE_EFFORT = process.env.LESSON_LIVE_EFFORT || 'medium';
const FINAL_EFFORT = process.env.LESSON_FINAL_EFFORT || 'medium';

/* US dollars per million tokens (platform.claude.com pricing, checked
   December 2026): input, output, cache read, 5-minute cache write. Claude
   Haiku 5.5 costs more when one request's prompt is over 100,000 tokens. */
interface Price { in: number; out: number; read: number; write: number }
const PRICES: Record<string, { base: Price; over100k?: Price }> = {
  'claude-opus-5-5': { base: { in: 4, out: 20, read: 0.2, write: 5 } },
  'claude-sonnet-5-5': { base: { in: 2, out: 10, read: 0.1, write: 2.5 } },
  'claude-haiku-5-5': { base: { in: 0.1, out: 0.5, read: 0.01, write: 0.125 }, over100k: { in: 0.5, out: 2.5, read: 0.05, write: 0.625 } },
};
/** Models that accept the server-side refusal fallback (`fallbacks: "default"`). */
const HAS_SERVER_FALLBACK = /^claude-(opus-5|sonnet-5-5|fable-5|mythos-5)/;

export interface CallUsage { model: string; input: number; output: number; cacheRead: number; cacheWrite: number; costMicros: number; ms: number }

/** What one call cost, in millionths of a dollar (0 for a model not in the table). */
export function costMicros(model: string, u: { input: number; output: number; cacheRead: number; cacheWrite: number }): number {
  const p = PRICES[model] || PRICES[Object.keys(PRICES).find((k) => model.startsWith(k)) || ''];
  if (!p) return 0;
  const prompt = u.input + u.cacheRead + u.cacheWrite;
  const r = prompt > 100_000 && p.over100k ? p.over100k : p.base;
  return Math.round(u.input * r.in + u.output * r.out + u.cacheRead * r.read + u.cacheWrite * r.write);
}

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

const FINAL = `The session has ended. Write the final lesson page the student will keep, from the whole transcript below. The live draft was written in pieces during the session and can miss things or get them slightly wrong: use it as a starting point, and let the transcript decide. Merge overlapping sections, order them the way the lesson built up, keep the best visual for each idea, use 3 to 8 sections, include 2 or 3 "check" questions covering the main ideas, and write a summary of the whole session. Return every section.`;

export function transcriptText(lines: TranscriptLine[]): string {
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  return lines.map((l) => `[${mmss(l.at)}] ${l.role === 'tutor' ? 'Tutor' : 'Student'}: ${l.text}`).join('\n');
}

/** page is null when there was no usable reply; usage is null when the call never completed. Record usage either way: a declined reply is still billed. */
export interface AIResult { page: LessonPage | null; usage: CallUsage | null }

/* Time limits. Our server functions may run for 60 seconds, so a request
   that hangs must give up in time for the page to be saved either way. */
const LIVE_TIMEOUT_MS = 25_000;   // one retry allowed
const FINAL_TIMEOUT_MS = 48_000;  // no retry: the live draft is kept instead

async function ask(model: string, effort: string, user: string, timeoutMs: number, retries: number): Promise<{ raw: unknown; usage: CallUsage | null }> {
  const client = getAIClient();
  if (!client) return { raw: null, usage: null };
  const started = Date.now();
  // Fields newer than the installed SDK's types (structured outputs, effort,
  // fallbacks) are passed through as-is. Thinking is adaptive by default.
  const params: Record<string, unknown> = {
    model,
    max_tokens: 16000,
    output_config: { effort, format: { type: 'json_schema', schema: PAGE_SCHEMA } },
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: user }],
  };
  if (HAS_SERVER_FALLBACK.test(model)) { params.betas = ['server-side-fallback-2026-07-01']; params.fallbacks = 'default'; }
  try {
    const res = (await client.beta.messages.create(
      params as unknown as Anthropic.Beta.Messages.MessageCreateParamsNonStreaming,
      { timeout: timeoutMs, maxRetries: retries },
    )) as unknown as {
      model?: string; stop_reason: string; content: { type: string; text?: string }[];
      usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };
    };
    const served = res.model || model;
    const t = { input: res.usage.input_tokens, output: res.usage.output_tokens, cacheRead: res.usage.cache_read_input_tokens || 0, cacheWrite: res.usage.cache_creation_input_tokens || 0 };
    const usage: CallUsage = { model: served, ...t, costMicros: costMicros(served, t), ms: Date.now() - started };
    if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') {
      console.warn(`lesson page: no update from ${served}, stop_reason ${res.stop_reason}`);
      return { raw: null, usage };
    }
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text || '').join('');
    try { return { raw: JSON.parse(text), usage }; } catch { console.error('lesson page: reply was not JSON'); return { raw: null, usage }; }
  } catch (e) {
    if (e instanceof Anthropic.APIConnectionTimeoutError) console.warn(`lesson page: ${model} took longer than ${timeoutMs / 1000}s`);
    else if (e instanceof Anthropic.RateLimitError) console.warn('lesson page: rate limited');
    else if (e instanceof Anthropic.APIError) console.error(`lesson page: API error ${e.status}:`, e.message);
    else console.error('lesson page:', (e as Error).message);
    return { raw: null, usage: null };
  }
}

/** A 5-minute update: merge the new and changed sections into the page. */
export async function updateLessonPage(page: LessonPage, lines: TranscriptLine[], opts: { model?: string; effort?: string } = {}): Promise<AIResult> {
  if (!lines.length) return { page: null, usage: null };
  const from = lines[0].at, to = lines[lines.length - 1].at;
  const user = `Page so far (JSON):\n${JSON.stringify(page)}\n\nNew transcript, ${Math.floor(from / 60)} to ${Math.ceil(to / 60)} minutes into the session:\n${transcriptText(lines)}\n\nReturn the update.`;
  const r = await ask(opts.model || LIVE_MODEL, opts.effort || LIVE_EFFORT, user, LIVE_TIMEOUT_MS, 1);
  return { page: r.raw ? applyUpdate(page, r.raw) : null, usage: r.usage };
}

/** About 100,000 tokens: far more than a long session needs. */
const MAX_TRANSCRIPT_CHARS = 360_000;

/** End of session: read the whole transcript and the live draft, and return the final page. */
export async function finalizeLessonPage(draft: LessonPage, allLines: TranscriptLine[], opts: { model?: string; effort?: string; timeoutMs?: number } = {}): Promise<AIResult> {
  if (!draft.sections.length && !allLines.length) return { page: null, usage: null };
  let text = transcriptText(allLines);
  let clipped = false;
  if (text.length > MAX_TRANSCRIPT_CHARS) { text = text.slice(text.length - MAX_TRANSCRIPT_CHARS); text = text.slice(text.indexOf('\n') + 1); clipped = true; }
  const user = `Live draft of the page (JSON):\n${JSON.stringify(draft)}\n\n`
    + (allLines.length ? `The ${clipped ? 'later part of the ' : ''}session transcript${clipped ? ' (the draft covers what came before)' : ''}:\n${text}\n\n` : '')
    + FINAL;
  const r = await ask(opts.model || FINAL_MODEL, opts.effort || FINAL_EFFORT, user, opts.timeoutMs || FINAL_TIMEOUT_MS, 0);
  const final = r.raw ? cleanPage(r.raw) : null;
  return { page: final && final.sections.length ? final : null, usage: r.usage };
}
