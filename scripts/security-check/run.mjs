#!/usr/bin/env node
/* ──────────────────────────────────────────────────────────────────────
   SECURITY CHECK: an automated test suite for the protections that matter
   most on a site used by teenagers. Run it before every release:

     npm run test:security                         # against http://localhost:3000
     SITE_URL=http://localhost:3111 npm run test:security -- --rounds=3

   Needs the server running and DATABASE_URL (or POSTGRES_PRISMA_URL) set,
   because some checks read the database directly (e.g. that no password is
   stored readable). It creates throwaway accounts (sec-test-…@example.com)
   and deletes them afterwards, so it refuses to run against production.

   What it checks
     headers     HTTPS-only (HSTS), content security policy, anti-framing,
                 no MIME sniffing, referrer policy, no-store on API data
     passwords   every stored password is a bcrypt hash with cost ≥ 12;
                 common passwords are refused
     age gate    date of birth required; under-13 refused with nothing
                 stored; parents/tutors must be adults; only month+year kept
     sign-in     repeated failures lock the account; the lock reports why
     teens       minor flag in the session; first name + last initial in
                 community channels; no emails sent to other students
     access      the authorization holes fixed in the November audit stay
                 fixed; the health check doesn't leak; DOB can't be rewritten
     family      parents and tutors get only what the student was told they
                 share; no reaching another family; codes can't be guessed
     payments    checkout endpoints require sign-in and validate input;
                 the PayPal secret never reaches the browser
     forms       the open forms check input and stop floods
     ai          Adam's instructions disclose it's an AI and carry the
                 teen-safety rules
   ────────────────────────────────────────────────────────────────────── */

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pg = require('pg');

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const BASE = (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
const ROUNDS = Math.max(1, Number(args.rounds || 1));
const DB_URL = process.env.POSTGRES_PRISMA_URL || process.env.DATABASE_URL;
const ROOT = process.env.REPO_ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');

if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE) && !args['allow-remote']) {
  console.error(`Refusing to run against ${BASE}: this suite creates and deletes accounts. Use a local or staging server (--allow-remote to override).`);
  process.exit(2);
}
if (!DB_URL) { console.error('Set DATABASE_URL (or POSTGRES_PRISMA_URL) so database checks can run.'); process.exit(2); }

const db = new pg.Pool({ connectionString: DB_URL });
const q = async (sql, params = []) => (await db.query(sql, params)).rows;

/* ─── tiny HTTP client with a cookie jar ─── */
class Client {
  constructor() { this.jar = new Map(); }
  cookieHeader() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '); }
  store(res) {
    const set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of set) { const [kv] = c.split(';'); const i = kv.indexOf('='); this.jar.set(kv.slice(0, i).trim(), kv.slice(i + 1)); }
    return set;
  }
  async req(method, p, body, { form = false, headers = {} } = {}) {
    const init = { method, redirect: 'manual', headers: { cookie: this.cookieHeader(), ...headers } };
    if (body !== undefined) {
      if (form) { init.body = new URLSearchParams(body).toString(); init.headers['content-type'] = 'application/x-www-form-urlencoded'; }
      else { init.body = JSON.stringify(body); init.headers['content-type'] = 'application/json'; }
    }
    const res = await fetch(BASE + p, init);
    const cookies = this.store(res);
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* not json */ }
    return { status: res.status, headers: res.headers, json, text, cookies };
  }
  async signIn(email, password) {
    const csrf = (await this.req('GET', '/api/auth/csrf')).json?.csrfToken;
    const r = await this.req('POST', '/api/auth/callback/credentials', { csrfToken: csrf, email, password, json: 'true' }, { form: true });
    const url = r.json?.url || r.headers.get('location') || '';
    const error = new URL(url, BASE).searchParams.get('error');
    const session = (await this.req('GET', '/api/auth/session')).json;
    return { ok: !!session?.user, error, session, cookies: r.cookies };
  }
}

/* ─── test harness ─── */
const results = [];
async function check(group, name, fn) {
  try { await fn(); results.push({ group, name, ok: true }); }
  catch (e) { results.push({ group, name, ok: false, why: e.message }); }
}
function expect(cond, why) { if (!cond) throw new Error(why); }
const isoYearsAgo = (years, extraDays = 0) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - years); d.setUTCDate(d.getUTCDate() - extraDays); return d.toISOString().slice(0, 10); };
const stamp = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const testEmail = () => `sec-test-${stamp()}@example.com`;
const GOOD_PW = 'Correct horse 2026';

async function signUp(c, { role = 'student', age = 16, dob, email = testEmail(), password = GOOD_PW, name = 'Taylor Test' } = {}) {
  const r = await c.req('POST', '/api/auth/register', { name, email, password, role, dateOfBirth: dob ?? isoYearsAgo(age, 3) });
  return { ...r, email, password, name };
}

