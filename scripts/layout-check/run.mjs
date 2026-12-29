/* Layout check: opens every page, then drags the window through ten widths
   WITHOUT reloading, the way a person resizes a browser. At each width it
   looks for the things that make a page look broken:

     sideways   the page scrolls left and right
     overlap    two pieces of text on top of each other
     cut off    text hidden by its box, with no "…" to say so
     spills     text running outside its card, button or chip
     broken     a word split across two lines
     ring       a progress ring's number touching the ring
     stale      something still sized for the old window (compared with a
                fresh load at the same width)

   It then repeats two widths with small text enlarged to 13px, as a browser
   set to "larger text" does, and looks for overlaps and rings again.

   Things that never stop moving carry data-moves: "slides" are skipped when
   comparing with a fresh load, a decorative "picture" is skipped altogether.

   Needs a running site with the demo accounts, and Playwright.
     SITE_URL=http://localhost:3111 npm run test:layout
     ... npm run test:layout -- /dashboard/progress        only these pages
     ... SHOTS=/some/folder npm run test:layout            pictures of failures */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.SITE_URL || 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
const ONLY = process.argv.slice(2).filter((a) => a.startsWith('/'));
const WIDTHS = [1600, 1366, 1180, 1024, 900, 768, 640, 480, 390, 320];
const FRESH = [768, 390];           // widths also checked against a fresh load
const TABS = 8;                           // pages open at once

const LOGIN = {
  student: ['demo.student@admitsonly.com', 'Student@2026'],
  parent: ['parent@demo.admitsonly.com', 'Parent@2026'],
  educator: ['demo.educator@admitsonly.com', 'Educator@2026'],
  admin: ['admin@admitsonly.com', process.env.ADMIN_PASSWORD],
};

/* [role, path, what to click first]. A page with tabs is listed once per tab. */
const PAGES = [
  ...['/', '/about', '/consulting', '/services', '/faq', '/contact', '/college-planner', '/essay-checker', '/essay-examples', '/essay-examples/common-app', '/essay-examples/supplemental-essays',
    '/guides', '/guides/college-advising', '/guides/college-application-checklist', '/newsletter', '/privacy', '/terms', '/auth/login', '/auth/register', '/auth/forgot-password'].map((p) => ['public', p]),
  ...['', '/news', '/profile', '/progress', '/college-heatmap', '/career-roadmap', '/essays', '/essay-library', '/resume', '/pods', '/sessions', '/settings', '/story-builder'].map((p) => ['student', '/dashboard' + p]),
  ['student', '/dashboard/progress', 'button:text-is("Timeline")'], ['student', '/dashboard/progress', 'button:text-is("List")'],
  ['student', '/dashboard/progress', 'main button:has(h4) >> nth=0'],
  ...['', '/progress', '/calendar', '/compare', '/action-items', '/financial', '/library', '/news', '/settings'].map((p) => ['parent', '/parent' + p]),
  ...['', '/students', '/schedule', '/services', '/session-notes', '/essay-reviews', '/student-progress', '/earnings', '/billing', '/lesson-pages', '/settings'].map((p) => ['educator', '/educator' + p]),
  ...['', '/analytics', '/users', '/essays', '/essay-library', '/essay-learning', '/messages', '/payments', '/sessions', '/news', '/settings'].map((p) => ['admin', '/admin' + p]),
];

