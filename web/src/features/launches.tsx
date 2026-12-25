// Launch schedule, calendar and countdown.
// One rule for every launch list and countdown: the visitor's own date and time first, UTC second. Only the launch-day calendar is in UTC, because the launch history is, and it says so.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { D, type Row, day, localDay, monthYear, nearDay, num, pad2, part, plural, shortDay, still, tone } from '../lib/core';
import { ui, useNow, useRun, useSeen, useSize, useUI } from '../lib/store';
import { Arrow, Button, Figure, Foot, type Item, More, PageTop, Rows, Section, Seg, Srcs, Status, From, Tile, useFirst, useSeg } from '../ui/kit';
import { barPath, niceStep } from '../ui/Chart';
import { PaceChart } from './shared';

export const thisYear = () => String(D.launches.counts.year);
export const padCount = (id: string) => D.launch_history.rows.filter((r: any) => r[2] === id && r[0].startsWith(thisYear())).length;
export const utcDay = (l: Row) => l.net.slice(0, 10);
export const dated = (l: Row) => l.precision === 'time' || l.precision === 'day';
const quarterOf = (l: Row) => `Q${Math.floor(new Date(l.net).getUTCMonth() / 3) + 1}`;
export const ownDay = (l: Row): string => l.precision === 'time' ? new Date(l.net).toLocaleDateString('sv-SE') : utcDay(l);
export const launchDate = (l: Row): { iso?: string; when?: [string, string] } => dated(l) ? { iso: ownDay(l) } : { when: l.precision === 'month' ? [new Date(l.net).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long' }), l.net.slice(0, 4)] : [`${quarterOf(l)} ${l.net.slice(0, 4)}`, ''] };
// A launch known only by month or quarter sorts after the dated ones in that period.
const sortKey = (l: Row) => { const d = new Date(l.net), y = d.getUTCFullYear(), m = d.getUTCMonth(); return dated(l) ? +d : l.precision === 'month' ? Date.UTC(y, m + 1, 0) : Date.UTC(y, Math.floor(m / 3) * 3 + 3, 1); };
export const upcoming = (): Row[] => D.launches.upcoming.filter((l: Row) => l.precision !== 'time' || +new Date(l.net) > Date.now() - 36 * 36e5).sort((a: Row, b: Row) => sortKey(a) - sortKey(b));
export const nextLaunch = () => upcoming().find(l => l.precision === 'time' && +new Date(l.net) > Date.now());
// The next launch, kept right: when one has lifted off, everything that shows it moves on to the one after.
export const useNextLaunch = () => { useNow(1000); return nextLaunch(); };
export const hm = (d: Date, timeZone?: string) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone });
export const zone = (style: 'short' | 'long' = 'short', d = new Date()) => new Intl.DateTimeFormat('en-US', { timeZoneName: style }).formatToParts(d).find(p => p.type === 'timeZoneName')!.value;
const inUtc = (l: Row) => !new Date(l.net).getTimezoneOffset();
export const utcTime = (l: Row) => inUtc(l) ? '' : `${ownDay(l) === utcDay(l) ? '' : shortDay(utcDay(l)) + ', '}${hm(new Date(l.net), 'UTC')} UTC`;
export const ownTime = (l: Row) => `${hm(new Date(l.net))} ${zone('short', new Date(l.net))}`;
const ClockLine = ({ l }: { l: Row }) => l.precision === 'time' ? <span className="own">{ownTime(l)}{utcTime(l) ? <> <small>{utcTime(l)}</small></> : null}</span> : null;
export const timeNote = () => `Times are ${new Date().getTimezoneOffset() ? `yours, ${zone('long')}` : `in ${zone()}`}. They often slip.`;
// The pad: from the history when the launch has flown, else the pad at that site that flies this rocket.
export function padOf(l: Row): Row | undefined {
  const town = (s: string) => s.split(/[ ,]/)[0], flown = D.launch_history.rows.find((r: any) => r[0] === utcDay(l) && r[1] === l.vehicle && D.launch_sites.find((s: Row) => s.id === r[2])?.site.startsWith(town(l.site)));
  const a = D.launch_sites.filter((s: Row) => town(s.site) === town(l.site));
  return D.launch_sites.find((s: Row) => s.id === flown?.[2]) || a.find((s: Row) => s.status === 'active' && s.vehicles.includes(l.vehicle)) || a.find((s: Row) => s.vehicles.includes(l.vehicle)) || a[0];
}
const SiteLink = ({ l }: { l: Row }) => { const p = padOf(l); return p ? <a href={`#sites-${p.id}`}>{l.site}</a> : <>{l.site}</>; };
export const launchRow = (l: Row): Item => ({ ...launchDate(l), id: l.id, title: l.mission, line: l.note, meta: <><ClockLine l={l} /><span>{l.vehicle}, <SiteLink l={l} /></span></>, status: l.precision === 'time' && +new Date(l.net) < Date.now() ? <Status s="tbd" word="Awaiting result" /> : <Status s={l.status} /> });
const flownRow = (l: Row): Item => ({ ...launchRow(l), status: l.status === 'success' ? null : <Status s={l.status} /> });
const calLink = (l: Row) => { const z = (d: Date) => d.toISOString().replace(/[-:]|\.\d+/g, ''), t = new Date(l.net); return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(l.mission + ' launch')}&dates=${z(t)}/${z(new Date(+t + 36e5))}&location=${encodeURIComponent(l.site)}&details=${encodeURIComponent(l.vehicle + '. Launch times often slip.')}`; };

const secs = (l: Row) => Math.max(0, (+new Date(l.net) - Date.now()) / 1000 | 0);
export function Countdown({ l }: { l: Row }) { useNow(1000); const s = secs(l), d = s / 86400 | 0; return <>{d ? d + 'd ' : ''}{pad2(s % 86400 / 3600 | 0)}:{pad2(s % 3600 / 60 | 0)}:{pad2(s % 60)}</>; }
// The big clock. A number that changes slides in from above.
const Flip = ({ v }: { v: string }) => <b className="flip">{[...v].map((c, i) => <span key={i + c} className="tock">{c}</span>)}</b>;
export function Clock({ l }: { l: Row }) { useNow(1000); const s = secs(l), days = s / 86400 | 0; return <div className="clock">{([...(days ? [['days', days]] : []), ['hours', s % 86400 / 3600 | 0], ['min', s % 3600 / 60 | 0], ['sec', s % 60]] as [string, number][]).map(([u, v]) => <div key={u}><Flip v={pad2(v)} /><span>{u}</span></div>)}</div>; }

/* Launch days of the year. Wide screens show the whole year, narrow ones a month at a time; a day lists its missions. */
const launchesOn = () => { const by: Record<string, any[]> = {}; D.launch_history.rows.forEach((r: any) => (by[r[0]] ??= []).push(r)); return by; };
function Calendar({ year }: { year: string }) {
  const [box, W] = useSize<HTMLDivElement>(), [kept, setDay] = useUI<string>('day'), [keptMonth, setMonth] = useUI<string>('month'), focus = useRef('');
  const by = launchesOn(), days = Object.keys(by).filter(d => d.startsWith(year)), wide = W >= 1000;
  useLayoutEffect(() => { if (!focus.current) return; const b = box.current!.querySelector<HTMLButtonElement>(focus.current); focus.current = ''; (b?.disabled ? b.parentElement!.querySelector<HTMLButtonElement>('button:not(:disabled)') : b)?.focus({ preventScroll: true }); });
  if (!days.length) return <div className="tile night" data-theme="dark" id="calendar" ref={box}><p className="empty">No launches yet in {year}.</p></div>;
  const on = kept?.startsWith(year) ? kept : days.at(-1)!, month = keptMonth?.startsWith(year) ? keptMonth : on.slice(0, 7), n = days.reduce((a, d) => a + by[d].length, 0), at = days.indexOf(on);
  const set = (d: string, sel: string) => { focus.current = sel; setMonth(d.slice(0, 7)); setDay(d); };
  const cell = (d: string) => { const a = by[d]; return a ? <button key={d} data-tip={`${shortDay(d)}: ${a.map(r => r[4]).join(', ')}`} type="button" className={`d x${Math.min(3, a.length)}`} data-day={d} aria-pressed={d === on} aria-label={`${day(d)}, ${plural(a.length, 'launch', 'launches')}`} onClick={() => set(d, `[data-day="${d}"]`)}><span>{+d.slice(8)}</span></button> : <i key={d} className="d"><span>{+d.slice(8)}</span></i>; };
  const iso = (m: number, d: number) => `${year}-${pad2(m + 1)}-${pad2(d)}`, len = (m: number) => new Date(+year, m + 1, 0).getDate(), first = (m: number) => new Date(+year, m, 1).getDay();
  const months = [...Array(12)].map((_, m) => days.filter(d => +d.slice(5, 7) === m + 1).reduce((a, d) => a + by[d].length, 0)), top = months.indexOf(Math.max(...months));
  const gap = days.slice(1).reduce((g, d, i) => Math.max(g, Math.round((+localDay(d) - +localDay(days[i])) / 864e5) - 1), 0);
  let grid: ReactNode;
  if (wide) grid = <div className="yeargrid"><div className="weekdays" aria-hidden="true">{['', 'Mon', '', 'Wed', '', 'Fri', ''].map((w, i) => <span key={i}>{w}</span>)}</div><div>
    <div className="months">{[...Array(12)].map((_, m) => { const doy = Math.round((+new Date(+year, m, 1) - +new Date(+year, 0, 1)) / 864e5), col = Math.floor((doy + first(0)) / 7) + 1; return <span key={m} style={{ gridColumn: `${col + (first(m) ? 1 : 0)}/span 4` }}>{part(iso(m, 1), { month: 'short' })}</span>; })}</div>
    <div className="year"><u style={{ gridRow: `span ${first(0) || 1}`, display: first(0) ? undefined : 'none' }} />{[...Array(12)].flatMap((_, m) => [...Array(len(m))].map((_, d) => cell(iso(m, d + 1))))}</div></div></div>;
  else {
    const m = +month.slice(5) - 1, turn = (by1: number) => { const to = `${year}-${pad2(m + 1 + by1)}`, d = days.findLast(x => x.startsWith(to)); focus.current = `[data-month="${by1}"]`; if (d) setDay(d); setMonth(to); };
    grid = <><div className="mhead"><button type="button" className="icon" data-month="-1" disabled={!m} aria-label="Previous month" onClick={() => turn(-1)}><Arrow /></button><b>{part(iso(m, 1), { month: 'long', year: 'numeric' })}</b><button type="button" className="icon" data-month="1" disabled={!(m < 11 && `${year}-${pad2(m + 2)}` <= D.launch_history.as_of.slice(0, 7))} aria-label="Next month" onClick={() => turn(1)}><Arrow /></button></div><div className="month">{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, i) => <em key={i}>{w}</em>)}{[...Array(first(m))].map((_, i) => <u key={i} />)}{[...Array(len(m))].map((_, d) => cell(iso(m, d + 1)))}</div></>;
  }
  return <div className="tile night" data-theme="dark" id="calendar" ref={box}>{W ? <div className={`cal${wide ? ' wide' : ''}`}><div>
    <div className="sum"><div><b><Figure>{num(n)}</Figure></b><span>{n === 1 ? 'launch' : 'launches'} in {year}</span></div><div><b><Figure>{num(days.length)}</Figure></b><span>days with one</span></div><div><b>{part(iso(top, 1), { month: wide ? 'long' : 'short' })}</b><span>busiest month, {months[top]}</span></div><div><b>{plural(gap, 'day')}</b><span>longest wait</span></div></div>{grid}
    <div className="legend"><span>None</span><i className="d" /><i className="x1" /><i className="x2" /><i className="x3" /><span>3 or more in a day</span></div></div>
    <div className="on" aria-live="polite"><div className="onhead"><h3>{part(on, { weekday: 'long', month: 'long', day: 'numeric' })}</h3></div><ul key={on} className="fresh">{by[on].map((r, i) => { const p = D.launch_sites.find((s: Row) => s.id === r[2]); return <li key={i}><div className="t">{r[4]}</div><p>{r[1]} from <a href={`#sites-${p.id}`}>{p.name}</a></p><Status s={r[3]} /></li>; })}</ul><div className="step"><button type="button" className="icon" data-go="-1" disabled={at <= 0} aria-label="Previous launch day" onClick={() => set(days[at - 1], '[data-go="-1"]')}><Arrow /></button><button type="button" className="icon" data-go="1" disabled={at >= days.length - 1} aria-label="Next launch day" onClick={() => set(days[at + 1], '[data-go="1"]')}><Arrow /></button></div></div></div> : null}
    <Foot>Days are in UTC. Source: <Srcs ids={[D.launch_history.src]} />.</Foot></div>;
}

