// xAI and Terafab: the satellite slider, the money, Grok's releases, the Colossus data centers and the chip factory's timeline. All from xai.json.
import { useEffect, useState, type ReactNode } from 'react';
import { D, OPENED, type Row, day, fmtK, lastOf, localDay, monthYear, nearDay, num, plural, qName, safe, still, tone, usd } from '../lib/core';
import { ui, useNow, useSeen, useUI } from '../lib/store';
import { Chart, type View } from '../ui/Chart';
import { Cite, Figure, Foot, From, PageTop, Rows, Section, Seg, Srcs, Stats, Status, Tile, TileHead, useFirst, useSeg, type Opt } from '../ui/kit';
import { Rank } from './rank';
import { Timeline } from './timeline';

const viewFile = (v: Row, n: number) => `img/sat/${v.id}-${n}.webp`;
// One colour for each company on this page.
const WHO: Record<string, string> = { SpaceX: 'c4', Anthropic: 'c5', 'Anthropic and Amazon': 'c5', OpenAI: 'c3', Meta: 'c1', Google: 'c1', Microsoft: 'c2', Perplexity: 'mute', Tesla: 'c2', AgiBot: 'c1', Unitree: 'c3', UBTech: 'c4', '1X': 'c1' }, OURS = ['SpaceX', 'Tesla'];
const HOME_KW = 10791 / 8760;   // An average American home, from the EIA.
const million = (k: number) => k >= 1000 ? `${(k / 1000).toFixed(2)}M` : `${k}K`;
const DOT = 10;   // Thousand chips to a dot.

// Horizontal bars with a switch above them. views: [{id, tab, text, src, as_of, rows: [{name, who, n, label, sub}]}]
export function Duel({ id, title, views }: { id: string; title: string; views: Row[] }) {
  const opts = views.map(v => [v.id, v.tab] as Opt), [k, set] = useSeg(id, opts), v = views.find(z => z.id === k)!, top = Math.max(...v.rows.map((r: Row) => r.n)), [ref, seen] = useSeen<HTMLDivElement>(.2);
  return <div className="tile duel" id={id} ref={ref}><div className="tile-head">{title ? <h3>{title}</h3> : <p className="what">{v.text}</p>}<div className="ctl"><Seg name={title || 'Compare by'} opts={opts} value={k} onChange={set} /></div></div>{title ? <p className="what">{v.text}</p> : null}<div className="runs">{v.rows.map((r: Row, i: number) => <div key={i} className={OURS.includes(r.who) ? 'us' : ''}><p><b>{r.name}</b>{r.who === r.name ? null : <span>{r.sub ?? r.who}</span>}</p><i><s className="slide" style={{ '--w': `${seen || still ? r.n / top * 100 : 0}%`, background: tone(WHO[r.who] || 'mute') } as any} /></i><b className="n">{r.label}</b></div>)}</div><p className="note"><Srcs ids={v.src} />, {day(v.as_of)}.</p></div>;
}
const siteViews = (s: Row) => [['now', 'Now', 'now_mw', 'Power for the chips alone, in megawatts. Estimates from satellite photos and permits.'], ['plan', 'When finished', 'plan_mw', 'The five largest that are planned or being built, at full size.']].map(([id, tab, k, text]) => ({ id, tab, text, src: [s.src], as_of: s.as_of, rows: s.rows.filter((r: Row) => r[k]).sort((a: Row, b: Row) => b[k] - a[k]).map((r: Row) => ({ name: r.name, who: r.who, sub: id === 'plan' ? `${r.who}, ${r.plan_by}` : r.who, n: r[k], label: `${num(r[k])} MW` })) }));
const rivalViews = (a: Row[]) => a.map(v => ({ ...v, rows: v.rows.map((r: Row) => ({ ...r, label: v.unit === '$' ? `$${r.n % 1 ? r.n.toFixed(2) : r.n}` : r.n + v.unit })) }));

