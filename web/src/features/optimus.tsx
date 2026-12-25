// Optimus: the robot up close, every version, how fast the factories would build it, the rivals, the money and the moved dates. All from optimus.json.
import { useEffect, useRef, useState } from 'react';
import { D, IMG, type Row, day, lastOf, monthYear, num, plural, qName, safe, still } from '../lib/core';
import { ui, useSeen, useUI } from '../lib/store';
import { post } from '../lib/x';
import { Button, Cite, Credit, Figure, From, More, PageTop, Photo, Rows, Section, Seg, Srcs, Stats, Status, Tile, TileHead, useSeg, type Cell, type Item, type Opt } from '../ui/kit';
import { newsRow } from './shared';
import { lateBy, promiseShort } from './promises';
import { Duel, Path, Ring, Slide, Story } from './xai';

const BOT = [1000, 2579];   // Size of img/optimus.webp, which the points in `parts` are measured on.
const HOURS = 8766;         // In a year.
const longTime = (y: number) => y >= 1000 ? `${num(Math.round(y / 1000) * 1000)} years` : y >= 20 ? `${Math.round(y)} years` : `${y.toFixed(0)} years`;
const every = (perHour: number) => { const s = 3600 / perHour; return s < 90 ? plural(Math.round(s), 'second') : s < 5400 ? plural(Math.round(s / 60), 'minute') : s < 172800 ? plural(Math.round(s / 3600), 'hour') : plural(Math.round(s / 86400), 'day'); };
const Pairs = ({ of }: { of: [string, string][] }) => <dl>{of.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

// Zoom into one part of the photo, or back out to the whole robot.
function Look() {
  const parts = D.optimus.parts as Row[], [id, set] = useUI<string>('part', ''), p = parts.find(x => x.id === id), names = useRef<HTMLDivElement>(null), pick = (n: string) => set(n === id ? '' : n);
  return <div className="tile night lookbox" data-theme="dark"><div className="view"><div className={`whole${p ? ' in' : ''}`} style={{ '--x': `${p ? p.at[0] : 50}%`, '--y': `${p ? p.at[1] : 50}%`, '--dx': `${p ? 50 - p.at[0] : 0}%`, '--dy': `${p ? 50 - p.at[1] : 0}%` } as any}><Photo k="optimus" />{parts.map(x => <button type="button" key={x.id} className="pin" style={{ left: `${x.at[0]}%`, top: `${x.at[1]}%` }} aria-pressed={x.id === id} aria-label={x.name} onClick={() => pick(x.id)} />)}</div></div>
    <div className="about"><div className="names" role="group" aria-label="Part" ref={names}>{parts.map(x => <button type="button" key={x.id} aria-pressed={x.id === id} onClick={() => pick(x.id)}>{x.name}</button>)}</div><div data-about="" aria-live="polite" key={id} className="fresh">{p ? <><h3>{p.title}</h3><p className="lead-in">{p.text}</p><Pairs of={p.facts} /><button type="button" className="btn" onClick={() => { set(''); names.current!.querySelector('button')!.focus({ preventScroll: true }); }}>See the whole robot</button><p className="note">Source{p.src.length > 1 ? 's' : ''}: <Srcs ids={p.src} />. The robot in the photo is the second version.</p></>
      : <><h3>173 cm of motors, sensors and AI</h3><p className="lead-in">It is built to the size of a person, so it can use the tools and places made for people. This one stood in a Tesla showroom in November 2025.</p><p className="note">Height as announced in 2021. Source: <Cite id="wiki-optimus" />. <Credit k="optimus" />, background removed.</p></>}</div></div></div>;
}
const LOOKS: Record<string, [string, string, string]> = { none: ['optimus-gen1', 'shade', 'Only a plan'], dark: ['optimus', 'shade', 'Not shown yet'] };
function Versions() {
  const a = D.optimus.versions as Row[], opts = a.map(v => [v.id, v.tab] as Opt), [id, set] = useSeg('version', opts, 'gen1'), v = a.find(x => x.id === id)!, [pic, cls, word] = LOOKS[v.look] || [v.look, '', ''];
  return <div className="tile night vers" data-theme="dark" id="vers"><div className={`pose ${cls}`}><div key={id} className="step-in"><Photo k={pic} /></div>{word ? <p>{word}</p> : null}</div><div className="told"><Seg name="Version" opts={opts} value={id} onChange={set} /><h3>{v.name}</h3><p className="lead-in">{v.text}</p><div><Pairs of={v.facts} /></div><p className="note">{v.date ? `${day(v.date)}. ` : ''}Source{v.src.length > 1 ? 's' : ''}: <Srcs ids={v.src} />. {word ? '' : <><Credit k={pic} />, background removed.</>}</p></div></div>;
}

// As many robots as a factory would build in an hour, each one the same photo made small.
let small: Record<number, HTMLCanvasElement> = {}, pic: HTMLImageElement | null = null;
const botPic = () => new Promise<HTMLImageElement>(ok => { if (pic?.complete) return ok(pic); pic = new Image(); pic.onload = () => ok(pic!); pic.src = IMG.optimus.file; });
// The photo at the height it is drawn, halved step by step so it stays sharp. A little grey is laid over it, or the black parts would vanish.
const botAt = (h: number) => small[h] ??= (() => {
  let from: any = pic, w = BOT[0], t = BOT[1]; const end = Math.max(8, Math.round(h * BOT[0] / BOT[1]));
  while (w > end) { w = w / 2 > end ? Math.round(w / 2) : end; t = w === end ? h : Math.round(t / 2); const s = document.createElement('canvas'); s.width = w; s.height = t; const c = s.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(from, 0, 0, w, t); from = s; }
  const c = from.getContext('2d'); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgb(132 150 178/.34)'; c.fillRect(0, 0, w, t); return from;
})();
function Army() {
  const o = D.optimus, rates = o.rates as Row[], opts = rates.map(r => [r.id, r.tab] as Opt), [k, set] = useSeg('rate', opts), r = rates.find(x => x.id === k)!, cv = useRef<HTMLCanvasElement>(null), [ref, seen] = useSeen<HTMLDivElement>(.25);
  const cars = D.tesla.quarters.findLast((x: Row) => x.production), n = r.n || Math.round(r.year / HOURS), week = r.year > 1e6 ? 1000 : r.year > 1e5 ? 100 : 1;
  useEffect(() => {
    if (!seen && !still) return; const c = cv.current!; let live = true, id = 0;
    const draw = (part: number) => {
      const W = c.clientWidth, H = c.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), ratio = BOT[0] / BOT[1]; if (!W || !live) return;
      if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      let rows = 1; while (Math.ceil(n / rows) * (H / rows) * ratio * 1.12 > W) rows++;      // The fewest rows that fit, so each robot is as large as it can be.
      const per = Math.ceil(n / rows), h = H / rows, step = W / per, bot = botAt(Math.round(h * .92 * dpr)), dw = bot.width / dpr, dh = bot.height / dpr;
      for (let i = 0; i < n; i++) {
        // The rows march in from the left, one after the other.
        const q = Math.max(0, Math.min(1, part * 1.7 - (Math.floor(i / per) / rows * .4 + (1 - (i % per) / per) * .3))), e = 1 - (1 - q) ** 3; if (!q) continue; g.globalAlpha = Math.min(1, q * 2);
        g.drawImage(bot, Math.round(((i % per) * step + (step - dw) / 2 - (1 - e) * W * .25) * dpr) / dpr, Math.round((Math.floor(i / per) * h + h * .04) * dpr) / dpr, dw, dh);
      }
      g.globalAlpha = 1;
    };
    botPic().then(() => { if (!live) return; if (still) return draw(1); const t0 = performance.now(), go = (now: number) => { const t = Math.min(1, Math.max(0, (now - t0) / 1500)); draw(t); if (t < 1) id = requestAnimationFrame(go); }; id = requestAnimationFrame(go); });
    let w = c.clientWidth; const size = new ResizeObserver(() => { if (c.clientWidth !== w && pic?.complete) { w = c.clientWidth; small = {}; draw(1); } }); size.observe(c);
    return () => { live = false; cancelAnimationFrame(id); size.disconnect(); };
  }, [k, seen]);
  return <div className="tile night" data-theme="dark" id="army" ref={ref}><div className="figs"><div className="lead"><b><Figure>{num(n)}</Figure></b><span>{r.label}</span></div><Seg name="Factory" opts={opts} value={k} onChange={set} /></div><canvas ref={cv} role="img" aria-label={`${num(n)} small robots`} />
    <div><Pairs of={[['One every', every(r.year / HOURS)], ['In a week', num(Math.round(r.year / 52.18 / week) * week)], ['One for every U.S. home would take', longTime(o.homes_m.n * 1e6 / r.year)]]} /></div>
    <p className="note">For comparison, Tesla built about {num(Math.round(cars.production * 4 / HOURS))} cars an hour in {qName(cars.q)}. Hours are counted day and night, all year. Tesla has not said how many robots it has built so far. Sources: <Srcs ids={[...r.src, o.homes_m.src, cars.src]} />. <Credit k="optimus" />.</p></div>;
}

