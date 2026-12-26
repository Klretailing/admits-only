import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import DashboardLayout from '../../components/DashboardLayout';
import { colleges, type College } from '../../lib/colleges';
import { MAJORS, getMajor, majorsByCategory, programMatch, type Major, type ProgramTier } from '../../lib/majors';
import { actToSat, satToAct } from '../../lib/scoring';
import { tracker } from '../../lib/analytics';
import DeadlineChips from '../../components/DeadlineChips';
import PageHeader from '../../components/PageHeader';
import { deadlinesFor, orderedRounds } from '../../lib/deadlines';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Ico, TrendUp } from '../../components/icons';

/* ──────────────────────── TYPES ──────────────────────── */

interface HeatmapTile {
  college: College;
  overallFit: number;        // blended: admissions fit × program strength
  admitFit: number;          // admissions fit alone (grades vs. profile)
  gpaFit: number;
  satFit: number;
  tier: 'safety' | 'match' | 'reach';
  isSaved: boolean;
  programTier: ProgramTier;  // 'unknown' when no major is picked or no data
  programLabel: string;
  programScore: number | null;
}

interface RadarNode {
  tile: HeatmapTile;
  x: number;
  y: number;
  baseRadius: number;
  ring: number;
}

/* ──────────────────────── SCORING ──────────────────────── */

function computeMatch(
  gpa: number,
  sat: number,
  college: College,
  major: Major | null,
  hasTestScore: boolean,
) {
  const gpaDiff = gpa - college.avgGPA;
  const gpaFit = Math.max(-1, Math.min(1, gpaDiff / 0.4));
  const [sat25, sat75] = college.satRange;
  const satMid = (sat25 + sat75) / 2;
  const satSpread = (sat75 - sat25) / 2;
  const satDiff = sat - satMid;
  const satFit = Math.max(-1, Math.min(1, satDiff / Math.max(satSpread, 40)));

  // Without a test score, GPA carries the whole academic signal rather than
  // a missing SAT being read as a bad one.
  const composite = hasTestScore ? gpaFit * 0.4 + satFit * 0.6 : gpaFit;

  const selectivityPenalty = college.acceptanceRate < 10 ? -0.2 : college.acceptanceRate < 20 ? -0.1 : 0;
  const adjusted = composite + selectivityPenalty;
  let tier: HeatmapTile['tier'] = adjusted >= 0.25 ? 'safety' : adjusted >= -0.25 ? 'match' : 'reach';
  // Good numbers don't make a selective college safe. Below 20% it is a reach
  // for everyone, and below 50% it is a match at best.
  if (college.acceptanceRate < 20) tier = 'reach';
  else if (college.acceptanceRate < 50 && tier === 'safety') tier = 'match';
  const admitFit = Math.round(Math.max(0, Math.min(100, 50 + composite * 40 + (100 - college.acceptanceRate) * 0.1)));

  // Program strength shifts the blended score, but never dominates it: a
  // standout program lifts by at most ~12 points and an unknown one is left
  // untouched rather than penalised, since "no data" is not "bad".
  const pm = programMatch(college.id, college.strengths || [], major);
  let overallFit = admitFit;
  if (major && pm.score != null) {
    const lift = (pm.score - 64) * 0.25;   // offered 0 · strong +4.5 · standout +9
    overallFit = Math.round(Math.max(0, Math.min(100, admitFit + lift)));
  }

  return {
    overallFit, admitFit, gpaFit, satFit, tier,
    programTier: pm.tier, programLabel: pm.label, programScore: pm.score,
  };
}


/* ─── one scale, one vocabulary ───
   This page used to describe the same thing two ways. The rings, list and
   counts said Reach / Match / Safety; the tiles, legend and chips said
   Cold / Warm / Hot on a blue→red ramp — so red meant "strong fit" here and
   "long shot" (rose Reach) one tab over. Worse, the tile labels came from a
   different score than the rings, so a school in the Safety ring could read
   "Warm". Colour and label now both derive from the tier, using the same
   rose / amber / emerald the list view already used, so they cannot disagree.
   `solid` backs white text (all ≥ 4.5:1); `rgb` is for text-free map dots. */
/** "Jan 2" → this application cycle's date (cycles start Aug 1). */
const MONTH_NUM: Record<string, number> = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
function cycleDate(monthDay: string): string {
  const [mon, day] = monthDay.trim().split(/\s+/);
  const m = MONTH_NUM[mon?.slice(0, 3)];
  const d = Number(day);
  if (!m || !d) return '';
  const now = new Date();
  const cycle = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  const year = m >= 8 ? cycle : cycle + 1;
  return `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/* Monochrome tiers: ink marks what needs attention. Reach is inked in, match
   is shaded graphite, safety is a plain card with an ink outline. (It used to
   be the other way round, which turned a strong student's grid into a wall
   of black and left the reaches, the schools to think hard about, faintest.)
   Red is deliberately not used: a reach is ambitious, not an error, and red
   pencil means "wrong" in this notebook. `bg`/`fg` are CSS and follow the
   theme; `rgb`/`rgbDark` are the radar's canvas colours. */
const TIER_STYLE: Record<'reach' | 'match' | 'safety', {
  label: string; bg: string; fg: string; rgb: [number, number, number]; rgbDark: [number, number, number];
}> = {
  reach:  { label: 'Reach',  bg: 'rgb(var(--ink))',  fg: 'rgb(var(--paper))', rgb: [28, 27, 25],    rgbDark: [240, 236, 227] },
  match:  { label: 'Match',  bg: 'rgb(107 104 99)',  fg: '#ffffff',           rgb: [107, 104, 99],  rgbDark: [150, 145, 136] },
  safety: { label: 'Safety', bg: 'rgb(var(--card))', fg: 'rgb(var(--ink))',   rgb: [255, 253, 248], rgbDark: [33, 32, 29] },
};
/** Inline style for anything filled with a tier: tiles, score squares, legend keys. */
const tierPaint = (t: HeatmapTile['tier']) => ({ backgroundColor: TIER_STYLE[t].bg, color: TIER_STYLE[t].fg });
const tierRGB = (t: HeatmapTile['tier'], dark = false) => (dark ? TIER_STYLE[t].rgbDark : TIER_STYLE[t].rgb);
const tierLabel = (t: HeatmapTile['tier']) => TIER_STYLE[t].label;

/* ──────────────────────── ADVICE ──────────────────────── */

function generateAdvice(tile: HeatmapTile, gpa: number, sat: number): string[] {
  const tips: string[] = [];
  const college = tile.college;
  const [sat25, sat75] = college.satRange;
  const satMid = Math.round((sat25 + sat75) / 2);
  if (tile.tier === 'reach') {
    if (tile.gpaFit < -0.3) tips.push(`Raise your GPA to ${Math.min(4.0, college.avgGPA + 0.05).toFixed(2)}+ to match ${college.name}'s average of ${college.avgGPA.toFixed(2)}.`);
    if (tile.satFit < -0.3) tips.push(`Aim for a ${Math.min(1600, satMid + 20)}+ SAT to be competitive (their median is ~${satMid}).`);
    if (college.acceptanceRate < 10) tips.push('Ultra-selective — strong essays, extracurriculars, and recommendations are critical.');
    tips.push('Consider applying Early Decision/Action to improve your odds.');
  } else if (tile.tier === 'match') {
    tips.push('You\'re competitive here. Focus on standout essays and demonstrated interest.');
    if (tile.satFit < 0) tips.push(`Boosting your SAT to ${Math.min(1600, sat + 40)}+ would shift this toward a safety school.`);
    if (tile.gpaFit < 0) tips.push('Strengthening your GPA this semester would improve your position.');
  } else {
    tips.push('Strong academic fit — focus your application on showing genuine interest and fit.');
    tips.push('Consider whether this school\'s culture and programs align with your goals.');
  }
  return tips;
}

/* ──────────────────────── SORT OPTIONS ──────────────────────── */

type SortKey = 'fit-desc' | 'fit-asc' | 'name' | 'acceptance' | 'program';
const sortOptions: { key: SortKey; label: string }[] = [
  { key: 'fit-desc', label: 'Best Fit First' },
  { key: 'fit-asc', label: 'Longest Shot First' },
  { key: 'name', label: 'A → Z' },
  { key: 'acceptance', label: 'Most Selective' },
  // Only offered once a major is chosen — see the sort control below.
  { key: 'program', label: 'Program Strength' },
];

/* ──────────────────────── RADAR LAYOUT ──────────────────────── */

function layoutRadarNodes(tiles: HeatmapTile[]): RadarNode[] {
  const groups: Record<string, HeatmapTile[]> = { safety: [], match: [], reach: [] };
  tiles.forEach(t => groups[t.tier].push(t));

  const config = [
    { tier: 'safety', baseR: 110, bandWidth: 40, ring: 0 },
    { tier: 'match', baseR: 210, bandWidth: 40, ring: 1 },
    { tier: 'reach', baseR: 300, bandWidth: 40, ring: 2 },
  ];

  const nodes: RadarNode[] = [];

  for (const { tier, baseR, bandWidth, ring } of config) {
    const group = [...groups[tier]].sort((a, b) => b.overallFit - a.overallFit);
    const count = group.length;
    if (!count) continue;

    const rows = count > 30 ? 3 : count > 15 ? 2 : 1;

    group.forEach((tile, i) => {
      const row = i % rows;
      const indexInRow = Math.floor(i / rows);
      const countInRow = Math.ceil(count / rows);
      const angle = (indexInRow / countInRow) * Math.PI * 2 - Math.PI / 2;
      const rowOffset = rows === 1 ? 0 : ((row / (rows - 1)) - 0.5) * bandWidth;
      const jitterR = Math.sin(i * 127.1 + 311.7) * 6;
      const jitterA = Math.cos(i * 269.5 + 183.3) * 0.02;
      const r = baseR + rowOffset + jitterR;

      nodes.push({
        tile,
        x: Math.cos(angle + jitterA) * r,
        y: Math.sin(angle + jitterA) * r,
        baseRadius: 5 + (tile.overallFit / 100) * 4,
        ring,
      });
    });
  }

  return nodes;
}

/* ──────────────────────── RADAR VIEW COMPONENT ──────────────────────── */

