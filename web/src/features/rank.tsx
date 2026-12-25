// How Grok ranks against the best model of every big AI lab, on any day since late 2024. From ai_rank.json, Epoch AI's index.
// The scale has no true zero, so scores are shown as dots on a line, never as bars.
import { useEffect, useMemo, useState } from 'react';
import { D, type Row, day, monthYear, tone } from '../lib/core';
import { Chart } from '../ui/Chart';
import { Cite, Section } from '../ui/kit';

const LAB: Record<string, string> = { SpaceX: 'c4', OpenAI: 'c3', Anthropic: 'c5', Google: 'c1' }, LOW = 120;
const place = (n: number) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
// Each lab's best model on a day, best first.
function bestOn(iso: string): Row[] {
  const best: Record<string, Row> = {}; D.ai_rank.models.forEach((m: Row) => { if (m.date <= iso && !(best[m.who]?.score >= m.score)) best[m.who] = m; });
  return Object.values(best).sort((a, b) => b.score - a.score);
}
const rankDays = () => { const all = [...new Set<string>(D.ai_rank.models.map((m: Row) => m.date))].filter(d => d >= '2024-12-17' && d <= D.ai_rank.as_of); return all.at(-1) === D.ai_rank.as_of ? all : [...all, D.ai_rank.as_of]; };
function RankChart({ days }: { days: string[] }) {
  const labs = ['OpenAI', 'Anthropic', 'Google', 'SpaceX'], rows = useMemo(() => days.map(d => { const b = bestOn(d); return { date: d, label: day(d), ...Object.fromEntries(labs.map(w => [w, b.find(m => m.who === w)?.score ?? null])) }; }), [days]);
  return <Chart id="rank" views={[{ title: 'Grok and the leaders over time', kind: 'lines', step: true, calendar: true, floor: LOW, plain: true, src: D.ai_rank.src, fmt: v => v == null ? 'n/a' : v.toFixed(1), axis: v => String(v), rows, series: labs.map(w => ({ key: w, name: w === 'SpaceX' ? 'Grok' : w, color: LAB[w] })), note: 'The best score each company had reached by that day.' }]} />;
}
function Ladder({ days }: { days: string[] }) {
  const end = days.length - 1, [i, set] = useState(end), [on, setOn] = useState(false), high = Math.max(...D.ai_rank.models.map((m: Row) => m.score)) + 1, labs = [...new Set<string>(D.ai_rank.models.map((m: Row) => m.who))];
  useEffect(() => { if (!on) return; if (i >= end) return setOn(false); const id = setTimeout(() => set(i + 1), 320); return () => clearTimeout(id); }, [on, i]);
  const d = days[i], b = bestOn(d), k = b.findIndex(m => m.who === 'SpaceX'), us = b[k], newest = D.ai_rank.models.findLast((m: Row) => m.who === 'SpaceX' && m.date <= d), first = D.ai_rank.models.find((m: Row) => m.score > us.score && m.date <= d);
  return <div className="tile" id="rankbox"><div className="lead"><b>{place(k + 1)}</b><span>Grok’s place among {b.length} AI companies on {day(d)}</span></div>
    <p className="passed">{first ? `${us.name} scored ${us.score.toFixed(1)}. ${first.who} was first to beat that, in ${monthYear(first.date)}.` : `${us.name} led with ${us.score.toFixed(1)}.`}{newest !== us ? ` The newest, ${newest.name}, scored ${newest.score.toFixed(1)}.` : ''}</p>
    <div className="when"><button type="button" className="btn" onClick={() => { if (!on && i >= end) set(0); setOn(!on); }}>{on ? 'Stop' : 'Play'}</button><input type="range" min={0} max={end} step={1} value={i} aria-label="Date of the ranking" aria-valuetext={`${day(d)}, Grok is ${place(k + 1)}`} style={{ '--at': i / end * 100 + '%' } as any} onChange={e => { setOn(false); set(+e.target.value); }} /></div>
    <ol className="ladder" style={{ '--n': labs.length } as any}>{labs.map(w => { const n = b.findIndex(m => m.who === w), m = b[n] || D.ai_rank.models.find((x: Row) => x.who === w); return <li key={w} className={`${w === 'SpaceX' ? 'us' : ''}${n < 0 ? ' out' : ''}`} aria-hidden={n < 0} style={{ '--c': tone(LAB[w] || 'c2'), '--y': n < 0 ? b.length : n } as any}><p><b>{m.name}</b><span>{m.who}{m.limited ? ', partners only' : ''}</span></p><i style={{ '--at': (m.score - LOW) / (high - LOW) * 100 + '%' } as any}><s /></i><b className="n">{m.score.toFixed(1)}</b></li>; })}</ol></div>;
}
export function Rank() {
  const a = D.ai_rank, r = a.arena, days = useMemo(rankDays, []);
  return <Section title="How smart is Grok?" id="rank" note="Drag the date to replay the race."><div className="grid two"><Ladder days={days} /><RankChart days={days} /></div>
    <p className="note gap">The score combines more than {a.tests} AI tests into one number. Each company’s best model counts. Source: <Cite id={a.src} />, {day(a.as_of)}. On Arena, where people rate AI on real tasks, {r.name} is {place(r.place)} of {r.of} and {r.leader} is first. Source: <Cite id={r.src} />, {day(r.as_of)}.</p></Section>;
}
