/* ══════════════════════════════════════════════════════════════════════
   ACTIVITY IMPORT: turn a student's own activity document into Activity
   Tracker entries.

   Students arrive with their activities already written down somewhere: a
   résumé, a Google Doc, a Common App activities printout, a bullet list in
   Notes, a table. This reads plain text (the page extracts it from .docx /
   .txt in the browser, or the student pastes it) and returns draft
   activities for the student to review before anything is saved.

   Deterministic and rule-based on purpose: no network, no AI, so it works
   for everyone and the document never leaves the browser. It handles:
     • résumé style   title line ("Robotics Team — Captain (9–12)") + bullets
     • Common App     "Position: … / Organization: … / Hours per week: 6"
     • tables         tab- or pipe-separated rows, with or without a header
     • simple lists   one activity per bullet, details in parentheses
   Sections such as "Volunteer experience" set the category of what follows;
   "Honors"/"Awards" and "Skills" are collected separately for the résumé.
   Whatever it can't find (role, years, hours) is reported as missing so the
   review screen can ask for it instead of guessing.
   ══════════════════════════════════════════════════════════════════════ */

export type Bucket = 'Internship' | 'Volunteering' | 'Sport' | 'Education Programs' | 'Recreational Programs' | 'Research' | 'Clubs';

export interface ParsedActivity {
  name: string;          // the activity or organization
  role: string;          // position held
  category: Bucket;
  years: number;         // 0 = not found
  hoursPerWeek: number;  // 0 = not found
  description: string;
  dates: string;         // the date/grade text as written, for the résumé
  missing: ('role' | 'years' | 'hours' | 'description')[];
}

export interface ImportResult {
  activities: ParsedActivity[];
  honors: string[];
  skills: string[];
  education: { school?: string; gradYear?: string };
}

/* ─── vocabulary ─── */
const ROLE_WORDS = [
  'founder', 'co-founder', 'cofounder', 'president', 'vice president', 'vice-president', 'vp', 'captain', 'co-captain', 'cocaptain',
  'leader', 'lead', 'head', 'chair', 'chairperson', 'co-chair', 'director', 'manager', 'coordinator', 'organizer', 'officer',
  'treasurer', 'secretary', 'secretary-general', 'editor', 'editor-in-chief', 'writer', 'reporter', 'columnist', 'photographer',
  'member', 'participant', 'delegate', 'representative', 'ambassador', 'mentor', 'tutor', 'coach', 'assistant', 'intern',
  'volunteer', 'researcher', 'research assistant', 'developer', 'designer', 'engineer', 'programmer', 'instructor', 'teacher',
  'counselor', 'lifeguard', 'cashier', 'barista', 'server', 'host', 'sales associate', 'associate', 'employee', 'staff',
  'player', 'starter', 'runner', 'swimmer', 'musician', 'violinist', 'pianist', 'cellist', 'vocalist', 'actor', 'performer',
  'dancer', 'artist', 'fellow', 'scholar', 'trainee', 'apprentice', 'shift lead', 'team lead', 'section leader',
  'concertmaster', 'drum major', 'student body president', 'class president',
];
const ROLE_RE = new RegExp(`\\b(${ROLE_WORDS.map((w) => w.replace(/[-/]/g, '[-\\s]?')).sort((a, b) => b.length - a.length).join('|')})s?\\b`, 'i');

/* Category signals. Strong ones name the activity itself (debate, soccer,
   robotics); weak ones only describe it (varsity, shift, member). The
   bucket with the highest score wins, so "Debate | Varsity Member" is a
   club, not a sport. */