function RadarView({
  tiles,
  onSelect,
}: {
  tiles: HeatmapTile[];
  onSelect: (t: HeatmapTile) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredTile, setHoveredTile] = useState<HeatmapTile | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const nodes = useMemo(() => layoutRadarNodes(tiles), [tiles]);

  const cameraRef = useRef({
    panX: 0,
    panY: 0,
    zoom: 1,
    targetZoom: 1,
    isDragging: false,
    lastX: 0,
    lastY: 0,
    dragDistance: 0,
  });

  const screenNodesRef = useRef<{ sx: number; sy: number; radius: number; node: RadarNode }[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf: number;
    const startTime = performance.now();

    function resize() {
      if (!canvas || !container) return;
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener('resize', resize);

    function toScreen(wx: number, wy: number): [number, number] {
      const rect = container!.getBoundingClientRect();
      const cam = cameraRef.current;
      const baseScale = Math.min(rect.width, rect.height) / 750;
      const scale = baseScale * cam.zoom;
      return [
        rect.width / 2 + (wx + cam.panX) * scale,
        rect.height / 2 + (wy + cam.panY) * scale,
      ];
    }

    function screenRadius(r: number): number {
      const rect = container!.getBoundingClientRect();
      const baseScale = Math.min(rect.width, rect.height) / 750;
      // Clamp: a transiently negative/zero zoom must never produce a negative
      // radius — canvas arc() THROWS on negative radii, and one bad frame
      // would otherwise kill the animation loop.
      return Math.max(0, r * baseScale * cameraRef.current.zoom);
    }

    function render(timestamp: number) {
      // Schedule the next frame FIRST so a single bad frame (e.g. a canvas
      // exception) skips rather than freezing the radar forever.
      raf = requestAnimationFrame(render);
      if (!canvas || !ctx || !container) return;
      const rect = container.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const cam = cameraRef.current;
      // Clamp: the first rAF timestamp can precede startTime (it is the frame's
      // vsync time), and a negative elapsed propagates into negative arc radii
      // via the pulse-ring phase — which throws and froze the radar.
      const elapsed = Math.max(0, (timestamp - startTime) / 1000);

      cam.zoom += (cam.targetZoom - cam.zoom) * 0.12;
      cam.zoom = Math.max(0.05, cam.zoom);

      const entrance = Math.min(1, elapsed / 1.0);
      const eased = 1 - Math.pow(1 - entrance, 3);

      // Background — theme-aware (checked per frame so the radar follows the
      // light/dark toggle instantly, mid-animation)
      const isDark = document.documentElement.classList.contains('dark');
      ctx.fillStyle = isDark ? '#181714' : '#ffffff';
      ctx.fillRect(0, 0, w, h);

      const [ccx, ccy] = toScreen(0, 0);

      // Subtle radial grid
      const gridRadii = [60, 120, 180, 240, 300, 360];
      for (const gr of gridRadii) {
        const sr = screenRadius(gr);
        if (sr < 3) continue;
        ctx.beginPath();
        ctx.arc(ccx, ccy, sr, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(166,161,154,0.15)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Cross axes
      ctx.strokeStyle = 'rgba(166,161,154,0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, ccy);
      ctx.lineTo(w, ccy);
      ctx.moveTo(ccx, 0);
      ctx.lineTo(ccx, h);
      ctx.stroke();

      // Diagonal axes
      const diagLen = Math.max(w, h);
      ctx.beginPath();
      ctx.moveTo(ccx - diagLen, ccy - diagLen);
      ctx.lineTo(ccx + diagLen, ccy + diagLen);
      ctx.moveTo(ccx + diagLen, ccy - diagLen);
      ctx.lineTo(ccx - diagLen, ccy + diagLen);
      ctx.stroke();

      // Zone bands — filled circles outer to inner
      const zones = isDark
        ? [
            { r: 345, fill: 'rgba(240,236,227,0.04)', stroke: 'rgba(240,236,227,0.22)', label: 'Reach', labelColor: '#ccc8c0' },
            { r: 255, fill: 'rgba(182,176,169,0.08)', stroke: 'rgba(204,200,192,0.25)', label: 'Match', labelColor: '#ccc8c0' },
            { r: 155, fill: 'rgba(167,162,155,0.09)', stroke: 'rgba(192,186,179,0.25)', label: 'Safety', labelColor: '#c0bab3' },
          ]
        : [
            { r: 345, fill: 'rgba(28,27,25,0.03)', stroke: 'rgba(28,27,25,0.2)', label: 'Reach', labelColor: '#6b6863' },
            { r: 255, fill: 'rgba(182,176,169,0.06)', stroke: 'rgba(182,176,169,0.2)', label: 'Match', labelColor: '#6b6863' },
            { r: 155, fill: 'rgba(167,162,155,0.07)', stroke: 'rgba(167,162,155,0.2)', label: 'Safety', labelColor: '#6b6863' },
          ];

      for (const z of zones) {
        const sr = screenRadius(z.r);
        ctx.beginPath();
        ctx.arc(ccx, ccy, sr, 0, Math.PI * 2);
        ctx.fillStyle = z.fill;
        ctx.fill();
      }

      for (const z of zones) {
        const sr = screenRadius(z.r);
        ctx.beginPath();
        ctx.arc(ccx, ccy, sr, 0, Math.PI * 2);
        ctx.setLineDash([6, 8]);
        ctx.strokeStyle = z.stroke;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);

        if (cam.zoom > 0.3) {
          const fontSize = Math.max(9, Math.min(12, 11 * cam.zoom));
          ctx.font = `600 ${fontSize}px "Inter", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.globalAlpha = 0.4;
          ctx.fillStyle = z.labelColor;
          ctx.fillText(z.label, ccx, ccy - sr + fontSize + 4);
          ctx.globalAlpha = 1;
        }
      }

      // Scanning sweep line (radar animation)
      const sweepAngle = elapsed * 0.4;
      const sweepLen = screenRadius(360);
      const sweepGrad = ctx.createLinearGradient(
        ccx, ccy,
        ccx + Math.cos(sweepAngle) * sweepLen,
        ccy + Math.sin(sweepAngle) * sweepLen
      );
      sweepGrad.addColorStop(0, 'rgba(122,119,113,0.08)');
      sweepGrad.addColorStop(1, 'rgba(122,119,113,0)');
      ctx.beginPath();
      ctx.moveTo(ccx, ccy);
      ctx.lineTo(
        ccx + Math.cos(sweepAngle) * sweepLen,
        ccy + Math.sin(sweepAngle) * sweepLen
      );
      ctx.strokeStyle = sweepGrad;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Sweep cone (subtle fill behind sweep line)
      ctx.beginPath();
      ctx.moveTo(ccx, ccy);
      ctx.arc(ccx, ccy, sweepLen, sweepAngle - 0.3, sweepAngle, false);
      ctx.closePath();
      const coneGrad = ctx.createRadialGradient(ccx, ccy, 0, ccx, ccy, sweepLen);
      coneGrad.addColorStop(0, 'rgba(122,119,113,0.04)');
      coneGrad.addColorStop(1, 'rgba(122,119,113,0)');
      ctx.fillStyle = coneGrad;
      ctx.fill();

      // Connection lines for saved schools
      for (const node of nodes) {
        if (!node.tile.isSaved) continue;
        const [sx, sy] = toScreen(node.x * eased, node.y * eased);
        const grad = ctx.createLinearGradient(ccx, ccy, sx, sy);
        grad.addColorStop(0, 'rgba(122,119,113,0.08)');
        grad.addColorStop(1, 'rgba(122,119,113,0.2)');
        ctx.beginPath();
        ctx.moveTo(ccx, ccy);
        ctx.lineTo(sx, sy);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      // Draw nodes
      const screenNodes: typeof screenNodesRef.current = [];

      for (const node of nodes) {
        const nx = node.x * eased;
        const ny = node.y * eased;
        const [sx, sy] = toScreen(nx, ny);

        if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;

        const [r, g, b] = tierRGB(node.tile.tier, isDark);
        const radius = screenRadius(node.baseRadius) * eased;
        const fitNorm = node.tile.overallFit / 100;

        const breathe = 1 + 0.03 * Math.sin(elapsed * 1.2 + node.ring * 2 + node.tile.overallFit * 0.05);
        const finalRadius = Math.max(2, radius * breathe);

        screenNodes.push({ sx, sy, radius: finalRadius, node });

        // Glow
        const glowR = finalRadius * (1.8 + fitNorm * 0.8);
        const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, glowR);
        glow.addColorStop(0, `rgba(${r},${g},${b},${0.12 + fitNorm * 0.08})`);
        glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
        ctx.fill();

        // Dot
        ctx.beginPath();
        ctx.arc(sx, sy, finalRadius, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = isDark ? 'rgba(240,236,227,0.55)' : 'rgba(28,27,25,0.7)';
        ctx.stroke();

        // Tiny specular
        if (finalRadius > 3) {
          ctx.beginPath();
          ctx.arc(sx - finalRadius * 0.2, sy - finalRadius * 0.25, finalRadius * 0.35, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.fill();
        }

        // Saved school ring
        if (node.tile.isSaved) {
          ctx.beginPath();
          ctx.arc(sx, sy, finalRadius + 3, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(122,119,113,${0.45 + 0.2 * Math.sin(elapsed * 2)})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        // Labels when zoomed
        if (cam.zoom > 1.2 && finalRadius > 4) {
          const labelAlpha = Math.min(0.75, (cam.zoom - 1.2) * 1.5);
          ctx.font = `500 ${Math.max(8, Math.min(11, 9 * cam.zoom))}px "Inter", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = isDark ? `rgba(225,219,211,${labelAlpha})` : `rgba(43,40,38,${labelAlpha})`;
          ctx.fillText(node.tile.college.name, sx, sy + finalRadius + 11);
        }
      }

      screenNodesRef.current = screenNodes;

      // Center "YOU" marker
      // Pulse rings
      for (let ring = 0; ring < 3; ring++) {
        const phase = ((elapsed * 0.4 + ring * 0.33) % 1);
        const ringR = phase * 25 * Math.max(1, cam.zoom * 0.7);
        ctx.globalAlpha = (1 - phase) * 0.12;
        ctx.beginPath();
        ctx.arc(ccx, ccy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = '#99958e';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      const youR = Math.max(4, 5 * cam.zoom);
      const youGrad = ctx.createRadialGradient(ccx - 1, ccy - 1, 0, ccx, ccy, youR);
      youGrad.addColorStop(0, '#c3beb7');
      youGrad.addColorStop(0.5, '#99958e');
      youGrad.addColorStop(1, '#7a7771');
      ctx.fillStyle = youGrad;
      ctx.beginPath();
      ctx.arc(ccx, ccy, youR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(ccx - youR * 0.2, ccy - youR * 0.3, youR * 0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = `bold ${Math.max(9, Math.min(11, 10 * cam.zoom))}px "Inter", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(122,119,113,0.7)';
      ctx.fillText('YOU', ccx, ccy + youR + 13);
    }

    raf = requestAnimationFrame(render);

    // Mouse handlers
    function handleMouseDown(e: MouseEvent) {
      const cam = cameraRef.current;
      cam.isDragging = true;
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      cam.dragDistance = 0;
    }

    function handleMouseMove(e: MouseEvent) {
      const cam = cameraRef.current;
      if (!cam.isDragging) {
        if (!container) return;
        const rect = container.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        let closest: typeof screenNodesRef.current[0] | null = null;
        let closestDist = Infinity;

        for (const p of screenNodesRef.current) {
          const dx = p.sx - mx;
          const dy = p.sy - my;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const hitR = Math.max(14, p.radius + 4);
          if (dist < hitR && dist < closestDist) {
            closest = p;
            closestDist = dist;
          }
        }

        if (closest) {
          setHoveredTile(closest.node.tile);
          setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
          canvas!.style.cursor = 'pointer';
        } else {
          setHoveredTile(null);
          canvas!.style.cursor = 'grab';
        }
        return;
      }

      canvas!.style.cursor = 'grabbing';
      const dx = e.clientX - cam.lastX;
      const dy = e.clientY - cam.lastY;
      cam.dragDistance += Math.abs(dx) + Math.abs(dy);
      const rect = container!.getBoundingClientRect();
      const baseScale = Math.min(rect.width, rect.height) / 750;
      const scale = baseScale * cam.zoom;
      cam.panX += dx / scale;
      cam.panY += dy / scale;
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
    }

    function handleMouseUp(e: MouseEvent) {
      const cam = cameraRef.current;
      const wasDrag = cam.dragDistance > 5;
      cam.isDragging = false;

      if (!wasDrag && container) {
        const rect = container.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        let closest: typeof screenNodesRef.current[0] | null = null;
        let closestDist = Infinity;
        for (const p of screenNodesRef.current) {
          const dx = p.sx - mx;
          const dy = p.sy - my;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < closestDist) {
            closest = p;
            closestDist = dist;
          }
        }
        const maxHitDist = Math.max(16, Math.min(30, 20 * cam.zoom));
        if (closest && closestDist <= maxHitDist) {
          onSelect(closest.node.tile);
        }
      }

      canvas!.style.cursor = 'grab';
    }

    function handleWheel(e: WheelEvent) {
      e.preventDefault();
      const cam = cameraRef.current;
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const zoomFactor = 1 - delta * 0.0015;
      cam.targetZoom = Math.max(0.4, Math.min(4, cam.targetZoom * zoomFactor));
    }

    // Touch
    let touchDist = 0;

    function handleTouchStart(e: TouchEvent) {
      if (e.touches.length === 1) {
        const cam = cameraRef.current;
        cam.isDragging = true;
        cam.lastX = e.touches[0].clientX;
        cam.lastY = e.touches[0].clientY;
        cam.dragDistance = 0;
      } else if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        touchDist = Math.sqrt(dx * dx + dy * dy);
      }
    }

    function handleTouchMove(e: TouchEvent) {
      e.preventDefault();
      const cam = cameraRef.current;
      if (e.touches.length === 1 && cam.isDragging) {
        const dx = e.touches[0].clientX - cam.lastX;
        const dy = e.touches[0].clientY - cam.lastY;
        cam.dragDistance += Math.abs(dx) + Math.abs(dy);
        const rect = container!.getBoundingClientRect();
        const baseScale = Math.min(rect.width, rect.height) / 750;
        const scale = baseScale * cam.zoom;
        cam.panX += dx / scale;
        cam.panY += dy / scale;
        cam.lastX = e.touches[0].clientX;
        cam.lastY = e.touches[0].clientY;
      } else if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const newDist = Math.sqrt(dx * dx + dy * dy);
        if (touchDist > 0) {
          cam.targetZoom = Math.max(0.4, Math.min(4, cam.targetZoom * (newDist / touchDist)));
        }
        touchDist = newDist;
      }
    }

    function handleTouchEnd(e: TouchEvent) {
      const cam = cameraRef.current;
      const wasDrag = cam.dragDistance > 10;
      cam.isDragging = false;

      if (!wasDrag && container && e.changedTouches.length > 0) {
        const rect = container.getBoundingClientRect();
        const mx = e.changedTouches[0].clientX - rect.left;
        const my = e.changedTouches[0].clientY - rect.top;
        let closest: typeof screenNodesRef.current[0] | null = null;
        let closestDist = Infinity;
        for (const p of screenNodesRef.current) {
          const dx = p.sx - mx;
          const dy = p.sy - my;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < closestDist) {
            closest = p;
            closestDist = dist;
          }
        }
        const maxHitDist = Math.max(20, Math.min(35, 24 * cam.zoom));
        if (closest && closestDist <= maxHitDist) {
          onSelect(closest.node.tile);
        }
      }
    }

    canvas.addEventListener('mousedown', handleMouseDown);
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('mouseleave', () => { cameraRef.current.isDragging = false; setHoveredTile(null); });
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('mousedown', handleMouseDown);
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
    };
  }, [nodes, onSelect]);

  return (
    <div ref={containerRef} className="relative rounded-2xl overflow-hidden select-none border border-slate-100" style={{ height: 'clamp(400px, 60vh, 650px)' }}>
      <canvas ref={canvasRef} className="w-full h-full" style={{ cursor: 'grab' }} />

      {/* Hover tooltip */}
      {hoveredTile && (
        <div
          className="absolute pointer-events-none z-10 transition-opacity duration-150"
          style={{
            left: Math.min(tooltipPos.x + 16, (containerRef.current?.offsetWidth || 300) - 240),
            top: Math.max(8, tooltipPos.y - 40),
          }}
        >
          <div className="bg-white rounded-xl px-3.5 py-2.5 border border-slate-100 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-lg border-[1.5px] border-ink flex items-center justify-center font-bold text-xs shrink-0"
                style={tierPaint(hoveredTile.tier)}
              >
                {hoveredTile.overallFit}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">{hoveredTile.college.name}</p>
                <p className="text-[10px] text-slate-400">
                  {hoveredTile.college.acceptanceRate}% accept &middot; {hoveredTile.college.satRange[0]}-{hoveredTile.college.satRange[1]} SAT
                  &middot; <span className="font-semibold text-primary">{tierLabel(hoveredTile.tier)}</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Legend overlay */}
      <div className="absolute bottom-4 left-4 flex flex-col gap-1.5 pointer-events-none">
        <div className="bg-white rounded-lg px-2.5 py-2 border border-slate-100 shadow-sm">
          <div className="flex items-center gap-2 text-[10px] mb-1">
            <div className="w-2.5 h-2.5 rounded-full border border-ink" style={{ backgroundColor: TIER_STYLE.safety.bg }} />
            <span className="text-slate-500">Safety (inner)</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] mb-1">
            <div className="w-2.5 h-2.5 rounded-full border border-ink" style={{ backgroundColor: TIER_STYLE.match.bg }} />
            <span className="text-slate-500">Match (middle)</span>
          </div>
          <div className="flex items-center gap-2 text-[10px]">
            <div className="w-2.5 h-2.5 rounded-full border border-ink" style={{ backgroundColor: TIER_STYLE.reach.bg }} />
            <span className="text-slate-500">Reach (outer)</span>
          </div>
        </div>
      </div>

      {/* Zoom controls */}
      <div className="absolute top-4 left-4 flex flex-col gap-1.5">
        <button
          onClick={() => { cameraRef.current.targetZoom = Math.min(4, cameraRef.current.targetZoom * 1.4); }}
          className="w-8 h-8 rounded-lg bg-white border border-slate-100 text-slate-500 hover:text-slate-700 hover:bg-slate-50 transition-all flex items-center justify-center text-lg font-medium shadow-sm"
        >
          +
        </button>
        <button
          onClick={() => { cameraRef.current.targetZoom = Math.max(0.4, cameraRef.current.targetZoom / 1.4); }}
          className="w-8 h-8 rounded-lg bg-white border border-slate-100 text-slate-500 hover:text-slate-700 hover:bg-slate-50 transition-all flex items-center justify-center text-lg font-medium shadow-sm"
        >
          −
        </button>
        <button
          onClick={() => { cameraRef.current.targetZoom = 1; cameraRef.current.panX = 0; cameraRef.current.panY = 0; }}
          className="w-8 h-8 rounded-lg bg-white border border-slate-100 text-slate-500 hover:text-slate-700 hover:bg-slate-50 transition-all flex items-center justify-center shadow-sm"
          title="Reset view"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>

      {/* Controls hint */}
      <div className="absolute bottom-4 right-4 text-[10px] text-slate-400 pointer-events-none text-right">
        <p>Drag to pan &middot; Scroll to zoom</p>
        <p>Click a dot to explore</p>
      </div>

      {/* School count */}
      <div className="absolute top-4 right-4 pointer-events-none">
        <div className="bg-white rounded-lg px-2.5 py-1 border border-slate-100 shadow-sm">
          <span className="text-[10px] text-slate-500 font-medium tabular-nums">
            {tiles.length} schools
          </span>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────── TRENDS DATA ──────────────────────── */

const ADMISSIONS_DATA = [
  // Sources: CDC NVSS births (→ +18yr = college year), WICHE projections, Common App end-of-season reports, IIE Open Doors
  { year: 2022, label: "'22–'23", birthCohort: 4112, hsGrads: 3740, commonAppVolume: 8569, intlStudents: 1057, appsPerStudent: 6.41, actual: true },
  { year: 2023, label: "'23–'24", birthCohort: 4138, hsGrads: 3790, commonAppVolume: 9472, intlStudents: 1127, appsPerStudent: 6.64, actual: true },
  { year: 2024, label: "'24–'25", birthCohort: 4266, hsGrads: 3870, commonAppVolume: 10194, intlStudents: 1178, appsPerStudent: 6.80, actual: true },
  { year: 2025, label: "'25–'26", birthCohort: 4316, hsGrads: 3900, commonAppVolume: 10700, intlStudents: 1170, appsPerStudent: 6.90, actual: false },
  { year: 2026, label: "'26–'27", birthCohort: 4248, hsGrads: 3830, commonAppVolume: 10900, intlStudents: 1160, appsPerStudent: 7.00, actual: false },
  { year: 2027, label: "'27–'28", birthCohort: 4131, hsGrads: 3720, commonAppVolume: 10800, intlStudents: 1150, appsPerStudent: 7.05, actual: false },
  { year: 2028, label: "'28–'29", birthCohort: 3999, hsGrads: 3600, commonAppVolume: 10500, intlStudents: 1140, appsPerStudent: 7.10, actual: false },
  { year: 2029, label: "'29–'30", birthCohort: 3954, hsGrads: 3560, commonAppVolume: 10200, intlStudents: 1130, appsPerStudent: 7.10, actual: false },
  { year: 2030, label: "'30–'31", birthCohort: 3953, hsGrads: 3540, commonAppVolume: 10000, intlStudents: 1120, appsPerStudent: 7.15, actual: false },
  { year: 2031, label: "'31–'32", birthCohort: 3933, hsGrads: 3510, commonAppVolume: 9800, intlStudents: 1110, appsPerStudent: 7.15, actual: false },
];

type TrendMetric = 'pool' | 'apps' | 'intl';

const TREND_CONFIGS: Record<TrendMetric, { label: string; description: string; barKey: string; maxKey: string; color: string; colorDark: string; format: (v: number) => string }> = {
  pool: {
    label: 'Applicant Pool Size',
    description: 'HS graduates + international students entering the applicant pool each year',
    barKey: 'pool',
    maxKey: 'pool',
    color: '#9e9a93',
    colorDark: '#8c8781',
    format: (v: number) => `${(v / 1000).toFixed(1)}M`,
  },
  apps: {
    label: 'Application Volume',
    description: 'Total Common App applications submitted per cycle (thousands)',
    barKey: 'commonAppVolume',
    maxKey: 'commonAppVolume',
    color: '#a7a29b',
    colorDark: '#87837d',
    format: (v: number) => `${(v / 1000).toFixed(1)}M`,
  },
  intl: {
    label: 'Domestic vs International',
    description: 'Domestic HS grads (orange) overlaid with international enrollment (green)',
    barKey: 'split',
    maxKey: 'split',
    color: '#9e9a93',
    colorDark: '#8c8781',
    format: (v: number) => `${(v / 1000).toFixed(1)}M`,
  },
};

function TrendsView() {
  const [metric, setMetric] = useState<TrendMetric>('pool');
  const config = TREND_CONFIGS[metric];

  const enriched = useMemo(() => {
    return ADMISSIONS_DATA.map(d => ({
      ...d,
      pool: d.hsGrads + d.intlStudents,
    }));
  }, []);

  const peakYear = enriched.reduce((best, d) => (d.pool > best.pool ? d : best), enriched[0]);
  const currentYear = enriched.find(d => d.year === 2025)!;
  const lastYear = enriched[enriched.length - 1];
  const poolDrop = (((lastYear.pool - peakYear.pool) / peakYear.pool) * 100).toFixed(1);

  const getBarValue = (d: typeof enriched[0]): number => {
    if (metric === 'pool') return d.pool;
    if (metric === 'apps') return d.commonAppVolume;
    return d.hsGrads + d.intlStudents;
  };

  const maxVal = Math.max(...enriched.map(getBarValue));

  return (
    <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
      {/* Header */}
      <div className="p-5 pb-0">
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center shadow-sm">
              <Ico icon={TrendUp} size={22} className="text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-display text-primary">Admissions Forecast</h2>
              <p className="text-xs text-slate-400 mt-0.5">10-year outlook based on CDC birth data, WICHE projections &amp; Common App trends</p>
            </div>
          </div>

          {/* Metric toggle */}
          <div className="flex items-center bg-slate-100 rounded-lg p-0.5 gap-0.5">
            {(Object.keys(TREND_CONFIGS) as TrendMetric[]).map(key => (
              <button
                key={key}
                onClick={() => setMetric(key)}
                className={`px-3 py-1.5 rounded-md text-[11px] font-semibold transition-all ${
                  metric === key
                    ? 'bg-white text-primary shadow-sm'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {key === 'pool' ? 'Pool Size' : key === 'apps' ? 'App Volume' : 'Dom. vs Intl.'}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-500 mt-3 mb-1">{config.description}</p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-3 gap-3 px-5 py-3">
        <div className="text-center p-2.5 rounded-xl bg-orange-50/60">
          <div className="text-lg font-bold text-orange-600 tabular-nums">{currentYear.hsGrads.toLocaleString()}K</div>
          <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">2025 HS Grads</div>
          <div className="text-[10px] text-orange-500 font-semibold mt-0.5">Peak Year</div>
        </div>
        <div className="text-center p-2.5 rounded-xl bg-emerald-50/60">
          <div className="text-lg font-bold text-emerald-600 tabular-nums">{currentYear.intlStudents.toLocaleString()}K</div>
          <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">Intl. Students</div>
          <div className="text-[10px] text-emerald-500 font-semibold mt-0.5">Record High</div>
        </div>
        <div className="text-center p-2.5 rounded-xl bg-rose-50/60">
          <div className="text-lg font-bold text-rose-600 tabular-nums">{poolDrop}%</div>
          <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">Pool Drop by '31</div>
          <div className="text-[10px] text-rose-500 font-semibold mt-0.5">Demographic Cliff</div>
        </div>
      </div>

      {/* Histogram */}
      <div className="px-5 pb-2">
        <div className="flex items-end gap-1.5 sm:gap-2" style={{ height: '220px' }}>
          {enriched.map((d, i) => {
            const barVal = getBarValue(d);
            const pct = (barVal / maxVal) * 100;
            const isCurrentYear = d.year === 2025;
            const isPeak = d.pool === peakYear.pool && metric === 'pool';

            if (metric === 'intl') {
              const totalVal = d.hsGrads + d.intlStudents;
              const totalPct = (totalVal / maxVal) * 100;
              const domesticPct = (d.hsGrads / totalVal) * totalPct;
              const intlPct = (d.intlStudents / totalVal) * totalPct;

              return (
                <div key={d.year} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group relative">
                  {/* Tooltip */}
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none">
                    <div className="bg-slate-800 text-white rounded-lg px-2.5 py-1.5 text-[10px] whitespace-nowrap shadow-lg">
                      <div className="font-semibold">{d.label}</div>
                      <div className="text-orange-300">Domestic: {d.hsGrads.toLocaleString()}K</div>
                      <div className="text-emerald-300">International: {d.intlStudents.toLocaleString()}K</div>
                      {!d.actual && <div className="text-white/40 mt-0.5">Projected</div>}
                    </div>
                  </div>
                  <div className="w-full flex flex-col items-stretch" style={{ height: `${totalPct}%` }}>
                    <div
                      className="w-full rounded-t-md transition-all duration-500"
                      style={{ height: `${intlPct / totalPct * 100}%`, backgroundColor: '#a7a29b', opacity: d.actual ? 1 : 0.5 }}
                    />
                    <div
                      className="w-full rounded-b-md transition-all duration-500"
                      style={{ height: `${domesticPct / totalPct * 100}%`, backgroundColor: '#9e9a93', opacity: d.actual ? 1 : 0.5 }}
                    />
                  </div>
                  <span className={`text-[9px] sm:text-[10px] tabular-nums shrink-0 ${isCurrentYear ? 'font-bold text-primary' : 'text-slate-400'}`}>{d.label}</span>
                </div>
              );
            }

            return (
              <div key={d.year} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group relative">
                {/* Tooltip */}
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none">
                  <div className="bg-slate-800 text-white rounded-lg px-2.5 py-1.5 text-[10px] whitespace-nowrap shadow-lg">
                    <div className="font-semibold">{d.label}</div>
                    <div>{config.format(barVal)}</div>
                    {metric === 'pool' && <div className="text-white/50">HS: {d.hsGrads}K + Intl: {d.intlStudents}K</div>}
                    {metric === 'apps' && <div className="text-white/50">{d.appsPerStudent} apps/student</div>}
                    {!d.actual && <div className="text-white/40 mt-0.5">Projected</div>}
                  </div>
                </div>
                {isPeak && (
                  <div className="text-[8px] text-orange-500 font-bold uppercase tracking-wider mb-0.5">Peak</div>
                )}
                <div
                  className={`w-full rounded-t-md transition-all duration-500 ${isCurrentYear ? 'ring-2 ring-primary/20 ring-offset-1' : ''}`}
                  style={{
                    height: `${pct}%`,
                    backgroundColor: metric === 'apps' ? config.color : config.color,
                    opacity: d.actual ? 1 : 0.5,
                    background: d.actual
                      ? `linear-gradient(to top, ${config.colorDark}, ${config.color})`
                      : `repeating-linear-gradient(135deg, ${config.color}22 0px, ${config.color}22 4px, ${config.color}44 4px, ${config.color}44 8px)`,
                  }}
                />
                <span className={`text-[9px] sm:text-[10px] tabular-nums shrink-0 ${isCurrentYear ? 'font-bold text-primary' : 'text-slate-400'}`}>{d.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend & insights */}
      <div className="px-5 pb-5 pt-2">
        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mb-3">
          {metric === 'intl' ? (
            <>
              <div className="flex items-center gap-1.5 text-[10px]">
                <div className="w-3 h-3 rounded-sm bg-orange-500" />
                <span className="text-slate-500">Domestic HS Graduates</span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px]">
                <div className="w-3 h-3 rounded-sm bg-emerald-500" />
                <span className="text-slate-500">International Students</span>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-1.5 text-[10px]">
              <div className="w-3 h-3 rounded-sm" style={{ background: `linear-gradient(to top, ${config.colorDark}, ${config.color})` }} />
              <span className="text-slate-500">Actual</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 text-[10px]">
            <div className="w-3 h-3 rounded-sm" style={{ background: `repeating-linear-gradient(135deg, ${metric === 'intl' ? '#9e9a93' : config.color}22 0px, ${metric === 'intl' ? '#9e9a93' : config.color}22 4px, ${metric === 'intl' ? '#9e9a93' : config.color}44 4px, ${metric === 'intl' ? '#9e9a93' : config.color}44 8px)` }} />
            <span className="text-slate-500">Projected</span>
          </div>
        </div>

        {/* Insight cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex gap-2.5 p-3 rounded-xl bg-amber-50/60 border border-amber-100">
            <div className="shrink-0 w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" />
              </svg>
            </div>
            <div>
              <p className="text-[11px] font-bold text-amber-800">The Demographic Cliff</p>
              <p className="text-[10px] text-amber-700/70 leading-relaxed mt-0.5">
                2007 birth peak (4.3M) hits college in 2025. After that, each class shrinks — 363K fewer students by 2030. Source: CDC NVSS, WICHE.
              </p>
            </div>
          </div>
          <div className="flex gap-2.5 p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
            <div className="shrink-0 w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-[11px] font-bold text-emerald-800">What This Means For You</p>
              <p className="text-[10px] text-emerald-700/70 leading-relaxed mt-0.5">
                Less competition at most schools post-2026. But top-25 schools stay ultra-competitive — apps/student rose 47% since 2014 (Common App).
              </p>
            </div>
          </div>
        </div>

        {/* Source attribution */}
        <p className="text-[9px] text-slate-300 mt-3">
          Sources: CDC National Vital Statistics System &middot; WICHE Knocking at the College Door (11th Ed.) &middot; Common App End-of-Season Reports &middot; IIE Open Doors
        </p>
      </div>
    </div>
  );
}

/* ──────────────────────── MAIN COMPONENT ──────────────────────── */

export default function CollegeHeatmapPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [gpa, setGpa] = useState(3.5);
  const [sat, setSat] = useState(1200);
  const [act, setAct] = useState(0);
  const [viewMode, setViewMode] = useState<'grid' | 'galaxy' | 'list' | 'trends'>('list');
  const sliderDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedTile, setSelectedTile] = useState<HeatmapTile | null>(null);
  useEscapeKey(!!selectedTile, () => setSelectedTile(null));
  const [savedSchools, setSavedSchools] = useState<Set<string>>(new Set());
  const [sortKey, setSortKey] = useState<SortKey>('fit-desc');
  const [filterTier, setFilterTier] = useState<'' | 'safety' | 'match' | 'reach'>('');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [majorId, setMajorId] = useState<string>('');
  // Default ON: picking a major should visibly change the map, which is the
  // whole point. Students can widen back out with the toggle.
  const [strongOnly, setStrongOnly] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [listSearch, setListSearch] = useState('');
  const [listTypeFilter, setListTypeFilter] = useState<'Private' | 'Public' | ''>('');
  const [listSizeFilter, setListSizeFilter] = useState<'Small' | 'Medium' | 'Large' | ''>('');
  const [listStrengthFilter, setListStrengthFilter] = useState('');
  const [listStateFilter, setListStateFilter] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // The list shows 25 schools at a time. All 170 at once made a page over
  // 20,000px tall, and most students look at the first screenful anyway.
  const [listLimit, setListLimit] = useState(25);
  // True until the student has a GPA on file: tiers then rest on a sample.
  const [sampleStats, setSampleStats] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/login');
  }, [status, router]);

  useEffect(() => {
    let localApps: any[] = [];
    try {
      const stored = localStorage.getItem('admitsonly_applications');
      if (stored) localApps = JSON.parse(stored);
    } catch {}
    if (localApps.length > 0) {
      setSavedSchools(new Set(localApps.map((a: any) => a.name.toLowerCase())));
    }
    fetch('/api/applications').then(r => r.ok ? r.json() : null).then(data => {
      if (data?.applications?.length) {
        setSavedSchools(new Set(data.applications.map((a: any) => a.name.toLowerCase())));
      }
    }).catch(() => {});

    if (status === 'authenticated' && !profileLoaded) {
      fetch('/api/college-match')
        .then(r => r.json())
        .then(data => {
          setSampleStats(!data?.studentStats?.gpa);
          if (data.studentStats) {
            setGpa(data.studentStats.gpa || 3.5);
            // No score means test-optional, not a pretend 1200.
            setSat(data.studentStats.totalSAT || 0);
            if (data.studentStats.actScore) setAct(data.studentStats.actScore);
          }
          setProfileLoaded(true);
        })
        .catch(() => setProfileLoaded(true));
    }
  }, [status, profileLoaded]);

  const bestSAT = useMemo(() => {
    const actEquiv = act > 0 ? actToSat(act) : 0;
    return Math.max(sat, actEquiv);
  }, [sat, act]);

  const selectedMajor = useMemo(() => getMajor(majorId), [majorId]);
  const hasTestScore = bestSAT > 0;

  const tiles = useMemo<HeatmapTile[]>(() => {
    return colleges.map(college => {
      const match = computeMatch(gpa, bestSAT, college, selectedMajor, hasTestScore);
      return { college, ...match, isSaved: savedSchools.has(college.name.toLowerCase()) };
    });
  }, [gpa, bestSAT, savedSchools, selectedMajor, hasTestScore]);

  const visibleTiles = useMemo(() => {
    let result = [...tiles];
    if (filterTier) result = result.filter(t => t.tier === filterTier);
    if (showSavedOnly) result = result.filter(t => t.isSaved);
    // A chosen major genuinely reshapes the map: by default only schools with
    // a real program signal survive. Saved schools are always kept so a
    // student never loses sight of their own list.
    if (selectedMajor && strongOnly) {
      result = result.filter(t => t.programTier !== 'unknown' || t.isSaved);
    }
    switch (sortKey) {
      case 'fit-desc': result.sort((a, b) => b.overallFit - a.overallFit); break;
      case 'fit-asc': result.sort((a, b) => a.overallFit - b.overallFit); break;
      case 'name': result.sort((a, b) => a.college.name.localeCompare(b.college.name)); break;
      case 'acceptance': result.sort((a, b) => a.college.acceptanceRate - b.college.acceptanceRate); break;
      case 'program':
        // Strongest program first, then admissions fit as the tie-breaker.
        result.sort((a, b) => (b.programScore ?? -1) - (a.programScore ?? -1) || b.admitFit - a.admitFit);
        break;
    }
    return result;
  }, [tiles, filterTier, showSavedOnly, sortKey, selectedMajor, strongOnly]);

  /* The pool a student is actually choosing from: all colleges normally, or
     just those with a program signal once a major narrows the map. Tier and
     header counts read from this so they never contradict the grid. */
  const pool = useMemo(() => {
    if (!selectedMajor || !strongOnly) return tiles;
    return tiles.filter(t => t.programTier !== 'unknown' || t.isSaved);
  }, [tiles, selectedMajor, strongOnly]);

  const tierCounts = useMemo(() => {
    const counts = { safety: 0, match: 0, reach: 0 };
    pool.forEach(t => counts[t.tier]++);
    return counts;
  }, [pool]);

  const discoveries = useMemo(() => {
    return tiles
      .filter(t => !t.isSaved && t.tier === 'safety')
      .sort((a, b) => b.overallFit - a.overallFit)
      .slice(0, 6);
  }, [tiles]);

  const allStrengths = useMemo(() => {
    const set = new Set<string>();
    tiles.forEach(t => t.college.strengths.forEach(s => set.add(s)));
    return Array.from(set).sort();
  }, [tiles]);

  const allStates = useMemo(() => {
    const set = new Set<string>();
    tiles.forEach(t => set.add(t.college.state));
    return Array.from(set).sort();
  }, [tiles]);

  const listTiles = useMemo(() => {
    let result = [...visibleTiles];
    if (listTypeFilter) result = result.filter(t => t.college.type === listTypeFilter);
    if (listSizeFilter) result = result.filter(t => t.college.size === listSizeFilter);
    if (listStrengthFilter) result = result.filter(t => t.college.strengths.includes(listStrengthFilter));
    if (listStateFilter) result = result.filter(t => t.college.state === listStateFilter);
    if (listSearch.trim()) {
      const q = listSearch.toLowerCase();
      result = result.filter(t =>
        t.college.name.toLowerCase().includes(q) ||
        t.college.location.toLowerCase().includes(q) ||
        t.college.strengths.some(s => s.toLowerCase().includes(q))
      );
    }
    return result;
  }, [visibleTiles, listTypeFilter, listSizeFilter, listStrengthFilter, listStateFilter, listSearch]);
  useEffect(() => { setListLimit(25); }, [listTiles]);

  const addToTracker = useCallback(async (college: College) => {
    // Start from the list saved on the server. This used to rebuild the list
    // from this browser's localStorage alone and PUT it, and that PUT
    // replaces everything: on a new laptop, "+ Track" wiped every other
    // school, task and note the student had.
    try {
      const res = await fetch('/api/applications');
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      const apps: any[] = Array.isArray(data?.applications) ? data.applications : [];
      const already = apps.some((a: any) => String(a?.name || '').toLowerCase() === college.name.toLowerCase());
      if (!already) {
        // Prefill the school's usual Regular Decision date for this cycle,
        // so the tracker never shows a blank or "NaN days" countdown.
        const d = deadlinesFor(college.id);
        const rounds = d ? orderedRounds(d) : [];
        const round = rounds.find((r) => r.key === 'rd') || rounds[rounds.length - 1];
        const stamp = Date.now();
        apps.push({
          id: `app_${stamp}`,
          name: college.name,
          deadline: round ? cycleDate(round.date) : '',
          type: round && round.key !== 'rd' ? round.key.toUpperCase() : 'RD',
          status: 'not_started',
          priority: '',
          notes: '',
          tasks: [
            { id: `t1_${stamp}`, label: 'Research program requirements', done: false, category: 'misc' },
            { id: `t2_${stamp}`, label: 'Write main essay', done: false, category: 'essays' },
            { id: `t3_${stamp}`, label: 'Complete supplemental essays', done: false, category: 'essays' },
            { id: `t4_${stamp}`, label: 'Request recommendation letters', done: false, category: 'recommendations' },
            { id: `t5_${stamp}`, label: 'Submit application', done: false, category: 'misc' },
          ],
        });
        const put = await fetch('/api/applications', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ applications: apps }),
        });
        if (!put.ok) throw new Error(String(put.status));
        tracker.feature('college-heatmap', 'add_to_tracker', { college: college.name, acceptanceRate: college.acceptanceRate });
      }
      try { localStorage.setItem('admitsonly_applications', JSON.stringify(apps)); } catch {}
      setSavedSchools(prev => { const next = new Set(Array.from(prev)); next.add(college.name.toLowerCase()); return next; });
    } catch {
      alert(`Couldn't add ${college.name} right now. Please try again.`);
    }
  }, []);

  if (status === 'loading') {
    return (
      <DashboardLayout>
        <Head><title>College Map | AdmitsOnly</title></Head>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-3 border-accent border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-slate-400">Loading heatmap...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Head><title>College Map | AdmitsOnly</title></Head>

      <div className="max-w-7xl mx-auto space-y-6">
        <PageHeader
          eyebrow="College list"
          title="College Map"
          subtitle={<>{pool.length} colleges &middot; {tierCounts.reach} reach &middot; {tierCounts.match} match &middot; {tierCounts.safety} safety</>}
          icon={
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          }
          actions={
            <>
              {/* View toggle */}
              <div className="flex items-center bg-slate-100 rounded-xl p-1 gap-1">
                {/* List first: it is the default and the view that supports the
                    actual job (compare, open, track). */}
                <button
                  onClick={() => { setViewMode('list'); tracker.feature('college-heatmap', 'view_toggle', { mode: 'list' }); }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                    viewMode === 'list'
                      ? 'bg-white text-slate-800 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                  </svg>
                  List
                </button>
                <button
                  onClick={() => { setViewMode('galaxy'); tracker.feature('college-heatmap', 'view_toggle', { mode: 'radar' }); }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                    viewMode === 'galaxy'
                      ? 'bg-white text-slate-800 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2">
                    <circle cx="8" cy="8" r="3" opacity="0.7" />
                    <circle cx="8" cy="8" r="5.5" opacity="0.4" />
                    <circle cx="8" cy="8" r="7.5" opacity="0.25" />
                    <line x1="8" y1="0.5" x2="8" y2="15.5" opacity="0.15" />
                    <line x1="0.5" y1="8" x2="15.5" y2="8" opacity="0.15" />
                  </svg>
                  Radar
                </button>
                <button
                  onClick={() => { setViewMode('grid'); tracker.feature('college-heatmap', 'view_toggle', { mode: 'grid' }); }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                    viewMode === 'grid'
                      ? 'bg-white text-slate-800 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                  </svg>
                  Grid
                </button>
                <button
                  onClick={() => { setViewMode('trends'); tracker.feature('college-heatmap', 'view_toggle', { mode: 'trends' }); }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                    viewMode === 'trends'
                      ? 'bg-orange-500 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                  Trends
                </button>
              </div>
            </>
          }
        />

        {/* TRENDS VIEW */}
        {viewMode === 'trends' && <TrendsView />}

        {sampleStats && (
          <Link href="/dashboard/profile" className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100 transition-colors">
            <span className="flex-1">These Reach, Match and Safety labels use a sample 3.50 GPA. <span className="font-semibold">Add your GPA</span> to see your own.</span>
            <span aria-hidden className="font-semibold">→</span>
          </Link>
        )}

        {/* ─── Intended major ───
            Re-scores and re-filters the map by real program strength, so this
            stops being "schools that match my grades" and becomes "schools
            that match my grades AND teach what I want well". Shown in every
            view because it changes the data, not just the chart. */}
        {viewMode !== 'trends' && (
        <div className="bg-white rounded-2xl border border-slate-100 surface p-5">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1 min-w-0">
              <label htmlFor="major-select" className="block text-xs font-semibold text-slate-600 mb-2">
                Intended major
              </label>
              <select
                id="major-select"
                value={majorId}
                onChange={e => {
                  setMajorId(e.target.value);
                  tracker.feature('college-heatmap', 'major_selected', { major: e.target.value || 'none' });
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              >
                <option value="">Any major — rank on admissions fit only</option>
                {majorsByCategory().map(group => (
                  <optgroup key={group.category} label={group.label}>
                    {group.majors.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            {majorId && (
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none sm:pb-2.5 flex-shrink-0">
                <input
                  type="checkbox"
                  checked={strongOnly}
                  onChange={e => setStrongOnly(e.target.checked)}
                  className="w-4 h-4 rounded accent-accent"
                />
                Only schools strong in this major
              </label>
            )}
          </div>
          {majorId && (
            <p className="mt-2 text-[11px] text-slate-500">
              Showing {visibleTiles.length} of {colleges.length} schools.
              Program strength lifts a school&apos;s score; schools we have no program data for
              are never penalised for it.
            </p>
          )}
        </div>
        )}

        {/* What-If Simulator (hidden in trends and list views) */}
        {viewMode !== 'trends' && viewMode !== 'list' && <div className="bg-white rounded-2xl border border-slate-100 p-5">
          <div className="flex items-center gap-2 mb-4">
            <svg className="w-4 h-4 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
            <h2 className="text-sm font-bold text-primary">What-If Simulator</h2>
            <span className="text-xs text-slate-400 ml-1">Adjust your stats to see real-time changes</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-600">GPA (UW)</label>
                <span className="text-sm font-bold text-primary tabular-nums">{gpa.toFixed(2)}</span>
              </div>
              <input
                type="range" min="2.0" max="4.0" step="0.01" value={gpa}
                onChange={e => {
                  const v = parseFloat(e.target.value); setGpa(v);
                  if (sliderDebounceRef.current) clearTimeout(sliderDebounceRef.current);
                  sliderDebounceRef.current = setTimeout(() => tracker.feature('college-heatmap', 'gpa_slider', { gpa: v }), 800);
                }}
                className="w-full h-2 rounded-full appearance-none cursor-pointer accent-accent"
                style={{ background: `linear-gradient(to right, #7a7771 ${((gpa - 2) / 2) * 100}%, #e7e7e7 ${((gpa - 2) / 2) * 100}%)` }}
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1"><span>2.0</span><span>3.0</span><span>4.0</span></div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-600">SAT</label>
                <span className="text-sm font-bold text-primary tabular-nums">{sat || '—'}</span>
              </div>
              {/* The far left (790) means "no SAT": test-optional students
                  were scored against an SAT they never took, because the
                  old minimum of 800 couldn't express "none". */}
              <input
                type="range" min="790" max="1600" step="10" value={sat || 790}
                aria-label="SAT score"
                onChange={e => {
                  const raw = parseInt(e.target.value); const v = raw <= 790 ? 0 : raw; setSat(v);
                  if (sliderDebounceRef.current) clearTimeout(sliderDebounceRef.current);
                  sliderDebounceRef.current = setTimeout(() => tracker.feature('college-heatmap', 'sat_slider', { sat: v }), 800);
                }}
                className="w-full h-2 rounded-full appearance-none cursor-pointer accent-accent"
                style={{ background: `linear-gradient(to right, #7a7771 ${sat ? ((sat - 790) / 810) * 100 : 0}%, #e7e7e7 ${sat ? ((sat - 790) / 810) * 100 : 0}%)` }}
              />
              <div className="flex justify-between text-xs text-slate-600 mt-1"><span>Off</span><span>1200</span><span>1600</span></div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-600">ACT</label>
                <span className="text-sm font-bold text-primary tabular-nums">{act || '—'}</span>
              </div>
              <input
                type="range" min="0" max="36" step="1" value={act}
                aria-label="ACT score"
                onChange={e => {
                  const v = parseInt(e.target.value); setAct(v);
                  if (sliderDebounceRef.current) clearTimeout(sliderDebounceRef.current);
                  sliderDebounceRef.current = setTimeout(() => tracker.feature('college-heatmap', 'act_slider', { act: v }), 800);
                }}
                className="w-full h-2 rounded-full appearance-none cursor-pointer accent-accent"
                style={{ background: `linear-gradient(to right, #7a7771 ${(act / 36) * 100}%, #e7e7e7 ${(act / 36) * 100}%)` }}
              />
              <div className="flex justify-between text-xs text-slate-600 mt-1"><span>Off</span><span>18</span><span>36</span></div>
              {act > 0 && <p className="text-[10px] text-slate-400 mt-1">SAT equivalent: {actToSat(act)}</p>}
            </div>
          </div>

        </div>}

        {/* Filters */}
        {viewMode !== 'trends' && viewMode !== 'list' && <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 mr-4">
            {(['reach', 'match', 'safety'] as const).map(t => (
              <div key={t} className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-sm border border-ink" style={{ backgroundColor: TIER_STYLE[t].bg }} />
                <span className="text-[10px] text-slate-500">{tierLabel(t)}</span>
              </div>
            ))}
          </div>

          {(['', 'reach', 'match', 'safety'] as const).map(tier => (
            <button
              key={tier || 'all'}
              onClick={() => setFilterTier(tier)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                filterTier === tier ? 'bg-accent text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
              }`}
            >
              {tier === '' ? `All (${pool.length})` : tier === 'safety' ? `Safety (${tierCounts.safety})` : tier === 'match' ? `Match (${tierCounts.match})` : `Reach (${tierCounts.reach})`}
            </button>
          ))}

          {savedSchools.size > 0 && (
            <button
              onClick={() => setShowSavedOnly(!showSavedOnly)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                showSavedOnly ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
              }`}
            >
              My List ({savedSchools.size})
            </button>
          )}

          {viewMode === 'grid' && (
            <select
              value={sortKey}
              onChange={e => setSortKey(e.target.value as SortKey)}
              className="ml-auto px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              {sortOptions.filter(o => o.key !== 'program' || !!majorId).map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          )}
        </div>}

        {/* RADAR VIEW */}
        {viewMode === 'galaxy' && (
          <RadarView tiles={visibleTiles} onSelect={setSelectedTile} />
        )}

        {/* GRID VIEW */}
        {viewMode === 'grid' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5">
            {visibleTiles.map(tile => {
              return (
                <button
                  key={tile.college.id}
                  onClick={() => setSelectedTile(tile)}
                  className="relative group text-left rounded-xl border overflow-hidden surface-interactive"
                  style={{ ...tierPaint(tile.tier), borderColor: 'rgb(var(--ink) / 0.14)' }}
                >
                  <div className="p-3 min-h-[90px] flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-bold leading-tight truncate">{tile.college.name}</p>
                      <p className="text-[9px] opacity-90 mt-0.5 truncate">{tile.college.location}</p>
                    </div>
                    <div className="flex items-end justify-between mt-2">
                      <div>
                        <div className="text-lg font-bold tabular-nums">{tile.overallFit}</div>
                        <div className="text-[9px] opacity-90 font-medium">{tierLabel(tile.tier)}</div>
                      </div>
                      {tile.isSaved && (
                        <div className="w-5 h-5 rounded-full bg-current/20 flex items-center justify-center">
                          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                </button>
              );
            })}
          </div>
        )}

        {/* LIST VIEW */}
        {viewMode === 'list' && (
          <div className="space-y-4">
            {/* Tier summary cards */}
            <div className="grid grid-cols-3 gap-3">
              {(['reach', 'match', 'safety'] as const).map(tier => {
                const cfg = { reach: { label: 'Reach', color: 'text-paper', bg: 'bg-ink', border: 'border-ink', ring: 'ring-ink/30', desc: 'Ambitious — your stats are below their typical admits' }, match: { label: 'Match', color: 'text-slate-800', bg: 'bg-slate-100', border: 'border-slate-500', ring: 'ring-slate-500/30', desc: 'Competitive — your stats align with their typical admits' }, safety: { label: 'Safety', color: 'text-slate-700', bg: 'bg-white', border: 'border-slate-400', ring: 'ring-slate-400/30', desc: 'Strong fit — your stats exceed their typical admits' } }[tier];
                const count = tierCounts[tier];
                const isActive = filterTier === tier;
                return (
                  <button
                    key={tier}
                    onClick={() => setFilterTier(isActive ? '' : tier)}
                    className={`relative p-4 sm:p-5 rounded-2xl border-2 transition-all text-left ${
                      isActive ? `${cfg.border} ${cfg.bg} ring-2 ${cfg.ring}` : 'border-slate-100 bg-white hover:border-slate-200'
                    }`}
                  >
                    <div className="text-2xl sm:text-3xl font-bold font-display text-primary">{count}</div>
                    <div className={`text-sm font-semibold mt-1 ${isActive ? cfg.color : 'text-slate-600'}`}>{cfg.label}</div>
                    <div className="text-xs text-slate-400 mt-0.5 hidden sm:block">{cfg.desc}</div>
                  </button>
                );
              })}
            </div>

            {/* Filters bar */}
            <div className="bg-white rounded-2xl border border-slate-100 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    placeholder="Search schools, locations, programs..."
                    value={listSearch}
                    onChange={e => setListSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent"
                  />
                </div>
                <select value={listTypeFilter} onChange={e => setListTypeFilter(e.target.value as any)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-accent/20">
                  <option value="">All Types</option>
                  <option value="Private">Private</option>
                  <option value="Public">Public</option>
                </select>
                <select value={listSizeFilter} onChange={e => setListSizeFilter(e.target.value as any)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-accent/20">
                  <option value="">All Sizes</option>
                  <option value="Small">Small</option>
                  <option value="Medium">Medium</option>
                  <option value="Large">Large</option>
                </select>
                <select value={listStrengthFilter} onChange={e => setListStrengthFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-accent/20 max-w-[160px]">
                  <option value="">All Programs</option>
                  {allStrengths.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={listStateFilter} onChange={e => setListStateFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-accent/20">
                  <option value="">All States</option>
                  {allStates.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                {(listSearch || listTypeFilter || listSizeFilter || listStrengthFilter || listStateFilter || filterTier) && (
                  <button onClick={() => { setListSearch(''); setListTypeFilter(''); setListSizeFilter(''); setListStrengthFilter(''); setListStateFilter(''); setFilterTier(''); }} className="text-xs font-semibold text-accent hover:underline whitespace-nowrap">Clear all</button>
                )}
              </div>
            </div>

            {/* Results */}
            {listTiles.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-50 flex items-center justify-center mb-3">
                  <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <p className="text-sm text-slate-500">No schools match your current filters.</p>
                <p className="text-xs text-slate-400 mt-1">Try adjusting your search or filters.</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-400 font-medium">{listTiles.length} schools found</p>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">GPA: <span className="font-semibold text-primary">{gpa.toFixed(2)}</span></span>
                    <span className="text-xs text-slate-400">SAT: <span className="font-semibold text-primary">{sat}</span></span>
                    {act > 0 && <span className="text-xs text-slate-400">ACT: <span className="font-semibold text-primary">{act}</span></span>}
                  </div>
                </div>
                {listTiles.slice(0, listLimit).map(tile => {
                  const tierCfg = { reach: { label: 'Reach', color: 'text-paper', bg: 'bg-ink', border: 'border-ink' }, match: { label: 'Match', color: 'text-slate-800', bg: 'bg-slate-100', border: 'border-slate-500' }, safety: { label: 'Safety', color: 'text-slate-700', bg: 'bg-white', border: 'border-slate-400' } }[tile.tier];
                  const isExpanded = expandedId === tile.college.id;
                  return (
                    <div key={tile.college.id} className="bg-white rounded-2xl border border-slate-100 surface surface-interactive overflow-hidden">
                      <div className="flex items-center gap-4 p-4 sm:p-5 cursor-pointer" onClick={() => setExpandedId(isExpanded ? null : tile.college.id)}>
                        <div className={`shrink-0 w-16 sm:w-20 py-1.5 rounded-xl text-center ${tierCfg.bg} ${tierCfg.border} border`}>
                          <div className={`text-xs font-bold ${tierCfg.color}`}>{tierCfg.label}</div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm sm:text-base font-bold text-primary truncate">{tile.college.name}</h3>
                            {selectedMajor && tile.programTier !== 'unknown' && (
                              <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                                tile.programTier === 'standout' ? 'text-emerald-700 bg-emerald-50'
                                : tile.programTier === 'strong' ? 'text-accent bg-accent/10'
                                : 'text-slate-600 bg-slate-100'
                              }`}>
                                {tile.programLabel}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5 truncate">{tile.college.location} &middot; {tile.college.type} &middot; {tile.college.size}</p>
                          {/* Desktop: chips sit under the name, where there is room.
                              Narrow screens get the full-width strip below instead —
                              in this column they would stack one per line. */}
                          <DeadlineChips deadlines={deadlinesFor(tile.college.id)} collegeName={tile.college.name} className="mt-2 hidden sm:flex" />
                        </div>
                        <div className="hidden sm:flex items-center gap-4 shrink-0">
                          <div className="text-center"><div className="text-xs text-slate-400">Accept</div><div className="text-sm font-bold text-primary">{tile.college.acceptanceRate}%</div></div>
                          <div className="text-center"><div className="text-xs text-slate-400">Avg GPA</div><div className="text-sm font-bold text-primary">{tile.college.avgGPA.toFixed(2)}</div></div>
                          <div className="text-center"><div className="text-xs text-slate-400">SAT Range</div><div className="text-sm font-bold text-primary">{tile.college.satRange[0]}-{tile.college.satRange[1]}</div></div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {tile.isSaved ? (
                            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg">Added</span>
                          ) : (
                            <button onClick={e => { e.stopPropagation(); addToTracker(tile.college); }} className="text-xs font-semibold text-accent bg-accent/10 hover:bg-accent/20 px-3 py-1.5 rounded-lg transition-all">+ Track</button>
                          )}
                          <svg className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </div>
                      </div>
                      <DeadlineChips
                        deadlines={deadlinesFor(tile.college.id)}
                        collegeName={tile.college.name}
                        className="sm:hidden px-4 pb-4 -mt-1"
                      />
                      {isExpanded && (
                        <div className="border-t border-slate-100 px-4 sm:px-5 py-4 bg-slate-50/50">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            {deadlinesFor(tile.college.id) && (
                              <div className="sm:col-span-3 min-w-0">
                                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Deadlines</h4>
                                <DeadlineChips
                                  deadlines={deadlinesFor(tile.college.id)}
                                  collegeName={tile.college.name}
                                  variant="full"
                                  className="sm:max-w-md"
                                />
                              </div>
                            )}
                            <div>
                              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Your Fit</h4>
                              <div className="space-y-2">
                                <ListFitBar label="GPA" value={tile.gpaFit} studentVal={gpa.toFixed(2)} schoolVal={tile.college.avgGPA.toFixed(2)} />
                                <ListFitBar label="SAT" value={tile.satFit} studentVal={String(sat)} schoolVal={`${tile.college.satRange[0]}-${tile.college.satRange[1]}`} />
                              </div>
                            </div>
                            <div>
                              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Known For</h4>
                              <div className="flex flex-wrap gap-1.5">
                                {tile.college.strengths.map(s => (
                                  <span key={s} className="text-xs px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-600">{s}</span>
                                ))}
                              </div>
                            </div>
                            <div>
                              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Recommendation</h4>
                              <p className="text-xs text-slate-600 leading-relaxed">
                                {tile.tier === 'reach' && 'Focus your application on standout essays and strong extracurriculars. Consider applying Early Decision for a competitive edge.'}
                                {tile.tier === 'match' && 'You\'re well-positioned for this school. Ensure your essays showcase unique qualities and genuine interest in their specific programs.'}
                                {tile.tier === 'safety' && 'Your academics are strong for this school. Still craft a compelling application — demonstrate why this school is a great fit for you.'}
                              </p>
                              {!tile.isSaved && (
                                <button onClick={() => addToTracker(tile.college)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline">
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                                  Add to Application Tracker
                                </button>
                              )}
                            </div>
                            {/* Mobile stats */}
                            <div className="sm:hidden">
                              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Stats</h4>
                              <div className="flex gap-4 text-sm">
                                <div><span className="text-slate-400">Accept: </span><span className="font-bold text-primary">{tile.college.acceptanceRate}%</span></div>
                                <div><span className="text-slate-400">GPA: </span><span className="font-bold text-primary">{tile.college.avgGPA.toFixed(2)}</span></div>
                                <div><span className="text-slate-400">SAT: </span><span className="font-bold text-primary">{tile.college.satRange[0]}-{tile.college.satRange[1]}</span></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                {listTiles.length > listLimit && (
                  <button
                    type="button"
                    onClick={() => setListLimit((n) => n + 25)}
                    className="w-full rounded-2xl border border-slate-200 bg-white py-3 text-sm font-semibold text-primary hover:bg-slate-50 transition-colors"
                  >
                    Show {Math.min(25, listTiles.length - listLimit)} more · {listTiles.length - listLimit} left
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {visibleTiles.length === 0 && viewMode !== 'list' && (
          <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center">
            <p className="text-sm text-slate-500">No schools match your current filters.</p>
            <button onClick={() => { setFilterTier(''); setShowSavedOnly(false); }} className="text-xs text-accent font-semibold mt-2 hover:underline">Clear filters</button>
          </div>
        )}

        {/* Discovery */}
        {discoveries.length > 0 && !showSavedOnly && (
          <div className="bg-white rounded-2xl border border-slate-100 p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <div>
                <h2 className="text-sm font-bold text-primary">Discover Strong Fits</h2>
                <p className="text-xs text-slate-400">High-match schools not on your list yet</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {discoveries.map(tile => (
                <div key={tile.college.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:border-emerald-200 hover:bg-emerald-50/30 transition-all cursor-pointer group" onClick={() => setSelectedTile(tile)}>
                  <div className="shrink-0 w-10 h-10 rounded-lg border-[1.5px] border-ink flex items-center justify-center font-bold text-sm" style={tierPaint(tile.tier)}>{tile.overallFit}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-primary truncate">{tile.college.name}</p>
                    <p className="text-xs text-slate-400">{tile.college.acceptanceRate}% accept &middot; {tile.college.satRange[0]}-{tile.college.satRange[1]} SAT</p>
                  </div>
                  <button onClick={e => { e.stopPropagation(); addToTracker(tile.college); }} className="shrink-0 text-xs font-semibold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg transition-all opacity-0 group-hover:opacity-100">+ Add</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedTile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="modal-backdrop absolute" onClick={() => setSelectedTile(null)} />
          <div className="modal-card relative max-w-lg w-full max-h-[85vh] overflow-y-auto">
            <div className="p-5 pb-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="shrink-0 w-12 h-12 rounded-xl border-[1.5px] border-ink flex items-center justify-center font-bold text-lg shadow-sm" style={tierPaint(selectedTile.tier)}>{selectedTile.overallFit}</div>
                  <div>
                    <h2 className="text-lg font-bold font-display text-primary">{selectedTile.college.name}</h2>
                    <p className="text-xs text-slate-400">{selectedTile.college.location} &middot; {selectedTile.college.type} &middot; {selectedTile.college.size}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedTile(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="mt-4 mb-2">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-400">Fit score</span>
                  <span className="font-bold text-primary">{tierLabel(selectedTile.tier)}</span>
                </div>
                <div className="h-3 rounded-full overflow-hidden" style={{ background: 'linear-gradient(to right, rgb(var(--ink)), rgb(107 104 99), rgb(var(--card)))', boxShadow: 'inset 0 0 0 1px rgb(var(--ink) / 0.6)' }}>
                  <div className="relative h-full">
                    <div className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-2 shadow-md transition-all" style={{ left: `calc(${selectedTile.overallFit}% - 8px)`, borderColor: 'rgb(var(--ink))' }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-5">
              <div className="text-center p-3 rounded-xl bg-slate-50">
                <div className="text-lg font-bold text-primary">{selectedTile.college.acceptanceRate}%</div>
                <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">Accept Rate</div>
              </div>
              <div className="text-center p-3 rounded-xl bg-slate-50">
                <div className="text-lg font-bold text-primary">{selectedTile.college.avgGPA.toFixed(2)}</div>
                <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">Avg GPA</div>
              </div>
              <div className="text-center p-3 rounded-xl bg-slate-50">
                <div className="text-lg font-bold text-primary">{selectedTile.college.satRange[0]}-{selectedTile.college.satRange[1]}</div>
                <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">SAT Range</div>
              </div>
              <div className="text-center p-3 rounded-xl bg-slate-50">
                <div className="text-lg font-bold text-primary">{Math.round(satToAct((selectedTile.college.satRange[0] + selectedTile.college.satRange[1]) / 2))}</div>
                <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">ACT Equiv</div>
              </div>
            </div>

            <div className="px-5 space-y-3">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Your Fit Breakdown</h3>
              <FitBar label="GPA" value={selectedTile.gpaFit} yours={gpa.toFixed(2)} theirs={selectedTile.college.avgGPA.toFixed(2)} />
              <FitBar label={act > 0 ? 'Best Test' : 'SAT'} value={selectedTile.satFit} yours={String(bestSAT)} theirs={`${selectedTile.college.satRange[0]}-${selectedTile.college.satRange[1]}`} />
            </div>

            {deadlinesFor(selectedTile.college.id) && (
              <div className="px-5 mt-4">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Deadlines</h3>
                <DeadlineChips
                  deadlines={deadlinesFor(selectedTile.college.id)}
                  collegeName={selectedTile.college.name}
                  variant="full"
                />
              </div>
            )}

            <div className="px-5 mt-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Known For</h3>
              <div className="flex flex-wrap gap-1.5">
                {selectedTile.college.strengths.map(s => (
                  <span key={s} className="text-xs px-2.5 py-1 rounded-lg bg-accent/5 border border-accent/10 text-accent font-medium">{s}</span>
                ))}
              </div>
            </div>

            <div className="px-5 mt-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                {selectedTile.tier === 'reach' ? 'How to Improve Your Chances' : selectedTile.tier === 'match' ? 'Strategy Tips' : 'Why This Is a Great Fit'}
              </h3>
              <div className="space-y-2">
                {generateAdvice(selectedTile, gpa, bestSAT).map((tip, i) => (
                  <div key={i} className="flex gap-2 items-start">
                    <div className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center mt-0.5 ${
                      selectedTile.tier === 'reach' ? 'bg-white border border-slate-400 text-slate-700' : selectedTile.tier === 'match' ? 'bg-slate-100 text-slate-800' : 'bg-ink text-paper'
                    }`}>
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">{tip}</p>
                  </div>
                ))}
              </div>
            </div>

            {selectedTile.tier === 'reach' && (
              <SimilarHotSchools currentCollege={selectedTile.college} tiles={tiles} onSelect={setSelectedTile} onAdd={addToTracker} />
            )}

            <div className="p-5 mt-2 border-t border-slate-100 flex items-center gap-3">
              {selectedTile.isSaved ? (
                <span className="flex items-center gap-2 text-sm font-semibold text-emerald-600">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  On Your List
                </span>
              ) : (
                <button onClick={() => addToTracker(selectedTile.college)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent/90 transition-all">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                  Add to Tracker
                </button>
              )}
              <button onClick={() => { setSelectedTile(null); setViewMode('list'); }} className="text-xs font-semibold text-accent hover:underline ml-auto">
                View in List &rarr;
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

/* ──────────────────────── FIT BAR ──────────────────────── */

function FitBar({ label, value, yours, theirs }: { label: string; value: number; yours: string; theirs: string }) {
  const pct = Math.round((value + 1) * 50);
  const barColor = value >= 0.2 ? 'bg-emerald-500' : value >= -0.2 ? 'bg-amber-500' : 'bg-blue-500';
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-slate-500 font-medium">{label}</span>
        <span className="text-slate-400">You: <span className="font-semibold text-primary">{yours}</span> &middot; Them: {theirs}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 relative overflow-hidden">
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-300 z-10" />
        <div className={`absolute top-0 bottom-0 rounded-full transition-all duration-500 ${barColor}`} style={{ left: pct < 50 ? `${pct}%` : '50%', width: `${Math.abs(pct - 50)}%` }} />
      </div>
    </div>
  );
}

/* ──────────────────────── SIMILAR HOT SCHOOLS ──────────────────────── */

function SimilarHotSchools({ currentCollege, tiles, onSelect, onAdd }: { currentCollege: College; tiles: HeatmapTile[]; onSelect: (t: HeatmapTile) => void; onAdd: (c: College) => void }) {
  const similar = useMemo(() => {
    const currentStrengths = new Set(currentCollege.strengths.map(s => s.toLowerCase().replace(/\s*\(.*\)/, '')));
    return tiles
      .filter(t => t.college.id !== currentCollege.id && (t.tier === 'safety' || t.tier === 'match'))
      .map(t => ({ ...t, overlap: t.college.strengths.filter(s => currentStrengths.has(s.toLowerCase().replace(/\s*\(.*\)/, ''))).length }))
      .filter(t => t.overlap > 0)
      .sort((a, b) => b.overlap - a.overlap || b.overallFit - a.overallFit)
      .slice(0, 4);
  }, [currentCollege, tiles]);

  if (similar.length === 0) return null;

  return (
    <div className="px-5 mt-4">
      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Similar Schools You Fit Well</h3>
      <p className="text-xs text-slate-400 mb-3">Strong matches with similar programs to {currentCollege.name}</p>
      <div className="space-y-2">
        {similar.map(s => (
          <div key={s.college.id} className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-100 hover:border-accent/20 hover:bg-accent/5 transition-all cursor-pointer" onClick={() => onSelect(s)}>
            <div className="shrink-0 w-9 h-9 rounded-lg border-[1.5px] border-ink flex items-center justify-center font-bold text-xs" style={tierPaint(s.tier)}>{s.overallFit}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-primary truncate">{s.college.name}</p>
              <p className="text-[10px] text-slate-400">{s.overlap} shared program{s.overlap > 1 ? 's' : ''} &middot; {s.college.acceptanceRate}% accept</p>
            </div>
            {!s.isSaved && (
              <button onClick={e => { e.stopPropagation(); onAdd(s.college); }} className="shrink-0 text-[10px] font-semibold text-accent hover:underline">+ Add</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ──────────────────────── LIST FIT BAR ──────────────────────── */

function ListFitBar({ label, value, studentVal, schoolVal }: { label: string; value: number; studentVal: string; schoolVal: string }) {
  const pct = Math.round((value + 1) * 50);
  const barColor = value >= 0.2 ? 'bg-emerald-500' : value >= -0.2 ? 'bg-amber-500' : 'bg-rose-500';
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-slate-500">{label}</span>
        <span className="text-slate-400">You: <span className="font-semibold text-primary">{studentVal}</span> &middot; School: {schoolVal}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 relative overflow-hidden">
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-300 z-10" />
        <div className={`absolute top-0 bottom-0 rounded-full transition-all ${barColor}`} style={{ left: pct < 50 ? `${pct}%` : '50%', width: `${Math.abs(pct - 50)}%` }} />
      </div>
    </div>
  );
}
