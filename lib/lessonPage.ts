/* ══════════════════════════════════════════════════════════════════════
   LESSON PAGE: the notebook page that fills itself in during a session.

   The AI never draws. It returns typed blocks (a concept map, a table, a
   worked example…) and the app renders them in the notebook style, so a
   page always looks consistent, prints cleanly and can be edited by the
   tutor before the student sees it.

   This file is shared by the browser and the server: types, the JSON
   schemas the model must follow, and the clean-up/merge rules that make
   whatever comes back safe to store and render.
   ══════════════════════════════════════════════════════════════════════ */

export type Block =
  | { type: 'points'; items: string[] }                                   // key ideas
  | { type: 'term'; term: string; meaning: string }                       // vocabulary
  | { type: 'steps'; title: string; items: string[] }                     // a method, in order
  | { type: 'flow'; items: string[] }                                     // cause → effect, a process
  | { type: 'map'; center: string; branches: { label: string; children: string[] }[] } // concept map
  | { type: 'table'; columns: string[]; rows: string[][] }
  | { type: 'compare'; left: { title: string; items: string[] }; right: { title: string; items: string[] } }
  | { type: 'example'; prompt: string; work: string[]; answer: string }   // a worked problem
  | { type: 'formula'; expression: string; meaning: string }
  | { type: 'remember'; text: string }                                    // a memory hook
  | { type: 'mistake'; text: string }                                     // a trap to avoid
  | { type: 'check'; question: string; answer: string };                  // self-quiz

export type BlockType = Block['type'];
export const BLOCK_TYPES: BlockType[] = ['points', 'term', 'steps', 'flow', 'map', 'table', 'compare', 'example', 'formula', 'remember', 'mistake', 'check'];

export interface Section { id: string; heading: string; blocks: Block[] }
export interface LessonPage { title: string; subject: string; summary: string; sections: Section[]; next: string[] }
/** What a 5-minute update returns: only new or changed sections. */
export interface LessonUpdate { title: string; subject: string; summary: string; sections: Section[]; next: string[] }

export const EMPTY_PAGE: LessonPage = { title: '', subject: '', summary: '', sections: [], next: [] };

export const LIMITS = { sections: 14, blocksPerSection: 6, items: 8, text: 400, short: 120, rows: 10, cols: 5, branches: 6, children: 5 };

/* ─── JSON schemas for structured output (all objects closed, all fields required) ─── */
const S = { type: 'string' } as const;
const SA = { type: 'array', items: S } as const;
const obj = (props: Record<string, unknown>) => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false });
const kind = (t: BlockType) => ({ type: 'string', enum: [t] });
const BLOCK_SCHEMA = {
  anyOf: [
    obj({ type: kind('points'), items: SA }),
    obj({ type: kind('term'), term: S, meaning: S }),
    obj({ type: kind('steps'), title: S, items: SA }),
    obj({ type: kind('flow'), items: SA }),
    obj({ type: kind('map'), center: S, branches: { type: 'array', items: obj({ label: S, children: SA }) } }),
    obj({ type: kind('table'), columns: SA, rows: { type: 'array', items: SA } }),
    obj({ type: kind('compare'), left: obj({ title: S, items: SA }), right: obj({ title: S, items: SA }) }),
    obj({ type: kind('example'), prompt: S, work: SA, answer: S }),
    obj({ type: kind('formula'), expression: S, meaning: S }),
    obj({ type: kind('remember'), text: S }),
    obj({ type: kind('mistake'), text: S }),
    obj({ type: kind('check'), question: S, answer: S }),
  ],
};
const SECTION_SCHEMA = obj({ id: S, heading: S, blocks: { type: 'array', items: BLOCK_SCHEMA } });
export const PAGE_SCHEMA = obj({ title: S, subject: S, summary: S, sections: { type: 'array', items: SECTION_SCHEMA }, next: SA });

/* ─── clean-up: whatever the model (or an edit) sends, store something safe ─── */
const txt = (v: unknown, max = LIMITS.text) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const list = (v: unknown, n = LIMITS.items, max = LIMITS.text) => (Array.isArray(v) ? v.map((x) => txt(x, max)).filter(Boolean).slice(0, n) : []);

export function cleanBlock(b: unknown): Block | null {
  if (!b || typeof b !== 'object') return null;
  const o = b as Record<string, any>;
  switch (o.type) {
    case 'points': { const items = list(o.items); return items.length ? { type: 'points', items } : null; }
    case 'term': { const term = txt(o.term, LIMITS.short), meaning = txt(o.meaning); return term && meaning ? { type: 'term', term, meaning } : null; }
    case 'steps': { const items = list(o.items, 10); return items.length ? { type: 'steps', title: txt(o.title, LIMITS.short), items } : null; }
    case 'flow': { const items = list(o.items, 7, LIMITS.short); return items.length >= 2 ? { type: 'flow', items } : null; }
    case 'map': {
      const center = txt(o.center, 60);
      const branches = (Array.isArray(o.branches) ? o.branches : []).map((br: any) => ({ label: txt(br?.label, 60), children: list(br?.children, LIMITS.children, 80) }))
        .filter((br: { label: string }) => br.label).slice(0, LIMITS.branches);
      return center && branches.length >= 2 ? { type: 'map', center, branches } : null;
    }
    case 'table': {
      const columns = list(o.columns, LIMITS.cols, 60);
      if (columns.length < 2) return null;
      const rows = (Array.isArray(o.rows) ? o.rows : []).map((r: unknown) => { const c = list(r, LIMITS.cols, 160); while (c.length < columns.length) c.push(''); return c.slice(0, columns.length); })
        .filter((r: string[]) => r.some(Boolean)).slice(0, LIMITS.rows);
      return rows.length ? { type: 'table', columns, rows } : null;
    }
    case 'compare': {
      const side = (s: any) => ({ title: txt(s?.title, 60), items: list(s?.items, 6, 160) });
      const left = side(o.left), right = side(o.right);
      return left.title && right.title && (left.items.length || right.items.length) ? { type: 'compare', left, right } : null;
    }
    case 'example': { const prompt = txt(o.prompt); return prompt ? { type: 'example', prompt, work: list(o.work, 8), answer: txt(o.answer, 200) } : null; }
    case 'formula': { const expression = txt(o.expression, 160); return expression ? { type: 'formula', expression, meaning: txt(o.meaning) } : null; }
    case 'remember': case 'mistake': { const text = txt(o.text); return text ? { type: o.type, text } : null; }
    case 'check': { const question = txt(o.question), answer = txt(o.answer); return question && answer ? { type: 'check', question, answer } : null; }
    default: return null;
  }
}

