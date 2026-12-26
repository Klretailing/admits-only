import { prisma } from './db';
import { colleges } from './colleges';
import { collegeIdForName } from './deadlines';
import { type AppStatus, type CollegeFacts, type FamilyApp, type FamilyStudent } from './family';

/* Reads a student's data for the people they connected to. Server only.

   `cleanApps` is the privacy line: it builds a new object from named fields,
   so anything else in the student's tracker (their notes on a school, their
   reach/target/safety call) never leaves the server. */

const STATUSES: AppStatus[] = ['not_started', 'in_progress', 'submitted', 'accepted', 'rejected', 'waitlisted', 'deferred'];
const DAY = /^\d{4}-\d{2}-\d{2}/;
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function factsFor(name: string): CollegeFacts | null {
  const id = collegeIdForName(name);
  const c = id ? colleges.find((x) => x.id === id) : null;
  return c ? { id: c.id, type: c.type, state: c.state, location: c.location, admitRate: c.acceptanceRate, sat: c.satRange, size: c.size, strengths: c.strengths.slice(0, 4) } : null;
}

/** The tracker is saved as free-form JSON from the browser, so nothing about
    its shape is guaranteed. */
export function cleanApps(raw: unknown): FamilyApp[] {
  let list: unknown = raw;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { return []; } }
  if (!Array.isArray(list)) return [];
  const out: FamilyApp[] = [];
  list.slice(0, 100).forEach((a, i) => {
    if (!a || typeof a !== 'object') return;
    const o = a as Record<string, unknown>;
    const name = str(o.name);
    if (!name) return;
    const status = (STATUSES as string[]).includes(String(o.status)) ? (o.status as AppStatus) : 'not_started';
    const tasks = Array.isArray(o.tasks) ? o.tasks : [];
    out.push({
      id: str(o.id) || `app-${i}`, name, status, type: str(o.type, 40),
      deadline: DAY.test(str(o.deadline)) ? str(o.deadline).slice(0, 10) : '',
      tasks: tasks.filter((t) => !!t && typeof t === 'object').slice(0, 60).map((t: any, j: number) => ({
        id: str(t.id) || `t-${j}`, label: str(t.label, 300) || 'Task', done: !!t.done,
      })),
      college: factsFor(name),
    });
  });
  return out;
}

/** Everyone who has shared their applications with this person. */
export async function loadStudents(userId: string): Promise<FamilyStudent[]> {
  const connections: any[] = await prisma.$queryRaw`
    SELECT ac."id", ac."studentId", ac."role", ac."createdAt", u."name", sa."data"
      FROM "account_connections" ac
      JOIN "users" u ON u."id" = ac."studentId"
      LEFT JOIN "saved_applications" sa ON sa."userId" = ac."studentId"
     WHERE ac."connectedUserId" = ${userId}
     ORDER BY ac."createdAt" ASC, ac."id" ASC`;
  if (connections.length === 0) return [];
  const ids = connections.map((c) => c.studentId);
  // Titles and status only: never the text, never a score.
  const essays: any[] = await prisma.$queryRaw`
    SELECT "id", "userId", "title", "status", "updatedAt" FROM "essays"
     WHERE "userId" = ANY(${ids}) ORDER BY "updatedAt" DESC`;
  return connections.map((c) => {
    const role = c.role === 'tutor' ? 'tutor' as const : 'parent' as const;
    return {
      id: c.studentId, connectionId: c.id, role, connectedAt: new Date(c.createdAt).toISOString(),
      name: (c.name || '').trim() || 'Your student',
      applications: cleanApps(c.data),
      essays: essays.filter((e) => e.userId === c.studentId).slice(0, 60).map((e) => ({
        id: e.id, title: str(e.title) || 'Untitled essay', status: str(e.status, 40) || 'Draft',
        updatedAt: e.updatedAt ? new Date(e.updatedAt).toISOString() : null,
      })),
    };
  });
}

/** A student id the caller sent, but only if that student is connected to them. */
export async function ownStudentId(userId: string, raw: unknown): Promise<string | null> {
  if (typeof raw !== 'string' || !raw) return null;
  const rows: any[] = await prisma.$queryRaw`
    SELECT 1 FROM "account_connections" WHERE "connectedUserId" = ${userId} AND "studentId" = ${raw} LIMIT 1`;
  return rows.length ? raw : null;
}

/* Small input checks shared by the parent routes. */
export const cleanText = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
export function cleanDay(v: unknown): string | null {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null;
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && +m[1] > 2000 && +m[1] < 2100 ? (v as string) : null;
}
export const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list as readonly string[]).includes(String(v)) ? (v as T) : fallback;
