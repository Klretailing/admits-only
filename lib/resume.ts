/* ══════════════════════════════════════════════════════════════════════
   RÉSUMÉ: a clean one-page résumé built from the student's activities.

   The Activity Tracker is the source of truth; the résumé only stores what
   a résumé needs on top of it (contact line, school, honors, skills) and
   per-activity tweaks (include it? a sharper title? its own bullets?), so
   tailoring a résumé for one internship never rewrites the profile.

   Three templates reorder the same material for the reader:
     general      activities first, for most uses
     internship   work and projects first, a short summary, skills early
     program      research and programs first, coursework and tests shown
   ══════════════════════════════════════════════════════════════════════ */

import { normalizeBucket } from './scoring';

export type ResumeTemplate = 'general' | 'internship' | 'program';

export interface ResumeItem {
  include: boolean;
  title?: string;   // defaults to the activity's role
  org?: string;     // defaults to the activity's name
  dates?: string;   // defaults to a grade span from years + graduation year
  bullets?: string; // one per line; defaults to the description split into sentences
}

export interface ResumeData {
  template: ResumeTemplate;
  email: string;
  phone: string;
  location: string;
  link: string;
  school: string;
  gradYear: string;
  showGpa: boolean;
  showTests: boolean;
  coursework: string;
  summary: string;
  honors: string[];
  skills: string[];
  items: Record<string, ResumeItem>;
  order: string[];
}

export const EMPTY_RESUME: ResumeData = {
  template: 'general', email: '', phone: '', location: '', link: '', school: '', gradYear: '',
  showGpa: true, showTests: false, coursework: '', summary: '', honors: [], skills: [], items: {}, order: [],
};

export const TEMPLATES: { key: ResumeTemplate; label: string; hint: string }[] = [
  { key: 'general', label: 'General', hint: 'Activities first. Works for most things.' },
  { key: 'internship', label: 'Internship or job', hint: 'Work and projects first, with a short summary and skills up top.' },
  { key: 'program', label: 'Program application', hint: 'Research and programs first, with coursework and test scores.' },
];

/* ─── storage hygiene: whatever arrives, store a well-formed, bounded résumé ─── */
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : '');
const strList = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.map((x) => str(x, max).trim()).filter(Boolean).slice(0, n) : []);

export function sanitizeResume(input: unknown): ResumeData {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const items: Record<string, ResumeItem> = {};
  const rawItems = o.items && typeof o.items === 'object' ? (o.items as Record<string, unknown>) : {};
  for (const [id, v] of Object.entries(rawItems).slice(0, 200)) {
    if (!/^[\w.-]{1,80}$/.test(id) || !v || typeof v !== 'object') continue;
    const it = v as Record<string, unknown>;
    items[id] = {
      include: it.include !== false,
      ...(typeof it.title === 'string' ? { title: str(it.title, 120) } : {}),
      ...(typeof it.org === 'string' ? { org: str(it.org, 120) } : {}),
      ...(typeof it.dates === 'string' ? { dates: str(it.dates, 60) } : {}),
      ...(typeof it.bullets === 'string' ? { bullets: str(it.bullets, 1500) } : {}),
    };
  }
  const tpl = o.template === 'internship' || o.template === 'program' ? o.template : 'general';
  return {
    template: tpl,
    email: str(o.email, 120), phone: str(o.phone, 40), location: str(o.location, 80), link: str(o.link, 160),
    school: str(o.school, 120), gradYear: str(o.gradYear, 4).replace(/\D/g, ''),
    showGpa: o.showGpa !== false, showTests: o.showTests === true,
    coursework: str(o.coursework, 400), summary: str(o.summary, 600),
    honors: strList(o.honors, 30, 200), skills: strList(o.skills, 40, 80),
    items, order: strList(o.order, 200, 80),
  };
}

/** Add honors, skills and school found in an imported document, keeping
 *  everything the student already wrote. */
export function mergeExtras(r: ResumeData, extras: { honors?: string[]; skills?: string[]; education?: { school?: string; gradYear?: string } }): ResumeData {
  const add = (have: string[], more: string[] = []) => {
    const seen = new Set(have.map((h) => h.toLowerCase()));
    return [...have, ...more.filter((m) => m && !seen.has(m.toLowerCase()))];
  };
  return sanitizeResume({
    ...r,
    honors: add(r.honors, extras.honors),
    skills: add(r.skills, extras.skills),
    school: r.school || extras.education?.school || '',
    gradYear: r.gradYear || extras.education?.gradYear || '',
  });
}

/* ─── building the page ─── */
export interface ResumeActivity { id: string; name: string; role: string; description: string; years: number; hoursPerWeek: number; category: string; dates?: string }
export interface ResumeEntry { id: string; title: string; org: string; meta: string; bullets: string[] }
export interface ResumeSection { key: string; title: string; entries?: ResumeEntry[]; list?: string[] }
export interface BuiltResume {
  name: string;
  contact: string[];
  summary: string;
  education: { school: string; line: string; details: string[] } | null;
  sections: ResumeSection[];
}

const SECTION_OF: Record<string, string> = {
  Internship: 'work', Research: 'research', Volunteering: 'service', 'Education Programs': 'programs',
  Clubs: 'activities', Sport: 'activities', 'Recreational Programs': 'activities',
};
const SECTION_TITLE: Record<string, string> = {
  activities: 'Leadership & Activities', work: 'Work Experience', research: 'Research & Projects',
  service: 'Community Service', programs: 'Programs', honors: 'Honors & Awards', skills: 'Skills',
};
const ORDER: Record<ResumeTemplate, string[]> = {
  general: ['activities', 'work', 'research', 'service', 'programs', 'honors', 'skills'],
  internship: ['work', 'research', 'activities', 'service', 'programs', 'skills', 'honors'],
  program: ['research', 'programs', 'activities', 'service', 'work', 'honors', 'skills'],
};

