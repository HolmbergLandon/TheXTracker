// Charts. <Chart id views /> shows one or more views; more than one adds a control to switch between them.
// view: {tab, title, note, kind:'bars'|'area'|'lines', series:[{key,name,color}], rows:[{label, src, ...}], fmt, src, ranges:[[name, days]], flat, group}
// group: true on a bars view puts the series side by side instead of stacking them, for numbers that must not be added up.
// flat: true leaves out the change on the period before.
// Lines can also take: a series with dash or fill; total, the key the big number reads; at in a row, an exact time; calendar, month and week ticks;
// step, floor and plain for scores that hold until the next one; live, true when the last point is the running mile counter; fact, a line beside the big number.
// bare draws the chart without its own tile, title and table, for use inside another tile.
// c1 to c5 are the chart colours, in a fixed order and checked for colour blindness. Tesla is c2 (gold), SpaceX c1 (blue) and AI c4 (violet) everywhere. down: true paints a loss in c5.
import { useState, type ReactNode } from 'react';
import { D, type Row, localDay, milesNow, num, safe, shortDay, still, tone } from '../lib/core';
import { useMedia, useNow, useRun, useSeen, useSize, useUI } from '../lib/store';
import { Odometer, Seg, Srcs, TileHead } from './kit';

export type Series = { key: string; name: string; color: string; dash?: boolean; fill?: boolean };
export type View = { tab?: string; title: string; note?: string; kind: 'bars' | 'area' | 'lines'; series: Series[]; rows: Row[]; fmt: (v: any) => string; axis?: (v: number) => string; src?: string | string[]; ranges?: [string, number][]; flat?: boolean; group?: boolean; down?: boolean; total?: string; calendar?: boolean; live?: boolean; step?: boolean; floor?: number; plain?: boolean; fact?: ReactNode; tableRows?: Row[] };

export const niceStep = (m: number) => { const s = (m || 1) / 3.6, p = 10 ** Math.floor(Math.log10(s)); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= s)!; };
const shortLabel = (s: string, tight: boolean) => tight ? s.replace(/ 20(\d\d)$/, ' ’$1') : s;
// A bar with rounded corners only at the end away from the zero line.
export const barPath = (x: number, y: number, w: number, h: number, r: number, up: boolean) => { r = Math.max(0, Math.min(r, h, w / 2)); return up ? `M${x} ${y + h}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y + h}z` : `M${x} ${y}V${y + h - r}q0 ${r} ${r} ${r}h${w - 2 * r}q${r} 0 ${r} ${-r}V${y}z`; };
const totalOf = (v: View, r: Row) => v.total ? r[v.total] : v.kind === 'lines' ? r[v.series.at(-1)!.key] : v.series.every(s => r[s.key] == null) ? null : v.series.reduce((a, s) => a + (r[s.key] || 0), 0);
const lastRow = (v: View, a: Row[]) => { let i = a.length - 1; while (i > 0 && (v.group ? v.series.some(s => a[i][s.key] == null) : totalOf(v, a[i]) == null)) i--; return i; };
const within = (v: View, range: number) => { const d = v.ranges?.[range]?.[1]; if (!d) return v.rows; const end = +localDay(v.rows.at(-1)!.date); return v.rows.filter(r => end - +localDay(r.date) <= d * 864e5); };