/* Runs in the page. Returns [kind, what, x, y]. */
function inspect() {
  const out = [], vw = document.documentElement.clientWidth;
  const add = (kind, el, what) => { const r = el.getBoundingClientRect(); out.push([kind, what.replace(/\s+/g, ' ').trim().slice(0, 110), Math.round(r.x), Math.round(r.y + scrollY)]); };
  if (document.documentElement.scrollWidth > vw + 1) {
    const wide = [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > vw + 1 && e.offsetParent).slice(-1)[0];
    out.push(['sideways', `${document.documentElement.scrollWidth}px of page in a ${vw}px window` + (wide ? ` (${wide.tagName.toLowerCase()}.${String(wide.className).slice(0, 50)})` : ''), 0, 0]);
  }
  const styles = new Map(), cs = (e) => styles.get(e) || (styles.set(e, getComputedStyle(e)), styles.get(e));
  const hides = (s) => /hidden|clip|auto|scroll/.test(s.overflowX + s.overflowY);
  // Every visible piece of text, with the part of it that can be seen.
  const texts = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const raw = n.data.trim(), el = n.parentElement; if (!raw || !el || /SCRIPT|STYLE|NOSCRIPT|OPTION|TITLE/.test(el.tagName) || !el.checkVisibility()) continue;   // closed answers don't count
    const range = document.createRange(); range.selectNodeContents(n);
    let shown = true, layer = null, clip = { l: -1e6, t: -1e6, r: 1e6, b: 1e6 };
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const s = cs(a); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < 0.1) { shown = false; break; }
      if (/fixed|sticky/.test(s.position)) layer = layer || a;
      if (hides(s) || s.clipPath !== 'none') { const r = a.getBoundingClientRect(); clip = { l: Math.max(clip.l, r.left), t: Math.max(clip.t, r.top), r: Math.min(clip.r, r.right), b: Math.min(clip.b, r.bottom) }; }
      if (a.dataset.moves === 'picture') { shown = false; break; }
    }
    if (!shown) continue;
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1); if (!rects.length) continue;
    // Lines are taller than letters; compare the letters.
    const fs = parseFloat(cs(el).fontSize) || 16;
    const lines = rects.map((r) => { const mid = r.top + r.height / 2, h = Math.min(r.height, fs * 0.72) / 2; return { l: Math.max(r.left, clip.l), r: Math.min(r.right, clip.r), t: Math.max(mid - h, clip.t), b: Math.min(mid + h, clip.b) }; }).filter((r) => r.r - r.l > 1 && r.b - r.t > 1);
    if (lines.length) texts.push({ el, raw, lines, layer, rects, n });
  }
  // overlap
  const cells = new Map();
  texts.forEach((t, i) => t.lines.forEach((r) => { for (let y = Math.floor(r.t / 60); y <= Math.floor(r.b / 60); y++) for (let x = Math.floor(r.l / 120); x <= Math.floor(r.r / 120); x++) { const k = x + ',' + y; (cells.get(k) || cells.set(k, []).get(k)).push([i, r]); } }));
  const seen = new Set();
  for (const list of cells.values()) for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
    const [i, p] = list[a], [j, q] = list[b]; if (i === j || seen.has(i + '-' + j)) continue;
    const A = texts[i], B = texts[j]; if (A.layer !== B.layer) continue;      // a menu bar over the page is fine
    const w = Math.min(p.r, q.r) - Math.max(p.l, q.l), h = Math.min(p.b, q.b) - Math.max(p.t, q.t); if (w < 2.5 || h < 2.5) continue;
    seen.add(i + '-' + j);
    // Is one of them actually behind something solid? Then nobody sees both.
    const x = (Math.max(p.l, q.l) + Math.min(p.r, q.r)) / 2, y = (Math.max(p.t, q.t) + Math.min(p.b, q.b)) / 2;
    if (y > 0 && y < innerHeight) { const top = document.elementFromPoint(x, y); if (top && !A.el.contains(top) && !B.el.contains(top) && !top.contains(A.el) && !top.contains(B.el)) continue;
      const over = top && (A.el.contains(top) ? A.el : B.el.contains(top) ? B.el : null); let solid = false;
      for (let e = over; e && !(e.contains(A.el) && e.contains(B.el)); e = e.parentElement) if (!/rgba\(0, 0, 0, 0\)|transparent|\/ 0/.test(cs(e).backgroundColor)) solid = true; if (solid) continue; }
    add('overlap', A.el, `"${A.raw.slice(0, 45)}" and "${B.raw.slice(0, 45)}"`);
  }
  for (const t of texts) {
    const { el, raw, rects } = t, s = cs(el);
    // broken: one word on two lines (a web address may wrap anywhere)
    if (rects.length > 1 && !/^https?:/.test(raw)) {
      const re = /[\p{L}\p{N}]{3,}/gu; let m, g = 0; const d = t.n.data;
      while ((m = re.exec(d)) && g++ < 60) { const r = document.createRange(); r.setStart(t.n, m.index); r.setEnd(t.n, m.index + m[0].length); const tops = new Set([...r.getClientRects()].filter((c) => c.width > 0.5).map((c) => Math.round(c.top))); if (tops.size > 1) { add('broken', el, `"${m[0]}"`); break; } }
    }
    // cut off / spills
    const right = Math.max(...rects.map((r) => r.right)), left = Math.min(...rects.map((r) => r.left));
    for (let a = el, d = 0; a && a !== document.body && d < 6; a = a.parentElement, d++) {
      const c = cs(a), r = a.getBoundingClientRect(); if (r.width < 2) break;
      if (c.textOverflow === 'ellipsis' || (c.webkitLineClamp && c.webkitLineClamp !== 'none')) break;
      if (/auto|scroll/.test(c.overflowX)) break;
      const outX = Math.max(right - r.right, r.left - left);
      if (/hidden|clip/.test(c.overflowX) && outX > 2) { add('cut off', el, `"${raw.slice(0, 60)}" by ${Math.round(outX)}px`); break; }
      const box = (parseFloat(c.borderLeftWidth) > 0 && !/rgba\(0, 0, 0, 0\)/.test(c.borderLeftColor)) || !/rgba\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor);
      if (box && c.display !== 'inline') { if (outX > 2) add('spills', el, `"${raw.slice(0, 60)}" by ${Math.round(outX)}px`); break; }
      if (/absolute|fixed/.test(c.position)) break;
    }
  }
  // rings: any circle drawn with a dash, and whatever text sits in the middle
  for (const c of document.querySelectorAll('svg [stroke-dasharray]')) {
    const svg = c.ownerSVGElement, arc = svg && svg.querySelector('circle'); if (!arc || !svg.getClientRects().length || svg.closest('[data-moves]')) continue;
    const a = arc.getBoundingClientRect(); if (a.width < 12 || a.width > 220 || Math.abs(a.width - a.height) > 2) continue;
    const k = svg.getBoundingClientRect().width / (svg.viewBox.baseVal?.width || svg.getBoundingClientRect().width), stroke = parseFloat(cs(arc).strokeWidth) * k, geo = arc.r.baseVal.value * k, cx = a.x + a.width / 2, cy = a.y + a.height / 2, inner = geo - stroke / 2;
    const box = c.getBoundingClientRect(); const near = [...(svg.parentElement?.querySelectorAll('span, text, div') || [])].concat([...svg.querySelectorAll('text')]);
    for (const e of new Set(near)) { if (e.children.length || !e.textContent.trim()) continue; const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); if (r.x > cx + geo || r.right < cx - geo || r.y > cy + geo || r.bottom < cy - geo) continue;
      const h = parseFloat(cs(e).fontSize) * (e instanceof SVGElement ? k : 1) * 0.36, my = r.y + r.height / 2, far = Math.max(...[[r.x, my - h], [r.right, my - h], [r.x, my + h], [r.right, my + h]].map(([x, y]) => Math.hypot(x - cx, y - cy)));
      if (far > inner - 1.5) add('ring', svg, `"${e.textContent.trim()}" needs ${far.toFixed(1)}px, ring has ${inner.toFixed(1)}px`); }
    if (box.width > a.width + stroke + 2 || Math.abs(box.x + box.width / 2 - cx) > geo) add('ring', svg, 'the coloured arc is not on its track');
  }
  for (const c of document.querySelectorAll('canvas')) { const r = c.getBoundingClientRect(); if (r.width > 2 && c.width && Math.abs(c.width / r.width - c.height / r.height) > 0.03) add('stale', c, `canvas drawn ${c.width}×${c.height}, shown ${Math.round(r.width)}×${Math.round(r.height)}`); }
  return out;
}