// Nothing is loaded from YouTube or X until the visitor presses play.
function Screen({ v }: { v: Row }) {
  const [on, setOn] = useState(false), [bad, setBad] = useState(false), [ready, setReady] = useState(false), box = useRef<HTMLDivElement>(null), url = v.youtube ? `https://www.youtube.com/watch?v=${encodeURIComponent(v.youtube)}` : v.post_url;
  useEffect(() => { if (on && !v.youtube) post(url, box.current!, 'dark').then(e => e ? setReady(true) : setBad(true), () => setBad(true)); }, [on]);
  if (!on) return <div className="screen"><Photo k="optimus-card" /><button type="button" className="btn" onClick={() => setOn(true)}>Play the video</button></div>;
  if (v.youtube) return <div className="screen"><iframe src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube)}?autoplay=1&rel=0`} title={v.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" /></div>;
  return <div className="screen xpost">{bad ? <><p>X did not answer.</p><a className="btn" href={safe(url)}>Open the post</a></> : ready ? null : <p>Loading the post from X</p>}{bad ? null : <div ref={box} />}</div>;
}
function Clips() {
  const a = D.optimus.videos as Row[], opts = a.map(v => [v.id, v.tab] as Opt), [id, set] = useSeg('clip', opts), v = a.find(x => x.id === id)!, url = v.youtube ? `https://www.youtube.com/watch?v=${encodeURIComponent(v.youtube)}` : v.post_url, site = v.youtube ? 'YouTube' : 'X';
  return <div className="tile night watch" data-theme="dark" id="watch"><Screen key={id} v={v} /><div className="told"><Seg name="Video" opts={opts} value={id} onChange={set} /><h3>{v.title}</h3><p className="lead-in">{v.text}</p><p className="note">{day(v.date)}. The video plays from {site}. <a href={safe(url)}>Open it on {site}</a></p></div></div>;
}