export function Chart({ id, views, bare = false, cls = '' }: { id: string; views: View[]; bare?: boolean; cls?: string }) {
  const [tab, setTab] = useUI(`chart.${id}`, '0'), [range, setRange] = useUI(`range.${id}`, '0'), [hot, setHot] = useState<number | null>(null);
  const v = views[+tab] || views[0], a = within(v, +range), ids = ([] as string[]).concat(v.src || a.map(r => r.src)).filter(Boolean);
  const i = hot != null && hot < a.length ? hot : null, night = /\bnight\b/.test(cls);
  const svg = <Plot id={id} v={v} a={a} hot={i} setHot={setHot} run={`${tab}/${range}`} table={!bare} />;
  if (bare) return <figure className="chart bare" data-fig={id}><Legend v={v} r={a[i ?? lastRow(v, a)]} /><Readout v={v} a={a} hot={i} bare />{svg}</figure>;
  const pick = (set: (s: string) => void) => (s: string) => { setHot(null); set(s); };
  return <figure className={`tile chart ${cls}`} data-fig={id} data-theme={night ? 'dark' : undefined}>
    <TileHead title={v.title}>{views.length > 1 || v.ranges ? <div className="ctl">{views.length > 1 ? <Seg name="Measure" opts={views.map((x, n) => [String(n), x.tab!])} value={views[+tab] ? tab : '0'} onChange={pick(setTab)} /> : null}{v.ranges ? <Seg name="Range" opts={v.ranges.map((x, n) => [String(n), x[0]])} value={range} onChange={pick(setRange)} /> : null}</div> : null}</TileHead>
    <div className="read"><Readout v={v} a={a} hot={i} />{v.fact ? <p className="fact">{v.fact}</p> : null}</div>
    <Legend v={v} r={a[i ?? lastRow(v, a)]} />{svg}
    <p className="note">{v.note ? v.note + ' ' : ''}Source: <Srcs ids={ids} />.</p>
    <details><summary>Show the table</summary><div className="scroll"><table className="data"><thead><tr><th scope="col">Period</th>{v.series.map(s => <th scope="col" key={s.key}>{s.name}</th>)}</tr></thead><tbody>{(v.tableRows || a).map((r, n) => <tr key={n}><td><Period v={v} r={r} /></td>{v.series.map(s => <td key={s.key}>{v.fmt(r[s.key])}</td>)}</tr>)}</tbody></table></div></details>
  </figure>;
}
const Period = ({ v, r }: { v: View; r: Row }) => r.src && v.kind === 'bars' && D.sources[r.src] ? <a href={safe(D.sources[r.src].url)}>{r.label}</a> : <>{r.label}</>;
const Legend = ({ v, r }: { v: View; r: Row }) => <div className="legend">{v.series.length > 1 ? v.series.map(s => v.total ? <span key={s.key}><i className={s.dash ? 'dashed' : 'solid'} style={{ '--c': tone(s.color) } as any} />{s.name}</span> : <span key={s.key}><i style={{ background: tone(s.color) }} />{s.name} <b>{v.fmt(r[s.key])}</b></span>) : null}</div>;
const LiveMiles = () => { useNow(200); return <Odometer value={milesNow()} />; };
function Readout({ v, a, hot, bare }: { v: View; a: Row[]; hot: number | null; bare?: boolean }) {
  const i = hot ?? lastRow(v, a), r = a[i], n = totalOf(v, r), p = i && v.kind === 'bars' && !v.flat && !v.group ? totalOf(v, a[i - 1]) : null;
  if (bare) return <p data-period="">{hot == null ? `${a[0].label.split(':')[0]} to now` : <><Period v={v} r={r} />, <b>{v.fmt(n)}</b></>}</p>;
  let change = ''; if (p != null && n != null) change = p > 0 && n > 0 ? (Math.abs(n - p) / p < .005 ? `, about the same as ${a[i - 1].label}` : `, ${n >= p ? 'up' : 'down'} ${Math.abs((n - p) / p * 100).toFixed(0)}% on ${a[i - 1].label}`) : `, from ${v.fmt(p)} in ${a[i - 1].label}`;
  return <div><b>{v.group ? r.label : v.live && hot == null ? <LiveMiles /> : v.fmt(n)}</b><p data-period="">{v.group ? '' : <><Period v={v} r={r} />{change}</>}</p></div>;
}

