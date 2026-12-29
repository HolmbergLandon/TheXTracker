// Search runs in the browser over the data already loaded. Every result links to the exact item.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { D, STATUS, type Row, day, plural, slips, slug } from '../lib/core';
import { GROUPS, pageName } from '../lib/routes';
import { dated, launchDate, ownDay, upcoming, utcDay } from './launches';
import { FATE, allVehicles, flown } from './starship';
import { STATES } from './finder';
import { filingId } from '../pages';

type Entry = { kind: string; title: string; sub: string; href: string; first: string[]; hay: string; names: string };
let index: Entry[], vocabulary: Map<string, number>;
// Words as people type them: no accents or punctuation, and one form for names with several.
const tidy = (s: any) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\bft\b/g, 'fort').replace(/\btwitter\b/g, 'x');
const tight = (s: any) => tidy(s).replace(/ /g, '');
const ABOUT: Record<string, [string, string, string[]]> = {
  xai: ['Grok, Colossus, Terafab and the numbers', 'ai artificial intelligence chips data center gpu memphis cursor chip factory fab super intelligence benchmark ranking smartest score model releases timeline claude anthropic openai gpt chatgpt google gemini deepseek', ['xai', 'grok', 'terafab', 'colossus', 'spacexsi', 'spacexai', 'grok 5']],
  tesla: ['Deliveries, revenue, profit, energy', 'earnings results sales income', ['tesla', 'tesla earnings', 'earnings', 'deliveries']],
  optimus: ['Tesla’s humanoid robot: versions, factories, price', 'robot robots humanoid tesla bot android hand academy', ['optimus', 'robot', 'tesla bot', 'humanoid']],
  robotaxi: ['Coverage map, fleet, miles, safety', 'cybercab crash crashes cities cars', ['robotaxi', 'robotaxis', 'cybercab', 'map', 'coverage', 'self driving']],
  spacex: ['Revenue, Starlink, launches', 'earnings results income', ['spacex', 'spacex earnings']], launches: ['Schedule, countdown, calendar', 'rocket next', ['launch', 'launches', 'next launch', 'calendar']],
  starship: ['Every ship and booster', 'flights caught', ['starship']], falcon: ['Flights per booster', 'falcon 9 reuse', ['falcon', 'falcon 9']], sites: ['Pads and launch counts', 'launch pads map', ['pads', 'launch sites']],
  stocks: ['TSLA and SPCX prices, market value', 'market cap share price tsla spcx', ['stock', 'stocks', 'market cap', 'tsla', 'spcx', 'share price']], filings: ['SEC reports, 8-K, 10-Q', 'edgar', ['sec', 'filings']],
  promises: ['Predictions, a timeline and a quiz', 'quiz game guess', ['promises', 'predictions']], companies: ['Neuralink, The Boring Company, xAI', '', ['companies']]
};
function build() {
  // first: searches for which this result belongs at the top. words: other names it goes by.
  const out: Entry[] = [], add = (kind: string, title: string, sub: string, href: string, words = '', first: string[] = []) => out.push({ kind, title, sub, href, first: first.map(tight), hay: tidy(`${title} ${sub} ${words} ${kind}`), names: tidy(`${title} ${words}`).split(' ').join('') });
  add('Page', 'Home', 'Today’s headline and the latest news', '#home');
  Object.values(GROUPS).flat().forEach(([id]) => add('Page', pageName(id), ABOUT[id][0], '#' + id, ABOUT[id][1], ABOUT[id][2]));
  add('Page', 'Credits', 'Photos, data and licenses', '#credits');
  add('Section', 'Robotaxi safety', 'Crash reports, and miles without a monitor', '#robotaxi-safety', 'crash crashes accident accidents injury nhtsa', ['crash', 'crashes', 'safety', 'accident']);
  add('Section', 'Robotaxi miles', 'The curve of autonomous miles', '#robotaxi-miles', 'mileage graph driven', ['miles', 'mileage']);
  add('Section', 'Right now', 'Starlink, launch pads and robotaxi cities on a live globe', '#home-now', 'earth globe satellites planet live 3d', ['earth', 'globe', 'live']);
  add('Section', 'A Starship flight', 'From the pad to orbit, as you scroll', '#starship-flight', 'liftoff stage separation catch 3d how it flies', ['starship flight', 'how starship flies']);
  add('Section', 'To scale', 'What the big numbers look like', '#home-scale', 'satellites how many visual dots', ['to scale', 'how many']);
  add('Section', 'Did it happen?', 'Guess how old predictions turned out', '#promises-quiz', 'quiz game guess', ['quiz', 'game']);
  D.companies.forEach((c: Row) => { const x = c.name.startsWith('xAI'); add('Company', c.name, c.what, `#companies-${slug(c.name)}`, `${c.status} ${x ? 'twitter grok x ai' : ''}`, x ? ['twitter', 'x', 'xai'] : [c.name]); });
  allVehicles().forEach(v => add(v.kind === 'ship' ? 'Ship' : 'Booster', v.id, `${STATUS[v.stage][1]}. ${v.note}`, `#starship-${v.id.toLowerCase()}`, `starship ${v.kind} ${v.id.slice(1)} ${v.location || ''}`));
  [...flown()].reverse().forEach(f => add('Flight', `Starship Flight ${f.n}`, `${day(f.date)}. ${f.booster} ${FATE[f.booster_result].toLowerCase()}, ${f.ship} ${FATE[f.ship_result].toLowerCase()}`, `#starship-flight-${f.n}`));
  D.falcon_fleet.boosters.forEach((b: Row) => add('Falcon booster', b.id, `${plural(b.flights, 'flight')}${b.last_flight ? `, last on ${day(b.last_flight)}` : ''}`, `#falcon-${b.id.toLowerCase()}`, 'falcon 9'));
  upcoming().forEach(l => add('Launch', l.mission, `Coming, ${dated(l) ? day(ownDay(l)) : launchDate(l).when!.join(' ').trim()}. ${l.vehicle}, ${l.site}`, `#launches-${l.id}`, l.note || ''));
  // A recent launch also answers to the longer name the launch history has for it.
  const seen = new Map(D.launch_history.rows.map((r: any) => [r[0] + r[1], r[4]])), listed = new Set(D.launches.recent.map((l: Row) => utcDay(l) + l.vehicle));
  D.launches.recent.forEach((l: Row) => add('Launch', l.mission, `${day(ownDay(l))}. ${l.vehicle}, ${l.site}`, `#launches-${l.id}`, `${l.note || ''} ${seen.get(utcDay(l) + l.vehicle) || ''}`));
  [...D.launch_history.rows].reverse().filter(r => !listed.has(r[0] + r[1])).forEach(r => add('Launch', r[4], `${day(r[0])}. ${r[1]}, ${D.launch_sites.find((s: Row) => s.id === r[2])?.name}`, `#launches-day-${r[0]}`));
  D.spacex_sites.areas.forEach((s: Row) => add('Site', s.name, `${s.where}. ${s.text}`, `#sites-${s.id}`, 'spacex map site', [s.name]));
  D.spacex_sites.places.filter((p: Row) => p.id !== 'louisiana-port').forEach((p: Row) => add('Site', p.name, p.text, `#sites-${p.id}`, 'spacex building factory map', [p.name]));
  D.launch_sites.forEach((s: Row) => { const n = s.name.replace(/^S?LC-/, ''); add('Pad', s.name, s.site, `#sites-${s.id}`, `${s.vehicles.join(' ')} launch pad ${n}`, [`pad ${n}`, s.name]); });
  Object.entries(STATES).forEach(([k, v]) => { const a = D.robotaxi.cities.filter((c: Row) => c.state === k); if (a.length) add('Robotaxi areas', v, a.map((c: Row) => c.name).join(', '), `#robotaxi-${slug(v)}`, '', [v]); });
  D.robotaxi.cities.forEach((c: Row) => add('Robotaxi city', c.name, `${STATES[c.state] || c.state}. ${STATUS[c.status][1]}`, `#robotaxi-${slug(c.name)}`, c.state + ' ' + c.vehicles.join(' ')));
  D.promises.items.forEach((p: Row) => add('Promise', p.title, `${p.company}. Target ${p.target_text.toLowerCase().startsWith('no') ? 'not dated' : p.target_text}`, `#promises-${p.id}`, p.text + ' ' + (p.quote || '')));
  D.filings.forEach((f: Row) => add('Filing', f.title, `${f.company} ${f.form}, ${day(f.filed)}`, `#filings-${filingId(f)}`, `${f.form} ${f.summary || ''}`));
  return out;
}
// Every word must be somewhere in the entry. Letters and numbers typed together or apart are the same thing: "b 22" is B22, "slc4e" is SLC-4E.
function match(q: string) {
  const words = tidy(q).split(' ').filter(Boolean), all = words.join(''), phrase = words.join(' '), hits: [number, Entry][] = [];
  index.forEach((x, i) => {
    const name = tight(x.title), top = x.first.includes(all), code = /\d/.test(all) && all.length > 1 && x.names.includes(all);
    if (!top && !code && !words.every(w => x.hay.includes(w))) return;
    const t = tidy(x.title), whole = (w: string) => ` ${x.hay} `.includes(` ${w} `);
    hits.push([(top ? 200 : 0) + (name === all ? 150 : code && name.endsWith(all) ? 90 : t.startsWith(phrase) ? 50 : t.includes(phrase) ? 30 : code ? 25 : 0) + (words.every(whole) ? 20 : 0) + (words.length > 1 && x.hay.includes(words.slice(-2).join(' ')) ? 15 : 0) + (x.kind === 'Page' ? 8 : 0) - i / 1e4, x]);
  });
  return hits.sort((a, b) => b[0] - a[0]).slice(0, 40).map(h => h[1]);
}
// Nothing found: swap each unknown word for the closest one we know, then look again.
function search(q: string): { hits: Entry[]; said?: string } {
  index ??= build();
  if (!tidy(q)) return { hits: index.filter(x => x.kind === 'Page') };
  const hits = match(q); if (hits.length) return { hits };
  vocabulary ??= index.reduce((m, x) => { x.hay.split(' ').forEach(w => { if (w.length > 3 && !/\d/.test(w)) m.set(w, (m.get(w) || 0) + (x.kind === 'Page' ? 50 : 1)); }); return m; }, new Map<string, number>());
  const fix = (w: string) => { if (w.length < 4 || /\d/.test(w) || index.some(x => x.hay.includes(w))) return w; const max = w.length < 5 ? 1 : 2; return [...vocabulary].map(([v, n]) => [slips(w, v, max), -n, v] as [number, number, string]).filter(c => c[0] <= max).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0]?.[2] || w; };
  const said = tidy(q).split(' ').map(fix).join(' ');
  return said === tidy(q) ? { hits } : { hits: match(said), said };
}

