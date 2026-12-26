import { daysUntilDay } from './dateOnly';

/* ──────────────────────────────────────────────────────────────────────
   THE FAMILY VIEW

   What a connected parent sees of a student's applications, and the plain
   rules that turn it into "what's next", "your list" and "ways to help".
   Shared by the API (which cleans the data before it leaves the server) and
   the parent pages. No AI and no guesses: every line comes from the
   student's own tracker or from a date we can name the source of.

   The student was promised (Settings, both sides) that a parent never sees
   essay text, scores, their notes on a school, or messages. `cleanApps` in
   lib/familyServer.ts is where that promise is kept.
   ────────────────────────────────────────────────────────────────────── */

export interface FamilyTask { id: string; label: string; done: boolean }
/** Facts about a college we recognise by name (lib/colleges.ts). */
export interface CollegeFacts {
  id: string; type: 'Public' | 'Private'; state: string; location: string;
  admitRate: number; sat: [number, number]; size: string; strengths: string[];
}
export interface FamilyApp {
  id: string; name: string; deadline: string; type: string;
  status: AppStatus; tasks: FamilyTask[]; college: CollegeFacts | null;
}
export type AppStatus = 'not_started' | 'in_progress' | 'submitted' | 'accepted' | 'rejected' | 'waitlisted' | 'deferred';
export interface FamilyEssay { id: string; title: string; status: string; updatedAt: string | null }
export interface FamilyStudent {
  id: string; name: string; connectionId: string; role: 'parent' | 'tutor'; connectedAt: string;
  applications: FamilyApp[]; essays: FamilyEssay[];
}
export interface ParentTodo {
  id: string; label: string; category: string; schoolName: string | null; done: boolean; dueDate: string | null;
  /** Null means "for the whole family", shown whichever student is picked. */
  studentId: string | null;
}
export interface MoneyDate { id: string; name: string; deadline: string | null; status: string; studentId: string | null }
export interface Suggestion { label: string; why: string; category: string; schoolName: string | null; dueDate: string | null }

export const isDecided = (s: string) => s === 'accepted' || s === 'rejected' || s === 'waitlisted' || s === 'deferred';
export const isSent = (s: string) => s === 'submitted' || isDecided(s);

/** Where an application sits: planning, being worked on, sent, or answered. */
export type Stage = 'planning' | 'working' | 'sent' | 'answer';
export function stageOf(a: FamilyApp): Stage {
  if (isDecided(a.status)) return 'answer';
  if (a.status === 'submitted') return 'sent';
  if (a.status === 'in_progress' || a.tasks.some((t) => t.done)) return 'working';
  return 'planning';
}

export const TYPE_NAME: Record<string, string> = {
  EA: 'Early Action', ED: 'Early Decision', ED2: 'Early Decision II', RD: 'Regular Decision',
  REA: 'Restrictive Early Action', Rolling: 'Rolling admission',
};

export const firstNameOf = (name: string | null | undefined, fallback = 'your student') =>
  (name || '').trim().split(/\s+/)[0] || fallback;

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* ─── senior-year money dates ───
   The aid year follows the applications: a deadline in fall 2026 or winter
   2027 means starting college in fall 2027, so the 2027–28 forms. */
export function enrollmentYear(apps: FamilyApp[]): number | null {
  const years = apps.map((a) => a.deadline).filter(Boolean).map((d) => {
    const [y, m] = d.split('-').map(Number);
    return m >= 7 ? y + 1 : y;
  });
  return years.length ? Math.max(...years) : null;
}

export interface KeyDate { date: string; label: string; note: string }
/** Dates almost every senior family shares. Verified for the current cycle;
    a cycle we haven't checked gets only the dates that don't move. */
export function familyKeyDates(apps: FamilyApp[]): KeyDate[] {
  const y = enrollmentYear(apps);
  if (!y) return [];
  return [
    { date: `${y}-05-01`, label: 'Usual day to choose a college', note: 'Most colleges ask for a yes and a deposit by May 1. Check each offer: some set a different date.' },
  ];
}