export function cleanSection(s: unknown, fallbackId: string): Section | null {
  if (!s || typeof s !== 'object') return null;
  const o = s as Record<string, any>;
  const heading = txt(o.heading, LIMITS.short);
  const blocks = (Array.isArray(o.blocks) ? o.blocks : []).map(cleanBlock).filter((b: Block | null): b is Block => !!b).slice(0, LIMITS.blocksPerSection);
  if (!heading || !blocks.length) return null;
  const id = typeof o.id === 'string' && /^[\w-]{1,24}$/.test(o.id) ? o.id : fallbackId;
  return { id, heading, blocks };
}

export function cleanPage(p: unknown): LessonPage {
  const o = (p && typeof p === 'object' ? p : {}) as Record<string, any>;
  const seen = new Set<string>();
  const sections: Section[] = [];
  (Array.isArray(o.sections) ? o.sections : []).forEach((s: unknown, i: number) => {
    const c = cleanSection(s, `s${i + 1}`);
    if (!c) return;
    if (seen.has(c.id)) c.id = `s${sections.length + 1}x${i}`;
    seen.add(c.id); sections.push(c);
  });
  return { title: txt(o.title, LIMITS.short), subject: txt(o.subject, 60), summary: txt(o.summary, 500), sections: sections.slice(0, LIMITS.sections), next: list(o.next, 6) };
}

/** Apply a 5-minute update: a returned section with a known id replaces that
 *  section in place; a new id is appended. Empty fields keep what's there. */
export function applyUpdate(page: LessonPage, update: unknown): LessonPage {
  const u = cleanPage(update);
  const sections = page.sections.map((s) => ({ ...s }));
  for (const s of u.sections) {
    const i = sections.findIndex((x) => x.id === s.id);
    if (i >= 0) sections[i] = s; else sections.push({ ...s, id: sections.some((x) => x.id === s.id) ? `s${sections.length + 1}` : s.id });
  }
  return {
    title: u.title || page.title, subject: u.subject || page.subject, summary: u.summary || page.summary,
    sections: sections.slice(-LIMITS.sections), next: u.next.length ? u.next : page.next,
  };
}

/** Plain text, for copying into a message or a doc. */
export function pageText(p: LessonPage): string {
  const out: string[] = [p.title || 'Lesson page'];
  if (p.summary) out.push('', p.summary);
  for (const s of p.sections) {
    out.push('', s.heading.toUpperCase());
    for (const b of s.blocks) {
      switch (b.type) {
        case 'points': b.items.forEach((x) => out.push(`• ${x}`)); break;
        case 'term': out.push(`${b.term}: ${b.meaning}`); break;
        case 'steps': if (b.title) out.push(b.title); b.items.forEach((x, i) => out.push(`${i + 1}. ${x}`)); break;
        case 'flow': out.push(b.items.join(' → ')); break;
        case 'map': out.push(`${b.center}:`); b.branches.forEach((br) => out.push(`  • ${br.label}${br.children.length ? `: ${br.children.join(', ')}` : ''}`)); break;
        case 'table': out.push(b.columns.join(' | ')); b.rows.forEach((r) => out.push(r.join(' | '))); break;
        case 'compare': out.push(`${b.left.title} vs ${b.right.title}`); b.left.items.forEach((x) => out.push(`  ${b.left.title}: ${x}`)); b.right.items.forEach((x) => out.push(`  ${b.right.title}: ${x}`)); break;
        case 'example': out.push(`Example: ${b.prompt}`); b.work.forEach((x) => out.push(`  ${x}`)); if (b.answer) out.push(`  Answer: ${b.answer}`); break;
        case 'formula': out.push(`${b.expression}${b.meaning ? ` (${b.meaning})` : ''}`); break;
        case 'remember': out.push(`Remember: ${b.text}`); break;
        case 'mistake': out.push(`Watch out: ${b.text}`); break;
        case 'check': out.push(`Check yourself: ${b.question}`, `  Answer: ${b.answer}`); break;
      }
    }
  }
  if (p.next.length) { out.push('', 'NEXT TIME'); p.next.forEach((x) => out.push(`• ${x}`)); }
  return out.join('\n');
}

export const wordCount = (s: string) => (s.match(/\S+/g) || []).length;
