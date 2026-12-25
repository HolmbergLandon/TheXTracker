// Shared data and the helpers every page uses. Data is loaded once, at the start, from data/ beside the page.
export type Row = Record<string, any>;
export const D: Record<string, any> = {};
export const IMG: Record<string, any> = {};
export const HOME: Record<string, any> = {};
const FILES = ['meta', 'sources', 'updates', 'stocks', 'tesla', 'spacex', 'robotaxi', 'launches', 'filings', 'companies', 'starship_fleet', 'falcon_fleet', 'launch_sites', 'spacex_sites', 'launch_history', 'launch_years', 'robotaxi_coverage', 'coverage_history', 'robotaxi_miles', 'miles_past', 'scale', 'xai', 'ai_rank', 'optimus', 'safety_report', 'tesla_cities', 'promises'];
const get = async (p: string) => { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(p); return r.json(); };
export const load = () => Promise.all([get('img/photos.json').then(p => Object.assign(IMG, p)), get('img/home.json').then(p => Object.assign(HOME, p)), ...FILES.map(async f => { D[f] = await get(`data/${f}.json`); })]);

export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const OPENED = Date.now();
export const safe = (u?: string) => /^https:\/\//.test(u || '') ? u! : '#';
export const slug = (s: any) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const tone = (c: string) => `var(--${c})`;

/* Numbers and dates */
export const num = (n?: number | null) => n == null ? 'n/a' : n.toLocaleString('en-US');
export const usd = (m?: number | null) => m == null ? 'n/a' : (m < 0 ? '−' : '') + '$' + (Math.abs(m) / 1000).toFixed(1) + 'B';
export const fmtK = (v?: number | null) => v == null ? 'n/a' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.round(v / 1000) + 'K';
export const fmt1 = (v?: number | null) => v == null ? 'n/a' : v.toFixed(1);
export const plural = (n: number, one: string, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
export const localDay = (d: string) => { const [y, m, x] = d.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, x); };
export const part = (d: string, o: Intl.DateTimeFormatOptions) => localDay(d).toLocaleDateString('en-US', o);
export const day = (d: string) => part(d, { month: 'short', day: 'numeric', year: 'numeric' });
export const shortDay = (d: string) => part(d, { month: 'short', day: 'numeric' });
export const monthYear = (d: string) => part(d, { month: 'short', year: 'numeric' });
export const nearDay = (d: string) => d.startsWith(D.meta.updated.slice(0, 4)) ? shortDay(d) : day(d);
export const usDay = (t: any) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'America/Chicago' });
export const today = () => new Date().toLocaleDateString('sv-SE');
export const qName = (q: string) => q.replace(/(\d+)-Q(\d)/, 'Q$2 $1');
export const pad2 = (n: number) => String(n).padStart(2, '0');
export const lastOf = (q: Row[], k: string) => q.findLast(r => r[k] != null) || q.at(-1)!;
export const quarterDays = (q: string) => { const [y, n] = q.split('-Q').map(Number); return Math.round((+new Date(y, n * 3, 1) - +new Date(y, n * 3 - 3, 1)) / 864e5); };

/* Status: a dot and a word, always from this list */
export const STATUS: Record<string, [string, string]> = {
  live: ['good', 'Running'], driverless: ['good', 'Driverless'], active: ['good', 'Active'], go: ['good', 'Go'], success: ['good', 'Success'], caught: ['good', 'Caught'], recovered: ['good', 'Recovered'], 'on-time': ['good', 'On time'],
  ramping: ['wait', 'Ramping up'], testing: ['wait', 'Testing'], 'safety-driver': ['wait', 'Safety driver'], delayed: ['wait', 'Delayed'], tbc: ['wait', 'To be confirmed'], splashdown: ['wait', 'Splashed down'], review: ['wait', 'Awaiting approval'], late: ['wait', 'Late'],
  failure: ['bad', 'Failed'], partial: ['bad', 'Partial failure'], lost: ['bad', 'Lost on return'], none: ['bad', 'Destroyed in flight'], missed: ['bad', 'Did not happen'],
  planned: ['soft', 'Planned'], announced: ['soft', 'Announced'], tbd: ['soft', 'No date yet'], idle: ['soft', 'Idle'], expended: ['soft', 'Expended'],
  construction: ['blue', 'Being built'], building: ['blue', 'Building'], stacked: ['blue', 'Stacked']
};

/* Tesla's mile counter, carried forward at the current pace. It stops after 36 hours without a new reading. */
export const pace = () => D.robotaxi_miles.pace || D.robotaxi_miles.tesla_pace;
export const milesAt = () => { const t = +new Date(D.robotaxi_miles.read_at); return Math.min(t + 36 * 36e5, Math.max(t, Date.now())); };
export const milesNow = () => Math.floor(D.robotaxi_miles.miles + (milesAt() - +new Date(D.robotaxi_miles.read_at)) / 864e5 * pace().day);

// How many slips of the finger lie between two words (a letter missing, added, wrong or swapped). Stops counting past max.
export function slips(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = [...Array(a.length + 1)].map((_, i) => [i]); for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1] ? 1 : 0)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
  return d[a.length][b.length];
}
export const coverage = () => Object.fromEntries(D.robotaxi_coverage.features.map((f: Row) => [f.properties.city, f.properties])) as Record<string, any>;