/* ─── suggestions for the parent's own list ───
   Only things a parent usually owns: money forms, deposits, transcripts,
   the budget talk. Never "check the essay". */
export function suggestTodos(student: FamilyStudent, existing: ParentTodo[], now: Date = new Date()): Suggestion[] {
  const apps = student.applications;
  if (apps.length === 0) return [];
  const first = firstNameOf(student.name);
  const have = new Set(existing.map((t) => t.label.toLowerCase().trim()));
  const hasLike = (re: RegExp) => existing.some((t) => re.test(t.label));
  const out: Suggestion[] = [];
  const push = (s: Suggestion) => { if (!have.has(s.label.toLowerCase().trim())) out.push(s); };

  const y = enrollmentYear(apps);
  const today = isoDay(now);
  // Aid forms only make sense once applications are due within the year.
  const senior = !!y && today >= `${y - 1}-08-01` && today <= `${y}-06-30`;
  const accepted = apps.filter((a) => a.status === 'accepted');

  if (senior && !hasLike(/fafsa/i)) {
    push({
      label: `Fill out the FAFSA for ${y}–${String(y! + 1).slice(2)}`,
      why: 'The form for federal grants, loans and work-study. It’s free at studentaid.gov, and many colleges and states set their own earlier dates.',
      category: 'financial', schoolName: null, dueDate: null,
    });
  }
  if (senior && !hasLike(/css profile/i) && apps.some((a) => a.college?.type === 'Private')) {
    push({
      label: 'Check which schools need the CSS Profile',
      why: 'Many private colleges use this second aid form, on College Board’s site. Each school lists its own date.',
      category: 'financial', schoolName: null, dueDate: null,
    });
  }
  const soon = apps
    .filter((a) => !isSent(a.status))
    .map((a) => ({ a, days: daysUntilDay(a.deadline, now) }))
    .filter((x): x is { a: FamilyApp; days: number } => x.days !== null && x.days >= 0 && x.days <= 21)
    .sort((x, y) => x.days - y.days);
  for (const { a, days } of soon.slice(0, 2)) {
    push({
      label: `Have a card ready for the ${a.name} application fee`,
      why: `Due ${days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}. Ask about a fee waiver if the cost is a strain.`,
      category: 'deadline', schoolName: a.name, dueDate: a.deadline,
    });
  }
  if (accepted.length > 0 && y) {
    if (!hasLike(/deposit/i)) push({
      label: 'Choose a college and pay its deposit',
      why: `${accepted.length === 1 ? `${accepted[0].name} said yes` : `${accepted.length} colleges have said yes`}. One deposit, at one school.`,
      category: 'deposit', schoolName: null, dueDate: `${y}-05-01`,
    });
    for (const a of accepted.slice(0, 3)) push({
      label: `Add the ${a.name} award letter to Costs`,
      why: 'Grants lower the price. Loans don’t. Costs separates the two so offers can be compared fairly.',
      category: 'financial', schoolName: a.name, dueDate: null,
    });
  }
  if (!hasLike(/budget|afford/i)) {
    push({
      label: `Talk with ${first} about what the family can spend`,
      why: 'Easier before offers arrive than after.',
      category: 'planning', schoolName: null, dueDate: null,
    });
  }
  return out.slice(0, 6);
}

/* ─── what's next ─── */
export interface Upcoming { key: string; date: string; days: number; title: string; detail: string; kind: 'deadline' | 'todo' | 'scholarship' | 'key'; open?: number }