export function Search({ close }: { close: () => void }) {
  const [q, setQ] = useState(''), asked = useDeferredValue(q), r = useMemo(() => search(asked), [asked]), [picked, pick] = useState(0), list = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), n = r.hits.length;
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { pick(0); }, [asked]);
  useEffect(() => { list.current?.children[picked]?.scrollIntoView({ block: 'nearest' }); }, [picked]);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (n) pick((picked + (e.key === 'ArrowDown' ? 1 : -1) + n) % n); }
    else if (e.key === 'Enter') { e.preventDefault(); (list.current?.children[picked] as HTMLElement)?.click(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  };
  return <><div className="field"><input ref={input} type="search" role="combobox" aria-expanded="true" aria-controls="results" aria-autocomplete="list" aria-activedescendant={n ? `r${picked}` : undefined} placeholder="B22, Flight 15, Starlink, Texas" aria-label="Search" autoComplete="off" spellCheck={false} value={q} onChange={e => setQ(e.target.value)} onKeyDown={key} /><button type="button" className="btn alt" onClick={close}>Close</button></div>
    <p role="status">{asked.trim() ? n ? `${r.said ? `Showing “${r.said}”. ` : ''}${plural(n, 'result')}${n === 40 ? ', the best ones first' : ''}` : 'Nothing found. Try a ship, a mission, a city or a company.' : 'Pages'}</p>
    <div id="results" role="listbox" aria-label="Results" ref={list}>{r.hits.map((x, i) => <a role="option" id={`r${i}`} href={x.href} tabIndex={-1} aria-selected={i === picked} key={x.href + x.title + i}><span><b>{x.title}</b><small>{x.sub}</small></span><em>{x.kind}</em></a>)}</div></>;
}
const ALL: [string, [string, string, string?][]][] = [['Tesla', GROUPS.tesla], ['SpaceX', GROUPS.spacex], ['Money', GROUPS.money], ['More', [...GROUPS.xai, ...GROUPS.promises, ...GROUPS.companies, ['credits', 'Credits'], ['home', 'Home']]]];
export const Menu = ({ page, close }: { page: string; close: () => void }) => <div className="sheet"><div className="tile-head"><h2>All pages</h2><button type="button" className="btn alt" onClick={close}>Close</button></div>{ALL.map(([t, l]) => <div key={t}><h3>{t}</h3><div>{l.map(([id, name]) => <a key={id} href={`#${id}`} aria-current={id === page ? 'page' : undefined}>{name}</a>)}</div></div>)}</div>;