/* Where things are, for comparing a resized window with a fresh one. */
const shape = () => [...document.querySelectorAll('main *, header *, footer *')].filter((e) => e.offsetParent && !e.closest('[aria-hidden="true"], canvas, [data-moves]') && (e.children.length === 0 || /SVG|CANVAS|BUTTON|IMG/i.test(e.tagName))).slice(0, 1500).map((e) => { const r = e.getBoundingClientRect(); return [e.tagName + ':' + (e.textContent || '').trim().slice(0, 40), Math.round(r.x), Math.round(r.width)]; });

async function signIn(browser, role) {
  const ctx = await browser.newContext({ viewport: { width: WIDTHS[0], height: 900 }, reducedMotion: 'reduce' });
  if (role === 'public') return ctx;
  const csrf = (await (await ctx.request.get(BASE + '/api/auth/csrf')).json()).csrfToken, [email, password] = LOGIN[role];
  const r = await ctx.request.post(BASE + '/api/auth/callback/credentials', { form: { csrfToken: csrf, email, password: password || '', json: 'true' } });
  if (/error/.test((await r.json().catch(() => ({ url: 'error' }))).url || '')) throw new Error(`could not sign in as ${role}`);
  return ctx;
}

/* A page without its styles would report nonsense, so stop first. */
const home = await (await fetch(BASE)).text();
for (const f of new Set(home.match(/\/_next\/static\/[^"]+\.(?:css|js)/g))) if (!(await fetch(BASE + f)).ok) { console.error(`${f} does not load. Restart the site after building it.`); process.exit(2); }

const browser = await chromium.launch(), contexts = {}, results = [], skipped = [];
for (const role of new Set(PAGES.map((p) => p[0]))) contexts[role] = await signIn(browser, role).catch((e) => { skipped.push(e.message); return null; });
const queue = PAGES.filter(([role, path]) => contexts[role] && (!ONLY.length || ONLY.includes(path)));
const total = queue.length;

const open = async (role, path, click, width) => {
  const page = await contexts[role].newPage(); await page.setViewportSize({ width, height: 900 });
  await page.goto(BASE + path, { waitUntil: 'load' }); await page.waitForLoadState('networkidle', { timeout: 2000 }).catch(() => {}); await page.evaluate(() => document.fonts.ready);
  if (click) { await page.locator(click).first().click({ timeout: 4000 }); await page.waitForTimeout(400); }
  await page.waitForTimeout(300); return page;
};
/* Waits for numbers that count up and boxes that slide in to finish. */
async function settled(page) {
  let last = '';
  for (let i = 0; i < 10; i++) { const now = await page.evaluate(shape), key = JSON.stringify(now); if (key === last) return now; last = key; await page.waitForTimeout(250); }
  return JSON.parse(last);
}

async function check([role, path, click]) {
  const name = path + (click ? ` (${(click.match(/"([^"]+)"/) || [, 'opened card'])[1]})` : ''), found = new Map();
  const note = (width, list) => list.forEach(([kind, what, x, y]) => { const k = kind + '|' + what.replace(/\d+(\.\d+)?px/g, 'px').replace(/\d+×\d+/g, ''); (found.get(k) || found.set(k, { kind, what, x, y, widths: new Set() }).get(k)).widths.add(width); });
  const page = await open(role, path, click, WIDTHS[0]);
  if (role !== 'public' && /\/auth\/login/.test(page.url())) skipped.push(`${path} sent ${role} to sign in`);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 }); await page.waitForTimeout(180);
    const list = await page.evaluate(inspect); note(width, list);
    if (SHOTS && list.length) await page.screenshot({ path: `${SHOTS}/${name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home'}-${width}.png`, fullPage: true });
    if (FRESH.includes(width) && !click) {
      const dragged = await settled(page), other = await open(role, path, click, width); let fresh = await settled(other);
      // Numbers may still be counting up; compare only once both say the same thing.
      const same = () => dragged.length === fresh.length && dragged.every((d, i) => d[0] === fresh[i][0]);
      for (let i = 0; i < 6 && !same(); i++) { await other.waitForTimeout(400); fresh = await settled(other); }
      await other.close();
      if (same()) { const off = dragged.map((d, i) => [d, fresh[i]]).filter(([d, f]) => d[0] === f[0] && (Math.abs(d[1] - f[1]) > 4 || Math.abs(d[2] - f[2]) > 4)); if (off.length) note(width, [['stale', `${off.length} things differ from a fresh load, first ${off[0][0][0]} (${off[0][0].slice(1)} vs ${off[0][1].slice(1)})`, off[0][0][1], 0]]); }
    }
  }
  // Bigger text. A browser's minimum size leaves text drawn inside an SVG alone, so this does too.
  for (const width of [1180, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => { for (const e of document.querySelectorAll('body *')) if (!(e instanceof SVGElement) && parseFloat(getComputedStyle(e).fontSize) < 13) e.style.setProperty('font-size', '13px', 'important'); });
    await page.waitForTimeout(180);
    const list = (await page.evaluate(inspect)).filter(([kind]) => kind === 'overlap' || kind === 'ring'); note(`${width} larger text`, list.map(([k, w, x, y]) => [k + ' ', w, x, y]));
    if (SHOTS && list.length) await page.screenshot({ path: `${SHOTS}/${name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home'}-${width}-larger.png`, fullPage: true });
  }
  await page.close(); results.push([name, [...found.values()]]);
}
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
await Promise.all(Array.from({ length: TABS }, async () => { for (let job; (job = queue.shift());) await check(job).catch((e) => results.push([job[1], [{ kind: 'error', what: e.message.split('\n')[0].slice(0, 160), widths: [] }]])); }));
await browser.close();

let bad = 0;
for (const [name, list] of results.sort((a, b) => a[0].localeCompare(b[0]))) if (list.length) { console.log(`\n${name}`); for (const f of list) { bad++; console.log(`  ${f.kind.padEnd(8)} ${f.what}  [${[...f.widths].join(' ')}]`); } }
for (const s of skipped) console.log(`\nSKIPPED: ${s}`);
console.log(`\n${total} pages at ${WIDTHS.length} widths: ${bad ? bad + ' problems' : 'no problems'}${skipped.length ? `, ${skipped.length} skipped` : ''}.`);
process.exit(bad || skipped.length ? 1 : 0);