/* Every year since 2006, January to December. Closed years come from launch_years.json, the last two from the launch history. */
export function yearCounts() {
  const out: Record<string, (number | null)[]> = Object.fromEntries(Object.entries(D.launch_years.years).map(([y, a]: any) => [y, [...a]])), have = new Set<string>(D.launch_history.rows.map((r: any) => r[0].slice(0, 4)).filter((y: string) => !out[y] || y === thisYear()));
  have.forEach(y => { out[y] = Array(12).fill(0); }); D.launch_history.rows.forEach((r: any) => { const y = r[0].slice(0, 4); if (have.has(y)) out[y][+r[0].slice(5, 7) - 1]!++; });
  const as = D.launch_history.as_of, now = out[as.slice(0, 4)]; if (now) for (let m = +as.slice(5, 7); m < 12; m++) now[m] = null;
  return out;
}
const MON = [...Array(12)].map((_, m) => new Date(2025, m, 1).toLocaleDateString('en-US', { month: 'long' }));
// One colour a year, in rainbow order. The busy recent years, whose lines stand apart, get most of the range.
const RAMP = [[139, 123, 255], [79, 155, 255], [44, 201, 192], [111, 211, 95], [242, 214, 75], [255, 154, 61], [255, 93, 115]];
function Years({ how }: { how: string }) {
  const [box, W, H] = useSize<HTMLDivElement>(), [eye, seen] = useSeen<SVGSVGElement>(.25), t = useRun(how, seen, 1300, still), all = yearCounts(), names = Object.keys(all).sort(), sum = (y: string) => all[y].reduce<number>((a, n) => a + (n || 0), 0);
  const [kept, pick] = useUI<string>('bigYear'), on = all[kept] ? kept : names.at(-1)!, lines: Record<string, number[][]> = {};
  const hue = (y: string) => { const p = (names.indexOf(y) / (names.length - 1 || 1)) ** 1.7 * (RAMP.length - 1), i = Math.min(RAMP.length - 2, p | 0); return `rgb(${RAMP[i].map((c, k) => Math.round(c + (RAMP[i + 1][k] - c) * (p - i))).join(' ')})`; };
  const a = all[on], n = sum(on), high = Math.max(...a.map(x => x || 0)), was = names[names.indexOf(on) - 1], best = a.findIndex(x => x === high);
  let body: ReactNode = null;
  if (W && H) {
    const L = 36, R = W < 560 ? 40 : 92, T = 14, B = 28, run = (y: string) => { let q = 0; return [0, ...all[y].map(n => n == null ? null : q += n)]; }, top = how === 'total' ? Math.max(...names.map(sum)) : Math.max(...names.flatMap(y => all[y]).map(n => n || 0)), g = niceStep(top), yy = (n: number) => T + (1 - n / top) * (H - T - B), k = 1 - (1 - t) ** 3;
    const text = (x: number, y: number, s: any, c = '', anchor: any = 'middle', key?: any, style?: any) => <text x={x} y={y} className={c} textAnchor={anchor} key={key} style={style}>{s}</text>, grid: ReactNode[] = [];
    for (let q = 0; q <= top; q += g) grid.push(<g key={q}><line className={q ? 'grid' : 'base'} x1={L} x2={W - R} y1={yy(q)} y2={yy(q)} />{text(L - 8, yy(q) + 4, q, '', 'end')}</g>);
    if (how === 'total') {
      const x = (m: number) => L + m / 12 * (W - L - R), taken: number[] = []; names.forEach(y => { lines[y] = run(y).map((n, m) => n == null ? null : [x(m), yy(n)]).filter(Boolean) as number[][]; });
      const e = lines[on].at(-1)!;
      body = <>{MON.map((m, i) => W > 700 || i % 2 === 0 ? text(x(i + .5), H - 6, m.slice(0, 3), '', 'middle', m) : null)}{names.filter(y => y !== on).concat(on).map(y => <polyline key={y} points={lines[y].map(q => q.map(z => z.toFixed(1)).join()).join(' ')} pathLength={1} className={y === on ? 'glow' : ''} style={{ stroke: hue(y), color: hue(y), strokeWidth: y === on ? 5 : 2, strokeDasharray: 1, strokeDashoffset: 1 - Math.max(0, Math.min(1, k * 1.6 - names.indexOf(y) / names.length * .6)) }} opacity={y === on ? 1 : .8} />)}
        {t > .85 ? [on, ...names.filter(y => y !== on).reverse()].map(y => { const e = lines[y].at(-1)!, ty = Math.max(T + 4, e[1]); if (taken.some(q => Math.abs(q - ty) < 15)) return null; taken.push(ty); return text(e[0] + 8, ty + 4, W < 560 ? y : `${y}: ${sum(y)}`, y === on ? 'on' : '', 'start', 'l' + y, { fill: hue(y) }); }) : null}{t > .85 ? <circle cx={e[0]} cy={e[1]} r={6} style={{ fill: hue(on) }} /> : null}</>;
    } else {
      const step = (W - L - 8) / 12, bw = Math.min(64, step * .62);
      body = <>{all[on].map((n, m) => { const cx = L + step * (m + .5), b = was ? all[was][m] : 0; return <g key={m}>{text(cx, H - 6, W < 560 ? MON[m][0] : MON[m].slice(0, 3))}{b ? <path d={barPath(cx - bw / 2, yy(b * k), bw, yy(0) - yy(b * k), 5, true)} style={{ fill: hue(was) }} opacity=".38" /> : null}{n ? <><path d={barPath(cx - bw / 2 + 5, yy(n * k), bw - 10, yy(0) - yy(n * k), 5, true)} style={{ fill: hue(on) }} />{text(cx, yy(n * k) - 7, n, 'on')}</> : null}</g>; })}</>;
    }
    body = <>{grid}{body}</>;
  }
  // The nearest line under the pointer is the one that lights up.
  const near = (ev: React.PointerEvent<SVGSVGElement>) => { if (how !== 'total') return; const r = ev.currentTarget.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; let hit = '', far = 28; for (const [k, p] of Object.entries(lines)) for (let i = 1; i < p.length; i++) { if (x < p[i - 1][0] || x > p[i][0]) continue; const at = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0]), d = Math.abs(at - y); if (d < far) { far = d; hit = k; } } if (hit) pick(hit); };
  return <div className="tile night" data-theme="dark" id="yearsbox"><div className="figs"><div className="lead"><b><Figure>{num(n)}</Figure></b><span>{n === 1 ? 'launch' : 'launches'} in {on}{on === D.launch_history.as_of.slice(0, 4) ? ' so far' : ''}</span></div><p>{!n ? 'No launches that year.' : `${n > 9 ? `Busiest month: ${MON[best]}, with ${high}. ` : ''}${was && sum(was) ? `The year before had ${sum(was)}.` : ''}${how === 'month' && was ? ` The faded bars are ${was}.` : ''}`}</p></div>
    <div className="plot" ref={box}><svg ref={eye} role="img" tabIndex={0} viewBox={W ? `0 0 ${W} ${H}` : undefined} aria-label={`${on}: ${a.map((x, m) => x == null ? '' : `${MON[m]} ${x}`).filter(Boolean).join(', ')}. Use the arrow keys to change the year.`} onPointerMove={near} onPointerDown={near} onKeyDown={e => { const d = ({ ArrowLeft: -1, ArrowRight: 1 } as any)[e.key]; if (!d) return; e.preventDefault(); const y = names[names.indexOf(on) + d]; if (y) pick(y); }}>{body}<rect width={W} height={H} fill="transparent" /></svg></div>
    <div className="years" role="group" aria-label="Year">{names.map(y => <button type="button" key={y} aria-pressed={y === on} style={{ '--y': hue(y) } as any} onClick={() => pick(y)}><b>{y}</b><span>{sum(y)}</span></button>)}</div><p className="note">Falcon 1, Falcon 9, Falcon Heavy and Starship. Early Starship test hops are not counted. Source: <Srcs ids={[D.launch_years.src]} />, {nearDay(D.launch_history.as_of)}.</p></div>;
}

