#!/usr/bin/env node
/* ──────────────────────────────────────────────────────────────────────
   Render AdmitsOnly marketing videos and ads, frame-perfect.

   Every composition is an HTML page that exposes window.render(t) (a pure
   function of time), window.DURATION and window.ready. This script steps
   time at 60fps, screenshots each frame, and encodes an H.264 MP4 with
   ffmpeg. Ads are 1080×1080 sections screenshotted at 2x. Banners are
   full-size sections (channel art) saved as <section id>.png.

     cd marketing && npm install          # fonts (once)
     node render.mjs video/launch.html                 out/launch.mp4
     node render.mjs "video/launch.html?mode=short"    out/live-editor.mp4
     node render.mjs "video/clips.html?clip=research"  out/research.mp4
     node render.mjs "video/clips.html?clip=tracker"   out/tracker.mp4
     node render.mjs "video/keynote.html?v=match"      out/keynote-match.mp4
     node render.mjs "video/keynote.html?v=pods"       out/keynote-pods.mp4
     node render.mjs ads/ads.html out/ads               # PNGs, 2160 + 1200
     node render.mjs banners/youtube.html brand         # youtube-banner.png, 2560×1440
     node render.mjs video/keynote.html?v=pods out/check --keys=2,8,15   # stills

   Needs Playwright with Chromium and ffmpeg on the PATH.
   ────────────────────────────────────────────────────────────────────── */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
for (const id of ['playwright', '@playwright/test', '/opt/node22/lib/node_modules/playwright/index.js']) {
  try { ({ chromium } = require(id)); break; } catch { /* next */ }
}
if (!chromium) { console.error('Playwright not found: npm i -D playwright && npx playwright install chromium'); process.exit(1); }

const here = path.dirname(fileURLToPath(import.meta.url));
const [target, out, ...flags] = process.argv.slice(2);
if (!target || !out) { console.error('usage: node render.mjs <page[?query]> <out.mp4 | outDir> [--keys=t1,t2] [--fps=60]'); process.exit(1); }
const opt = Object.fromEntries(flags.map((f) => f.replace(/^--/, '').split('=')));
const FPS = +(opt.fps || 60);
const [file, query] = target.split('?');
const url = 'file://' + path.resolve(here, file) + (query ? '?' + query : '');

const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });

if (file.includes('banners')) {
  fs.mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ deviceScaleFactor: 1, viewport: { width: 2560, height: 1440 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.ready);
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  for (const id of await page.locator('section.banner').evaluateAll((els) => els.map((e) => e.id))) {
    await page.locator('#' + id).screenshot({ path: path.join(out, `${id}.png`) });
    console.log(`${id} → ${path.join(out, id + '.png')}`);
  }
  await page.close();
} else if (file.includes('ads')) {
  fs.mkdirSync(out, { recursive: true });
  for (const [scale, suffix] of [[2, '2160'], [1200 / 1080, '1200']]) {
    const page = await browser.newPage({ deviceScaleFactor: scale, viewport: { width: 1200, height: 1200 } });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const n = await page.locator('section.ad').count();
    for (let i = 1; i <= n; i++) await page.locator('#ad' + i).screenshot({ path: path.join(out, `admitsonly-ad-${String(i).padStart(2, '0')}-${suffix}.png`) });
    await page.close();
  }
  console.log(`ads → ${out}`);
} else {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.ready);
  if (opt.keys) {
    fs.mkdirSync(out, { recursive: true });
    for (const t of opt.keys.split(',').map(Number)) {
      await page.evaluate((t) => window.render(t), t);
      await page.screenshot({ path: path.join(out, `t${t.toFixed(2)}.png`) });
    }
    console.log(`stills → ${out}`);
  } else {
    const frames = fs.mkdtempSync(path.join(here, '.frames-'));
    const dur = await page.evaluate(() => window.DURATION);
    const n = Math.round(dur * FPS);
    for (let i = 0; i < n; i++) {
      await page.evaluate((t) => window.render(t), i / FPS);
      await page.screenshot({ path: path.join(frames, `${String(i).padStart(5, '0')}.png`) });
      if (i % 300 === 0) console.log(`frame ${i}/${n}`);
    }
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', path.join(frames, '%05d.png'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.2', '-movflags', '+faststart', out], { stdio: 'inherit' });
    fs.rmSync(frames, { recursive: true, force: true });
    console.log(`${out} · ${dur}s · ${n} frames`);
  }
  if (errors.length) console.log('page errors:', errors);
}
await browser.close();
