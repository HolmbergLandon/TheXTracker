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
// Miles per minute. The pace Tesla publishes with each daily total is its average over the last 7 days; the paces reported before our own readings are the same figure.
// The second view is the change between one daily total and the next, which swings with the day of the week.
export const minuteViews = (): View[] => {
  const M = D.robotaxi_miles, base = { kind: 'bars' as const, fmt: (v: any) => v == null ? 'n/a' : num(Math.round(v)) };
  const view = (all: Row[], v: Pick<View, 'tab' | 'title' | 'note' | 'series'>): View => { const a = all.map(r => ({ ...r, label: shortDay(r.date) })), rows = a.slice(-7); return { ...base, ...v, rows, tableRows: a, src: [...new Set(rows.map((r: Row) => r.src))] }; };
  return [
    view([...D.miles_past.paces.map(([date, d, src]: any) => ({ date, n: d / 1440, src })), ...M.tesla_avg.map(([t, d]: any) => ({ date: usDay(t), n: d / 1440, src: M.src }))],
      { tab: '7-day average', title: 'Average miles per minute', series: [{ key: 'n', name: '7-day average', color: 'c2' }], note: 'Each bar averages the 7 days before it, day and night, from Tesla’s own estimate.' }),
    view(M.tesla_days.slice(1).map(([t, m]: any, i: number) => { const [t0, m0] = M.tesla_days[i]; return { date: usDay(t), n: (m - m0) / ((+new Date(t) - +new Date(t0)) / 6e4), src: M.src }; }),
      { tab: 'Each day', title: 'Average miles per minute', series: [{ key: 'n', name: 'Each day', color: 'c1' }], note: 'One day at a time, to 11 AM Central, from Tesla’s own estimate. Single days swing, so the 7-day average shows the trend better.' })];
};
export const quarterView = (tab: string, title: string, key: string, q: Row[], fmt: (v: any) => string, color: string, note?: string): View => ({ tab, title, note, kind: 'bars', fmt, series: [{ key, name: tab, color }], down: q.some(r => r[key] < 0), rows: q.map(r => ({ ...r, label: qName(r.q) })) });
export const segmentView = (q: Row[], series: Series[], src: string[], note: string): View => ({ title: 'Revenue by segment', note, kind: 'bars', fmt: usd, src, series, rows: q.map(r => ({ ...r, label: qName(r.q) })) });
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
