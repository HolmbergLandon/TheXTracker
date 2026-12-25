// Starship fleet: every ship and booster, tracked now or known from the flight log.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { D, IMG, STATUS, type Row, day, plural, safe } from '../lib/core';
import { power, ui, useTheme, useUI } from '../lib/store';
import { post } from '../lib/x';
import { Arrow, Cite, Credit, From, Foot, PageTop, Photo, Section, Seg, Srcs, Status, Steps, Table, Tile, glide, list, useSeg, type Opt } from '../ui/kit';
import { placeOf } from './places';

const Flight = lazy(() => import('../three/Flight'));
const STAGES: [string, string][] = [['building', 'Building'], ['stacked', 'Stacked'], ['testing', 'Testing'], ['recovered', 'Recovered'], ['expended', 'Expended']];
export const FATE: Record<string, string> = { caught: 'Caught', splashdown: 'Splashed down', lost: 'Lost on return', none: 'Destroyed in flight' };
export const flown = (): Row[] => D.spacex.starship.filter((f: Row) => f.launch !== 'planned');
const flightsOf = (id: string) => flown().filter(f => f.ship === id || f.booster === id);
// A vehicle the fleet list no longer carries still gets a record, made only from the flight log.
export function vehicle(id?: string): Row | null {
  if (!id) return null; const v = D.starship_fleet.vehicles.find((x: Row) => x.id === id); if (v) return v;
  const a = flightsOf(id), f = a.at(-1); if (!f) return null;
  const end = f.ship === id ? f.ship_result : f.booster_result;
  return { id, kind: id[0] === 'S' ? 'ship' : 'booster', stage: end === 'caught' ? 'recovered' : 'expended', note: `${a.length > 1 ? `Flew ${a.length} times. ` : ''}${FATE[end]} on Flight ${f.n}.`, location: null, as_of: f.date, src: f.src, logged: true };
}
export const allVehicles = (): Row[] => { const now = D.starship_fleet.vehicles, ids = new Set(now.map((v: Row) => v.id)); return [...now, ...[...new Set(flown().flatMap(f => [f.booster, f.ship]))].filter(id => !ids.has(id)).reverse().map(id => vehicle(id)!)]; };
export const VLink = ({ id }: { id: string }) => vehicle(id) ? <a href={`#starship-${id.toLowerCase()}`}>{id}</a> : <>{id}</>;
// Its own photo when we have one, by number or by the flight it flew on; otherwise one that shows the stage.
const ownPhoto = (v: Row) => { const own = `vehicle-${v.id.toLowerCase()}`, named = `${v.kind === 'ship' ? 'Ship' : 'Booster'} ${v.id.slice(1)} `, on = flightsOf(v.id).map(f => f.n); return [own, v.id === 'B24' && 'b24', ...Object.keys(IMG)].find(k => k && IMG[k] && (k === own || IMG[k].alt.startsWith(named) || (v.kind === 'booster' || !/^Super Heavy/.test(IMG[k].alt)) && on.some(n => new RegExp(`Flight ${n}\\b`).test(IMG[k].alt)))) as string | undefined; };
const stagePhoto = (v: Row) => [v.kind === 'ship' && ['building', 'stacked', 'testing'].includes(v.stage) && 'ship-bay', v.kind === 'booster' && v.stage === 'recovered' && 'catch', v.kind === 'booster' && v.stage !== 'expended' && 'b24-mono', v.stage === 'recovered' && 'orbit', 'liftoff'].find(k => k && IMG[k]) as string;

