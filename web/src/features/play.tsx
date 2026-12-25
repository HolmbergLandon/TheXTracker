// Play with the numbers: three small things a visitor can set or watch. Everything is worked out from the same data as the rest of the site.
import { D, OPENED, type Row, day, lastOf, localDay, milesNow, num, pace, qName, quarterDays, today } from '../lib/core';
import { useNow, useUI } from '../lib/store';
import { milesRows } from './shared';

// Total miles on a day, read off the line between the two readings around it.
function milesOn(iso: string) {
  const a = milesRows(), t = (r: Row) => r.at ?? +localDay(r.date), at = +localDay(iso), i = a.findLastIndex(r => t(r) <= at); if (i < 0) return 0; if (i === a.length - 1) return a[i].m;
  const p = a[i], q = a[i + 1]; return p.m + (q.m - p.m) * (at - t(p)) / (t(q) - t(p));
}
const spell = (s: number) => s < 90 ? `${Math.round(s)} sec` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} hr`;
function Since() {
  const sec = (useNow(100) - OPENED) / 1000, t = lastOf(D.tesla.quarters, 'revenue_m'), s = lastOf(D.spacex.quarters, 'revenue_m'), sold = lastOf(D.tesla.quarters, 'deliveries');
  const rate = (n: number, q: string) => n / quarterDays(q) / 86400, a: [number, string, string][] = [[pace().day / 86400, '', 'miles driven by robotaxis'], [rate(sold.deliveries, sold.q), '', 'Teslas delivered'], [rate(t.revenue_m * 1e6, t.q), '$', 'in Tesla revenue'], [rate(s.revenue_m * 1e6, s.q), '$', 'in SpaceX revenue']];
  return <article className="tile"><h3>Since you opened this site</h3><ul className="ticks">{a.map(([r, unit, what]) => <li key={what}><b>{unit}{num(Math.floor(r * sec))}</b><span>{what}</span></li>)}</ul><p className="note">At the pace of the last 24 hours for miles, and of {qName(t.q)} for the rest.</p></article>;
}
function SinceDay() {
  const max = today(), min = milesRows()[0].date, start = () => { const d = new Date(); d.setDate(d.getDate() - 30); return d.toLocaleDateString('sv-SE'); }, [d, set] = useUI<string>('playDay', start()), ok = d && d >= min && d <= max;
  let out: [string, string][] = [];
  if (ok) {
    const flew = D.launch_history.rows.filter((r: any) => r[0] >= d).length, f = D.robotaxi.fleet_history, then = f.findLast((r: Row) => r.date <= d), grew = then ? f.at(-1).total - then.total : null, area = D.coverage_history.features.filter((x: Row) => x.properties.added >= d).length;
    out = [[num(flew), flew === 1 ? 'SpaceX launch' : 'SpaceX launches'], [num(Math.round(milesNow() - milesOn(d))), 'miles driven by robotaxis'], grew != null ? [num(grew), 'more robotaxis registered in Texas'] : [num(f.at(-1).total), 'robotaxis registered in Texas so far'], [num(area), 'robotaxi areas opened or expanded']];
  }
  return <article className="tile"><h3><label htmlFor="play-day">Since a day you pick</label></h3><input id="play-day" type="date" min={min} max={max} value={d} onChange={e => set(e.target.value)} /><ul className="ticks fresh" key={d} aria-live="polite">{ok ? out.map(([n, w]) => <li key={w}><b>{n}</b><span>{w}</span></li>) : <li><span>Pick a day between {day(min)} and today.</span></li>}</ul><p className="note">Your birthday, a trip, any day since {day(min)}.</p></article>;
}
function Driving() {
  const [m, set] = useUI<number>('playMiles', 13500), min = 1000, max = 40000;
  return <article className="tile"><h3><label htmlFor="play-miles">Your driving against the fleet</label></h3><p className="set"><b>{num(m)}</b> miles a year</p><input id="play-miles" type="range" min={min} max={max} step={500} value={m} style={{ '--at': `${(m - min) / (max - min) * 100}%` } as any} onChange={e => set(+e.target.value)} /><div className="lead"><b>{spell(m / (pace().day / 86400))}</b><span>is all the robotaxi fleet needs to drive your year. Every day it does {num(Math.round(pace().day / m))} of them.</span></div><p className="note">All robotaxis together, at their pace of the last 24 hours.</p></article>;
}
export const Play = () => <div className="grid three play"><Since /><SinceDay /><Driving /></div>;
