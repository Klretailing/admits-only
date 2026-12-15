/* Renders every brand image from design/logo.json, so the favicon, the link
   preview and the LinkedIn files never drift from the logo on the site.

     npm run brand

   Writes:
     public/favicon.svg, public/favicon-32.png, public/apple-touch-icon.png
     public/og.png                      link preview (1200x630) for LinkedIn, iMessage, etc.
     marketing/brand/logo-400.png       LinkedIn company logo (square, full bleed)
     marketing/brand/logo-1024.png      the same, large
     marketing/brand/logo-mark.svg      the square mark as a vector
     marketing/brand/lockup.svg/.png    mark + wordmark, for documents and decks
     marketing/brand/linkedin-banner.png  LinkedIn page cover (1128x191, at 2x)

   Needs Playwright (npm i -D playwright && npx playwright install chromium). */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { createRequire } from 'module';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(ROOT, 'package.json'));
const logo = JSON.parse(readFileSync(join(ROOT, 'design/logo.json'), 'utf8'));
const { ink, ticket } = logo.colors;

function loadPlaywright() {
  for (const id of ['playwright', '@playwright/test', '/opt/node22/lib/node_modules/playwright/index.js']) {
    try { return require(id); } catch { /* try the next */ }
  }
  console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
  process.exit(1);
}

/* ─── the mark ─── */
const p = logo.perforation;
const markInner = `<g transform="rotate(${logo.rotate} 200 200)"><path d="${logo.ticket}" fill="${ticket}"/>`
  + `<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="${ink}" stroke-width="${p.width}" stroke-linecap="round" stroke-dasharray="${p.dash}"/>`
  + `<path d="${logo.letter}" fill="${ink}"/></g>`;
