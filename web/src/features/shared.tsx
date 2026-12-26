// News rows and the charts used on more than one page.
import { D, type Row, day, localDay, milesAt, milesNow, num, plural, qName, safe, shortDay, slug, usd, usDay } from '../lib/core';
import { Chart, type Series, type View } from '../ui/Chart';
import { Cite, type Item } from '../ui/kit';

/* News: the headline opens our page for its topic, the source is the small link */
export const TOPIC: Record<string, [string, string]> = { tesla: ['Tesla', '#tesla'], spacex: ['SpaceX', '#spacex'], robotaxi: ['Robotaxi', '#robotaxi'], launch: ['Launch', '#launches'], filing: ['Filing', '#filings'], other: ['Other', '#companies'] };
const knownVehicle = (id: string) => D.starship_fleet.vehicles.some((v: Row) => v.id === id) || D.spacex.starship.some((f: Row) => f.launch !== 'planned' && (f.ship === id || f.booster === id));
function newsHref(u: Row) {
  const m = u.title.match(/\b(Ship|Booster) (\d+)\b/);
  if (m && knownVehicle(m[1][0] + m[2])) return `#starship-${(m[1][0] + m[2]).toLowerCase()}`;
  if (/\bStarship\b|\bFlight \d+\b/.test(u.title)) return '#starship';
  if (/\bstock\b|\bshares\b/i.test(u.title)) return '#stocks';
  if (/\bCybercab|\brobotaxi/i.test(u.title)) return '#robotaxi';
  if (/\bOptimus\b/.test(u.title)) return '#optimus';
  if (u.topic === 'other') { const c = D.companies.find((x: Row) => newsOf(x.name).includes(u)); if (c) return `#companies-${slug(c.name)}`; }
  return TOPIC[u.topic][1];
}
export const newsRow = (u: Row): Item => ({ iso: u.date, title: <a href={newsHref(u)}>{u.title}</a>, line: u.text, meta: <><Cite id={u.src} />{u.post_url ? <a className="src" href={safe(u.post_url)}>Post on X</a> : null}</> });
// Which news belongs to which company.
const ABOUT: Record<string, (u: Row) => boolean> = { Tesla: u => ['tesla', 'robotaxi'].includes(u.topic) || /\bTesla\b/.test(u.title), SpaceX: u => ['spacex', 'launch'].includes(u.topic) || /\bSpaceX\b/.test(u.title), Neuralink: u => /neuralink|blindsight/i.test(u.title + u.text), 'The Boring Company': u => /boring company|vegas loop|music city loop/i.test(u.title + u.text), 'xAI and X': u => /\bxAI\b|\bGrok\b/.test(u.title + u.text) };
export const newsOf = (name: string): Row[] => D.updates.filter(ABOUT[name] || ((u: Row) => (u.title + u.text).includes(name)));