/** Description → résumé bullets: one per sentence (or line), at most five. */
export function bulletsFrom(description: string): string[] {
  return description
    .split(/\n+|(?<=[.!?])\s+(?=[A-Z0-9“"])|;\s+/)
    .map((s) => s.replace(/^[•\-–*]\s*/, '').trim().replace(/\.$/, ''))
    .filter((s) => s.length > 2)
    .slice(0, 5)
    .map((s) => s.slice(0, 220));
}

/** "Grades 10–12" from how many years and the graduation year; "3 years" without it. */
export function gradeSpan(years: number, gradYear: string, now = new Date()): string {
  const y = Math.max(1, Math.round(years || 1));
  const gy = parseInt(gradYear, 10);
  if (!gy) return `${y} ${y === 1 ? 'year' : 'years'}`;
  const schoolYearEnd = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
  const grade = Math.min(12, 12 - (gy - schoolYearEnd));
  if (grade < 9) return `${y} ${y === 1 ? 'year' : 'years'}`;
  const from = Math.max(9, grade - y + 1);
  return from === grade ? `Grade ${grade}` : `Grades ${from}–${grade}`;
}

/** Common weak openers, for a gentle "start with an action verb" hint. */
export const WEAK_START = /^(helped|was|were|did|participated|took part|worked on|responsible for|in charge of|member of|i\b)/i;

export function buildResume(
  r: ResumeData,
  acts: ResumeActivity[],
  person: { name: string; email: string },
  stats: { gpa?: number | null; gpaWeighted?: number | null; sat?: number | null; act?: number | null },
  now = new Date(),
): BuiltResume {
  const contact = [r.email || person.email, r.phone, r.location, r.link].map((s) => (s || '').trim()).filter(Boolean);
  const orderIdx = (id: string) => { const i = r.order.indexOf(id); return i < 0 ? 1e6 : i; };
  const entries: Record<string, ResumeEntry[]> = {};
  const sorted = [...acts].sort((a, b) => orderIdx(a.id) - orderIdx(b.id) || b.years - a.years || b.hoursPerWeek - a.hoursPerWeek);
  for (const a of sorted) {
    const it = r.items[a.id] || { include: true };
    if (it.include === false) continue;
    const key = SECTION_OF[normalizeBucket(a.category)] || 'activities';
    const role = (it.title ?? a.role ?? '').trim();
    const org = (it.org ?? a.name ?? '').trim();
    const when = (it.dates ?? a.dates ?? '').trim() || gradeSpan(a.years, r.gradYear, now);
    // 1 hr/week is also what a blank field defaults to, so it isn't printed
    const hours = a.hoursPerWeek >= 2 ? `${a.hoursPerWeek} hrs/week` : '';
    const bullets = it.bullets != null ? it.bullets.split('\n').map((s) => s.replace(/^[•\-–*]\s*/, '').trim()).filter(Boolean) : bulletsFrom(a.description || '');
    const meta = [when ? when[0].toUpperCase() + when.slice(1) : '', hours].filter(Boolean).join(' · ');
    (entries[key] ||= []).push({ id: a.id, title: role || org, org: role ? org : '', meta, bullets });
  }
  const sections: ResumeSection[] = [];
  for (const key of ORDER[r.template]) {
    if (key === 'honors') { if (r.honors.length) sections.push({ key, title: SECTION_TITLE.honors, list: r.honors }); continue; }
    if (key === 'skills') { if (r.skills.length) sections.push({ key, title: SECTION_TITLE.skills, list: r.skills }); continue; }
    if (entries[key]?.length) sections.push({ key, title: SECTION_TITLE[key], entries: entries[key] });
  }

  let education: BuiltResume['education'] = null;
  if (r.school || r.gradYear || (r.showGpa && stats.gpa)) {
    const details: string[] = [];
    if (r.showGpa && stats.gpa) details.push(`GPA ${stats.gpa.toFixed(2)} unweighted${stats.gpaWeighted ? ` · ${stats.gpaWeighted.toFixed(2)} weighted` : ''}`);
    if (r.showTests) {
      const t = [stats.sat ? `SAT ${stats.sat}` : '', stats.act ? `ACT ${stats.act}` : ''].filter(Boolean).join(' · ');
      if (t) details.push(t);
    }
    if (r.coursework.trim()) details.push(`Relevant coursework: ${r.coursework.trim()}`);
    education = { school: r.school.trim(), line: r.gradYear ? `Expected graduation: June ${r.gradYear}` : '', details };
  }

  return { name: person.name, contact, summary: r.template === 'internship' || r.summary ? r.summary.trim() : '', education, sections };
}

/** Plain text, for pasting into an application form. */
export function resumeText(b: BuiltResume): string {
  const out: string[] = [b.name.toUpperCase(), b.contact.join(' | ')];
  if (b.summary) out.push('', b.summary);
  if (b.education) {
    out.push('', 'EDUCATION');
    const head = [b.education.school, b.education.line].filter(Boolean).join(' | ');
    if (head) out.push(head);
    b.education.details.forEach((d) => out.push(d));
  }
  for (const s of b.sections) {
    out.push('', s.title.toUpperCase());
    if (s.list) out.push(s.key === 'skills' ? s.list.join(', ') : s.list.map((x) => `• ${x}`).join('\n'));
    for (const e of s.entries || []) {
      out.push([e.title, e.org].filter(Boolean).join(', ') + (e.meta ? ` | ${e.meta}` : ''));
      e.bullets.forEach((x) => out.push(`• ${x}`));
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