// While X loads, the frame says so. A photo of another vehicle is never shown in its place: if X is blocked or the post is gone, a link to the post is.
function Post({ v, theme, onLoad }: { v: Row; theme: string; onLoad: (ok: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!; let live = true, shown = false; const done = (ok: boolean) => { if (live && !shown) { shown = ok; onLoad(ok); } };
    const late = setTimeout(() => done(false), 25000);
    // The post counts as loaded as soon as its frame has a height, which is well before X says it is done.
    const tall = new ResizeObserver(() => { const f = el.querySelector('iframe'); if (f && f.offsetHeight > 120) { done(true); tall.disconnect(); } });
    const born = new MutationObserver(() => { const f = el.querySelector('iframe'); if (f) { tall.observe(f); born.disconnect(); } }); born.observe(el, { childList: true, subtree: true });
    post(v.post_url, el, theme).then(e => done(!!e), () => done(false));
    return () => { live = false; clearTimeout(late); tall.disconnect(); born.disconnect(); };
  }, []);
  return <div className="post" ref={box} />;
}
function Viewer({ id, step }: { id: string; step: (by: number) => void }) {
  const theme = useTheme(), v = vehicle(id)!, [state, setState] = useState<'' | 'has-post' | 'no-post'>('');
  const own = ownPhoto(v), k = own || stagePhoto(v), path = [...STAGES.slice(0, 3), v.stage === 'expended' ? STAGES[4] : STAGES[3]], at = path.findIndex(s => s[0] === v.stage), a = flightsOf(id), tweet = v.post_url && !own, place = placeOf(v);
  return <>
    <figure className={state}><div className={`frame${tweet ? ' tall' : ''}`}>{tweet ? <><div className="waiting"><b>{v.id}</b><p>{state === 'no-post' ? `The photo of ${v.id} did not load from X.` : 'Loading its photo from X'}</p><a className="btn" href={safe(v.post_url)}>Open the post on X</a></div><Post key={theme} v={v} theme={theme} onLoad={ok => setState(ok ? 'has-post' : 'no-post')} /></> : <Photo k={k} />}</div>
      <figcaption><span className="stand">{tweet ? null : <>{own ? null : <><strong>Not {v.id} itself.</strong> </>}<Credit k={k} /></>}</span>{tweet ? <span className="posted">{v.id}, in a post on X. <a href={safe(v.post_url)}>Open the post</a></span> : null}</figcaption></figure>
    <div className="info"><div className="tile-head"><div><h3 className="id">{v.id}</h3><p>{v.kind === 'ship' ? 'Ship, the upper stage' : 'Super Heavy booster'}</p></div><Status s={v.stage} /></div>
      <Steps at={at} label={`${path[at][1]}, step ${at + 1} of 4`} /><div className="ends">{path.map(([s, t]) => <span key={s} className={s === v.stage ? 'now' : ''}>{t}</span>)}</div><p className="said">{v.note}</p>
      <dl>{v.logged ? null : <><dt>Where</dt><dd>{place ? <a href={`#sites-${place.id}`}>{v.location}</a> : v.location || 'No longer exists'}</dd></>}<dt>Flights</dt><dd>{a.length ? list(a.map(f => <><a href={`#starship-flight-${f.n}`}>Flight {f.n}</a>, {day(f.date)}</>), '\n').map((x, i) => <div key={i}>{x}</div>) : v.flights || 'None yet'}</dd><dt>{v.logged ? 'Last flew' : 'Last seen'}</dt><dd>{day(v.as_of)}</dd><dt>Source</dt><dd>{v.url ? <a href={safe(v.url)}>Starship Desk</a> : <Cite id={v.src} />}</dd></dl>
      <div className="step"><button type="button" className="icon" data-step="-1" aria-label="Previous vehicle" onClick={() => step(-1)}><Arrow /></button><button type="button" className="icon" data-step="1" aria-label="Next vehicle" onClick={() => step(1)}><Arrow /></button></div></div>
  </>;
}
const KINDS: Opt[] = [['all', 'All'], ['ship', 'Ships'], ['booster', 'Boosters']];
function Finder() {
  const all = allVehicles(), [kind, setKind] = useSeg('kind', KINDS), [text, setText] = useUI<string>('ship', ''), [kept, setKept] = useUI<string>('vehicle'), box = useRef<HTMLDivElement>(null);
  const id = vehicle(kept) ? kept : vehicle('B24') ? 'B24' : D.starship_fleet.vehicles[0].id, tidy = (s: string) => s.trim().toUpperCase().replace(/^(SHIP|BOOSTER)\s*/, (_m, k) => k[0]);
  const sift = (q: string, k: string) => all.filter(v => (k === 'all' || v.kind === k) && (!q || v.id.includes(q))), seen = sift(tidy(text), kind), lanes = [...STAGES, ['earlier', 'Earlier flights']];
  const show = (v: string, quiet = false) => { setKept(v); if (!quiet) try { history.replaceState(history.state, '', `#starship-${v.toLowerCase()}`); } catch {} };
  const type = (s: string) => { setText(s); const q = tidy(s), hits = sift(q, kind), exact = hits.find(v => v.id === q) || (q && hits.length === 1 && hits[0]); if (exact) show(exact.id); };
  const pick = (k: string) => { setKind(k); const hits = sift(tidy(text), k); if (hits.length && !hits.some(v => v.id === id) && !tidy(text)) show(hits[0].id, true); };
  const step = (by: number) => { const a = lanes.flatMap(([s]) => seen.filter(v => (v.logged ? 'earlier' : v.stage) === s)); if (a.length) show(a[(a.findIndex(v => v.id === id) + by + a.length) % a.length].id); };
  return <Section title="Find a ship or booster" id="finder" side={<><input type="search" placeholder="B22, S44, 45" aria-label="Find a ship or booster by number" value={text} onChange={e => type(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && seen[0]) { show(seen[0].id); glide(box.current, 'nearest'); } }} /><Seg name="Vehicle type" opts={KINDS} value={kind} onChange={pick} /></>}>
    <div className="tile split" id="viewer" aria-live="polite" ref={box}><Viewer key={id} id={id} step={step} /></div>
    <div className="tile lanes">{lanes.map(([s, t]) => { const a = seen.filter(v => (v.logged ? 'earlier' : v.stage) === s); return a.length ? <div className="lane" key={s}><h3>{t} <span>{a.length}</span></h3><div className="chips">{a.map(v => <button type="button" className="chip" key={v.id} aria-pressed={v.id === id} onClick={() => { show(v.id); glide(box.current, 'nearest'); }}>{v.id}</button>)}</div></div> : null; })}{seen.length ? null : <p className="empty">No ship or booster matches.</p>}</div>
    <Foot>Earlier flights are vehicles long gone, known only from the flight log below.</Foot></Section>;
}