// All autonomous miles on one time line. Tesla's safety report counts them week by week (a week is dated by its Monday, so its total stands on the Sunday),
// then come readings of Tesla's live counter: the ones reported before ours, our own daily ones, and the counter now.
export function milesRows(): Row[] {
  const s = D.safety_report, weeks = [...new Set<string>(s.cities.flatMap((c: Row) => c.weeks.map((w: any) => w[0])))].sort(), upTo = (c: Row, d: string) => c.weeks.findLast((w: any) => w[0] <= d)?.[1] || 0;
  const sunday = (d: string) => { const t = localDay(d); if (t.getDay() === 1) t.setDate(t.getDate() + 6); return t.toLocaleDateString('sv-SE'); };
  const row = (date: string, m: number, how: string, more?: Row): Row => ({ date, m, [how]: m, label: `${day(date)}: ${how === 'c' ? 'counted' : 'Tesla’s estimate'}`, ...more });
  const counted = weeks.map(d => row(sunday(d), s.cities.reduce((a: number, c: Row) => a + upTo(c, d), 0), 'c')), last = counted.at(-1)!;
  last.e = last.m;
  const read = new Map<string, Row>(); D.miles_past.readings.forEach(([d, m]: any) => read.set(d, row(d, m, 'e'))); D.robotaxi_miles.history.forEach(([t, m]: any) => { const d = usDay(t); read.set(d, row(d, m, 'e', { at: +new Date(t) })); });
  const at = milesAt(), now = usDay(at); read.delete(now);
  return [...counted, ...[...read.values()].filter(r => r.date > last.date).sort((a, b) => a.date < b.date ? -1 : 1), row(now, milesNow(), 'e', { at })];
}
// How long ago the total was half of today's, read off the line.
function halfAgo(a: Row[]) {
  const t = (r: Row) => r.at ?? +localDay(r.date), end = a.at(-1)!, half = end.m / 2, i = a.findLastIndex(r => r.m <= half), p = a[i], q = a[i + 1];
  return Math.round((t(end) - (t(p) + (half - p.m) / (q.m - p.m) * (t(q) - t(p)))) / 864e5);
}
export const milesView = (): View => {
  const a = milesRows(), end = a.findLast(r => r.c != null)!.date;
  return { title: 'Total so far', kind: 'lines', total: 'm', calendar: true, live: true, fmt: v => v == null ? '' : num(v), axis: v => v / 1e6 + 'M', rows: a, src: [D.safety_report.src, D.robotaxi_miles.src, ...D.miles_past.readings.map((r: any) => r[2])], ranges: [['All', 0], ['90 days', 90], ['30 days', 30]],
    fact: <><strong>Half of all miles</strong> came in the last {plural(halfAgo(a), 'day')}.</>, note: `Counted miles run to ${shortDay(end)} and cover cars with no safety monitor. After that, Tesla’s counter estimates the total, and Tesla corrects it from time to time.`,
    series: [{ key: 'c', name: 'Confirmed count', color: 'cab', fill: true }, { key: 'e', name: 'Tesla’s estimate', color: 'ink', dash: true }] };
};
// Miles per minute, day by day. Tesla publishes one total a day, so the all-day average is the change between two totals over the minutes between them.
// Before our own readings, it is the pace that was reported on that date.
const dayRates = (): Row[] => [...D.miles_past.paces.map(([date, d, src]: any) => ({ date, avg: d / 1440, src })),
  ...D.robotaxi_miles.tesla_days.slice(1).map(([t, m]: any, i: number) => { const [t0, m0] = D.robotaxi_miles.tesla_days[i]; return { date: usDay(t), avg: (m - m0) / ((+new Date(t) - +new Date(t0)) / 6e4), src: D.robotaxi_miles.src }; })];