const CATEGORY_HINTS: [Bucket, RegExp, RegExp][] = [
  ['Internship', /\b(intern(ship)?|part[- ]time job|employ(ed|ment|ee)|cashier|barista|lifeguard|sales associate|retail|work \(paid\)|paid work|job)\b/i, /\b(work|part[- ]time|full[- ]time|paid|company)\b/i],
  ['Volunteering', /\b(volunteer(ed|ing)?|community service|food bank|food pantry|shelter|soup kitchen|habitat for humanity|red cross|key club|service hours|hospital volunteer)\b/i, /\b(nonprofit|non-profit|charity|service|tutor(ing)?)\b/i],
  ['Research', /\b(research|lab(oratory)?|science fair|robotics|frc|ftc|vex|hackathon|olympiad|isef|machine learning|app development)\b/i, /\b(coding|programming|computer science|engineering|stem|math (team|club)|science)\b/i],
  ['Sport', /\b(soccer|basketball|football|baseball|softball|volleyball|tennis|golf|swim(ming)?|diving|track( and field)?|cross[- ]country|lacrosse|wrestling|hockey|rowing|crew|fencing|gymnastics|cheer(leading)?|water polo|martial arts|karate|taekwondo|athletics|ski(ing)?|climbing)\b/i, /\b(varsity|junior varsity|jv|athlete|team sport|runner|swimmer|player)\b/i],
  ['Clubs', /\b(debate|model un(ited nations)?|mun|speech|student government|student council|nhs|national honor society|yearbook|newspaper|literary magazine|club|society)\b/i, /\b(council|journal|ambassador|class (president|officer)|organization)\b/i],
  ['Recreational Programs', /\b(band|orchestra|choir|chorus|a cappella|jazz|piano|violin|cello|guitar|drums|theat(er|re)|drama|musical|ballet|dance|painting|drawing|ceramics|photography|film(making)?|creative writing|poetry)\b/i, /\b(music|art|arts|performance|recital)\b/i],
  ['Education Programs', /\b(summer (program|camp|institute|session)|pre-?college|dual enrollment|online course|mooc|scholars program|bootcamp)\b/i, /\b(program|academy|institute|course(work)?|camp|workshop)\b/i],
];

type Section = { kind: 'activities'; bucket?: Bucket } | { kind: 'honors' } | { kind: 'skills' } | { kind: 'education' } | { kind: 'other' };
const SECTION_HEADS: [RegExp, Section][] = [
  [/^(honou?rs?( (and|&) awards?)?|awards?( (and|&) honou?rs?)?|achievements|recognition|distinctions)$/i, { kind: 'honors' }],
  [/^(skills|technical skills|languages|skills (and|&) (interests|languages)|certifications?)$/i, { kind: 'skills' }],
  [/^(education|academics?|academic (record|information|profile)|school)$/i, { kind: 'education' }],
  [/^(work( experience)?|employment|jobs?|internships?|professional experience|experience)$/i, { kind: 'activities', bucket: 'Internship' }],
  [/^(volunteer(ing)?( (work|experience|service))?|community service|service)$/i, { kind: 'activities', bucket: 'Volunteering' }],
  [/^(athletics|sports|sport)$/i, { kind: 'activities', bucket: 'Sport' }],
  [/^(research|research experience|projects?|research (and|&) projects|stem)$/i, { kind: 'activities', bucket: 'Research' }],
  [/^(summer programs?|programs|enrichment|courses|camps)$/i, { kind: 'activities', bucket: 'Education Programs' }],
  [/^(arts?|music|performing arts|arts (and|&) music|creative)$/i, { kind: 'activities', bucket: 'Recreational Programs' }],
  [/^(clubs?( (and|&) organizations)?|organizations|leadership( experience)?|leadership (and|&) activities|student government)$/i, { kind: 'activities', bucket: 'Clubs' }],
  [/^(extra[- ]?curricular( activities)?|activities|ecs?|activity list|activities list|my activities|other activities)$/i, { kind: 'activities' }],
  [/^(references|objective|summary|profile|interests|hobbies)$/i, { kind: 'other' }],
];

/* ─── small helpers ─── */
const BULLET_RE = /^\s*(?:[•●▪◦‣∙·○■□➢➤►\-–—*]|\(?\d{1,2}[.)]|[a-z][.)])\s+/;
const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/^[\s,;:–—\-|·•]+|[\s,;:–—\-|·•]+$/g, '').trim();
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|fall|autumn|winter)\\.?';
const YEAR = '(?:19|20)\\d{2}';
const DASH = '\\s*(?:-|–|—|to|through)\\s*';