/* How each flight ended: one square per flight for each half of the rocket, with a mark as well as a colour. Tap one for the details. */
const MARK: Record<string, string> = { caught: 'M4 10.5l4 4 8-9', splashdown: 'M2.5 8.5q2.5-3 5 0t5 0 5 0M2.5 13.5q2.5-3 5 0t5 0 5 0', lost: 'M10 3.5v11M5.5 10l4.5 4.5 4.5-4.5M4 17.5h12', none: 'M5 5l10 10M15 5L5 15' };
const Mark = ({ k }: { k: string }) => <i className={`mark ${k}`}><svg viewBox="0 0 20 20" aria-hidden="true"><path d={MARK[k]} /></svg></i>;
function Fates() {
  const a = flown(), [n, set] = useUI<number>('flight', a.at(-1)!.n), f = a.find(x => x.n === n) || a.at(-1)!;
  const line = (name: string, key: string) => <div className="fate"><h3>{name}</h3><div className="squares">{a.map((x, i) => <button type="button" key={x.n} style={{ animationDelay: `${i * .03}s` }} className={`${STATUS[x[key]][0]} pop`} aria-pressed={x === f} aria-label={`Flight ${x.n}, ${name.toLowerCase().slice(0, -1)} ${FATE[x[key]].toLowerCase()}`} onClick={() => set(x.n)}><Mark k={x[key]} /><span>{x.n}</span></button>)}</div><p className="legend fatekey">{Object.entries(FATE).map(([k, t]) => <span key={k} className={STATUS[k][0]}><Mark k={k} />{a.filter(x => x[key] === k).length} {t.toLowerCase()}</span>)}</p></div>;
  return <Tile><div className="fates"><div>{line('Boosters', 'booster_result')}{line('Ships', 'ship_result')}</div><div className="flight" aria-live="polite"><div key={f.n} className="fresh"><h3>Flight {f.n}</h3><p>{day(f.date)}</p><dl><dt>Launch</dt><dd><Status s={f.launch} /></dd><dt>Booster <VLink id={f.booster} /></dt><dd><Status s={f.booster_result} /></dd><dt>Ship <VLink id={f.ship} /></dt><dd><Status s={f.ship_result} /></dd></dl><Cite id={f.src} /></div></div></div>
    <Foot>Source: <Srcs ids={a.map(f => f.src)} />. “Destroyed in flight” means it was lost before it could try to come back. “Lost on return” means it broke up or hit the water too hard on the way down.</Foot></Tile>;
}

export function Starship() {
  const now = D.starship_fleet.vehicles as Row[], sf = flown(), yr = sf.at(-1)!.date.slice(0, 4), fated = (id: string, k: string) => <span className="fated"><VLink id={id} /><Status s={k} short /></span>;
  return <>
    <PageTop title="Starship" text="Every ship and booster, from first parts to flown and caught. S is a ship, B is a booster." lead={now.length} label="current vehicles" pic="ship-bay" cells={STAGES.map(([s, t]) => ({ label: t, value: now.filter(v => v.stage === s).length }))} src={<From of={[{ src: 'starshipdesk', as_of: D.starship_fleet.as_of }]} />} />
    {power === 'none' ? null : <Suspense fallback={<div className="flightstage night" />}><Flight /></Suspense>}
    <Section title="How each flight ended" id="flights" note="Tap a flight to see what happened."><Fates /></Section>
    <Finder />
    <Section title="Flight log" note={`${plural(sf.filter(f => f.date.startsWith(yr)).length, 'flight')} in ${yr}. ${plural(sf.filter(f => f.booster_result === 'caught').length, 'booster')} and ${plural(sf.filter(f => f.ship_result === 'caught').length, 'ship')} caught so far.`}><Tile cls="list"><Table st={2} cls="log" heads={['Flight', 'Date', 'Launch', 'Booster', 'Ship']} rows={[...sf].reverse().map(f => [`Flight ${f.n}`, day(f.date), <Status s={f.launch} />, fated(f.booster, f.booster_result), fated(f.ship, f.ship_result)])} /><Foot>Source: <Srcs ids={sf.map(f => f.src)} />.</Foot></Tile></Section>
  </>;
}
export function prepStarship(arg: string) {
  const n = +(arg.match(/^flight-(\d+)$/)?.[1] || 0), v = !n && vehicle(arg.toUpperCase());
  if (n) { ui.set('flight', n); return '#flights'; }
  if (v) { ui.set('vehicle', v.id); ui.set('kind', 'all'); ui.set('ship', ''); return '#finder'; }
  return arg === 'flight' ? '.flightstage' : '';
}