// The part of a day between sunrise and sunset in central Texas, where most of the miles are.
function daylight(d: Date) {
  const n = (+d - +new Date(d.getFullYear(), 0, 0)) / 864e5, rad = Math.PI / 180, lat = 30.3 * rad, sun = -23.44 * rad * Math.cos(2 * Math.PI * (n + 10) / 365);
  return Math.acos((Math.sin(-.833 * rad) - Math.sin(lat) * Math.sin(sun)) / (Math.cos(lat) * Math.cos(sun))) / Math.PI;
}
// Tesla does not publish miles by the hour. Its safety report does say how many counted miles were after dark, so the rest, held against the
// daylight in the weeks they were driven, gives how much faster miles add up in daytime than over a whole day.
function daytime() {
  const s = D.safety_report, share = 1 - s.conditions.after_dark / s.total; let lit = 0;
  s.cities.forEach((c: Row) => c.weeks.forEach(([w, m]: any, i: number) => { const mid = localDay(w); mid.setDate(mid.getDate() + 3); lit += (m - (i ? c.weeks[i - 1][1] : 0)) * daylight(mid); }));
  return { share, times: share / (lit / s.total) };
}
export const minuteView = (): View => {
  const { share, times } = daytime(), all: Row[] = dayRates().map(r => ({ ...r, label: shortDay(r.date), day: r.avg * times })), rows = all.slice(-7);
  return { title: 'Miles per minute, by day', kind: 'bars', group: true, fmt: v => v == null ? 'n/a' : num(Math.round(v)), rows, tableRows: all, src: [...new Set([...rows.map(r => r.src), D.safety_report.src])],
    series: [{ key: 'day', name: 'Daytime, our estimate', color: 'c2' }, { key: 'avg', name: 'All-day average', color: 'c1' }],
    note: `Tesla does not publish miles by the hour. ${Math.round(share * 100)}% of its counted miles to ${shortDay(D.safety_report.as_of)} were before dark, which puts daytime at about ${times.toFixed(1)} times the all-day average. Each day runs to 11 AM Central; dates before ${shortDay(usDay(D.robotaxi_miles.tesla_days[1][0]))} show the pace reported then.` };
};
export const quarterView = (tab: string, title: string, key: string, q: Row[], fmt: (v: any) => string, color: string, note?: string): View => ({ tab, title, note, kind: 'bars', fmt, series: [{ key, name: tab, color }], down: q.some(r => r[key] < 0), rows: q.map(r => ({ ...r, label: qName(r.q) })) });
export const segmentView = (q: Row[], series: Series[], src: string[], note: string): View => ({ title: 'Revenue by segment', note, kind: 'bars', fmt: usd, src, series, rows: q.map(r => ({ ...r, label: qName(r.q) })) });
export function PaceChart() {
  const y = String(D.launches.counts.year), p = String(+y - 1), cum = (yr: string) => { const m: Record<string, number> = {}; let n = 0; D.launch_history.rows.forEach((r: any) => { if (r[0].startsWith(yr)) m[r[0].slice(5)] = ++n; }); return m; }, a = cum(y), b = cum(p), out: Row[] = []; let ca = 0, cb = 0;
  const upTo = D.launch_history.as_of.startsWith(y) ? D.launch_history.as_of.slice(5) : '12-31';
  for (let i = 0; i < 365; i++) { const d = new Date(2025, 0, 1 + i), k = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; ca = a[k] ?? ca; cb = b[k] ?? cb; const f = `2025-${k}`; out.push({ date: f, label: shortDay(f), a: k <= upTo ? ca : null, b: cb }); }
  return <Chart id="pace" views={[{ title: `Launches so far, ${y} against ${p}`, note: 'Falcon 9, Falcon Heavy and Starship.', kind: 'lines', fmt: num, src: D.launch_history.src, rows: out, tableRows: out.filter((r, i) => i === 364 || out[i + 1].date.endsWith('-01')), series: [{ key: 'b', name: p, color: 'c2' }, { key: 'a', name: y, color: 'c1' }] }]} />;
}
export function MonthChart() {
  const y = String(D.launches.counts.year), last = D.launch_history.as_of.startsWith(y) ? +D.launch_history.as_of.slice(5, 7) : 12, out: Row[] = [...Array(last)].map((_, i) => ({ label: new Date(2025, i, 1).toLocaleDateString('en-US', { month: 'short' }), west: 0, cape: 0, base: 0 }));
  D.launch_history.rows.filter((r: any) => r[0].startsWith(y)).forEach((r: any) => { out[+r[0].slice(5, 7) - 1][r[2].startsWith('starbase') ? 'base' : /Vandenberg/.test(D.launch_sites.find((s: Row) => s.id === r[2])?.site) ? 'west' : 'cape']++; });
  return <Chart id="months" views={[{ title: `Launches by month, ${y}`, note: 'Counted by launch day in UTC.', kind: 'bars', flat: true, fmt: num, src: D.launch_history.src, rows: out, series: [{ key: 'west', name: 'Vandenberg', color: 'c1' }, { key: 'cape', name: 'Florida', color: 'c2' }, { key: 'base', name: 'Starbase', color: 'c3' }] }]} />;
}
export function VersusCharts() {
  const [a, b] = [D.tesla.quarters, D.spacex.quarters] as Row[][], all = [...new Set([...a, ...b].map(r => r.q))].sort(), src = [...new Set([...a, ...b].map(r => r.src))];
  const one = (id: string, title: string, key: string, note: string) => <Chart id={id} views={[{ title, note, kind: 'bars', group: true, fmt: usd, src, rows: all.map(q => ({ label: qName(q), t: a.find(r => r.q === q)?.[key], s: b.find(r => r.q === q)?.[key] })), series: [{ key: 't', name: 'Tesla', color: 'c2' }, { key: 's', name: 'SpaceX', color: 'c1' }] }]} />;
  return <div className="grid two">{one('vs-revenue', 'Revenue', 'revenue_m', 'All sales in the quarter.')}{one('vs-profit', 'Net income', 'net_income_m', 'A minus sign is a loss.')}</div>;
}
