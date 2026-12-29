// Every model from five AI companies, by the day it came out and its score. From ai_models.json, Epoch AI's index.
// The scale has no true zero, so scores are dots, never bars. Five colours are too close for some eyes, so each company also has its own shape.
import { useState, type ReactNode } from 'react';
import { D, type Row, day, localDay, tone } from '../lib/core';
import { useMedia, useSize } from '../lib/store';
import { niceStep } from '../ui/Chart';
import { Cite, Section, Seg, Srcs, useSeg, type Opt } from '../ui/kit';

const LABS: Record<string, { name: string; color: string; shape: string }> = {
  SpaceX: { name: 'Grok', color: 'c4', shape: 'M0-6.2 6.2 0 0 6.2-6.2 0z' },
  Anthropic: { name: 'Anthropic', color: 'c5', shape: 'M-4.8 0a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0-9.6 0z' },
  OpenAI: { name: 'OpenAI', color: 'c3', shape: 'M-4.4-4.4h8.8v8.8h-8.8z' },
  Google: { name: 'Google', color: 'c1', shape: 'M0-5.8 5.8 4.6H-5.8z' },
  DeepSeek: { name: 'DeepSeek', color: 'c2', shape: 'M0 5.8 5.8-4.6H-5.8z' }
};
const WHO = Object.keys(LABS), YEAR = 365 * 864e5, SPAN: Opt[] = [['start', 'Since 2023'], ['year', 'Last 12 months']], when = (m: Row) => +localDay(m.date);
const Mark = ({ who }: { who: string }) => <svg className="labmark" viewBox="-8 -8 16 16" aria-hidden="true"><path d={LABS[who].shape} style={{ fill: tone(LABS[who].color) }} /></svg>;
// The models that beat everything their own company had before, oldest first.
const records = (a: Row[]) => { let top = 0; return a.filter(m => m.score > top && (top = m.score)); };

export function Timeline() {
  const all = D.ai_models.models as Row[], opts = [['all', 'All'], ...WHO.map(w => [w.toLowerCase(), LABS[w].name])] as Opt[];
  const [lab, setLab] = useSeg('lab', opts), small = useMedia('(max-width:520px)'), [since, setSince] = useSeg('since', SPAN, small ? 'year' : 'start'), [hot, setHot] = useState<Row | null>(null);
  const end = Math.max(+localDay(D.ai_models.checked), when(all.at(-1)!)), from = since === 'year' ? end - YEAR : when(all[0]), one = WHO.find(w => w.toLowerCase() === lab);
  const shown = all.filter(m => when(m) >= from), mine = one ? shown.filter(m => m.who === one) : shown, m = hot && mine.includes(hot) ? hot : (one ? all.filter(z => z.who === one) : all).at(-1)!;
  const best = (w: string) => records(all.filter(z => z.who === w)).at(-1)!, pick = (f: (v: string) => void) => (v: string) => { setHot(null); f(v); };
  const srcs = [...new Set<string>([D.ai_models.src, ...all.filter(z => z.src).map(z => z.src)])];
  return <Section title="Every AI release" id="models" note="When each model came out, and how it scored."><figure className="tile chart" data-fig="models">
    <div className="tile-head"><Seg name="Company" opts={opts} value={lab} onChange={pick(setLab)} /><Seg name="Range" opts={SPAN} value={since} onChange={pick(setSince)} /></div>
    <div className="read" aria-live="polite"><div><b>{m.name}</b><p data-period="">{hot === m ? '' : 'Newest: '}{m.who === 'SpaceX' ? 'xAI' : m.who}, {day(m.date)}, {m.score == null ? 'no score' : <>scored <strong>{m.score.toFixed(1)}</strong></>}{m.limited ? ', partners only' : ''}</p></div></div>
    <div className="legend">{(one ? [one] : WHO).map(w => <span key={w}><Mark who={w} />{LABS[w].name} best <b>{best(w).score.toFixed(1)}</b></span>)}</div>
    <Dots shown={shown} all={all} one={one} from={from} end={end} hot={hot} setHot={setHot} />
    <p className="note">Higher is smarter: the score combines more than {D.ai_rank.tests} AI tests. Each line is a company’s best so far. Hollow marks are models without a score. A few small models that scored under 100 are left out. Source: <Cite id={D.ai_models.src} />, {day(D.ai_models.as_of)}. New releases last checked {day(D.ai_models.checked)}.</p>
    <details><summary>Show the table</summary><div className="scroll"><table className="data"><thead><tr><th scope="col">Released</th><th scope="col">Model</th><th scope="col">Company</th><th scope="col">Score</th></tr></thead><tbody>{[...mine].reverse().map(z => <tr key={z.name}><td>{day(z.date)}</td><td>{z.name}{z.limited ? ' (partners only)' : ''}</td><td>{z.who === 'SpaceX' ? 'xAI' : z.who}</td><td>{z.score?.toFixed(1) ?? 'None'}</td></tr>)}</tbody></table></div><p className="note">Models without a score, and some dates, come from: <Srcs ids={srcs.slice(1)} />.</p></details>
  </figure></Section>;
}