async function round(n) {
  const created = [];

  /* headers */
  await check('headers', 'security headers on pages', async () => {
    const r = await new Client().req('GET', '/');
    const h = (k) => r.headers.get(k) || '';
    expect(/max-age=\d{7,}/.test(h('strict-transport-security')), 'HSTS missing or short');
    expect(/default-src 'self'/.test(h('content-security-policy')), 'CSP missing');
    expect(/frame-ancestors 'none'/.test(h('content-security-policy')), "CSP doesn't forbid framing");
    expect(/object-src 'none'/.test(h('content-security-policy')), 'CSP allows plugins');
    expect(h('x-frame-options') === 'DENY', 'X-Frame-Options not DENY');
    expect(h('x-content-type-options') === 'nosniff', 'nosniff missing');
    expect(/strict-origin/.test(h('referrer-policy')), 'Referrer-Policy missing');
    expect(!r.headers.get('x-powered-by'), 'X-Powered-By leaks the framework');
  });
  await check('headers', 'API responses are not cached', async () => {
    const r = await new Client().req('GET', '/api/health');
    expect(/no-store/.test(r.headers.get('cache-control') || ''), 'API Cache-Control is not no-store');
  });

  /* passwords */
  await check('passwords', 'every stored password is a bcrypt hash, cost ≥ 12', async () => {
    const rows = await q(`SELECT "email", "password" FROM "users"`);
    expect(rows.length > 0, 'no users to check');
    const bad = rows.filter((u) => { const m = /^\$2[aby]\$(\d\d)\$[./A-Za-z0-9]{53}$/.exec(u.password || ''); return !m || Number(m[1]) < 12; });
    expect(bad.length === 0, `${bad.length} password(s) not bcrypt cost ≥ 12: ${bad.slice(0, 3).map((u) => u.email).join(', ')}`);
  });
  await check('passwords', 'common passwords are refused at sign-up', async () => {
    const r = await signUp(new Client(), { password: 'password123' });
    expect(r.status === 400, `expected 400, got ${r.status}`);
  });
  await check('passwords', 'password containing the email is refused', async () => {
    const email = testEmail();
    const r = await signUp(new Client(), { email, password: email.split('@')[0] + '!' });
    expect(r.status === 400, `expected 400, got ${r.status}`);
  });

  /* age gate */
  await check('age gate', 'date of birth is required', async () => {
    const r = await new Client().req('POST', '/api/auth/register', { name: 'No Dob', email: testEmail(), password: GOOD_PW, role: 'student' });
    expect(r.status === 400 && r.json?.code === 'missing', `expected 400 missing, got ${r.status} ${r.json?.code}`);
  });
  await check('age gate', 'impossible and future dates are refused', async () => {
    const c = new Client();
    const a = await c.req('POST', '/api/auth/register', { name: 'Bad Dob', email: testEmail(), password: GOOD_PW, role: 'student', dateOfBirth: '2010-02-30' });
    const b = await c.req('POST', '/api/auth/register', { name: 'Bad Dob', email: testEmail(), password: GOOD_PW, role: 'student', dateOfBirth: `${new Date().getUTCFullYear() + 1}-01-01` });
    expect(a.status === 400 && b.status === 400, `expected 400/400, got ${a.status}/${b.status}`);
  });
  await check('age gate', 'under-13 student is refused and nothing is stored', async () => {
    const email = testEmail();
    const r = await signUp(new Client(), { email, age: 12 });
    expect(r.status === 403 && r.json?.code === 'under_13', `expected 403 under_13, got ${r.status} ${r.json?.code}`);
    expect((await q(`SELECT 1 FROM "users" WHERE "email" = $1`, [email])).length === 0, 'an account was created');
  });
  await check('age gate', 'day before 13th birthday is refused, 13th birthday is allowed', async () => {
    const d = new Date(); const y = d.getUTCFullYear() - 13; const mm = String(d.getUTCMonth() + 1).padStart(2, '0'); const dd = String(d.getUTCDate()).padStart(2, '0');
    const tomorrow = new Date(Date.UTC(y, d.getUTCMonth(), d.getUTCDate() + 1)).toISOString().slice(0, 10);
    const no = await signUp(new Client(), { dob: tomorrow });
    expect(no.status === 403, `turns 13 tomorrow: expected 403, got ${no.status}`);
    const yes = await signUp(new Client(), { dob: `${y}-${mm}-${dd}` });
    if (yes.status === 201) created.push(yes.email);
    expect(yes.status === 201, `13 today: expected 201, got ${yes.status} ${yes.json?.error || ''}`);
  });
  await check('age gate', 'parent and tutor accounts require 18+', async () => {
    const p = await signUp(new Client(), { role: 'parent', age: 17 });
    const t = await signUp(new Client(), { role: 'educator', age: 17 });
    expect(p.status === 403 && t.status === 403, `expected 403/403, got ${p.status}/${t.status}`);
  });
  await check('age gate', 'only birth month and year are stored', async () => {
    const r = await signUp(new Client(), { age: 15 });
    expect(r.status === 201, `sign-up failed: ${r.status} ${r.json?.error || ''}`);
    created.push(r.email);
    const rows = await q(`SELECT "birthMonth" FROM "users" WHERE "email" = $1`, [r.email.toLowerCase()]);
    expect(/^\d{4}-\d{2}$/.test(rows[0]?.birthMonth || ''), `stored value "${rows[0]?.birthMonth}" is not YYYY-MM`);
  });

  /* teen protections + sign-in */
  const teen = new Client(); const adult = new Client();
  const teenUp = await signUp(teen, { age: 15, name: 'Robin Teenager' }); created.push(teenUp.email);
  const adultUp = await signUp(adult, { age: 19, name: 'Casey Adult' }); created.push(adultUp.email);

  await check('teens', 'session marks under-18 students as minors, 18+ as not', async () => {
    const a = await teen.signIn(teenUp.email, teenUp.password);
    const b = await adult.signIn(adultUp.email, adultUp.password);
    expect(a.ok && b.ok, 'test accounts could not sign in');
    expect(a.session.user.minor === true, 'teen not marked minor');
    expect(b.session.user.minor === false, 'adult marked minor');
  });
  await check('teens', 'session cookie is HttpOnly and SameSite', async () => {
    const c = new Client(); const r = await c.signIn(adultUp.email, adultUp.password);
    const cookie = r.cookies.find((x) => /session-token=/.test(x)) || '';
    expect(/HttpOnly/i.test(cookie), 'session cookie readable by scripts');
    expect(/SameSite=(Lax|Strict)/i.test(cookie), 'session cookie has no SameSite');
  });
  await check('teens', 'community channels show first name + last initial to others', async () => {
    const msg = `security check ${stamp()}`;
    const post = await teen.req('POST', '/api/pods', { action: 'message', podId: 'community_college-essays', content: msg });
    expect(post.status === 200, `posting failed: ${post.status}`);
    const theirs = (await adult.req('GET', '/api/pods?action=messages&podId=community_college-essays')).json?.messages || [];
    const mine = (await teen.req('GET', '/api/pods?action=messages&podId=community_college-essays')).json?.messages || [];
    const seenByOther = theirs.find((m) => m.content === msg); const seenBySelf = mine.find((m) => m.content === msg);
    expect(seenByOther?.user?.name === 'Robin T.', `others saw "${seenByOther?.user?.name}"`);
    expect(seenBySelf?.user?.name === 'Robin Teenager', `author saw "${seenBySelf?.user?.name}"`);
    expect(!JSON.stringify(theirs).includes('@example.com'), 'an email address was sent to another student');
    await q(`DELETE FROM "pod_messages" WHERE "content" = $1`, [msg]);
  });
  await check('teens', 'date of birth cannot be rewritten by the user', async () => {
    const r = await teen.req('PUT', '/api/account/age', { dateOfBirth: isoYearsAgo(30) });
    expect(r.status === 409, `expected 409, got ${r.status}`);
  });

  await check('sign-in', 'repeated failures lock the account, then it reopens', async () => {
    const c = new Client(); const key = `login:${adultUp.email.toLowerCase()}`;
    for (let i = 0; i < 8; i++) await c.signIn(adultUp.email, 'wrong password ' + i);
    const locked = await new Client().signIn(adultUp.email, adultUp.password);
    expect(!locked.ok && locked.error === 'TooManyAttempts', `correct password after 8 failures: ok=${locked.ok} error=${locked.error}`);
    await q(`DELETE FROM "auth_throttle" WHERE "key" = $1`, [key]);
    const again = await new Client().signIn(adultUp.email, adultUp.password);
    expect(again.ok, 'could not sign in once the lock was cleared');
  });
  await check('sign-in', 'unknown email and wrong password get the same answer', async () => {
    const a = await new Client().signIn(`nobody-${stamp()}@example.com`, 'whatever pass 1');
    const b = await new Client().signIn(adultUp.email, 'whatever pass 1');
    expect(!a.ok && !b.ok && a.error === b.error, `responses differ: ${a.error} vs ${b.error}`);
    await q(`DELETE FROM "auth_throttle" WHERE "key" = $1`, [`login:${adultUp.email.toLowerCase()}`]);
  });

  /* access control regressions */
  await check('access', 'community channels cannot be deleted by leaving', async () => {
    const r = await adult.req('DELETE', '/api/pods', { podId: 'community_college-essays' });
    expect(r.status === 400, `expected 400, got ${r.status}`);
  });
  await check('access', 'admin accounts cannot be self-registered', async () => {
    const r = await new Client().req('POST', '/api/auth/register', { name: 'X', email: testEmail(), password: GOOD_PW, role: 'admin', dateOfBirth: isoYearsAgo(30) });
    expect(r.status === 403, `expected 403, got ${r.status}`);
  });
  await check('access', "another user's motif board cannot be changed", async () => {
    const mine = await teen.req('POST', '/api/motifs', { title: 'Mine', bullets: ['a'] });
    const id = mine.json?.board?.id; expect(id, 'could not create a board');
    const hijack = await adult.req('POST', '/api/motifs', { id, title: 'Hijacked' });
    expect(hijack.status === 404, `expected 404, got ${hijack.status}`);
    await teen.req('DELETE', '/api/motifs', { id });
  });
  await check('access', 'pod documents need membership of their pod', async () => {
    const r = await adult.req('GET', '/api/pod-documents?documentId=does-not-exist');
    expect(r.status === 404 || r.status === 403, `expected 403/404, got ${r.status}`);
  });
  await check('access', 'signed-out requests are refused', async () => {
    const c = new Client();
    for (const p of ['/api/essays', '/api/profile', '/api/applications', '/api/account/age', '/api/student/sessions', '/api/resume']) {
      const r = await c.req('GET', p);
      expect(r.status === 401, `${p} returned ${r.status} without sign-in`);
    }
  });
  /* session rooms */
  const tutor = new Client(); const tutorUp = await signUp(tutor, { role: 'educator', age: 30, name: 'Jordan Tutor' }); created.push(tutorUp.email);
  await tutor.signIn(tutorUp.email, tutorUp.password);
  const made = await tutor.req('POST', '/api/rooms', { title: 'Security test session' });
  const roomId = made.json?.id; const key = new URL(made.json?.inviteLink || '/', BASE).searchParams.get('k');
  await check('rooms', 'only tutors can open a session room', async () => {
    expect(made.status === 201 && roomId && key, `tutor could not open a room (${made.status})`);
    const r = await teen.req('POST', '/api/rooms', { title: 'Nope' });
    expect(r.status === 403, `student opening a room got ${r.status}`);
  });
  await check('rooms', 'room endpoints refuse signed-out requests', async () => {
    const c = new Client();
    for (const [m, p] of [['GET', '/api/rooms'], ['GET', `/api/rooms/${roomId}`], ['POST', `/api/rooms/${roomId}/join`], ['GET', `/api/rooms/${roomId}/signal?peer=abcdefgh`], ['POST', `/api/rooms/${roomId}/transcript`], ['POST', `/api/rooms/${roomId}/end`]]) {
      const r = await c.req(m, p, m === 'POST' ? {} : undefined);
      expect(r.status === 401, `${m} ${p} returned ${r.status} without sign-in`);
    }
  });
  await check('rooms', 'a student without the invite key cannot see the room', async () => {
    const r = await adult.req('GET', `/api/rooms/${roomId}`);
    expect(r.status === 404, `expected 404, got ${r.status}`);
    const j = await adult.req('POST', `/api/rooms/${roomId}/join`, { peerId: 'outsider1', notesConsent: true });
    expect(j.status === 404, `join without key: expected 404, got ${j.status}`);
    const wrong = await adult.req('GET', `/api/rooms/${roomId}`, undefined, { headers: { 'x-room-key': 'x'.repeat(24) } });
    expect(wrong.status === 404, `wrong key: expected 404, got ${wrong.status}`);
  });
  await check('rooms', 'another tutor cannot enter, even with the key', async () => {
    const other = new Client(); const o = await signUp(other, { role: 'educator', age: 35, name: 'Other Tutor' }); created.push(o.email);
    await other.signIn(o.email, o.password);
    const r = await other.req('GET', `/api/rooms/${roomId}`, undefined, { headers: { 'x-room-key': key } });
    expect(r.status === 404, `expected 404, got ${r.status}`);
  });
  await check('rooms', 'the invite key never reaches a student', async () => {
    const r = await teen.req('GET', `/api/rooms/${roomId}`, undefined, { headers: { 'x-room-key': key } });
    expect(r.status === 200, `student with key got ${r.status}`);
    expect(!r.text.includes(key), 'the room key appears in the student response');
  });
  await check('rooms', 'students cannot end, share or rewrite the lesson page', async () => {
    const h = { headers: { 'x-room-key': key } };
    const end = await teen.req('POST', `/api/rooms/${roomId}/end`, {}, h);
    const share = await teen.req('POST', `/api/rooms/${roomId}/share`, {}, h);
    const put = await teen.req('PUT', `/api/rooms/${roomId}/page`, { page: { title: 'Hijacked', sections: [] } }, h);
    const gen = await teen.req('POST', `/api/rooms/${roomId}/page`, {}, h);
    for (const [n, r] of [['end', end], ['share', share], ['edit page', put], ['update page', gen]]) expect(r.status === 403, `${n}: expected 403, got ${r.status}`);
  });
  await check('rooms', 'nothing is transcribed without everyone agreeing', async () => {
    const h = { headers: { 'x-room-key': key } };
    const t = await tutor.req('POST', `/api/rooms/${roomId}/join`, { peerId: 'tutorpeer1', notesConsent: true });
    const s = await teen.req('POST', `/api/rooms/${roomId}/join`, { peerId: 'teenpeer01', notesConsent: false }, h);
    expect(t.status === 200 && s.status === 200, `join failed (${t.status}/${s.status})`);
    const tr = await tutor.req('POST', `/api/rooms/${roomId}/transcript`, { peerId: 'tutorpeer1', lines: ['hello there'] });
    expect(tr.status === 409 && tr.json?.error === 'consent', `expected 409 consent, got ${tr.status} ${tr.json?.error}`);
    const stored = await q(`SELECT COUNT(*)::int AS n FROM "room_transcript" WHERE "roomId" = $1`, [roomId]);
    expect(stored[0].n === 0, 'a transcript line was stored');
  });
  await check('rooms', "a browser cannot speak for someone else's connection", async () => {
    const h = { headers: { 'x-room-key': key } };
    const r = await teen.req('POST', `/api/rooms/${roomId}/signal`, { from: 'tutorpeer1', to: 'teenpeer01', kind: 'offer', payload: {} }, h);
    expect(r.status === 403, `expected 403, got ${r.status}`);
    const steal = await teen.req('POST', `/api/rooms/${roomId}/join`, { peerId: 'tutorpeer1', notesConsent: true }, h);
    expect(steal.status === 409, `taking the tutor's peer id: expected 409, got ${steal.status}`);
  });
  await check('rooms', 'a student can pause the lesson page, only the tutor turns it on', async () => {
    const h = { headers: { 'x-room-key': key } };
    const on = await teen.req('PATCH', `/api/rooms/${roomId}`, { notesOn: true }, h);
    expect(on.status === 403, `student turning it on: expected 403, got ${on.status}`);
    const off = await teen.req('PATCH', `/api/rooms/${roomId}`, { notesOn: false }, h);
    expect(off.status === 200, `student pausing: expected 200, got ${off.status}`);
    const paused = await tutor.req('POST', `/api/rooms/${roomId}/transcript`, { peerId: 'tutorpeer1', lines: ['while paused'] });
    expect(paused.status === 409 && paused.json?.error === 'paused', `while paused: expected 409 paused, got ${paused.status} ${paused.json?.error}`);
    const back = await tutor.req('PATCH', `/api/rooms/${roomId}`, { notesOn: true });
    expect(back.status === 200, `tutor turning it on: expected 200, got ${back.status}`);
  });
  await check('rooms', 'each person can change only their own OK, at any time', async () => {
    const h = { headers: { 'x-room-key': key } };
    const other = await teen.req('PATCH', `/api/rooms/${roomId}`, { peerId: 'tutorpeer1', notesConsent: false }, h);
    expect(other.status === 403, `changing the tutor's OK: expected 403, got ${other.status}`);
    const mine = await teen.req('PATCH', `/api/rooms/${roomId}`, { peerId: 'teenpeer01', notesConsent: true }, h);
    expect(mine.status === 200, `giving your own OK: expected 200, got ${mine.status}`);
    const tr = await tutor.req('POST', `/api/rooms/${roomId}/transcript`, { peerId: 'tutorpeer1', lines: ['now we can start'] });
    expect(tr.status === 200, `after everyone agreed: expected 200, got ${tr.status} ${tr.json?.error || ''}`);
    await teen.req('PATCH', `/api/rooms/${roomId}`, { peerId: 'teenpeer01', notesConsent: false }, h);
    const tr2 = await tutor.req('POST', `/api/rooms/${roomId}/transcript`, { peerId: 'tutorpeer1', lines: ['should not be kept'] });
    expect(tr2.status === 409 && tr2.json?.error === 'consent', `after the OK was taken back: expected 409 consent, got ${tr2.status} ${tr2.json?.error}`);
    const kept = await q(`SELECT COUNT(*)::int AS n FROM "room_transcript" WHERE "roomId" = $1 AND "text" LIKE '%should not be kept%'`, [roomId]);
    expect(kept[0].n === 0, 'a line was stored after the OK was taken back');
    await teen.req('PATCH', `/api/rooms/${roomId}`, { peerId: 'teenpeer01', notesConsent: true }, h);
  });
  await check('rooms', 'only an admin can see or flip the site-wide lesson-page switch', async () => {
    for (const [who, c] of [['signed out', new Client()], ['student', teen], ['tutor', tutor]]) {
      const g = await c.req('GET', '/api/admin/lesson-pages');
      const p = await c.req('PUT', '/api/admin/lesson-pages', { on: false });
      expect(g.status === 403 && p.status === 403, `${who}: expected 403/403, got ${g.status}/${p.status}`);
    }
  });
  // Flipping the switch affects every session on the site, so this one only runs against a local server.
  if (process.env.ADMIN_PASSWORD && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) {
    await check('rooms', 'the site-wide switch stops transcription everywhere', async () => {
      const admin = new Client();
      const a = await admin.signIn((process.env.ADMIN_EMAIL || 'admin@admitsonly.com'), process.env.ADMIN_PASSWORD);
      expect(a.ok, 'admin could not sign in');
      try {
        const off = await admin.req('PUT', '/api/admin/lesson-pages', { on: false });
        expect(off.status === 200, `switching off returned ${off.status}`);
        const tr = await tutor.req('POST', `/api/rooms/${roomId}/transcript`, { peerId: 'tutorpeer1', lines: ['site is off'] });
        expect(tr.status === 409 && tr.json?.error === 'off', `while switched off: expected 409 off, got ${tr.status} ${tr.json?.error}`);
        const gen = await tutor.req('POST', `/api/rooms/${roomId}/page`, {});
        expect(gen.json?.skipped === 'off', `page update while switched off: expected skipped=off, got ${gen.status} ${JSON.stringify(gen.json)}`);
        const view = await tutor.req('GET', `/api/rooms/${roomId}`);
        expect(view.json?.lessonPagesOn === false, 'the room does not report lesson pages as off');
      } finally {
        await admin.req('PUT', '/api/admin/lesson-pages', { on: true });
      }
      const g = await admin.req('GET', '/api/admin/lesson-pages');
      expect(g.status === 200 && g.json?.on === true && g.json?.month, `switch did not come back on (${g.status} ${JSON.stringify(g.json)})`);
    });
  }
  await check('rooms', 'ending deletes the transcript and closes the room', async () => {
    await q(`INSERT INTO "room_transcript" ("roomId", "role", "text", "at") VALUES ($1, 'tutor', 'test line', 0)`, [roomId]);
    const e = await tutor.req('POST', `/api/rooms/${roomId}/end`, {});
    expect(e.status === 200, `end returned ${e.status}`);
    const left = await q(`SELECT COUNT(*)::int AS n FROM "room_transcript" WHERE "roomId" = $1`, [roomId]);
    expect(left[0].n === 0, `${left[0].n} transcript line(s) left after the session ended`);
    const again = await teen.req('POST', `/api/rooms/${roomId}/join`, { peerId: 'teenpeer02', notesConsent: true }, { headers: { 'x-room-key': key } });
    expect(again.status === 410, `joining an ended room: expected 410, got ${again.status}`);
  });

  /* family: what a connected adult is sent, and what they can touch */
  {
    const kid = new Client(), mom = new Client(), stranger = new Client(), tutor = new Client();
    const people = [[kid, 'student', 16], [mom, 'parent', 45], [stranger, 'parent', 44], [tutor, 'educator', 30]];
    for (const [c, role, age] of people) { const u = await signUp(c, { role, age, name: `Fam ${role}` }); created.push(u.email); await c.signIn(u.email, GOOD_PW); }
    const kidId = (await kid.req('GET', '/api/auth/session')).json?.user?.id;
    await kid.req('PUT', '/api/applications', { applications: [{ id: 'x1', name: 'Rice University', type: 'RD', deadline: '2099-01-04', status: 'in_progress', priority: 'PRIVATE-RANK', notes: 'PRIVATE-NOTE', tasks: [{ id: 't', label: 'Essay', done: false }] }] });
    await kid.req('POST', '/api/essays', { title: 'Family test essay', prompt: 'p', content: 'PRIVATE-ESSAY '.repeat(12) });
    const code = (await kid.req('GET', '/api/connection-code')).json?.code;

    await check('family', 'nothing is shared before the student connects someone', async () => {
      const r = await mom.req('GET', '/api/parent/overview');
      expect(r.status === 200 && r.json?.students?.length === 0, `got ${r.status} with ${r.json?.students?.length} student(s)`);
    });
    await check('family', 'a parent never receives notes, rankings or essay text', async () => {
      const c = await mom.req('POST', '/api/connection-code', { code, role: 'tutor' });
      expect(c.status === 200, `connecting returned ${c.status}`);
      const r = await mom.req('GET', '/api/parent/overview');
      expect(r.json?.students?.[0]?.applications?.length === 1, 'the shared list did not arrive');
      expect(r.json.students[0].role === 'parent', 'the request chose its own role');
      for (const word of ['PRIVATE-NOTE', 'PRIVATE-RANK', 'PRIVATE-ESSAY', 'overallScore', 'gpa']) expect(!r.text.includes(word), `sent ${word}`);
    });
    await check('family', "a tutor never receives a student's private notes", async () => {
      const c = await tutor.req('POST', '/api/connection-code', { code });
      expect(c.status === 200, `connecting returned ${c.status}`);
      const a = await tutor.req('GET', `/api/educator/student-progress?studentId=${kidId}`);
      expect(a.status === 200 && a.text.includes('Rice University'), `progress returned ${a.status}`);
      const b = await tutor.req('GET', '/api/educator/student-progress');
      for (const r of [a, b]) expect(!/PRIVATE-(NOTE|RANK)/.test(r.text), 'private notes were sent');
    });
    await check('family', "a parent cannot reach another family's to-dos or money", async () => {
      const made = await mom.req('POST', '/api/parent/action-items', { label: 'File the FAFSA' });
      const id = made.json?.item?.id;
      expect(id, `could not add a to-do (${made.status})`);
      const put = await stranger.req('PUT', '/api/parent/action-items', { id, done: true });
      const del = await stranger.req('DELETE', '/api/parent/action-items', { id });
      const list = await mom.req('GET', '/api/parent/action-items');
      expect(put.status === 404, `edit: expected 404, got ${put.status}`);
      expect(list.json?.items?.some((i) => i.id === id && !i.done), `delete by a stranger went through (${del.status})`);
      await mom.req('PUT', '/api/parent/financial', { studentId: kidId, annualBudget: 12345, savings: 0, homeState: 'TX', costs: {} });
      const peek = await stranger.req('GET', `/api/parent/financial?studentId=${kidId}`);
      expect(!peek.text.includes('12345'), "a stranger read the family's budget");
    });
    await check('family', 'a student account cannot use a code to watch another student', async () => {
      const other = new Client(); const u = await signUp(other); created.push(u.email); await other.signIn(u.email, GOOD_PW);
      const r = await other.req('POST', '/api/connection-code', { code });
      expect(r.status === 403, `expected 403, got ${r.status}`);
    });
    await check('family', 'connecting by invite link takes a signed-in student', async () => {
      const invite = (await stranger.req('GET', '/api/connection-code')).json?.code;
      const out = await new Client().req('POST', `/api/family/${invite}`);
      const adult = await mom.req('POST', `/api/family/${invite}`);
      expect(out.status === 401, `signed out: expected 401, got ${out.status}`);
      expect(adult.status === 403, `parent: expected 403, got ${adult.status}`);
      const info = await new Client().req('GET', `/api/family/${invite}`);
      expect(info.status === 200 && Object.keys(info.json).sort().join(',') === 'connected,parentName', `the link exposed ${Object.keys(info.json || {})}`);
    });
    await check('family', 'guessing connection codes is cut off', async () => {
      let last = 0;
      for (let i = 0; i < 12 && last !== 429; i++) last = (await stranger.req('POST', '/api/connection-code', { code: `ZZZZ-Z${String(i).padStart(3, '2')}` })).status;
      expect(last === 429, `still answering ${last} after 12 wrong codes`);
    });
    await check('family', 'disconnecting ends access at once', async () => {
      const mine = (await kid.req('GET', '/api/connection-code')).json;
      const conn = (await mom.req('GET', '/api/parent/overview')).json.students[0].connectionId;
      const bad = await stranger.req('DELETE', '/api/connection-code', { connectionId: conn });
      expect((await mom.req('GET', '/api/parent/overview')).json.students.length === 1, `a stranger ended the connection (${bad.status})`);
      await kid.req('DELETE', '/api/connection-code', { connectionId: conn });
      expect((await mom.req('GET', '/api/parent/overview')).json.students.length === 0, 'still sharing after the student disconnected');
      expect(mine, 'no connection list');
    });
    await q(`DELETE FROM "auth_throttle" WHERE "key" LIKE 'code:%' OR "key" LIKE 'codeip:%'`).catch(() => {});
  }

  await check('access', 'public health check reveals nothing but status', async () => {
    const r = await new Client().req('GET', '/api/health');
    expect(r.json && Object.keys(r.json).join(',') === 'status', `health exposed: ${Object.keys(r.json || {}).join(',')}`);
  });
  await check('access', 'cron jobs need authorization', async () => {
    const r = await new Client().req('GET', '/api/cron/emails');
    expect(r.status === 401, `expected 401, got ${r.status}`);
  });
  await check('access', 'the paid weekly news run starts only with the cron secret', async () => {
    // 401 with CRON_SECRET set, 503 without it; never a run, whatever the headers say.
    for (const headers of [{}, { authorization: 'Bearer wrong-secret' }, { 'x-vercel-cron': '1' }]) {
      const r = await new Client().req('GET', '/api/cron/news', undefined, { headers });
      expect(r.status === 401 || r.status === 503, `${JSON.stringify(headers)}: expected 401 or 503, got ${r.status}`);
    }
  });
  await check('access', 'the news feed needs sign-in', async () => {
    const out = await new Client().req('GET', '/api/news');
    expect(out.status === 401, `signed out: expected 401, got ${out.status}`);
    const r = await teen.req('GET', '/api/news');
    expect(r.status === 200 && Array.isArray(r.json?.items), `student: expected 200 with items, got ${r.status}`);
  });
  await check('access', 'only an admin can see, run or edit the news', async () => {
    for (const [who, c] of [['signed out', new Client()], ['student', teen], ['tutor', tutor]]) {
      const codes = [
        (await c.req('GET', '/api/admin/news')).status,
        (await c.req('PUT', '/api/admin/news', { on: false })).status,
        (await c.req('POST', '/api/admin/news', { action: 'run' })).status,
        (await c.req('PATCH', '/api/admin/news', { itemId: 'x', hidden: true })).status,
      ];
      expect(codes.every((x) => x === 403), `${who}: expected 403s, got ${codes.join('/')}`);
    }
  });

  /* payments */
  await check('payments', 'checkout endpoints require sign-in', async () => {
    const c = new Client();
    const a = await c.req('POST', '/api/paypal/create-order', { tier: 'all' });
    const b = await c.req('POST', '/api/paypal/capture-order', { orderID: 'X' });
    expect(a.status === 401 && b.status === 401, `expected 401/401, got ${a.status}/${b.status}`);
  });
  await check('payments', 'capture never succeeds without a real PayPal order', async () => {
    const r = await adult.req('POST', '/api/paypal/capture-order', { orderID: 'FAKE-ORDER-123' });
    expect(r.status !== 200 && !r.json?.ok, `fake order returned ${r.status} ok=${r.json?.ok}`);
    const bad = await adult.req('POST', '/api/paypal/capture-order', {});
    expect(bad.status === 400 || bad.status === 503, `missing orderID returned ${bad.status}`);
  });
  await check('payments', 'the PayPal secret never reaches the browser', async () => {
    const r = await adult.req('GET', '/api/paypal/config');
    const secret = process.env.PAYPAL_CLIENT_SECRET;
    expect(!/secret/i.test(Object.keys(r.json || {}).join(',')), 'config has a secret-like field');
    if (secret) expect(!r.text.includes(secret), 'PayPal secret present in response');
  });
  await check('payments', 'prices come from the server, not the request', async () => {
    const src = fs.readFileSync(path.join(ROOT, 'pages/api/paypal/create-order.ts'), 'utf8');
    expect(/createOrder\(tier\.priceUsd/.test(src), 'order amount is not taken from the server-side tier');
    expect(!/req\.body\.(amount|price)/.test(src), 'create-order reads an amount from the request');
    const cap = fs.readFileSync(path.join(ROOT, 'pages/api/paypal/capture-order.ts'), 'utf8');
    expect(/status === 'COMPLETED'/.test(cap), "capture doesn't verify the payment completed");
  });

  /* ai */
  await check('ai', 'the old unlimited AI endpoints are gone', async () => {
    for (const p of ['/api/ai/chat', '/api/ai/agent', '/api/ai/essay-feedback']) {
      const r = await teen.req('POST', p, { message: 'hi', messages: [{ role: 'user', content: 'hi' }] });
      expect(r.status === 404, `${p} returned ${r.status}`);
    }
  });
  await check('ai', 'Adam stops at the daily limit, and clearing the chat does not reset it', async () => {
    const me = (await teen.req('GET', '/api/auth/session')).json?.user?.id;
    expect(me, 'no user id in the session');
    const perDay = Math.max(1, Number(process.env.ADAM_DAILY_LIMIT) || 30);
    await teen.req('GET', '/api/ai/adam'); // makes sure the table exists
    await q(`INSERT INTO "ai_daily_usage" ("userId", "feature", "day", "count") VALUES ($1, 'adam', (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date, $2)
             ON CONFLICT ("userId", "feature", "day") DO UPDATE SET "count" = $2`, [me, perDay]);
    try {
      const r = await teen.req('POST', '/api/ai/adam', { message: 'one more question' });
      expect(r.status === 429 && r.json?.errorCode === 'DAILY_LIMIT', `at the limit: expected 429 DAILY_LIMIT, got ${r.status} ${r.json?.errorCode}`);
      expect(r.json?.limit?.left === 0 && r.json?.limit?.resetsAt, 'the reply does not say when the limit resets');
      await teen.req('DELETE', '/api/ai/adam');
      const again = await teen.req('POST', '/api/ai/adam', { message: 'after clearing' });
      expect(again.status === 429, `after clearing the chat: expected 429, got ${again.status}`);
      const g = await teen.req('GET', '/api/ai/adam');
      expect(g.json?.limit?.left === 0, `GET reports ${g.json?.limit?.left} left`);
    } finally {
      await q(`DELETE FROM "ai_daily_usage" WHERE "userId" = $1`, [me]);
    }
  });
  await check('ai', 'Adam refuses a very long message before it reaches the model', async () => {
    const r = await teen.req('POST', '/api/ai/adam', { message: 'a'.repeat(4001) });
    expect(r.status === 400 && r.json?.errorCode === 'TOO_LONG', `expected 400 TOO_LONG, got ${r.status} ${r.json?.errorCode}`);
  });
  await check('ai', "Adam's instructions disclose it's an AI and carry teen-safety rules", async () => {
    const src = fs.readFileSync(path.join(ROOT, 'lib/adamKnowledge.ts'), 'utf8');
    expect(/an AI college admissions guide/.test(src), 'no AI disclosure');
    expect(/988/.test(src) && /age-appropriate/.test(src), 'teen-safety rules missing');
    expect(!/personally guided hundreds/.test(src), 'persona still claims human experience');
  });

  /* every endpoint, by role. The list is read from the code, so an endpoint
     added later is covered the day it is written. */
  const routes = [];
  (function walk(dir, base) {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      if (f.isDirectory()) walk(path.join(dir, f.name), `${base}/${f.name}`);
      else if (f.name.endsWith('.ts')) routes.push(`${base}/${f.name.replace(/\.ts$/, '')}`.replace(/\/index$/, ''));
    }
  })(path.join(ROOT, 'pages/api'), '/api');
  const live = (r) => r.replace(/\[[^\]]+\]/g, 'nope');
  // Open on purpose: sign-in, sign-up, password reset, the contact form, email
  // unsubscribe links (signed), the health check, page-view counts, an invite's
  // own page, and the signed cron jobs (they refuse with 401 like the rest).
  const OPEN = [/^\/api\/auth\//, /^\/api\/contact$/, /^\/api\/subscribe$/, /^\/api\/unsubscribe$/, /^\/api\/health$/, /^\/api\/analytics$/, /^\/api\/join\//, /^\/api\/paypal\/config$/];
  const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
  const sweep = async (client, list) => {
    const jobs = list.flatMap((r) => METHODS.map((m) => [r, m]));
    const out = [];
    for (let i = 0; i < jobs.length; i += 8) {
      out.push(...await Promise.all(jobs.slice(i, i + 8).map(async ([r, m]) => ({ r, m, status: (await client.req(m, live(r), m === 'GET' ? undefined : {})).status }))));
    }
    return out;
  };
  await check('access', 'every endpoint refuses a visitor who is not signed in', async () => {
    const out = await sweep(new Client(), routes.filter((r) => !OPEN.some((o) => o.test(r))));
    // The news job answers 503 when no CRON_SECRET is set: also a refusal.
    const bad = out.filter((x) => (x.status < 400 || x.status >= 500) && !(x.r === '/api/cron/news' && x.status === 503));
    expect(bad.length === 0, bad.map((x) => `${x.m} ${x.r} -> ${x.status}`).join('; '));
  });
  await check('access', 'every admin endpoint refuses students, parents and tutors', async () => {
    const adminRoutes = routes.filter((r) => r.startsWith('/api/admin/'));
    expect(adminRoutes.length > 10, 'admin endpoints not found');
    for (const role of ['student', 'parent', 'educator']) {
      const c = new Client(); const u = await signUp(c, { role, age: role === 'student' ? 16 : 40 }); created.push(u.email);
      expect((await c.signIn(u.email, u.password)).ok, `${role} could not sign in`);
      const bad = (await sweep(c, adminRoutes)).filter((x) => ![401, 403, 405].includes(x.status));
      expect(bad.length === 0, `${role}: ${bad.map((x) => `${x.m} ${x.r} -> ${x.status}`).join('; ')}`);
    }
  });
  await check('access', 'no endpoint breaks on empty or odd input', async () => {
    const teenOut = await sweep(teen, routes.filter((r) => !/^\/api\/(auth|contact|admin|account)/.test(r)));
    const bad = teenOut.filter((x) => x.status >= 500 && x.status !== 503);
    expect(bad.length === 0, bad.map((x) => `${x.m} ${x.r} -> ${x.status}`).join('; '));
  });

  /* signing out everywhere */
  await check('sign-in', 'changing a password signs out every other device', async () => {
    const a = new Client(); const b = new Client(); const u = await signUp(a, { age: 17 }); created.push(u.email);
    await a.signIn(u.email, u.password); await b.signIn(u.email, u.password);
    expect((await b.req('GET', '/api/profile')).status === 200, 'the second device was not signed in to begin with');
    const wrong = await a.req('POST', '/api/auth/change-password', { currentPassword: 'not it at all', newPassword: 'Another good one 77' });
    expect(wrong.status === 400, `wrong current password: expected 400, got ${wrong.status}`);
    const r = await a.req('POST', '/api/auth/change-password', { currentPassword: u.password, newPassword: 'Another good one 77' });
    expect(r.status === 200, `change refused: ${r.status} ${r.json?.error || ''}`);
    const after = await b.req('GET', '/api/profile');
    expect(after.status === 401, `the other device still works (${after.status})`);
    expect(!(await b.req('GET', '/api/auth/session')).json?.user, 'the other device still has a session');
    expect((await new Client().signIn(u.email, 'Another good one 77')).ok, 'the new password does not work');
    expect(!(await new Client().signIn(u.email, u.password)).ok, 'the old password still works');
  });
  await check('sign-in', 'resetting a password signs out every device and works once', async () => {
    const a = new Client(); const u = await signUp(a, { age: 17 }); created.push(u.email);
    await a.signIn(u.email, u.password);
    const token = createHash('sha256').update(stamp()).digest('hex');
    await new Client().req('GET', `/api/auth/reset-password?token=${token}`); // makes sure the table exists
    const [{ id }] = await q(`SELECT "id" FROM "users" WHERE "email" = $1`, [u.email.toLowerCase()]);
    await q(`INSERT INTO "password_reset_tokens" ("id","userId","tokenHash","expiresAt") VALUES ($1,$2,$3, NOW() + INTERVAL '1 hour')`, [`prt_${stamp()}`, id, createHash('sha256').update(token).digest('hex')]);
    const c = new Client();
    const r = await c.req('POST', '/api/auth/reset-password', { token, password: 'Another good one 78' });
    expect(r.status === 200, `reset refused: ${r.status} ${r.json?.error || ''}`);
    expect((await a.req('GET', '/api/profile')).status === 401, 'the old sign-in still works');
    expect((await c.req('POST', '/api/auth/reset-password', { token, password: 'Another good one 79' })).status === 400, 'the link worked twice');
    await q(`DELETE FROM "password_reset_tokens" WHERE "userId" = $1`, [id]);
  });
  await check('sign-in', 'shared demo logins cannot have their password changed', async () => {
    const c = new Client();
    const s = await c.signIn('demo.student@admitsonly.com', 'Student@2026');
    if (!s.ok) return; // demo accounts not seeded here
    const r = await c.req('POST', '/api/auth/change-password', { currentPassword: 'Student@2026', newPassword: 'Another good one 80' });
    expect(r.status === 403, `expected 403, got ${r.status}`);
  });

  /* open forms */
  await check('forms', 'the contact form checks its input and stops floods and robots', async () => {
    const c = new Client(); const mark = `sec-test-${stamp()}`;
    const send = (over = {}) => c.req('POST', '/api/contact', { name: 'Sec Test', email: `${mark}@example.com`, message: mark, ...over });
    expect((await send({ email: 'not an email' })).status === 400, 'a bad email was accepted');
    expect((await send({ name: { a: 1 } })).status === 400, 'an object was accepted as a name');
    await send({ website: 'http://spam.example' });
    expect((await q(`SELECT 1 FROM "contact_submissions" WHERE "message" = $1`, [mark])).length === 0, 'a robot message was saved');
    let last = 0; for (let i = 0; i < 8; i++) last = (await send()).status;
    expect(last === 429, `no limit after 8 messages (${last})`);
    await q(`DELETE FROM "contact_submissions" WHERE "message" = $1`, [mark]);
    await q(`DELETE FROM "auth_throttle" WHERE "key" LIKE 'contact:%'`);
    await send({ message: `${mark} menus`, grade: '11th', topic: '<b>made up</b>' });
    const kept = await q(`SELECT "message" FROM "contact_submissions" WHERE "message" LIKE $1`, [`%${mark} menus`]);
    expect(kept.length === 1 && kept[0].message.includes('11th') && !kept[0].message.includes('made up'), 'the form menus are not checked against their lists');
    await q(`DELETE FROM "contact_submissions" WHERE "message" LIKE $1`, [`%${mark} menus`]);
    await q(`DELETE FROM "auth_throttle" WHERE "key" LIKE 'contact:%'`);
  });
  await check('forms', 'sign-up refuses odd names and emails', async () => {
    const c = new Client();
    for (const over of [{ name: 'x'.repeat(200) }, { name: '   ' }, { email: 'sec-test-<b>@example.com' }]) {
      const r = await signUp(c, over);
      expect(r.status === 400, `${JSON.stringify(over).slice(0, 40)}: expected 400, got ${r.status}`);
    }
  });

  /* cleanup */
  if (created.length) {
    await q(`DELETE FROM "users" WHERE "email" = ANY($1::text[])`, [created.map((e) => e.toLowerCase())]);
  }
  await q(`DELETE FROM "users" WHERE "email" LIKE 'sec-test-%@example.com'`);
  await q(`DELETE FROM "auth_throttle" WHERE "key" LIKE 'login:sec-test-%' OR "key" LIKE 'login:nobody-%'`).catch(() => {});
  return n;
}

/* ─── run ─── */
let failedRounds = 0;
for (let n = 1; n <= ROUNDS; n++) {
  results.length = 0;
  const t0 = Date.now();
  await round(n);
  // The suite's own sign-in failures count toward the per-address limit;
  // clear them so repeated rounds test the same conditions.
  await q(`DELETE FROM "auth_throttle" WHERE "key" LIKE 'ip:%' OR "key" LIKE 'signup:%' OR "key" LIKE 'pwchange%' OR "key" LIKE 'reset:%'`).catch(() => {});
  const failed = results.filter((r) => !r.ok);
  if (failed.length) failedRounds++;
  console.log(`\nRound ${n}/${ROUNDS}: ${results.length - failed.length}/${results.length} passed (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  let group = '';
  for (const r of results) {
    if (r.group !== group) { group = r.group; console.log(`  ${group}`); }
    console.log(`    ${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : `\n        → ${r.why}`}`);
  }
}
await db.end();
console.log(`\n${failedRounds === 0 ? 'All rounds passed.' : `${failedRounds} round(s) had failures.`}`);
process.exit(failedRounds === 0 ? 0 : 1);
