// Where can I ride? The list works at once and holds each place's full details; the map is loaded beside it.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { D, type Row, coverage, day, monthYear, num, shortDay, slug, still } from '../lib/core';
import { ui, useSeen, useTheme, useUI } from '../lib/store';
import { Cite, Section, Seg, Srcs, Status, Table, glide, useSeg, type Opt } from '../ui/kit';
import { addedOn, growthOf, shade, sqmi } from './areas';
import { STATES, findCity, nearestTo } from './finder';

export const openSince = (c: Row) => c.since ? day(c.since) : c.status === 'announced' ? 'Not open yet' : 'Not known';
const HINT = 'Type your city to see if it is covered.';
type Tour = { at: number; order: string[] };

export function Coverage() {
  const all = D.robotaxi.cities as Row[], cov = coverage(), size = (c: Row) => cov[c.name]?.area_sq_mi || 0, by = [...all].sort((a, b) => size(b) - size(a)), on = all.filter(c => c.status !== 'announced'), theme = useTheme();
  const [city, setCity] = useUI<string>('city', ''), g = growthOf(city), [at, setAt] = useState<{ city: string; step: number | null }>({ city: '-', step: null }), [playing, setPlaying] = useState(false), [tour, setTour] = useState<Tour | null>(null), [ended, setEnded] = useState('');
  // A city opened from a link or by Back shows its latest outline.
  const step = at.city === city ? at.step : g.length ? g.length - 1 : null, setStep = (n: number | null, c = city) => setAt({ city: c, step: n });
  const [text, setText] = useUI<string>('cityText', ''), [names, setNames] = useState<string[] | null>(null), [say, setSay] = useState(HINT);
  const [root, near] = useSeen<HTMLDivElement>(0, '600px'), box = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), ctl = useRef<any>(null), [ready, setReady] = useState(false), [fail, setFail] = useState(false), wait = useRef<any>(0), asked = useRef('');

  const stop = () => { setPlaying(false); setTour(null); };
  const pick = (c: string) => { stop(); setEnded(''); setCity(c); const n = growthOf(c).length; setStep(n ? n - 1 : null, c); };
  // Picking a place by hand ends the typed search.
  const byHand = (c: string) => { if (text && !(names && names.length > 1)) { setText(''); setNames(null); setSay(HINT); } pick(c); };
  const hand = useRef(byHand); hand.current = byHand;
  const press = (c: string) => { byHand(c); if (innerWidth < 900) glide(box.current); };

  /* The map */
  useEffect(() => {
    if (!near) return; let live = true;
    import('./coverageMap').then(m => m.coverageMap(box.current!, c => hand.current(c))).then(c => { if (!live) return c?.remove(); ctl.current = c; setReady(!!c); }).catch(e => { console.error(e); if (live) setFail(true); });
    return () => { live = false; ctl.current?.remove(); ctl.current = null; };
  }, [near]);
  useEffect(() => { ctl.current?.show({ city, step, seen: tour ? tour.order.slice(0, tour.at) : null, playing }, !!tour); }, [ready, city, step, tour, playing]);
  useEffect(() => { if (ready && names && names.length > 1) ctl.current?.fit(names); }, [ready, names]);
  const first = useRef(true); useEffect(() => { if (first.current) { first.current = false; return; } ctl.current?.repaint(); }, [theme]);

  /* Growth. Step -1 is the empty map before the first area opened; every beat adds the next outline, and on the tour the last one hands over to the next city. */
  const visit = (t: Tour) => { const c = t.order[t.at]; setTour(t); setCity(c); setStep(still ? growthOf(c).length - 1 : -1, c); setPlaying(true); };
  const finish = () => { const all = tour!.order.reduce((a, c) => a + growthOf(c).at(-1)!.properties.area_sq_mi, 0), n = tour!.order.length; pick(''); setEnded(`${sqmi(all)} in ${n} areas so far`); };
  const next = () => tour!.at + 1 < tour!.order.length ? visit({ ...tour!, at: tour!.at + 1 }) : finish();
  useEffect(() => {
    if (!playing || step == null) return; const n = growthOf(city).length; let ms = 0, go = () => {};
    if (step >= n - 1) { if (!tour) return setPlaying(false); ms = still ? 2600 : 1700; go = next; }
    else { ms = step < 0 ? tour ? 2100 : 700 : tour ? 850 : 950; go = () => setStep(step + 1); }
    const id = setTimeout(go, ms); return () => clearTimeout(id);
  }, [playing, step, city, tour]);
  const watch = () => {
    if (tour) return pick(city); if (playing) return setPlaying(false);
    setEnded(''); const n = growthOf(city).length;
    if (!n) { const start = (c: string) => growthOf(c)[0].properties.added; visit({ at: 0, order: [...new Set<string>(D.coverage_history.features.map((f: Row) => f.properties.city))].sort((a, b) => start(a).localeCompare(start(b))) }); }
    else if (still) setStep(n - 1); else { setStep(-1); setPlaying(true); }
    if (innerWidth < 900) glide(box.current);
  };
  // The one on show stays in sight in the list.
  useEffect(() => { const l = list.current, b = l?.querySelector<HTMLElement>('[aria-pressed=true]'); if (l && b && innerWidth >= 900) l.scrollTo({ top: b.offsetTop - l.offsetTop - 80, behavior: still ? 'auto' : 'smooth' }); }, [city]);

  /* The city finder */
  const look = async (q: string, keep = '') => {
    asked.current = q;    const r = findCity(q); if (r.all) { setNames(null); setSay(HINT); return pick(keep); }
    if (r.hits.length === 1 && !r.say) { const c = r.hits[0]; setNames([c.name]); setSay(c.status === 'announced' ? `${c.name} is announced, but not open yet.` : c.status === 'driverless' ? `Yes. ${c.name} is open, with nobody at the wheel.` : `${c.name} is open, with a safety driver on board.`); return pick(c.name); }
    if (r.hits.length) { const a = r.hits.map(c => c.name); setNames(a); setSay(r.say || `${a.length} matches. Pick one from the list.`); return pick(a.length > 1 ? keep : a[0]); }
    setNames(null); if (r.say) { setSay(r.say); return pick(''); }
    const n = await nearestTo(r.q!, q.trim()); if (ui.get('cityText') !== q) return; setSay(n.say); pick(n.city || '');
  };
  const type = (q: string) => { asked.current = q; setText(q); clearTimeout(wait.current); wait.current = setTimeout(() => look(q), 300); };
  useEffect(() => { if (text !== asked.current) look(text, ui.get('city') || ''); }, [text]);
  useEffect(() => () => clearTimeout(wait.current), []);

  const about = (c: Row): [string, ReactNode][] => { const g = growthOf(c.name); return [['Open since', openSince(c)], ['Grew last', g.length > 1 ? day(g.at(-1)!.properties.added) : ''], ['Vehicles', c.vehicles.join(', ')], ['Notes', c.note], ['Checked', <>{day(c.as_of)}, <Cite id={c.src} /></>]]; };
  const Choice = (id: string, name: string, n: string, sub: ReactNode, details: [string, ReactNode][] = []) => <Pick key={id} hidden={!!names && !names.includes(id)} on={city === id} onClick={() => press(id)} name={name} n={n} sub={sub} details={details} />;
  const dates = Object.values(cov).map(c => c.as_of).sort(), guarded = all.find(c => c.name === city)?.status === 'safety-driver', now = step != null && step >= 0 ? g[step]?.properties : null, before = step ? g[step - 1]?.properties : null, extra = now && before ? now.area_sq_mi - before.area_sq_mi : 0;
  return <Section title="Where can I ride?" id="where" note={<span role="status">{say}</span>} side={<><div className="finder"><input type="search" placeholder="City or state" aria-label="Find your city or state" autoComplete="off" value={text} onChange={e => type(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { clearTimeout(wait.current); look(text).then(() => { if (innerWidth < 900) root.current!.scrollIntoView({ block: 'start' }); }); } }} /></div><button type="button" className="btn alt" id="grow" onClick={watch}>{tour || playing ? 'Stop' : `Watch ${g.length ? city.replace('San Francisco ', '') : 'every city'} grow`}</button></>}>
    <div className="tile split map-split" id="covmap" ref={root}><div className="mapcol"><div className="map" ref={box}>{fail ? <p className="empty">The map could not load in this browser. The list has the same figures.</p> : null}</div><div className="growth">
      {ended ? <p><b>{ended.split(' in ')[0]}</b> in {ended.split(' in ')[1]}</p> : null}
      {!city ? <><div className="key"><span>Opened first</span><i className="ramp" aria-hidden="true" /><span>Newest</span></div><div className="key"><i className="sw" style={{ background: 'var(--mute)' }} aria-hidden="true" /><span>Safety driver on board</span></div></>
        : !g.length ? <p><b>{city}</b> Announced. No service area yet.</p>
        : <><p><strong>{city}</strong> <span aria-live="polite">{now ? <><b>{sqmi(now.area_sq_mi)}</b> {addedOn(now)}{extra > 0 ? `, +${num(Math.round(extra))}` : ''}</> : `Before ${day(g[0].properties.added)}${g[0].properties.date_kind === 'announced' ? ': no service' : ''}`}</span></p>
          {tour ? <div className="turn"><span>{tour.at + 1} of {tour.order.length}</span><button type="button" className="btn alt" onClick={next}>{tour.at + 1 < tour.order.length ? 'Next city' : 'Finish'}</button></div> : null}
          {g.length > 1 || tour ? <><div className="ages" role="group" aria-label="Expansions, oldest first">{g.map((f, i) => <button type="button" key={i} className={i > step! ? 'off' : ''} aria-pressed={i === step} aria-label={`${addedOn(f.properties)}, ${sqmi(f.properties.area_sq_mi)}`} style={{ '--c': shade(i, g.length, guarded) } as any} onClick={() => { stop(); setStep(i); }} />)}</div><div className="ends"><span>{monthYear(g[0].properties.added)}</span><span>{g.length > 1 ? monthYear(g.at(-1)!.properties.added) : ''}</span></div></> : null}</>}
      </div></div>
      <div className="choices" ref={list}>{Choice('', 'All areas', `${num(Math.round(Object.values(cov).reduce((a, c) => a + c.area_sq_mi, 0)))} sq mi`, <span>{on.length} running, {all.length - on.length} announced</span>)}{by.map(c => Choice(c.name, c.name, size(c) ? sqmi(size(c)) : '', <Status s={c.status} />, about(c)))}</div></div>
    <Compare />
    <p className="note">Cities checked up to {day(all.map(c => c.as_of).sort().at(-1)!)}: <Srcs ids={['tesla-robotaxi', ...all.map(c => c.src)]} />. Outlines: <a href="https://github.com/EwoutH/robotaxi_stats">EwoutH/robotaxi_stats</a> and <a href="https://github.com/Robotaxi-Tracker/robotaxi-service-areas">Robotaxi Tracker</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), in effect from {shortDay(dates[0])} to {day(dates.at(-1)!)}. {Object.values(cov).filter(c => c.exact === false).length} are traced from Tesla’s map images, so edges are approximate. Dates are when Tesla announced an expansion, or when a tracker first saw it. The height of an area only shows its age.</p>
  </Section>;
}
const Pick = ({ hidden, on, onClick, name, n, sub, details }: { hidden: boolean; on: boolean; onClick: () => void; name: string; n: string; sub: ReactNode; details: [string, ReactNode][] }) => <><button type="button" hidden={hidden} aria-pressed={on} onClick={onClick}><b>{name}</b><b className="n">{n}</b>{sub}</button>{details.length ? <dl className="facts">{details.filter(d => d[1]).map(([t, d]) => <div key={t} className="pairof"><dt>{t}</dt><dd>{d}</dd></div>)}</dl> : null}</>;
function Compare() {
  const all = D.robotaxi.cities as Row[], cov = coverage(), n = (f: (c: Row) => boolean) => all.filter(f).length, [shown, setShown] = useUI<boolean>('compare', false);
  const opts: Opt[] = [['all', 'All', all.length], ['driverless', 'Driverless', n(c => c.status === 'driverless')], ['cab', 'Has Cybercab', n(c => c.vehicles.includes('Cybercab'))], ['announced', 'Announced', n(c => c.status === 'announced')]], [k, set] = useSeg('cities', opts);
  const a = all.filter(c => k === 'all' || c.status === k || (k === 'cab' && c.vehicles.includes('Cybercab')));
  return <details className="tile compare" open={shown} onToggle={e => setShown(e.currentTarget.open)}><summary>Compare all areas</summary><Seg name="Status" opts={opts} value={k} onChange={set} /><div className="list"><Table st={1} heads={['Area', 'Status', 'Size', 'Open since', 'Latest expansion', 'Vehicles', 'Notes']} rows={a.map(c => { const g = growthOf(c.name); return [`${c.name}, ${c.state}`, <Status s={c.status} />, cov[c.name] ? sqmi(cov[c.name].area_sq_mi) : '', openSince(c).replace(/ (?=\d+,)/, '\u00a0'), g.length > 1 ? day(g.at(-1)!.properties.added).replace(' ', '\u00a0') : '', c.vehicles.join(', '), c.note]; })} /></div></details>;
}
export function prepRobotaxi(arg: string) {
  const city = D.robotaxi.cities.find((c: Row) => slug(c.name) === arg), state = !city && Object.values(STATES).find(v => slug(v) === arg);
  if (city) { ui.set('city', city.name); ui.set('cityText', ''); return '#where'; }
  if (state) { ui.set('city', ''); ui.set('cityText', state); return '#where'; }
  return ['where', 'miles', 'safety'].includes(arg) ? '#' + arg : '';
}