function headingOf(line: string): Section | null {
  const raw = line.replace(/[:：]\s*$/, '').replace(/^#+\s*/, '').trim();
  if (!raw || raw.length > 48 || /\d{2}/.test(raw)) return null;
  const t = raw.toLowerCase().replace(/\s+/g, ' ');
  for (const [re, sec] of SECTION_HEADS) if (re.test(t)) return sec;
  return null;
}

/** Hours per week from text like "6 hrs/week", "6 hours per week", "6 h/wk", "6-8 hrs a week". */
function findHours(s: string): { value: number; match: string } | null {
  const m = s.match(/(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*\+?\s*(?:hrs?|hours?|h)\.?\s*(?:\/|per|a|an|each|every)\s*(?:wk|week)\b/i)
    || s.match(/(\d+(?:\.\d+)?)\s*(?:hrs?|hours?)\s*weekly\b/i);
  if (!m) return null;
  const a = parseFloat(m[1]), b = m[2] ? parseFloat(m[2]) : a;
  return { value: Math.min(40, Math.max(1, Math.round((a + b) / 2))), match: m[0] };
}

/** Years of involvement from grades, date ranges or "3 years". */
function findYears(s: string, now: Date): { value: number; match: string } | null {
  // "Grades 9–12", "grades 9, 10, 11", "(9-12)", "9th–12th grade"
  let m = s.match(new RegExp(`\\b(?:grades?\\s*)?(9|10|11|12)(?:th)?${DASH}(9|10|11|12)(?:th)?(?:\\s*grades?)?\\b`, 'i'));
  if (m && (/grade/i.test(m[0]) || /^\(?\s*(9|10|11|12)/.test(m[0]))) {
    const a = +m[1], b = +m[2];
    if (b >= a) return { value: b - a + 1, match: m[0] };
  }
  m = s.match(/\bgrades?\s*((?:(?:9|10|11|12)(?:th)?\s*(?:,|and|&)?\s*)+)/i);
  if (m) { const n = (m[1].match(/9|10|11|12/g) || []).length; if (n) return { value: n, match: m[0] }; }
  // "Sept 2022 – Present", "2022–2025", "Summer 2024"
  // a start date with no month is read as September (the school year)
  const since = (y: number) => Math.min(12, Math.max(1, Math.round((now.getTime() - new Date(y, 8, 1).getTime()) / (365.25 * 864e5))));
  m = s.match(new RegExp(`(?:${MONTH}\\s*)?(${YEAR})${DASH}(?:(?:${MONTH}\\s*)?(${YEAR})|(present|current|now|ongoing))`, 'i'));
  if (m) return { value: m[2] ? Math.min(12, Math.max(1, +m[2] - +m[1])) : since(+m[1]), match: m[0] };
  m = s.match(new RegExp(`\\bsince\\s+(?:${MONTH}\\s*)?(${YEAR})\\b`, 'i'));
  if (m) return { value: since(+m[1]), match: m[0] };
  m = s.match(/\b(\d{1,2})\+?\s*(?:years?|yrs?)\b/i);
  if (m && +m[1] > 0 && +m[1] <= 12) return { value: +m[1], match: m[0] };
  m = s.match(new RegExp(`\\b${MONTH}\\s*(${YEAR})\\b`, 'i'));
  if (m) return { value: 1, match: m[0] };
  return null;
}

function guessCategory(text: string, fallback?: Bucket): Bucket {
  // A work or volunteering section decides by itself; elsewhere the text wins.
  if (fallback === 'Internship' || fallback === 'Volunteering') return fallback;
  let best: Bucket | null = null, bestScore = 0;
  for (const [b, strong, weak] of CATEGORY_HINTS) {
    const sc = (text.match(new RegExp(strong.source, 'gi')) || []).length * 3 + (text.match(new RegExp(weak.source, 'gi')) || []).length;
    if (sc > bestScore) { best = b; bestScore = sc; }
  }
  return best || fallback || 'Clubs';
}

/** Split "Robotics Team 4159 — Team Captain" into name and role. */
function splitTitle(title: string): { name: string; role: string } {
  const t = clean(title);
  // "Role at Org" / "Role for Org" / "Role with Org"
  const at = t.match(/^(.{2,60}?)\s+(?:at|for|with|@)\s+(.{2,})$/i);
  if (at && ROLE_RE.test(at[1])) return { name: clean(at[2]), role: cap(clean(at[1])) };
  const parts = t.split(/\s+(?:—|–|-|\||·|•)\s+|\s*\|\s*|,\s+(?=[^,]*$)|:\s+/).map(clean).filter(Boolean);
  if (parts.length >= 2) {
    // the part that reads like a position is the role; the rest is the name
    // the part that is most "role" (by share of its words) is the role
    let roleIdx = -1, best = 0;
    parts.forEach((p, i) => {
      const m = p.match(ROLE_RE);
      if (!m || p.split(' ').length > 6) return;
      const share = m[0].length / p.length + (i > 0 ? 0.01 : 0);
      if (share > best) { best = share; roleIdx = i; }
    });
    if (roleIdx >= 0) {
      const role = parts[roleIdx];
      const name = parts.filter((_, i) => i !== roleIdx).join(', ');
      return { name, role: cap(role) };
    }
    return { name: parts[0], role: cap(parts.slice(1).join(', ')) };
  }
  // one chunk: "Volunteer tutor" / "Varsity Soccer" / "Piano"
  const rm = t.match(ROLE_RE);
  if (rm && rm.index !== undefined && t.split(' ').length <= 5) {
    const before = clean(t.slice(0, rm.index)), after = clean(t.slice(rm.index + rm[0].length));
    if (before && !after) return { name: before, role: cap(rm[0]) };
  }
  return { name: t, role: '' };
}

function sentence(s: string): string {
  const c = cap(clean(s));
  return c && !/[.!?]$/.test(c) ? `${c}.` : c;
}

function finish(a: { title: string; lines: string[]; section?: Bucket; kv?: Record<string, string> }, now: Date): ParsedActivity | null {
  let title = a.title;
  let desc = a.lines.slice();
  let hours = findHours(title) || desc.map(findHours).find(Boolean) || null;
  let years = findYears(title, now) || desc.map((d) => findYears(d, now)).find(Boolean) || null;
  // strip the facts we lifted out of the title, and any parentheses left empty
  for (const f of [hours, years]) if (f) title = title.replace(f.match, ' ');
  title = title.replace(/\(\s*[,;·|-]*\s*\)/g, ' ').replace(/[,;]\s*(?=[)\]])/g, '');
  // details still in parentheses after a name, e.g. "Piano (since age 6, recitals)"
  let paren = '';
  title = title.replace(/\(([^)]{2,80})\)/g, (_, inner) => { paren = clean(inner); return ' '; });
  if (paren && !ROLE_RE.test(paren)) desc.unshift(paren);
  else if (paren) title = `${title} — ${paren}`;
  desc = desc.map((d) => {
    let x = d;
    for (const f of [hours, years]) if (f && x.includes(f.match)) x = x.replace(f.match, ' ');
    x = x.replace(/\(\s*\)/g, '')
      .replace(/\b(?:about|around|approximately|approx\.?|roughly|~)\s*(?=[.,;)]|$)/gi, '')
      .replace(/\s+([.,;])/g, '$1').replace(/[,;]\s*(?=[.]|$)/g, '').replace(/\.\s*\./g, '.');
    return clean(x);
  }).filter((d) => d.replace(/[^a-z]/gi, '').length > 2);

  let { name, role } = splitTitle(title);
  const kv = a.kv;
  if (kv) {
    name = kv.org || kv.name || name;
    role = kv.role || role;
    if (kv.hours) { const h = parseFloat(kv.hours); if (h > 0) hours = { value: Math.min(40, Math.max(1, Math.round(h))), match: '' }; }
    if (kv.grades) { const n = (kv.grades.match(/9|10|11|12|post/gi) || []).filter((g) => !/post/i.test(g)).length; if (n) years = { value: n, match: '' }; }
  }
  name = clean(name).replace(/[.;]$/, '');
  if (!name || name.length < 2) return null;
  const text = `${name} ${role} ${desc.join(' ')}`;
  const category = kv?.type ? guessCategory(`${kv.type} ${kv.type} ${text}`, a.section) : guessCategory(text, a.section);
  const description = desc.map(sentence).join(' ').slice(0, 1200);
  const dates = years?.match ? clean(years.match) : kv?.grades ? `Grades ${clean(kv.grades)}` : '';
  const out: ParsedActivity = {
    name: name.slice(0, 120), role: role.slice(0, 80), category,
    years: years?.value ?? 0, hoursPerWeek: hours?.value ?? 0,
    description, dates, missing: [],
  };
  if (!out.role) out.missing.push('role');
  if (!out.years) out.missing.push('years');
  if (!out.hoursPerWeek) out.missing.push('hours');
  if (!out.description) out.missing.push('description');
  return out;
}

