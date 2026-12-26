import type { FamilyApp } from './family';

/* ──────────────────────────────────────────────────────────────────────
   WHAT A COLLEGE COSTS, HONESTLY

   Three numbers, in the order a family gets them:

     published   what colleges of that kind list on average. We only show
                 the national average for the sector, sourced below.
     estimate    the family's own result from the college's Net Price
                 Calculator (every college that takes federal aid must have
                 one). Entered by the parent.
     offer       the award letter: cost of attendance minus grants and
                 scholarships. Loans and work-study never reduce it, because
                 they are repaid or earned.

   There used to be a made-up aid percentage per income bracket here. It
   told families that an out-of-state public would cover 65% of the bill,
   which is not true of any we know, so it is gone, and with it the income
   question.
   ────────────────────────────────────────────────────────────────────── */

/** Average published student budget for full-time undergraduates, 2025–26:
    tuition, fees, housing, food, books, transport and other expenses. */
export const SECTOR_COST = { publicIn: 30990, publicOut: 50920, private: 65470 } as const;
export const COST_SOURCE = {
  label: 'College Board, Trends in College Pricing 2025',
  url: 'https://research.collegeboard.org/trends/college-pricing',
};

export interface CostEntry { kind: 'estimate' | 'offer'; net: number; coa?: number; grants?: number; workStudy?: number; loans?: number }
export type CostMap = Record<string, CostEntry>;

export interface SchoolCost {
  name: string; collegeId: string | null; type: 'Public' | 'Private' | null; state: string | null;
  /** Null until we know the home state of a family looking at a public college. */
  inState: boolean | null;
  published: number | null; publishedLabel: string;
  entry: CostEntry | null;
  /** The best number we have, and which one it is. */
  annual: number | null; basis: 'offer' | 'estimate' | 'published' | null;
}

const money0 = (n: unknown) => { const v = Math.round(Number(n)); return Number.isFinite(v) && v > 0 ? Math.min(v, 500_000) : 0; };

/** Reads saved entries, including the plain numbers older plans stored. */
export function cleanCosts(raw: unknown): CostMap {
  let o: unknown = raw;
  if (typeof o === 'string') { try { o = JSON.parse(o); } catch { return {}; } }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
  const out: CostMap = {};
  for (const [k, v] of Object.entries(o as Record<string, unknown>).slice(0, 80)) {
    const name = k.trim().slice(0, 200);
    if (!name || name === '__proto__') continue;
    if (typeof v === 'number') { if (money0(v)) out[name] = { kind: 'offer', net: money0(v) }; continue; }
    if (!v || typeof v !== 'object') continue;
    const e = v as Record<string, unknown>;
    const coa = money0(e.coa), grants = money0(e.grants);
    const net = coa ? Math.max(0, coa - grants) : money0(e.net);
    if (!coa && !net && !('net' in e)) continue;
    const entry: CostEntry = { kind: e.kind === 'offer' ? 'offer' : 'estimate', net };
    if (coa) { entry.coa = coa; entry.grants = grants; }
    if (money0(e.workStudy)) entry.workStudy = money0(e.workStudy);
    if (money0(e.loans)) entry.loans = money0(e.loans);
    out[name] = entry;
  }
  return out;
}

export function schoolCost(app: Pick<FamilyApp, 'name' | 'college'>, homeState: string | null, costs: CostMap): SchoolCost {
  const { name, college: c } = app;
  const entry = costs[name] || null;
  let inState: boolean | null = null;
  let published: number | null = null;
  let publishedLabel = 'Not in our list yet';
  if (c?.type === 'Private') { published = SECTOR_COST.private; publishedLabel = 'Average private college'; }
  else if (c) {
    inState = homeState ? c.state === homeState : null;
    if (inState === null) { publishedLabel = 'Set your home state'; }
    else {
      published = inState ? SECTOR_COST.publicIn : SECTOR_COST.publicOut;
      publishedLabel = inState ? 'Average public, in state' : 'Average public, out of state';
    }
  }
  const annual = entry ? entry.net : published;
  return {
    name, collegeId: c?.id || null, type: c?.type || null, state: c?.state || null, inState,
    published, publishedLabel, entry, annual, basis: entry ? entry.kind : published !== null ? 'published' : null,
  };
}

export const usd = (n: number) => `$${Math.round(n || 0).toLocaleString('en-US')}`;

export const netPriceUrl = (name: string) => `https://www.google.com/search?q=${encodeURIComponent(`${name} net price calculator`)}`;

export const STATES = ['AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'];