export function upcoming(
  apps: FamilyApp[], todos: ParentTodo[], scholarships: MoneyDate[],
  now: Date = new Date(), withinDays = 400,
): Upcoming[] {
  const out: Upcoming[] = [];
  const add = (u: Omit<Upcoming, 'days'>) => {
    const days = daysUntilDay(u.date, now);
    if (days !== null && days >= 0 && days <= withinDays) out.push({ ...u, days });
  };
  for (const a of apps) {
    if (!a.deadline || isSent(a.status)) continue;
    const open = a.tasks.filter((t) => !t.done).length;
    add({ key: `a-${a.id}`, date: a.deadline, title: a.name, kind: 'deadline', open,
      detail: [TYPE_NAME[a.type] || a.type, open ? `${open} step${open === 1 ? '' : 's'} left` : a.tasks.length ? 'checklist done' : ''].filter(Boolean).join(' · ') });
  }
  for (const t of todos) if (!t.done && t.dueDate) add({ key: `t-${t.id}`, date: t.dueDate, title: t.label, kind: 'todo', detail: 'Your list' });
  for (const s of scholarships) {
    if (s.deadline && (s.status === 'potential' || s.status === 'applied')) add({ key: `s-${s.id}`, date: s.deadline, title: s.name, kind: 'scholarship', detail: 'Scholarship due' });
  }
  for (const k of familyKeyDates(apps)) add({ key: `k-${k.date}`, date: k.date, title: k.label, kind: 'key', detail: k.note });
  return out.sort((a, b) => a.days - b.days || a.title.localeCompare(b.title));
}

/* ─── ways to help this week ───
   One or two sentences a parent can use tonight, picked by what is actually
   going on. The rule behind all of them: help with load, not with content. */
export interface HelpTip { title: string; text: string }
export function helpTips(student: FamilyStudent, now: Date = new Date()): HelpTip[] {
  const first = firstNameOf(student.name);
  const apps = student.applications;
  const tips: HelpTip[] = [];
  if (apps.length === 0) {
    return [
      { title: 'Ask three questions, then listen', text: `What would make a place feel right? What do you want to be near? What would you miss most? ${first}’s answers are the start of a college list.` },
      { title: 'Visit one campus, any campus', text: 'A nearby college on an ordinary weekday shows more than ten websites. It doesn’t have to be one they’d apply to.' },
    ];
  }
  const due = apps
    .filter((a) => !isSent(a.status))
    .map((a) => ({ a, days: daysUntilDay(a.deadline, now) }))
    .filter((x): x is { a: FamilyApp; days: number } => x.days !== null && x.days >= 0)
    .sort((x, y) => x.days - y.days);
  const accepted = apps.filter((a) => a.status === 'accepted');
  const hard = apps.filter((a) => a.status === 'rejected' || a.status === 'deferred' || a.status === 'waitlisted');
  const waiting = apps.filter((a) => a.status === 'submitted');

  if (due[0] && due[0].days <= 14) {
    const { a, days } = due[0];
    const open = a.tasks.filter((t) => !t.done).length;
    tips.push({
      title: 'Take something off the plate',
      text: `${a.name} is due ${days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}${open ? ` with ${open} step${open === 1 ? '' : 's'} left` : ''}. Try: “What can I do this week so you have more time for it?” Dinner, a ride or a quiet house all count.`,
    });
  }
  if (accepted.length > 0) {
    tips.push({
      title: `Celebrate ${accepted[0].name} first`,
      text: 'Money and logistics can wait a day. Someone wants them there, and that deserves its own evening.',
    });
  }
  if (hard.length > 0 && tips.length < 2) {
    tips.push({
      title: 'A no is about seats, not worth',
      text: `If ${first} is quiet about ${hard[0].name}, let them bring it up. “That one hurts. I’m still so proud of the work” goes further than a plan B.`,
    });
  }
  if (due.some((x) => x.a.tasks.some((t) => !t.done && /essay|supplement|question/i.test(t.label))) && tips.length < 2) {
    tips.push({
      title: 'Offer to listen, not to edit',
      text: `Ask ${first} to tell you the story in the essay out loud. Hearing it told is more useful than a parent’s red pen, and it stays in their voice.`,
    });
  }
  if (waiting.length > 0 && due.length === 0 && tips.length < 2) {
    tips.push({
      title: 'The waiting part is hard too',
      text: `${waiting.length} application${waiting.length === 1 ? ' is' : 's are'} in. Agree on how ${first} wants to open the answers: alone, together, or after school.`,
    });
  }
  if (tips.length < 2) {
    tips.push({
      title: 'Pick one evening for college talk',
      text: `Twenty minutes, once a week, with the rest of the week off limits. ${first} gets breathing room and nothing gets missed.`,
    });
  }
  return tips.slice(0, 2);
}