const MONTH = 30.4375 * 86400, renters = (x: Row): Row[] => x.customers.filter((c: Row) => c.monthly_m), cash = (m: number) => m < 1000 ? `$${num(m)}M` : usd(m), RING = ['c4', 'c3', 'c2'];
// rows: [{name, m, color}]. fmt writes one value, big and small are the words in the middle.
export function Ring({ of: m, fmt = cash, big, small = 'in three months' }: { of: Row; fmt?: (m: number) => string; big?: string; small?: string }) {
  const all = m.rows.reduce((a: number, r: Row) => a + r.m, 0), paint = (r: Row, i: number) => tone(r.color || RING[i]), [ref, seen] = useSeen<HTMLDivElement>(.3), on = seen || still; let at = 0;
  return <div className={`ringbox${on ? ' on' : ''}`} ref={ref}><svg viewBox="0 0 120 120" role="img" aria-label={m.rows.map((r: Row) => `${r.name} ${fmt(r.m)}`).join(', ')}>{m.rows.map((r: Row, i: number) => { const p = r.m / all * 100, from = at; at += p; return <circle key={i} cx="60" cy="60" r="48" pathLength={100} data-tip={`${r.name}: ${fmt(r.m)}${fmt === cash ? `, ${Math.round(p)}%` : ''}`} style={{ stroke: paint(r, i), strokeDasharray: `${on ? (p - 1).toFixed(2) : 0} 100`, strokeDashoffset: -(on ? from : 0) }} />; })}<text x="60" y="60">{big || usd(all)}</text><text x="60" y="73" className="s">{small}</text></svg><div className="keys">{m.rows.map((r: Row, i: number) => <p key={i}><i style={{ background: paint(r, i) }} /><span>{r.name}</span><b>{fmt(r.m)}</b></p>)}</div></div>;
}
export const Path = ({ steps }: { steps: Row[] }) => <ol className="tile path gap">{steps.map((s, i) => <li key={i} className={`${s.done ? 'done' : ''}${!s.done && steps[i - 1]?.done ? ' now' : ''}`}><i /><span>{s.when}</span><b>{s.title}</b><p>{s.text}</p><Cite id={s.src} /></li>)}</ol>;

// Two satellite photos of one place with a slider between them.
export function Slide({ v, side }: { v: Row; side?: ReactNode }) {
  const [at, set] = useState<number>(v.at[0]), [ref, seen] = useSeen<HTMLDivElement>(.4), [free, setFree] = useState(still);
  // The first time it is seen, the divider sweeps once across, so it is clear that it moves.
  useEffect(() => { if (free || !seen) return; let id = 0; const t0 = performance.now(), from = v.at[0], go = (n: number) => { const t = Math.min(1, (n - t0) / 1800); set(from + Math.sin(t * Math.PI * 2) * 24 * (1 - t)); if (t < 1) id = requestAnimationFrame(go); else setFree(true); }; id = requestAnimationFrame(go); return () => cancelAnimationFrame(id); }, [seen, free]);
  return <div className="tile night compare-box" data-theme="dark"><div className="compare-head"><div><h3>{v.title}</h3><p>{v.text}</p></div>{side}</div>
    <div className="slider" ref={ref} style={{ '--at': at + '%' } as any}><img data-after="" src={viewFile(v, 2)} alt={`${v.title}, from space on ${day(v.after)}`} /><img data-before="" src={viewFile(v, 1)} alt={`${v.title}, from space on ${day(v.before)}`} /><i /><span data-b="">{monthYear(v.before)}</span><span data-a="">{monthYear(v.after)}</span><input type="range" min={0} max={100} value={at} aria-label="Slide between before and after" aria-valuetext={`${Math.round(at)}% before`} onChange={e => { setFree(true); set(+e.target.value); }} /></div>
    <p className="note">Satellite photos from {day(v.before)} and {day(v.after)}, contain modified <a href={safe(D.sources.copernicus.url)}>Copernicus Sentinel data</a>. <Cite id={v.src} />.</p></div>;
}
function Above() {
  const views = D.xai.views as Row[], opts = views.map(v => [v.id, v.name] as Opt), [k, set] = useSeg('site', opts);
  return <Slide key={k} v={views.find(z => z.id === k)!} side={<Seg name="Place" opts={opts} value={k} onChange={set} />} />;
}