/* ─── Common App style: "Key: value" blocks ─── */
const KV_KEYS: [RegExp, string][] = [
  [/^activity\s*type$/i, 'type'],
  [/^(position|position\s*\/\s*leadership( description)?|leadership( description)?|role|title)$/i, 'role'],
  [/^(organi[sz]ation( name)?|org|company|employer|school club|group)$/i, 'org'],
  [/^(activity( name)?|name)$/i, 'name'],
  [/^(description|details|what i did|responsibilities)$/i, 'description'],
  [/^(participation )?grade( level)?s?( levels)?$/i, 'grades'],
  [/^(hours( spent)?( per| a|\/)\s*week|hours\/week|hrs\/wk|hours per week)$/i, 'hours'],
  [/^(weeks( spent)?( per| a|\/)\s*year|weeks\/year)$/i, 'weeks'],
  [/^(timing( of participation)?|dates?|years?)$/i, 'timing'],
];
function kvOf(line: string): [string, string] | null {
  const m = line.match(/^([A-Za-z][A-Za-z /&-]{1,48}?)\s*[:：]\s*(.*)$/);
  if (!m) return null;
  for (const [re, key] of KV_KEYS) if (re.test(m[1].trim())) return [key, m[2].trim()];
  return null;
}

/* ─── tables: tab or pipe separated ─── */
function cellsOf(line: string): string[] | null {
  if (line.includes('\t')) { const c = line.split('\t').map((x) => x.trim()); return c.filter(Boolean).length >= 2 ? c : null; }
  if ((line.match(/\|/g) || []).length >= 2) { const c = line.replace(/^\||\|$/g, '').split('|').map((x) => x.trim()); return c.filter(Boolean).length >= 2 ? c : null; }
  return null;
}

