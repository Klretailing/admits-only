/* ══════════════════════════════════════════════════════════════════════
   Session rooms, server side: who may be in a room, plan usage, and the
   network servers browsers use to find each other.

   Who can enter a room
     • the tutor who owns it;
     • the student on that tutor's roster the room was made for (the same
       rule the student Sessions page uses: their linked account, or a
       matching email backed by a real account connection);
     • a signed-in student holding the room's invite link (for students
       who haven't connected accounts yet). The link carries a random key;
     • a student who was already in the room once (so their lesson page
       link keeps working after the session).
   Parents and other tutors can't enter. Nobody needs to be told a room id:
   ids and keys are random and unguessable.
   ══════════════════════════════════════════════════════════════════════ */

import { randomBytes, timingSafeEqual, createHash } from 'crypto';
import { prisma } from './db';
import { cleanPage, type LessonPage } from './lessonPage';
import { effectivePlan, type Plan } from './tutorPlans';

export interface RoomRow {
  id: string; educatorId: string; bookingId: string | null; rosterStudentId: string | null;
  title: string; inviteToken: string; status: string; notesOn: boolean; page: unknown; pageStatus: string;
  pageUpdatedAt: Date | null; transcriptCursor: bigint | number; notesSeconds: number; notesClock: Date | null;
  aiInputTokens: number; aiOutputTokens: number; startedAt: Date | null; endedAt: Date | null; sharedAt: Date | null; createdAt: Date;
}
export type RoomRole = 'tutor' | 'student';

export const newId = () => randomBytes(12).toString('base64url');
export const newToken = () => randomBytes(18).toString('base64url');

const sameSecret = (a: string, b: string) => {
  const da = createHash('sha256').update(a).digest(), db = createHash('sha256').update(b).digest();
  return timingSafeEqual(da, db);
};

export async function getRoom(id: string): Promise<RoomRow | null> {
  if (!/^[\w-]{8,40}$/.test(id)) return null;
  const rows = (await prisma.$queryRaw`SELECT * FROM "rooms" WHERE "id" = ${id}`) as RoomRow[];
  return rows[0] || null;
}

/** The caller's role in a room, or null if they may not be in it. */
export async function roomRole(room: RoomRow, user: { id: string; email?: string | null; role?: string }, key?: string | string[]): Promise<RoomRole | null> {
  if (user.id === room.educatorId) return 'tutor';
  if (user.role !== 'student') return null;
  const k = Array.isArray(key) ? key[0] : key;
  if (k && typeof k === 'string' && k.length <= 64 && sameSecret(k, room.inviteToken)) return 'student';
  // A student who was let in once (by roster or invite link) keeps access, so
  // the lesson page link on their Sessions page works without the key.
  const been = (await prisma.$queryRaw`
    SELECT 1 FROM "room_peers" WHERE "roomId" = ${room.id} AND "userId" = ${user.id} AND "role" = 'student' LIMIT 1`) as unknown[];
  if (been.length) return 'student';
  if (room.rosterStudentId) {
    const ok = (await prisma.$queryRaw`
      SELECT 1 FROM "educator_students" es
      WHERE es."id" = ${room.rosterStudentId} AND es."educatorId" = ${room.educatorId}
        AND (es."linkedUserId" = ${user.id}
          OR (LOWER(es."studentEmail") = LOWER(${user.email || ''}) AND EXISTS (
            SELECT 1 FROM "account_connections" ac WHERE ac."studentId" = ${user.id} AND ac."connectedUserId" = es."educatorId")))
      LIMIT 1`) as unknown[];
    if (ok.length) return 'student';
  }
  return null;
}

export function roomPage(room: RoomRow): LessonPage { return cleanPage(room.page); }

/** Create a room (optionally for a booking, whose meeting link then points at it). */
export async function createRoom(o: { educatorId: string; title: string; bookingId?: string | null; rosterStudentId?: string | null }) {
  if (o.bookingId) {
    const existing = (await prisma.$queryRaw`SELECT "id", "inviteToken" FROM "rooms" WHERE "bookingId" = ${o.bookingId} AND "status" = 'open' LIMIT 1`) as { id: string; inviteToken: string }[];
    if (existing[0]) return { id: existing[0].id, link: `/room/${existing[0].id}`, inviteLink: `/room/${existing[0].id}?k=${existing[0].inviteToken}` };
  }
  const id = newId(), token = newToken();
  await prisma.$executeRaw`
    INSERT INTO "rooms" ("id", "educatorId", "bookingId", "rosterStudentId", "title", "inviteToken")
    VALUES (${id}, ${o.educatorId}, ${o.bookingId || null}, ${o.rosterStudentId || null}, ${(o.title || 'Tutoring session').slice(0, 120)}, ${token})`;
  if (o.bookingId) {
    await prisma.$executeRaw`UPDATE "bookings" SET "meetingLink" = ${`/room/${id}`}, "platform" = 'admitsonly', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ${o.bookingId}`;
  }
  return { id, link: `/room/${id}`, inviteLink: `/room/${id}?k=${token}` };
}

/** STUN servers find a direct path between the two browsers; a TURN relay
 *  (optional, set TURN_URLS / TURN_USERNAME / TURN_CREDENTIAL) carries the
 *  call when a school or office network blocks direct paths. */
export function iceServers(): RTCIceServerLike[] {
  const list: RTCIceServerLike[] = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  const turn = (process.env.TURN_URLS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (turn.length && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
    list.push({ urls: turn, username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL });
  }
  return list;
}
export interface RTCIceServerLike { urls: string[]; username?: string; credential?: string }

/* ─── plans and usage ─── */
export async function tutorPlan(userId: string): Promise<Plan> {
  const rows = (await prisma.$queryRaw`SELECT "plan" FROM "tutor_plans" WHERE "userId" = ${userId}`) as { plan: string }[];
  return effectivePlan(rows[0]?.plan);
}
export async function pageSecondsThisMonth(userId: string): Promise<number> {
  const rows = (await prisma.$queryRaw`
    SELECT COALESCE(SUM("notesSeconds"), 0)::int AS s FROM "rooms"
    WHERE "educatorId" = ${userId} AND "createdAt" >= date_trunc('month', CURRENT_TIMESTAMP)`) as { s: number }[];
  return rows[0]?.s || 0;
}
export async function usage(userId: string) {
  const [plan, used] = await Promise.all([tutorPlan(userId), pageSecondsThisMonth(userId)]);
  const limit = plan.pageHours * 3600;
  return { plan, usedSeconds: used, limitSeconds: limit, leftSeconds: Math.max(0, limit - used) };
}

/** Peers seen in the last 25 seconds count as "in the room". */
export const ACTIVE_WINDOW_SECONDS = 25;
export async function activePeers(roomId: string) {
  return (await prisma.$queryRaw`
    SELECT "peerId", "userId", "role", "name", "notesConsent" FROM "room_peers"
    WHERE "roomId" = ${roomId} AND "leftAt" IS NULL AND "lastSeen" > CURRENT_TIMESTAMP - (${ACTIVE_WINDOW_SECONDS} * INTERVAL '1 second')
    ORDER BY "joinedAt"`) as { peerId: string; userId: string; role: RoomRole; name: string; notesConsent: boolean }[];
}

/** First name + last initial, the way students are shown to each other. */
export function displayName(full: string | null | undefined): string {
  const parts = (full || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Guest';
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
}

export function isPeerId(v: unknown): v is string { return typeof v === 'string' && /^[\w-]{6,40}$/.test(v); }