export function Optimus() {
  const o = D.optimus, q = lastOf(D.tesla.quarters, 'automotive_m'), news = D.updates.filter((u: Row) => /\bOptimus\b/.test(u.title + u.text)).slice(0, 4), cell = (m: Row): Cell => ({ label: m.label, value: m.value, note: m.note, long: m.value.length > 10 });
  const today = { rows: [{ name: 'Cars', m: q.automotive_m, color: 'c2' }, { name: 'Services', m: q.services_m, color: 'c4' }, { name: 'Energy', m: q.energy_m, color: 'c3' }] }, share = (m: number) => `${Math.round(m / today.rows.reduce((a, r) => a + r.m, 0) * 100)}%`;
  const promise = (p: Row): Item => p.state === 'open' ? promiseShort(p) : { when: [p.target_text, 'target'], title: <a href={`#promises-${p.id}`}>{p.title}</a>, line: p.text, status: <Status s={p.state} word={lateBy(p)} /> };
  const mine = D.promises.items.filter((p: Row) => /\bOptimus\b/.test(p.title)).sort((a: Row, b: Row) => (a.state === 'open' ? 0 : 1) - (b.state === 'open' ? 0 : 1) || (a.target < b.target ? -1 : 1));
  return <>
    <PageTop title="Optimus" text="Tesla’s humanoid robot. Musk expects it to become the biggest product Tesla has ever made." lead={num(o.goal.weekly)} label={<>robots a week is the goal. The first ones are being built now. <Cite id={o.goal.src} /></>} button={<Button href="#optimus-look">Look at it up close</Button>} art={<div className="bot"><Photo k="optimus" eager /></div>} cap={<><Credit k="optimus" />, background removed.</>} cells={o.glance.map(cell)} src={<From of={o.glance} />} />
    <Section title="Up close" id="look" note="Tap a part of the robot to zoom in."><Look /></Section>
    <Section title="Every version" id="versions" note="From a person in a suit to the one meant for mass production."><Versions /></Section>
    <Section title="How fast can Tesla build it?" id="build" note="One small robot is one real robot."><Army /></Section>
    <Section title="The road to 20,000 a week" id="road" note="Dates ahead are Tesla’s plans, and they often move."><Path steps={o.steps} /></Section>
    <Section title="The Texas factory" id="texas" note="Drag across the photo to go from before to now."><Slide v={D.xai.views.find((v: Row) => v.id === 'gigatexas')} /><div className="gap"><Stats cells={o.texas.map(cell)} src={<From of={o.texas} />} /></div></Section>
    <Section title="Where the money could come from" id="money"><div className="grid two"><Tile cls="split-money"><TileHead title={`Tesla today, ${qName(q.q)}`} /><Ring of={today} fmt={share} /><p className="note">Tesla does not report any income from Optimus yet. Source: <Cite id={q.src} />.</p></Tile><Tile cls="split-money"><TileHead title="What Musk expects one day" /><Ring of={o.future} fmt={m => m + '%'} big="80%" small="from Optimus" /><p className="note">{o.future.text} Source: <Cite id={o.future.src} />.</p></Tile></div></Section>
    <Section title="Against other robots" id="rivals"><Duel id="botrace" title="Humanoid robots" views={o.compare} /></Section>
    <Section title="What still has to go right" id="hard"><Stats cells={o.hard.map(cell)} src={<From of={o.hard} />} /></Section>
    <Section title="Said and done" id="said"><div className="grid two"><div className="stack"><Tile><TileHead title={o.moved.title} /><ol className="shifts">{o.moved.rows.map((r: Row, i: number) => <li key={i} className={r.state === 'missed' ? 'gone' : ''}><span>{monthYear(r.said)}</span><b>{r.target}</b><Status s={r.state === 'missed' ? 'missed' : 'planned'} word={r.state === 'missed' ? 'Passed' : 'Waiting'} /></li>)}</ol><p className="note">When Musk said it, and when he said it would be shown. Sources: <Srcs ids={o.moved.src} />.</p></Tile><Tile cls="list"><TileHead title="Goals that were missed" /><Rows of={o.missed.map((m: Row) => ({ iso: m.date, title: m.title, line: m.text, meta: <Cite id={m.src} /> }))} /></Tile></div><Tile cls="list"><TileHead title="Promises"><More href="#promises">All promises</More></TileHead><Rows of={mine.map(promise)} /></Tile></div></Section>
    <Section title="Watch it move" id="video" note="Tesla’s own videos."><Clips /></Section>
    {news.length ? <Section title="News" id="news"><Tile cls="list"><Rows of={news.map(newsRow)} /></Tile></Section> : null}
    <Section title="How it got here" id="story">{Story(o.story)}</Section>
  </>;
}
export function prepOptimus(arg: string) {
  if (D.optimus.parts.some((p: Row) => p.id === arg)) { ui.set('part', arg); return '#look'; }
  return arg ? `#${CSS.escape(arg)}` : '';
}