export function parseActivities(input: string, opts: { now?: Date } = {}): ImportResult {
  const now = opts.now || new Date();
  const lines = input.replace(/\r/g, '').replace(/\u00a0/g, ' ').replace(/[\u2028\u2029]/g, '\n').split('\n').map((l) => l.replace(/\s+$/, ''));
  const result: ImportResult = { activities: [], honors: [], skills: [], education: {} };

  /* 1 · Common App style, when the document is mostly "Key: value" lines */
  const kvLines = lines.filter((l) => kvOf(l.trim()));
  if (kvLines.length >= 3) {
    let cur: Record<string, string> | null = null;
    const flush = () => {
      if (!cur) return;
      const kv = cur; cur = null;
      const title = [kv.org || kv.name, kv.role].filter(Boolean).join(' — ');
      const desc = kv.description ? [kv.description] : [];
      const act = finish({ title: title || kv.type || '', lines: desc, kv }, now);
      if (act) result.activities.push(act);
    };
    for (const raw of lines) {
      const l = raw.trim();
      if (/^activity\s*#?\s*\d+\b/i.test(l)) { flush(); continue; }
      const kv = kvOf(l);
      if (!kv) { if (cur && l && cur.description && !headingOf(l)) cur.description += ` ${l}`; continue; }
      const [k, v] = kv;
      if (cur && k in cur && (k === 'type' || k === 'role' || k === 'org' || k === 'name')) flush();
      if (!cur) cur = {};
      cur[k] = v;
    }
    flush();
    if (result.activities.length) return result;
  }

  /* 2 · tables */
  const rows = lines.map((l) => cellsOf(l)).filter((c): c is string[] => !!c);
  if (rows.length >= 2 && rows.length >= lines.filter((l) => l.trim()).length * 0.6) {
    const head = rows[0].map((h) => h.toLowerCase());
    const isHeader = head.some((h) => /activity|organi[sz]ation|role|position|grades?|hours|years|description/.test(h));
    const idx = (re: RegExp) => head.findIndex((h) => re.test(h));
    const col = isHeader ? {
      name: idx(/activity|organi[sz]ation|club|name/), role: idx(/role|position|title/), grades: idx(/grade|years?|dates?|when/),
      hours: idx(/hours|hrs/), desc: idx(/description|details|notes|what/),
    } : { name: 0, role: 1, grades: 2, hours: 3, desc: 4 };
    for (const r of rows.slice(isHeader ? 1 : 0)) {
      const get = (i: number) => (i >= 0 && i < r.length ? r[i] : '');
      const g = get(col.grades), h = get(col.hours);
      const title = [get(col.name), get(col.role)].filter(Boolean).join(' — ');
      const extra = [g && (/\d/.test(g) && !/grade|year|\d{4}/i.test(g) ? `Grades ${g}` : g), h && (/^\d+(\.\d+)?$/.test(h) ? `${h} hrs/week` : h)].filter(Boolean).join(' · ');
      const act = finish({ title: `${title}${extra ? ` (${extra})` : ''}`, lines: get(col.desc) ? [get(col.desc)] : [] }, now);
      if (act) result.activities.push(act);
    }
    if (result.activities.length) return result;
  }

  /* 3 · résumé style and simple lists */
  // A résumé opens with the student's name and contact details; when the
  // document has section headings, nothing before the first one is an activity.
  const hasHeadings = lines.some((l) => headingOf(l.trim()));
  let section: Section = hasHeadings ? { kind: 'other' } : { kind: 'activities' };
  let sawHeading = false;
  type Draft = { title: string; lines: string[]; section?: Bucket; fromBullet: boolean };
  let cur: Draft | null = null;
  const flush = () => { if (cur) { const a = finish(cur, now); if (a) result.activities.push(a); } cur = null; };
  let blankBefore = true;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { blankBefore = true; continue; }
    const h = headingOf(line);
    if (h) { flush(); section = h; sawHeading = true; blankBefore = true; continue; }
    const isBullet = BULLET_RE.test(raw);
    const body = clean(line.replace(BULLET_RE, ''));
    if (!body) continue;

    if (section.kind === 'honors') { result.honors.push(body); continue; }
    if (section.kind === 'skills') { body.split(/\s*[;,]\s*|\s+·\s+/).map(clean).filter(Boolean).forEach((s) => result.skills.push(s)); continue; }
    if (section.kind === 'education') {
      const gy = body.match(/\b(?:class of|graduat(?:ing|ion)|expected)\D{0,12}((?:19|20)\d{2})\b/i) || body.match(/\b((?:19|20)\d{2})\b/);
      if (!result.education.school && /\b(high school|academy|school|prep|institute)\b/i.test(body)) result.education.school = clean(body.split(/\s*[,|—–-]\s*/)[0]);
      if (!result.education.gradYear && gy) result.education.gradYear = gy[1];
      continue;
    }
    if (section.kind === 'other') continue;
    const bucket = section.kind === 'activities' ? section.bucket : undefined;

    // A line is a new activity's title when it isn't a bullet and reads like
    // a heading for one: short, no closing period, after a gap or a bullet run.
    const looksTitle = !isBullet && body.length <= 140 && !/[.!?]$/.test(body)
      && (blankBefore || !cur || (cur && cur.lines.length > 0) || /\s[—–|]\s|\(|\b(?:19|20)\d{2}\b/.test(body));
    // A line that is only dates/grades/hours belongs to the activity above it.
    const factLen = [findYears(body, now), findHours(body)].reduce((n, f) => n + (f ? f.match.length : 0), 0);
    if (!isBullet && cur && factLen >= body.replace(/[^\w]/g, '').length * 0.6 && body.length <= 40) { cur.title += ` (${body})`; blankBefore = false; continue; }
    // Bare lines (a list pasted without its bullets): a short, period-less line
    // right after another one is its next item, not its description.
    const bareSibling = !isBullet && cur && !cur.fromBullet && cur.lines.length === 0 && body.length <= 90 && !/[.!?]$/.test(body) && !/[.!?]$/.test(cur.title);
    if (isBullet) {
      if (cur && !cur.fromBullet) cur.lines.push(body);           // detail under a title
      else { flush(); cur = { title: body, lines: [], section: bucket, fromBullet: true }; } // one activity per bullet
    } else if (looksTitle || bareSibling) {
      flush(); cur = { title: body, lines: [], section: bucket, fromBullet: false };
    } else if (cur) {
      cur.lines.push(body);
    } else {
      cur = { title: body, lines: [], section: bucket, fromBullet: false };
    }
    blankBefore = false;
  }
  flush();
  void sawHeading;
  return result;
}

/** Same activity already in the tracker? (case- and punctuation-insensitive name match) */
export function sameActivity(a: { name: string }, b: { name: string }): boolean {
  const k = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return !!k(a.name) && k(a.name) === k(b.name);
}