/** The square mark: ink tile (rx 0 = full bleed, for platforms that round it themselves). */
const markSvg = (rx = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" rx="${rx}" fill="${ink}"/>${markInner}</svg>`;

/** Mark + outlined wordmark, side by side, on a transparent ground. */
function lockupSvg({ word = ink } = {}) {
  const w = logo.wordmark, gap = 64, scale = 1.5; // wordmark cap height 150 against a 400 tile
  const W = Math.ceil(400 + gap + w.bbox[2] * scale + 8);
  const y = 200 - (100 * scale) / 2;               // centre the capitals on the tile
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 400"><rect width="400" height="400" rx="88" fill="${ink}"/>${markInner}`
    + `<path d="${w.d}" fill="${word}" transform="translate(${400 + gap} ${y}) scale(${scale})"/></svg>`;
}

/* ─── fonts for the composed images (embedded, so rendering needs no network) ─── */
const font = (pkg, file) => readFileSync(join(ROOT, 'node_modules/@fontsource-variable', pkg, 'files', file)).toString('base64');
const FONTS = `
@font-face { font-family: 'Shantell'; src: url(data:font/woff2;base64,${font('shantell-sans', 'shantell-sans-latin-full-normal.woff2')}) format('woff2'); font-weight: 300 800; }
@font-face { font-family: 'Inter'; src: url(data:font/woff2;base64,${font('inter', 'inter-latin-wght-normal.woff2')}) format('woff2'); font-weight: 100 900; }
@font-face { font-family: 'Caveat'; src: url(data:font/woff2;base64,${font('caveat', 'caveat-latin-wght-normal.woff2')}) format('woff2'); font-weight: 400 700; }`;
const svgUrl = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

const PAGE_CSS = `${FONTS}
* { box-sizing: border-box; margin: 0; }
body { font-family: 'Inter'; color: ${ink}; letter-spacing: -0.011em; }
.paper { background: #fff radial-gradient(rgb(112 118 130 / 0.2) 1.4px, transparent 1.8px) 0 0 / 26px 26px; }
.display { font-family: 'Shantell'; font-weight: 800; font-variation-settings: 'INFM' 35, 'BNCE' 0; letter-spacing: -0.028em; }
.note { font-family: 'Caveat'; font-weight: 500; transform: rotate(-2deg); display: inline-block; }
.hl { background: linear-gradient(transparent 58%, ${ticket} 58%, ${ticket} 92%, transparent 92%); padding: 0 0.06em; }
.card { background: #fff; border: 2px solid ${ink}; border-radius: 16px; box-shadow: 4px 4px 0 0 ${ink}; }
.box { width: 22px; height: 22px; border: 2px solid ${ink}; border-radius: 5px; flex: none; }
.box.done { background: ${ink}; }`;

const OG = `<div class="paper" style="width:1200px;height:630px;position:relative;padding:72px 80px">
  <img src="${svgUrl(lockupSvg())}" style="height:56px">
  <div style="margin-top:78px;max-width:640px">
    <span class="note" style="font-size:34px;color:rgb(28 27 25 / .75)">for grades 9 through 12</span>
    <h1 class="display" style="font-size:74px;line-height:1.04;margin-top:6px">All four years of high school, in <span class="hl">one notebook.</span></h1>
  </div>
  <div style="position:absolute;left:80px;bottom:60px;font-weight:700;font-size:26px;letter-spacing:-0.02em">admitsonly.com</div>
  <div class="card" style="position:absolute;right:76px;top:186px;width:330px;padding:28px 30px;transform:rotate(1.5deg)">
    <div class="display" style="font-size:28px">This week</div>
    ${[['Log robotics hours', true], ['Draft essay #2'], ['Chem study pod'], ['Check UCLA deadline']].map(([t, d]) =>
      `<div style="display:flex;align-items:center;gap:14px;margin-top:16px;font-size:22px;font-weight:500">
        <span class="box${d ? ' done' : ''}"></span><span style="${d ? 'text-decoration:line-through;opacity:.55' : ''}">${t}</span></div>`).join('')}
  </div>
</div>`;

/* LinkedIn puts the page logo over the cover's lower left, so the words sit right. */
const BANNER = `<div class="paper" style="width:1128px;height:191px;position:relative;display:flex;align-items:center;justify-content:flex-end;padding:0 56px;gap:34px">
  <div style="text-align:right">
    <div class="display" style="font-size:38px;line-height:1.1">All four years of high school, in <span class="hl">one notebook.</span></div>
    <div style="margin-top:10px;font-size:17px;color:rgb(28 27 25 / .72)">Grades, activities, essays, study pods and college plans, kept in one place. Free to start.</div>
  </div>
</div>`;

const out = (...p) => join(ROOT, ...p);
mkdirSync(out('marketing/brand'), { recursive: true });
writeFileSync(out('public/favicon.svg'), markSvg(88));
writeFileSync(out('marketing/brand/logo-mark.svg'), markSvg(0));
writeFileSync(out('marketing/brand/lockup.svg'), lockupSvg());

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
async function render(html, w, h, file, scale = 1) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
  await page.setContent(`<!doctype html><html><head><style>${PAGE_CSS}</style></head><body>${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: html.startsWith('<img') });
  await page.close();
  console.log('wrote', file.replace(ROOT + '/', ''));
}
const img = (svg, w, h) => `<img src="${svgUrl(svg)}" style="width:${w}px;height:${h}px;display:block">`;
await render(img(markSvg(0), 180, 180), 180, 180, out('public/apple-touch-icon.png'));
await render(img(markSvg(88), 32, 32), 32, 32, out('public/favicon-32.png'));
await render(img(markSvg(0), 400, 400), 400, 400, out('marketing/brand/logo-400.png'));
await render(img(markSvg(0), 1024, 1024), 1024, 1024, out('marketing/brand/logo-1024.png'));
const lw = Math.ceil(400 + 64 + logo.wordmark.bbox[2] * 1.5 + 8);
await render(img(lockupSvg(), lw / 2, 200), lw / 2, 200, out('marketing/brand/lockup.png'), 2);
await render(OG, 1200, 630, out('public/og.png'));
await render(BANNER, 1128, 191, out('marketing/brand/linkedin-banner.png'), 2);
await browser.close();