// The dots fill up date by date. Dots still to come are drawn as rings.
function Growth() {
  const x = D.xai, a = x.growth.rows as Row[], now = a.findLastIndex(r => r.date <= x.as_of), [i, set] = useState(now), [on, setOn] = useState(false), max = Math.ceil(a.at(-1)!.gpus_k / DOT);
  useEffect(() => { if (!on) return; if (i >= a.length - 1) return setOn(false); const id = setTimeout(() => set(i + 1), 1300); return () => clearTimeout(id); }, [on, i]);
  const r = a[i], lit = Math.round(r.gpus_k / DOT), real = Math.round(a[now].gpus_k / DOT), soon = i > now, homes = r.mw * 1000 / HOME_KW;
  return <div className="tile night" data-theme="dark" id="growbox"><div className="figs"><div className="lead"><b><Figure>{million(r.gpus_k)}</Figure></b><span>chips {soon ? 'expected by' : 'on'} {day(r.date)}</span></div><dl>{[['Power', `${num(r.mw)} MW`], ['Like powering', `${homes >= 1e6 ? (homes / 1e6).toFixed(1) + ' million' : num(Math.round(homes / 1e4) * 1e4)} homes`], [soon ? 'Cost by then' : 'Cost so far', `$${r.cost_b.toFixed(1)}B`]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
    <div className="rack"><div className="gpus" role="img" aria-label={`${lit} of ${max} dots lit, ${million(r.gpus_k)} chips`}>{[...Array(max)].map((_, k) => <i key={k} className={k < lit ? k < real ? 'lit' : 'lit soon' : ''} style={{ transitionDelay: still ? '0s' : `${Math.max(0, k - lit + 60) * 4}ms` }} />)}</div></div>
    <div className="stops"><button type="button" className="btn" onClick={() => { if (on) return setOn(false); if (i >= a.length - 1 || i === now) set(0); setOn(true); }}>{on ? 'Stop' : 'Play'}</button><div role="group" aria-label="Date">{a.map((q, n) => <button type="button" key={n} aria-pressed={n === i} onClick={() => { setOn(false); set(n); }}><b>{monthYear(q.date)}</b><span>{q.date > x.as_of ? 'expected' : `${num(q.mw)} MW`}</span></button>)}</div></div>
    <p className="note">Each dot is {DOT},000 chips, counted as Nvidia H100s, a common yardstick for AI chips. Estimates. Power is for the chips alone, and an average American home uses {num(10791)} kWh a year. Sources: <Srcs ids={[x.growth.src, 'eia-home']} />.</p></div>;
}
function Size() {
  const z = D.xai.terafab.size, opts = z.rows.map((r: Row) => [r.name, r.name] as Opt), [k, set] = useSeg('size', opts), b = z.rows.find((r: Row) => r.name === k), n = z.sqft_m / b.sqft_m, whole = Math.floor(n + .02), part = n - whole > .05 ? n - whole : 0, all = Math.ceil(n);
  return <div className="tile" id="sizebox"><div className="figs"><div className="lead"><b><Figure>{num(Math.round(n))}</Figure></b><span>{b.many} would fit in the floor space of Terafab</span></div><Seg name="Building" opts={opts} value={k} onChange={set} /></div>
    <div key={k} className={`blocks ${b.shape || ''}`} role="img" aria-label={`About ${Math.round(n)} ${b.many}`} style={{ '--n': all > 24 ? 12 : all > 12 ? 8 : 5 } as any}>{[...Array(whole)].map((_, i) => <i key={i} className="pop" style={{ animationDelay: `${i * .02}s` }} />)}{part ? <i className="pop" style={{ clipPath: `inset(0 ${((1 - part) * 100).toFixed(0)}% 0 0)`, animationDelay: `${whole * .02}s` }} /> : null}</div>
    <p className="note">The plan is for more than {z.sqft_m} million square feet. One shape is one whole building, and the last may be a part of one. Source: <Cite id={z.src} />.</p></div>;
}
function Ahead() {
  const a = D.xai.ahead as Row[], opts = a.map(z => [z.id, z.tab] as Opt), [k, set] = useSeg('ahead', opts), v = a.find(z => z.id === k)!, top = Math.max(...v.rows.map((r: Row) => r.n));
  return <div className="tile" id="aheadbox"><div className="tile-head"><p>{v.text}</p><Seg name="Show" opts={opts} value={k} onChange={set} /></div><div className="orbs" key={k}>{v.rows.map((r: Row, i: number) => <div key={i}><i className={`pop${r.done ? ' done' : ''}`} style={{ '--d': Math.sqrt(r.n / top).toFixed(3), animationDelay: `${i * .12}s` } as any} /><b>{r.n}{v.unit}</b><span>{r.name}</span><small>{r.note}</small></div>)}</div><p className="note">Source{v.src.length > 1 ? 's' : ''}: <Srcs ids={v.src} />.</p></div>;
}
function Rent() { const x = D.xai, rate = renters(x).reduce((a, c) => a + c.monthly_m * 1e6 / MONTH, 0); return <b>${num(Math.round((useNow(still ? 1000 : 100) - OPENED) / 1000 * rate))}</b>; }
function Models() {
  const x = D.xai, [name, set] = useUI<string>('model'), m = x.models.find((z: Row) => z.name === name) || x.models.at(-1), before = x.models[x.models.indexOf(m) - 1], years = [...new Set<string>(x.models.map((z: Row) => z.date.slice(0, 4)))];
  return <div className="pickm"><div className="big fresh" key={m.name}><b>{m.name}</b><p>{m.text}<span>{m.src === 'wiki-grok' && /Out in/.test(m.text) ? monthYear(m.date) : day(m.date)}{before ? `, ${Math.round((+localDay(m.date) - +localDay(before.date)) / 864e5 / 7)} weeks after ${before.name}` : ''}. <Cite id={m.src} /></span></p></div>{years.map(y => <div className="yr" key={y}><span>{y}</span><div>{x.models.filter((z: Row) => z.date.startsWith(y)).map((z: Row) => <button type="button" key={z.name} aria-pressed={z === m} onClick={() => set(z.name)}>{z.name.replace('Grok ', '')}</button>)}</div></div>)}</div>;
}
// A long history shows its newest entries first, then the rest on request.
export function Story({ of, keep }: { of: Row[]; keep: string }) { const [a, all] = useFirst<Row>(of, 5, keep); return <Tile cls="list"><Rows of={a.map(p => ({ iso: p.date, title: p.title, line: p.text, meta: <Cite id={p.src} /> }))} />{all}</Tile>; }

export function Xai() {
  const x = D.xai, q = x.quarters as Row[], last = q.at(-1)!, prev = q.at(-2)!, t = x.terafab, money = lastOf(D.spacex.quarters, 'ai_m'), newest = x.models.at(-1);
  const one = (tab: string, title: string, k: string, fmt: (v: any) => string, color: string, note: string): View => ({ tab, title, note, kind: 'bars', down: true, fmt, series: [{ key: 'n', name: tab, color }], rows: q.map(r => ({ src: r.src, label: qName(r.q), n: r[k] })) });
  const gw = (v: any) => v == null ? 'n/a' : `${v.toFixed(1)} GW`, goal = x.compute_goal, top = Math.max(...x.colossus.map((c: Row) => c.gpus)), all = x.colossus.reduce((a: number, c: Row) => a + c.gpus, 0);
  return <>
    <PageTop title="xAI and Terafab" text="Grok, the computers behind it, and the factory meant to make its chips. xAI is part of SpaceX, now called SpaceX Super Intelligence." lead={gw(last.compute_gw)} label={`of AI computers installed, ${qName(last.q)}`} pic="terafab" cells={[
      { label: 'Revenue', value: usd(money.ai_m), note: `${qName(money.q)}, the AI unit` }, { label: 'Operating profit', value: usd(last.operating_m), note: `${qName(last.q)}, from ${usd(prev.operating_m)} in ${qName(prev.q)}` },
      { label: 'Newest model', value: newest.name, note: nearDay(newest.date), href: '#xai-grok' }, { label: 'Terafab', value: 'Site cleared', note: 'permits under review', href: '#xai-terafab' }]} />
    <Section title="Watch them get built" id="above"><Above /></Section>
    <Section title="Colossus 2, chip by chip" id="growth"><Growth /></Section>
    <Section title="Colossus" id="colossus"><Tile><div className="lead"><b><Figure>{fmtK(all)}</Figure></b><span>Nvidia chips in the plan, across {x.colossus.length} sites around Memphis.</span></div><div className="halls">{x.colossus.map((c: Row) => <div key={c.name}><p><b>{c.name}</b><span>{c.where}</span></p><i><s className={c.status === 'active' ? '' : 'soon'} style={{ width: `${c.gpus / top * 100}%` }} /></i><b className="n">{fmtK(c.gpus)}</b><Status s={c.status} />{c.text ? <small>{c.text}</small> : null}</div>)}</div><Foot>Counts are what SpaceX and Musk have said, not what is switched on. Sources: <Srcs ids={x.colossus.map((c: Row) => c.src)} />.</Foot></Tile></Section>
    <Rank />
    <Timeline />
    <Section title="Grok" id="grok"><div className="grid eight"><Tile><Models /></Tile><Tile cls="list"><TileHead title="Next" /><Rows of={x.next.map((n: Row) => ({ when: [n.when, ''], title: n.name, line: n.text, meta: <Cite id={n.src} /> }))} /></Tile></div><div className="gap"><Stats cells={x.users.map((u: Row) => ({ label: u.label, value: u.value + u.unit, note: u.note }))} src={<From of={x.users} />} /></div></Section>
    <Section title="Against the rest" id="race-both"><div className="grid two"><Duel id="race" title="Largest AI data centers" views={siteViews(x.sites)} /><Duel id="versus" title="Price and users" views={rivalViews(x.rivals)} /></div></Section>
    <Section title="Terafab" id="terafab" note="A chip factory by SpaceX and Tesla, for robots, cars and computers in orbit."><Size /><div className="gap"><Stats cells={t.facts} src={<>Sources: <Srcs ids={t.src} />.</>} /></div><Path steps={t.steps} /></Section>
    <Section title="The numbers" id="numbers"><div className="grid two"><Chart id="x-gw" views={[one('Computing', 'Computing power installed', 'compute_gw', gw, 'c1', `Musk’s target is ${goal.low} to ${goal.high} GW by the end of 2026. This is what is installed, not the power in use.`), one('Spending', 'Spent on building it', 'capex_m', usd, 'c2', 'A quarter with no bar was not reported by itself.')]} /><Chart id="x-rev" views={[{ tab: 'Revenue', title: 'Revenue from AI', note: 'Includes X, rented computing, and Cursor since August 14, 2026.', kind: 'bars', fmt: usd, series: [{ key: 'ai_m', name: 'AI', color: 'c4' }], rows: D.spacex.quarters.map((r: Row) => ({ src: r.src, label: qName(r.q), ai_m: r.ai_m })) }, one('Profit', 'Operating profit or loss', 'operating_m', usd, 'c4', '')]} /></div></Section>
    <Section title="Where the money comes from" id="money" note="SpaceX rents computing out to other AI companies, and leases chips for itself."><div className="grid two"><Tile cls="split-money"><TileHead title={`AI revenue, ${qName(x.money.q)}`} /><Ring of={x.money} /><p className="note">{x.money.text} <Cite id={x.money.src} />.</p></Tile><Tile cls="meter"><TileHead title="Rent coming in" /><div className="lead"><Rent /><span>from Anthropic and Google since you opened this page</span></div><div className="legend">{renters(x).map(c => <span key={c.name}><i style={{ background: tone(WHO[c.name]) }} />{c.name} <b>${num(Math.round(c.monthly_m * 1e6 / MONTH))} a second</b></span>)}</div><p className="note">Worked out from the monthly prices SpaceX has disclosed. <From of={renters(x)} /></p></Tile></div><div className="gap"><Stats cells={x.customers.map((c: Row) => ({ label: c.name, value: c.value, note: c.note }))} src={<From of={x.customers} />} /></div></Section>
    <Section title="What Musk says is next" id="ahead" note="His dates often slip."><Ahead /></Section>
    <Section title="Power and pollution" id="power" note="Colossus 2 runs partly on its own gas turbines, and that is in court."><Story of={x.power} keep="allPower" /></Section>
    <Section title="How it got here" id="story"><Story of={x.story} keep="allStory" /></Section>
  </>;
}
export function prepXai(arg: string) {
  const place = D.xai.views.some((v: Row) => v.id === arg); if (place) ui.set('site', arg);
  return place && arg !== 'terafab' && arg !== 'colossus' ? '#above' : arg ? `#${CSS.escape(arg)}` : '';
}
export { plural };