function Dots({ shown, all, one, from, end, hot, setHot }: { shown: Row[]; all: Row[]; one?: string; from: number; end: number; hot: Row | null; setHot: (m: Row | null) => void }) {
  const [box, W, H] = useSize<HTMLDivElement>(), small = useMedia('(max-width:520px)'), mine = one ? shown.filter(m => m.who === one) : shown;
  let body: ReactNode = null, near: (px: number, py: number) => Row | null = () => null;
  if (W && H) {
    const T = 22, L = 40, R = one ? 16 : small ? 74 : 92, low = H - 92, row = H - 46, scores = shown.filter(m => m.score != null).map(m => m.score), max = Math.max(...scores) + 1, min = Math.floor((Math.min(...scores) - 1) / 10) * 10;
    const x = (t: number) => L + 8 + (t - from) / (end - from) * (W - L - R - 8), y = (s: number) => T + (max - s) / (max - min) * (low - T), at = (m: Row): [number, number] => [x(when(m)), m.score == null ? row : y(m.score)];
    near = (px, py) => { let b: Row | null = null, d = 44; mine.forEach(m => { const [mx, my] = at(m), q = Math.hypot(mx - px, my - py); if (q < d) { d = q; b = m; } }); return b; };
    const g = niceStep(max - min), lines: number[] = []; for (let q = min; q <= max; q += g) lines.push(q);
    // Each company's best so far. On a short range the line starts at the best it already had.
    const paths = (one ? [one] : WHO).map(w => {
      const r = records(all.filter(m => m.who === w)), before = r.filter(m => when(m) < from).at(-1), a = r.filter(m => when(m) >= from), start = before || a[0], last = a.at(-1) || before; if (!start || !last) return null;
      let d = `M${x(before ? from : when(start)).toFixed(1)} ${y(Math.max(min, start.score)).toFixed(1)}`; a.forEach(m => { d += `H${x(when(m)).toFixed(1)}V${y(m.score).toFixed(1)}`; }); return { w, d: d + `H${(W - R).toFixed(1)}`, y: y(last.score) };
    }).filter(Boolean) as { w: string; d: string; y: number }[];
    const ends = paths.map(p => ({ w: p.w, y: p.y })).sort((a, b) => a.y - b.y); ends.forEach((e, i) => { if (i) e.y = Math.max(e.y, ends[i - 1].y + 16); });
    // Names beside the models that raised one company's best, newest first, left out where they would overlap.
    const taken: number[][] = [], names = !one ? [] : records(mine).reverse().map(m => { const [mx, my] = at(m), s = m.name.replace(/^(DeepSeek|Claude|Gemini|Grok) (?=.)/, ''), w = s.length * 7.2, b = [mx - 10 - w, my - 20, mx - 6, my - 2]; if (b[0] < L || taken.some(t => b[0] < t[2] + 4 && b[2] > t[0] - 4 && b[1] < t[3] && b[3] > t[1])) return null; taken.push(b); return <text key={m.name} className="halo" x={mx - 9} y={my - 7} textAnchor="end">{s}</text>; });
    const months = (end - from) / 864e5 / 30.4, every = months > 24 ? 12 : small ? 3 : 1, a0 = new Date(from), ticks: Date[] = []; for (let i = 0; ; i++) { const d = new Date(a0.getFullYear(), a0.getMonth() + i, 1); if (+d > end) break; if (+d >= from && d.getMonth() % every === 0) ticks.push(d); }
    const h = hot && mine.includes(hot) ? hot : null;
    body = <>
      {lines.map(q => <g key={q}><line className="grid" x1={L} x2={W - R} y1={y(q)} y2={y(q)} /><text x={L - 8} y={y(q) + 4} textAnchor="end">{q}</text></g>)}
      <line className="base" x1={L} x2={W - R} y1={H - 26} y2={H - 26} />
      {ticks.map(d => <g key={+d}><line className="base" x1={x(+d)} x2={x(+d)} y1={H - 26} y2={H - 21} /><text x={x(+d)} y={H - 6} textAnchor="middle">{every === 12 || !d.getMonth() ? d.getFullYear() : d.toLocaleDateString('en-US', { month: 'short' })}</text></g>)}
      <text x={L} y={row - 16}>No score</text>
      {paths.map(p => <path key={p.w} d={p.d} className="best" style={{ stroke: tone(LABS[p.w].color) }} />)}
      {[...shown].sort((a, b) => +(a.who === one) - +(b.who === one)).map(m => { const [mx, my] = at(m), c = tone(LABS[m.who].color); return <path key={m.name} d={LABS[m.who].shape} transform={`translate(${mx.toFixed(1)} ${my.toFixed(1)})${small ? ' scale(.8)' : ''}`} className={`model${m.score == null ? ' open' : ''}${one && m.who !== one ? ' far' : ''}`} style={{ '--c': c } as any} />; })}
      {names}
      {one ? null : ends.map(e => <text key={e.w} className="on" x={W - R + 8} y={e.y + 4}>{LABS[e.w].name}</text>)}
      {h ? (() => { const [mx, my] = at(h), left = mx > W / 2; return <g><line className="cursor" x1={mx} x2={mx} y1={my + 10} y2={H - 26} /><path d={LABS[h.who].shape} transform={`translate(${mx} ${my}) scale(1.7)`} className={`model${h.score == null ? ' open' : ''}`} style={{ '--c': tone(LABS[h.who].color) } as any} /><text className="on halo" x={mx + (left ? -14 : 14)} y={my - 10} textAnchor={left ? 'end' : 'start'}>{h.name}{h.score == null ? '' : ` ${h.score.toFixed(1)}`}</text></g>; })() : null}
    </>;
  }
  const point = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); setHot(near(e.clientX - b.left, e.clientY - b.top)); };
  const key = (e: React.KeyboardEvent) => { const d = ({ ArrowLeft: -1, ArrowRight: 1 } as any)[e.key]; if (!d) return; e.preventDefault(); const i = hot ? mine.indexOf(hot) : d > 0 ? -1 : mine.length; setHot(mine[Math.max(0, Math.min(mine.length - 1, i + d))]); };
  return <div className="plot" ref={box}><svg data-chart="models" role="img" tabIndex={0} viewBox={W ? `0 0 ${W} ${H}` : undefined} aria-label="AI models by release date and score. Use the arrow keys to read each model, or open the table." onPointerMove={point} onPointerDown={point} onPointerLeave={e => { if (e.pointerType === 'mouse') setHot(null); }} onKeyDown={key} onBlur={() => setHot(null)}>{body}<rect width={W} height={H} fill="transparent" /></svg></div>;
}