function Plot({ id, v, a, hot, setHot, run, table }: { id: string; v: View; a: Row[]; hot: number | null; setHot: (i: number | null) => void; run: string; table: boolean }) {
  const [box, W, H] = useSize<HTMLDivElement>(), [eye, seen] = useSeen<SVGSVGElement>(.2), t = useRun(run, seen, 750, still), k = 1 - (1 - t) ** 3, small = useMedia('(max-width:520px)');
  let at: (px: number) => number = () => 0, body: ReactNode = null; const n = a.length;
  if (W && H && n) {
    const T = 28, B = 30, bars = v.kind === 'bars';
    const Text = (x: number, y: number, s: ReactNode, cls = '', anchor: any = 'middle', key?: any) => <text x={x} y={y} textAnchor={anchor} className={cls} key={key}>{s}</text>;
    const rule = (y: number, x = 0, cls = 'grid', key?: any) => <line className={cls} x1={x} x2={W} y1={y} y2={y} key={key} />;
    const tops = a.map(r => v.kind === 'lines' || v.group ? Math.max(...v.series.map(s => r[s.key] || 0)) : v.series.reduce((q, s) => q + Math.max(0, r[s.key] || 0), 0)), lows = a.flatMap(r => v.series.map(s => r[s.key] || 0));
    const max = Math.max(0, ...tops), min = bars ? Math.min(0, ...lows) : v.floor || 0, y = (q: number) => T + (max - q) / (max - min || 1) * (H - T - B - (min < 0 ? 20 : 0)), g = niceStep(max - min);
    const lines: number[] = []; for (let q = Math.ceil(min / g) * g; q <= max + g * .02 && lines.length < 5; q += g) if (Math.abs(q - (v.floor || 0)) > g / 9) lines.push(q);
    if (bars) {
      const m = v.series.length, lit = hot ?? lastRow(v, a), sample = Math.max(...a.map(r => Math.max(...(v.group ? v.series.map(s => v.fmt(r[s.key]).length) : [v.fmt(totalOf(v, r)).length])))) * 7.6;
      const wide = W / n, bw0 = v.group ? Math.min(44, (wide * .74 - 3 * (m - 1)) / m) : Math.min(56, wide * .56), direct = v.group ? bw0 >= sample * .86 : wide >= sample + 2;
      const L = direct ? 0 : 46, step = (W - L) / n, bw = v.group ? Math.min(44, (step * .74 - 3 * (m - 1)) / m) : Math.min(56, step * .56), paint = (s: Series, q: number) => tone(v.down && q < 0 ? 'c5' : s.color);
      at = px => Math.max(0, Math.min(n - 1, (px - L) / step | 0));
      body = <>
        {hot != null ? <rect className="band" x={L + step * hot + 1} y={4} width={Math.max(0, step - 2)} height={H - 8} rx={12} /> : null}
        {lines.map(q => <g key={q}>{rule(y(q), L)}{direct ? null : Text(L - 8, y(q) + 4, v.fmt(q), '', 'end')}</g>)}
        {a.map((r, i) => {
          const cx = L + step * (i + .5), on = i === lit, kk = Math.max(0, Math.min(1, (t * 1.5 - i / n * .5))), e = 1 - (1 - kk) ** 4, bits: ReactNode[] = [], notes: ReactNode[] = [];
          if (v.group) {
            const left = cx - (bw * m + 3 * (m - 1)) / 2;
            v.series.forEach((s, j) => {
              const x = left + j * (bw + 3), q = r[s.key]; if (q == null) { if (direct) notes.push(Text(x + bw / 2, y(0) - 8, 'n/a', '', 'middle', s.key)); return; }
              const h = Math.max(1.5, Math.abs(y(q * e) - y(0)));
              bits.push(<path key={s.key} d={barPath(x, q < 0 ? y(0) : y(0) - h, bw, h, 5, q >= 0)} style={{ fill: paint(s, q) }} />);
              if (direct) notes.push(Text(x + bw / 2, q < 0 ? y(0) + h + 17 : y(0) - h - 8, v.fmt(q), on ? 'on' : '', 'middle', s.key));
            });
          } else {
            const x = cx - bw / 2, total = totalOf(v, r), live = v.series.filter(s => r[s.key]); let acc = 0;
            live.forEach((s, j) => {
              const q = r[s.key] * e, h = Math.max(1.5, Math.abs(y(acc + q) - y(acc))), up = q >= 0, top = up ? y(acc) - h : y(acc), last = j === live.length - 1, cut = h > 4 ? 2 : 0;
              bits.push(<path key={s.key} d={last ? barPath(x, top, bw, h, 5, up) : `M${x} ${top + cut}h${bw}v${h - cut}h${-bw}z`} style={{ fill: paint(s, q) }} />); acc += q;
            });
            if (direct || on) notes.push(Text(cx, total == null ? y(0) - 8 : total < 0 ? y(total * e) + 17 : y(total * e) - 8, v.fmt(total), on ? 'on' : '', 'middle', 'n'));
          }
          return <g key={i}><g opacity={hot != null && !on ? .4 : 1} className="bars">{bits}</g>{notes}{Text(cx, H - 6, shortLabel(r.label, step < 74), on ? 'on' : '')}</g>;
        })}
        {rule(y(0), L, 'base')}
      </>;
    } else {
      const L = 48, R = 8, when = (r: Row) => r.at ?? +localDay(r.date), t0 = when(a[0]), t1 = when(a[n - 1]), xt = (q: number) => L + (q - t0) / (t1 - t0 || 1) * (W - L - R), x = (r: Row) => xt(when(r));
      at = px => { let b = 0; a.forEach((r, i) => { if (Math.abs(x(r) - px) < Math.abs(x(a[b]) - px)) b = i; }); return b; };
      const stack = a.map(() => 0), ends: { at: number[]; s: Series; name: string }[] = [], paths: ReactNode[] = [], f1 = (z: number[]) => z.map(q => q.toFixed(1)).join(',');
      v.series.forEach(s => {
        const p = a.map((r, j) => [r, j] as [Row, number]).filter(([r]) => r[s.key] != null), under = stack.slice(); if (!p.length) return;
        if (v.kind === 'area') p.forEach(([r, j]) => { stack[j] += r[s.key]; });
        const pos = ([r, j]: [Row, number]) => [x(r), y(v.kind === 'area' ? stack[j] : r[s.key])], line = p.flatMap((q, j) => { const [px, py] = pos(q); return [...(v.step && j ? [[px, pos(p[j - 1])[1]]] : []), [px, py]].map(f1); }), end = pos(p.at(-1)!);
        if (v.kind === 'area' || s.fill) paths.push(<polygon key={s.key + 'f'} points={line.concat(p.map(([r, j]) => f1([x(r), y(under[j])])).reverse()).join(' ')} fill={`url(#${id}-${s.key}-fade)`} />);
        paths.push(<polyline key={s.key} points={line.join(' ')} className={s.dash ? 'dash' : ''} style={{ stroke: tone(s.color) }} />);
        if (v.plain) paths.push(<circle key={s.key + 'c'} cx={end[0]} cy={end[1]} r={5} style={{ fill: tone(s.color) }} />);
        else if (!v.total || s === v.series.at(-1)) ends.push({ at: end, s, name: v.live ? '' : v.series.length > 1 && !v.total ? `${s.name} ${v.fmt(p.at(-1)![0][s.key])}` : v.fmt(p.at(-1)![0][s.key]) });
      });
      ends.sort((p, q) => p.at[1] - q.at[1]);
      let ticks: ReactNode;
      if (v.calendar) {
        // Month starts, or every seventh day on a short range. A label too near either end is left out.
        const days = (t1 - t0) / 864e5, marks: [number, string][] = [], d = new Date(t0); d.setHours(0, 0, 0, 0);
        if (days > 45) { const every = days < 130 || W > 900 ? 1 : W > 520 ? 2 : 3; d.setDate(1); for (let i = 0; ; i++) { const m = new Date(d.getFullYear(), d.getMonth() + i, 1); if (+m > t1) break; if (m.getMonth() % every === 0) marks.push([+m, m.toLocaleDateString('en-US', { month: 'short' }) + (m.getMonth() ? '' : ` ${m.getFullYear()}`)]); } }
        else for (d.setDate(d.getDate() + 1); +d < t1; d.setDate(d.getDate() + (W < 520 ? 10 : 5))) marks.push([+d, d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })]);
        let free = L - 1;
        ticks = <>{marks.filter(([q]) => q >= t0 && xt(q) < W - 78).map(([q, name]) => { const wide = name.length * 7, left = xt(q) < L + 20 ? xt(q) : xt(q) - wide / 2; if (left < free) return null; free = left + wide + 10; return <g key={q}><line className="base" x1={xt(q)} x2={xt(q)} y1={y(min)} y2={y(min) + 5} />{Text(xt(q), H - 6, name, '', xt(q) < L + 20 ? 'start' : 'middle')}</g>; })}{Text(W, H - 6, shortDay(a[n - 1].date), 'on', 'end')}</>;
      } else { const c = small ? 3 : 5; ticks = [...Array(c)].map((_, j) => { const r = a[Math.round(j * (n - 1) / (c - 1))]; if (j && j < c - 1 && (x(r) > W - 78 || x(r) < L + 60)) return null; return Text(j ? j === c - 1 ? W : x(r) : L, H - 6, shortDay(r.date), '', j ? j === c - 1 ? 'end' : 'middle' : 'start', j); }); }
      let acc = 0;
      body = <>
        <defs><clipPath id={`${id}-clip`}><rect x={0} y={-20} width={L + (W - L + 10) * k} height={H + 40} /></clipPath>{v.series.map(s => <linearGradient key={s.key} id={`${id}-${s.key}-fade`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" style={{ stopColor: tone(s.color) }} stopOpacity={.42} /><stop offset="1" style={{ stopColor: tone(s.color) }} stopOpacity={.04} /></linearGradient>)}</defs>
        {lines.map(q => <g key={q}>{rule(y(q), L)}{Text(L - 8, y(q) + 4, (v.axis || v.fmt)(q), '', 'end')}</g>)}
        {rule(y(min), L, 'base')}{v.floor ? Text(L - 8, y(min) + 4, String(min), '', 'end') : null}
        <g clipPath={`url(#${id}-clip)`}>{paths}</g>
        {t === 1 && hot == null ? ends.map((e, i) => <g key={e.s.key}>{v.live ? <circle className="ping" cx={e.at[0]} cy={e.at[1]} r={5} style={{ fill: tone(e.s.color) }} /> : null}<circle cx={e.at[0]} cy={e.at[1]} r={5} style={{ fill: tone(e.s.color) }} />{Text(i && v.kind === 'lines' ? W : e.at[0] - 10, i ? e.at[1] + (v.kind === 'lines' ? 34 : 22) : Math.max(14, e.at[1] - 10), v.live ? <MilesText /> : e.name, 'on halo', 'end')}</g>) : null}
        {ticks}
        {hot != null ? <g><line className="cursor" x1={x(a[hot])} x2={x(a[hot])} y1={6} y2={y(min)} />{v.series.map(s => { const r = a[hot]; if (r[s.key] == null || v.total && s !== v.series.find(z => r[z.key] != null)) return null; acc = v.kind === 'area' ? acc + r[s.key] : r[s.key]; return <circle key={s.key} className="dot" cx={x(r)} cy={y(acc)} r={5.5} style={{ fill: tone(s.color) }} />; })}</g> : null}
      </>;
    }
  }
  const point = (e: React.PointerEvent<SVGSVGElement>) => setHot(at(e.clientX - e.currentTarget.getBoundingClientRect().left));
  const key = (e: React.KeyboardEvent) => { const d = ({ ArrowLeft: -1, ArrowRight: 1 } as any)[e.key]; if (!d) return; e.preventDefault(); setHot(Math.max(0, Math.min(n - 1, (hot ?? (d > 0 ? -1 : n)) + d))); };
  return <div className="plot" ref={box}><svg data-chart={id} ref={eye} role="img" tabIndex={0} viewBox={W ? `0 0 ${W} ${H}` : undefined} aria-label={`${v.title}. Use the arrow keys to read each point${table ? ', or open the table' : ''}.`} onPointerMove={point} onPointerDown={point} onPointerLeave={e => { if (e.pointerType === 'mouse') setHot(null); }} onKeyDown={key} onBlur={() => setHot(null)}>{body}<rect width={W} height={H} fill="transparent" /></svg></div>;
}
const MilesText = () => { useNow(200); return <>{num(milesNow())}</>; };
