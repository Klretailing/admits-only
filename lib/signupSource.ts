/* Where a visitor first came from, so the owner can see which places bring
   people in. The browser keeps one short label ("Google", "reddit.com") and
   sends it only if the person creates an account. No ad IDs, no full
   addresses, nothing shared with anyone. Described on the Privacy page. */

const KEY = 'ao_first_source';
const NAMES: [RegExp, string][] = [
  [/(^|\.)google\./, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'], [/(^|\.)yahoo\./, 'Yahoo'],
  [/(^|\.)(chatgpt\.com|chat\.openai\.com)$/, 'ChatGPT'], [/(^|\.)claude\.ai$/, 'Claude'], [/(^|\.)perplexity\.ai$/, 'Perplexity'],
  [/(^|\.)reddit\.com$/, 'Reddit'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'], [/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)tiktok\.com$/, 'TikTok'],
  [/(^|\.)(facebook\.com|fb\.com)$/, 'Facebook'], [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'LinkedIn'], [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'X'], [/(^|\.)beehiiv\.com$/, 'Newsletter'],
];

/** Letters, digits and a little punctuation, at most 60 characters. Used on both ends. */
export function cleanSource(v: unknown): string {
  return typeof v === 'string' ? v.replace(/[^\p{L}\p{N} ._/-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60) : '';
}

function currentSource(): string {
  const q = new URLSearchParams(window.location.search);
  const tagged = cleanSource(q.get('utm_source'));
  if (tagged) { const campaign = cleanSource(q.get('utm_campaign')); return cleanSource(campaign ? `${tagged} / ${campaign}` : tagged); }
  let host = '';
  try { host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch { /* unreadable */ }
  if (host && host !== window.location.hostname.replace(/^www\./, '')) return NAMES.find(([re]) => re.test(host))?.[1] || cleanSource(host);
  if (q.get('invite')) return 'Tutor invite';
  return 'Direct';
}

/** Remember the first source. A later named source replaces a plain "Direct". */
export function rememberSource(): void {
  try {
    const now = currentSource();
    const had = localStorage.getItem(KEY);
    if (!had || (had === 'Direct' && now !== 'Direct')) localStorage.setItem(KEY, now);
  } catch { /* storage unavailable */ }
}
export function firstSource(): string {
  try { return cleanSource(localStorage.getItem(KEY)); } catch { return ''; }
}
