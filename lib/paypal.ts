/* ──────────────────────────────────────────────────────────────────────
   PAYPAL — server-side Orders v2 REST client (no SDK dependency)

   This module is the ONLY place that talks to PayPal. It holds the app's
   client secret and an OAuth access token — neither ever leaves the server.
   Payments MUST be verified here (via captureOrder) before any entitlement
   is granted; the client is never trusted.

   Env:
     PAYPAL_CLIENT_ID      — OAuth client id (also the PUBLIC id the browser
                             uses to load the PayPal JS SDK; safe to expose).
     PAYPAL_CLIENT_SECRET  — OAuth client secret (NEVER expose / log).
     PAYPAL_ENV            — 'sandbox' (default) or 'live'/'production'.
   ────────────────────────────────────────────────────────────────────── */

const CLIENT_ID = process.env.PAYPAL_CLIENT_ID || '';
const CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET || '';
const ENV = (process.env.PAYPAL_ENV || 'sandbox').toLowerCase();

export function paypalEnv(): 'sandbox' | 'live' {
  return ENV === 'live' || ENV === 'production' ? 'live' : 'sandbox';
}

function baseUrl(): string {
  return paypalEnv() === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
}

/** True only when both the client id and secret are configured. */
export function isPaypalConfigured(): boolean {
  return Boolean(CLIENT_ID && CLIENT_SECRET);
}

/** The PUBLIC client id (safe to hand to the browser). Empty when unset. */
export function paypalClientId(): string {
  return CLIENT_ID;
}

/**
 * Admin health check: verify the configured credentials can obtain an access
 * token from PayPal — without creating an order or charging anything.
 * Returns a discriminated result the admin UI can render in plain language.
 */
export async function checkPaypalConnection(): Promise<{ ok: boolean; status?: number; message?: string }> {
  if (!isPaypalConfigured()) return { ok: false, message: 'not_configured' };
  try {
    await getAccessToken();
    return { ok: true };
  } catch (e: any) {
    const msg = e?.message || String(e);
    const m = msg.match(/\((\d{3})\)/);
    return { ok: false, status: m ? Number(m[1]) : undefined, message: msg };
  }
}

/**
 * Purchasable access tiers. `scope` is what gets written to essay_purchases
 * and checked by hasEssayAccess(): 'all' unlocks everything; a school slug
 * unlocks just that school. There are no "was" prices: what's shown is what
 * is charged, with no countdowns or limited-time claims.
 * Prices/names live here so they're easy to change in one place.
 */
export interface EssayTier {
  id: 'uc' | 'all';
  name: string;
  scope: string;
  priceUsd: number;   // what is charged
  currency: 'USD';
  description: string; // shown on the PayPal receipt
  includes: string;    // one-line coverage summary for the UI
}

export const ESSAY_TIERS: Record<'uc' | 'all', EssayTier> = {
  uc: {
    id: 'uc',
    name: 'UC Essay Vault',
    scope: 'university-of-california',
    priceUsd: 14.99,
    currency: 'USD',
    description: 'AdmitsOnly: UC Essay Vault (all University of California essays)',
    includes: 'Every University of California essay',
  },
  all: {
    id: 'all',
    name: 'Full Library',
    scope: 'all',
    priceUsd: 29.99,
    currency: 'USD',
    description: 'AdmitsOnly: Full Essay Library (all schools)',
    includes: 'Every essay for all 46 schools, UC included',
  },
};

export function getEssayTier(id: any): EssayTier | null {
  return id === 'uc' || id === 'all' ? ESSAY_TIERS[id] : null;
}

/* PayPal carries one short label from the order to the payment. Ours is the
   tier and the account that gets access: the buyer, or a parent's student. */
export const orderLabel = (tierId: string, ownerId: string) => `${tierId}:${ownerId}`;
export function readOrderLabel(label: unknown): { tierId: string; ownerId: string | null } {
  const [tierId = '', ...rest] = typeof label === 'string' ? label.split(':') : [];
  return { tierId, ownerId: rest.join(':') || null };
}

/** Identify a tier by the exact USD amount PayPal actually captured. */
export function tierByAmount(amountUsd: number): EssayTier | null {
  return Object.values(ESSAY_TIERS).find((t) => Math.abs(amountUsd - t.priceUsd) < 0.001) || null;
}

// Back-compat alias for existing references (config/scripts). Points at full access.
export const ESSAY_ACCESS_PRODUCT = {
  scope: ESSAY_TIERS.all.scope,
  priceUsd: ESSAY_TIERS.all.priceUsd,
  name: ESSAY_TIERS.all.name,
  description: ESSAY_TIERS.all.description,
} as const;

/* ─── Access-token cache (module-scoped; refreshed on expiry) ─── */
let cachedToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  // Reuse a still-valid token (60s safety margin against clock skew / latency).
  if (cachedToken && cachedToken.expiresAt - 60_000 > Date.now()) {
    return cachedToken.value;
  }

  const basic = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');
  const resp = await fetch(`${baseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  const text = await resp.text();
  if (!resp.ok) {
    // Never surface the secret; PayPal's error body does not echo it back.
    throw new Error(`PayPal auth failed (${resp.status}): ${text}`);
  }

  const data = JSON.parse(text) as { access_token: string; expires_in: number };
  cachedToken = {
    value: data.access_token,
    // expires_in is seconds from now.
    expiresAt: Date.now() + (data.expires_in || 0) * 1000,
  };
  return cachedToken.value;
}

async function paypalFetch(path: string, init: RequestInit): Promise<any> {
  const token = await getAccessToken();
  const resp = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  const text = await resp.text();
  if (!resp.ok) {
    throw new Error(`PayPal ${path} failed (${resp.status}): ${text}`);
  }
  return text ? JSON.parse(text) : {};
}

export interface PaypalOrder {
  id: string;
  status: string;
}

/**
 * Create a CAPTURE-intent order for the given USD amount.
 * Returns { id, status } — the order is NOT yet paid.
 */
export async function createOrder(
  amountUsd: number,
  opts?: { customId?: string; description?: string },
): Promise<PaypalOrder> {
  const unit: any = {
    amount: { currency_code: 'USD', value: amountUsd.toFixed(2) },
    description: opts?.description || ESSAY_ACCESS_PRODUCT.description,
  };
  // custom_id rides through to the capture response so the server can tell
  // which tier was paid for without trusting anything the client sends.
  if (opts?.customId) unit.custom_id = opts.customId;

  const data = await paypalFetch('/v2/checkout/orders', {
    method: 'POST',
    body: JSON.stringify({ intent: 'CAPTURE', purchase_units: [unit] }),
  });
  return { id: data.id, status: data.status };
}

/**
 * Capture a previously-created order. Returns the parsed PayPal response,
 * which contains the top-level `status` and `purchase_units[].payments.
 * captures[]` with each capture's own status/amount. Callers MUST verify
 * status === 'COMPLETED' before granting anything.
 */
/** Read an order as it stands (a completed one includes its captures). */
export async function getOrder(orderId: string): Promise<any> {
  return paypalFetch(`/v2/checkout/orders/${encodeURIComponent(orderId)}`, { method: 'GET' });
}

export async function captureOrder(orderId: string): Promise<any> {
  return paypalFetch(`/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: 'POST',
    body: JSON.stringify({}),
    // Idempotency: PayPal treats repeat captures with the same request id as
    // one operation and returns the original result, so a retry after a
    // timeout can never charge the customer twice.
    headers: { 'PayPal-Request-Id': `capture-${orderId}` },
  });
}
