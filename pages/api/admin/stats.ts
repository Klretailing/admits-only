import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '../../../lib/db';
import { requireAdmin, STAFF_IDS } from '../../../lib/admin';

/* The numbers on the admin home and Payments pages. Real people only: demo
   and staff accounts are left out, and nothing here is projected. */

const n = (v: unknown) => Number(v || 0);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!(await requireAdmin(req, res))) return;

  const month = new Date(Date.now() - 30 * 864e5);
  const prev = new Date(Date.now() - 60 * 864e5);
  const year = new Date(); year.setUTCDate(1); year.setUTCMonth(year.getUTCMonth() - 11); year.setUTCHours(0, 0, 0, 0);

  const [people, used, sales, messages, months, sources, recent, visits] = await Promise.all([
    prisma.$queryRaw<any[]>`
      SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE "role" = 'student')::int AS students, COUNT(*) FILTER (WHERE "role" = 'parent')::int AS parents,
        COUNT(*) FILTER (WHERE "role" = 'educator')::int AS tutors,
        COUNT(*) FILTER (WHERE "createdAt" >= ${month})::int AS now, COUNT(*) FILTER (WHERE "createdAt" >= ${prev} AND "createdAt" < ${month})::int AS before
      FROM "users" WHERE "id" NOT IN ${STAFF_IDS}`,
    // Of the students who joined in the last 30 days, how many did something.
    prisma.$queryRaw<any[]>`
      SELECT COUNT(*)::int AS joined,
        COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM "saved_applications" a WHERE a."userId" = u."id" AND jsonb_typeof(a."data") = 'array' AND jsonb_array_length(a."data") > 0)
          OR EXISTS (SELECT 1 FROM "essays" e WHERE e."userId" = u."id"))::int AS started,
        COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM "essay_purchases" p WHERE p."userId" = u."id" AND p."status" = 'active'))::int AS bought
      FROM "users" u WHERE u."role" = 'student' AND u."createdAt" >= ${month} AND u."id" NOT IN ${STAFF_IDS}`,
    prisma.$queryRaw<any[]>`
      SELECT COUNT(*)::int AS count, COALESCE(SUM("amountCents"), 0)::bigint AS cents,
        COUNT(*) FILTER (WHERE "createdAt" >= ${month})::int AS "monthCount", COALESCE(SUM("amountCents") FILTER (WHERE "createdAt" >= ${month}), 0)::bigint AS "monthCents"
      FROM "essay_purchases" WHERE "status" = 'active' AND "userId" NOT IN ${STAFF_IDS}`,
    prisma.$queryRaw<any[]>`SELECT COUNT(*) FILTER (WHERE NOT "read")::int AS unread, COUNT(*) FILTER (WHERE "createdAt" >= ${month})::int AS month FROM "contact_submissions"`,
    prisma.$queryRaw<any[]>`
      SELECT TO_CHAR("createdAt", 'YYYY-MM') AS month, COUNT(*)::int AS count FROM "users"
      WHERE "createdAt" >= ${year} AND "id" NOT IN ${STAFF_IDS} GROUP BY 1`,
    prisma.$queryRaw<any[]>`
      SELECT COALESCE(NULLIF("source", ''), 'Not recorded') AS source, COUNT(*)::int AS count,
        COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM "essay_purchases" p WHERE p."userId" = u."id" AND p."status" = 'active'))::int AS bought
      FROM "users" u WHERE "createdAt" >= ${year} AND "id" NOT IN ${STAFF_IDS} GROUP BY 1 ORDER BY 2 DESC LIMIT 12`,
    prisma.$queryRaw<any[]>`
      SELECT "id", "name", "role", COALESCE("source", '') AS source, "createdAt" FROM "users"
      WHERE "id" NOT IN ${STAFF_IDS} ORDER BY "createdAt" DESC LIMIT 8`,
    prisma.$queryRaw<any[]>`
      WITH v AS (
        SELECT "sessionId", BOOL_OR("path" LIKE '/auth/register%') AS signup FROM "analytics_events"
        WHERE "type" = 'pageview' AND "createdAt" >= ${month} AND "sessionId" IS NOT NULL
          AND "sessionId" NOT IN (SELECT "sessionId" FROM "analytics_events" WHERE "userId" IN ${STAFF_IDS} AND "sessionId" IS NOT NULL AND "createdAt" >= ${month})
        GROUP BY 1)
      SELECT COUNT(*)::int AS visits, COUNT(*) FILTER (WHERE signup)::int AS signup FROM v`,
  ]);

  const byMonth = new Map(months.map((m) => [m.month, n(m.count)]));
  const p = people[0], u = used[0], s = sales[0];
  return res.json({
    people: { total: n(p.total), students: n(p.students), parents: n(p.parents), tutors: n(p.tutors), last30: n(p.now), before30: n(p.before) },
    funnel: [
      { label: 'Visits to the site', count: n(visits[0]?.visits) },
      { label: 'Opened the sign-up page', count: n(visits[0]?.signup) },
      { label: 'Students who signed up', count: n(u.joined) },
      { label: 'Added a college or an essay', count: n(u.started) },
      { label: 'Bought essay access', count: n(u.bought) },
    ],
    sales: { count: n(s.count), cents: n(s.cents), monthCount: n(s.monthCount), monthCents: n(s.monthCents) },
    messages: { unread: n(messages[0]?.unread), month: n(messages[0]?.month) },
    signupsByMonth: Array.from({ length: 12 }, (_, i) => {
      const d = new Date(year); d.setUTCMonth(d.getUTCMonth() + i);
      const key = d.toISOString().slice(0, 7);
      return { month: key, count: byMonth.get(key) || 0 };
    }),
    sources: sources.map((r) => ({ source: r.source, count: n(r.count), bought: n(r.bought) })),
    recent: recent.map((r) => ({ id: r.id, name: r.name, role: r.role, source: r.source, createdAt: r.createdAt })),
  });
}