const NEXT = 6, PAST = 5;
function UpNext({ rocket }: { rocket: string }) {
  const a = upcoming().filter(l => rocket === 'all' || l.vehicle === rocket), [some, all] = useFirst(a, NEXT, 'allNext');
  return <Tile cls="list"><Rows of={some.map(launchRow)} empty="Nothing listed for this rocket right now." />{all}<Foot>Source: <Srcs ids={D.launches.upcoming.map((l: Row) => l.src)} />.</Foot></Tile>;
}
const JustFlown = () => { const r = D.launches.recent, [some, all] = useFirst<Row>(r, PAST, 'allPast'); return <Tile cls="list"><Rows of={some.map(flownRow)} />{all}<Foot>Source: <Srcs ids={r.map((l: Row) => l.src)} />.</Foot></Tile>; };

export function Launches() {
  const n = useNextLaunch(), c = D.launches.counts, y = thisYear(), pad = n && padOf(n);
  const rockets = [['all', 'All'], ...[...new Set<string>(D.launches.upcoming.map((l: Row) => l.vehicle))].map(v => [v, v])] as [string, string][], years = [[y, y], [String(+y - 1), String(+y - 1)]] as [string, string][], hows = [['total', 'Running total'], ['month', 'Month by month']] as [string, string][];
  const [rocket, setRocket] = useSeg('rocket', rockets), [year, setYear] = useSeg('year', years), [how, setHow] = useSeg('yearsas', hows);
  return <>
    <PageTop title="Launches" text={n ? <>Next is <span className="nb">{n.mission}</span>, on a {n.vehicle} from {n.site}.</> : 'No launch has a set time right now.'} pic="streak" {...(n ? {} : { lead: num(c.total), label: `launches in ${y}` })}
      leadRow={n ? <><Clock l={n} /><span>until {n.mission} lifts off</span></> : null} button={n ? <Button href={calLink(n)} target="_blank" rel="noopener">Add to calendar</Button> : null}
      cells={[n && { label: 'Lifts off', value: hm(new Date(n.net)), note: <>{zone('short', new Date(n.net))}, {part(ownDay(n), { weekday: 'short', month: 'short', day: 'numeric' })}{utcTime(n) ? <><br />{utcTime(n)}</> : null}</> }, n && { label: 'From', value: pad?.name || n.site, note: n.site, href: `#sites-${pad?.id}` }, { label: `Launches in ${y}`, value: num(c.total), note: `${num(c.falcon_9)} Falcon 9, ${num(c.falcon_heavy)} Falcon Heavy, ${num(c.starship)} Starship` }, { label: `Failures in ${y}`, value: num(c.failures) }]} src={<From of={[c]} />} />
    <Section title="Up next" note={timeNote()} side={<Seg name="Rocket" opts={rockets} value={rocket} onChange={setRocket} />}><UpNext rocket={rocket} /></Section>
    <Section title="Launch days" id="launch-days" note="Pick a day to see what flew." side={<Seg name="Year" opts={years} value={year} onChange={setYear} />}><Calendar year={year} /></Section>
    <Section title="Every year" id="years" note="SpaceX launches from January to December, since the first one in 2006." side={<Seg name="Show" opts={hows} value={how} onChange={setHow} />}><Years how={how} /></Section>
    <Section title="Pace" side={<More href="#sites-months">By month and pad</More>}><PaceChart /></Section>
    <Section title="Just flown" note="Every one a success unless marked."><JustFlown /></Section>
  </>;
}
// Opens what a link asks for before the page is drawn, and says where it is.
export function prepLaunches(arg: string) {
  const m = arg.match(/^day-(\d{4}-\d\d-\d\d)$/), hit = m && launchesOn()[m[1]] ? m[1] : null;
  if (hit) { ui.set('year', hit.slice(0, 4)); ui.set('day', hit); ui.set('month', hit.slice(0, 7)); return '#launch-days'; }
  if (upcoming().findIndex(l => l.id === arg) >= NEXT) ui.set('allNext', true);
  if (D.launches.recent.findIndex((l: Row) => l.id === arg) >= PAST) ui.set('allPast', true);
  return arg === 'years' ? '#years' : `[data-id="${CSS.escape(arg)}"]`;
}
export { monthYear };
