// The SpaceX map: launch, production, test and proposed sites, the Starships parked at each, and what flies next from each pad.
// Places come from spacex_sites.json, pads from launch_sites.json, vehicles from starship_fleet.json, so a vehicle that moves in the data moves here.
import { useEffect, useRef, useState } from 'react';
import { D, type Row, day, plural, shortDay, still, tone } from '../lib/core';
import { ui, useSeen, useUI } from '../lib/store';
import { Arrow, Button, Cite, Foot, PageTop, Section, Srcs, Status, glide } from '../ui/kit';
import { launchDate, nextLaunch, ownTime, padCount, padOf, thisYear, upcoming } from './launches';
import { MonthChart } from './shared';
import { allPlaces, areaPlaces, parkedAt, placeOf, siteAreas } from './places';
import { VLink } from './starship';

export const KIND: Record<string, [string, string]> = { launch: ['blue', 'Launch'], build: ['cab', 'Build'], test: ['good', 'Test'] };
const nextFrom = (id: string) => upcoming().find(l => padOf(l)?.id === id && !(l.precision === 'time' && +new Date(l.net) < Date.now()));
const whenOf = (l: Row) => { const d = launchDate(l); return d.iso ? `${shortDay(d.iso)}${l.precision === 'time' ? `, ${ownTime(l)}` : ''}` : d.when!.filter(Boolean).join(' '); };
const soon = (p: Row) => ['construction', 'planned'].includes(p.status);

function Place({ p, open, pick }: { p: Row; open: boolean; pick: () => void }) {
  const l = p.pad && nextFrom(p.id), n = p.pad ? padCount(p.id) : 0, about = p.pad ? p.note : p.text, here = parkedAt(p);
  return <div className="place-card" data-place={p.id}><button type="button" aria-expanded={open} onClick={pick}><i className={`dotkey${soon(p) ? ' ring' : ''}`} style={{ '--c': tone(KIND[p.kind][0]) } as any} /><b>{p.name}</b><Status s={p.status} /></button>{here.length ? <p className="here">{here.map(v => <a className="tag" key={v.id} href={`#starship-${v.id.toLowerCase()}`}>{v.id}</a>)}</p> : null}
    <div className="more-info" hidden={!open}>{about ? <p>{about}</p> : null}<dl>{p.pad ? <><dt>Next launch</dt><dd>{l ? <><a href={`#launches-${l.id}`}>{l.mission}</a><br />{whenOf(l)}</> : 'None listed'}</dd><dt>In {thisYear()}</dt><dd>{plural(n, 'launch', 'launches')}</dd><dt>Rockets</dt><dd>{p.vehicles.join(', ')}</dd></> : null}{here.map(v => <div className="pairof" key={v.id}><dt><VLink id={v.id} /></dt><dd>{v.note}</dd></div>)}<dt>Checked</dt><dd>{day(p.as_of)}, <Cite id={p.src} /></dd></dl></div></div>;
}
function Explorer() {
  const areas = siteAreas(), [area, setArea] = useUI<string>('site', ''), [place, setPlace] = useUI<string>('place', ''), [ship, setShip] = useUI<string>('found', ''), a = areas.find(x => x.id === area), tracked = D.starship_fleet.vehicles.filter(placeOf) as Row[];
  const [root, near] = useSeen<HTMLDivElement>(0, '500px'), [eye, inSight] = useSeen<HTMLDivElement>(.35), box = useRef<HTMLDivElement>(null), side = useRef<HTMLDivElement>(null), ctl = useRef<any>(null), [ready, setReady] = useState(false), [fail, setFail] = useState(false);
  const pick = (s: string, p = '', v = '') => { setArea(s); setPlace(p); setShip(v); }, hand = useRef(pick); hand.current = pick;
  useEffect(() => {
    if (!near) return; let live = true;
    import('./siteMap').then(m => m.siteMap(box.current!, (s, p) => hand.current(s, p))).then(c => { if (!live) return c?.remove(); ctl.current = c; setReady(!!c); }).catch(e => { console.error(e); if (live) setFail(true); });
    return () => { live = false; ctl.current?.remove(); ctl.current = null; };
  }, [near]);
  // The first look comes in from the whole globe, once the map is on screen.
  useEffect(() => { if (ready && (inSight || area)) ctl.current?.fly(area, place); }, [ready, inSight, area, place]);
  useEffect(() => { const s = side.current!, open = place && s.querySelector<HTMLElement>(`[data-place="${place}"]`); s.scrollTop = open ? open.offsetTop - s.offsetTop - 12 : 0; }, [area, place]);
  const list = (s: Row) => { const here = areaPlaces(s.id), n = here.flatMap(parkedAt).length, flew = here.reduce((t, p) => t + (p.pad ? padCount(p.id) : 0), 0); return <button type="button" key={s.id} aria-pressed="false" onClick={() => { pick(s.id); if (innerWidth < 900) glide(box.current); requestAnimationFrame(() => side.current?.querySelector<HTMLElement>('.back')?.focus({ preventScroll: true })); }}><b>{s.name}</b><Status s={s.status} /><span>{s.where}</span><span className="n">{[flew ? plural(flew, 'launch', 'launches') : '', n ? plural(n, 'Starship vehicle') : ''].filter(Boolean).join(', ')}</span></button>; };
  const photos = areas.map(x => x.photo.date).sort();
  return <><div ref={eye}><div className={`tile night split map-split${a ? ' near' : ''}`} id="sitemap" data-theme="dark" ref={root}><div className="mapcol"><div className="map" ref={box}>{fail ? <p className="empty">The map could not load in this browser. The list has the same figures.</p> : null}</div><div className="growth"><div className="key">{Object.values(KIND).map(([c, t]) => <span key={t}><i className="dotkey" style={{ background: tone(c) }} />{t}</span>)}<span><i className="dotkey ring" />Proposed or being built</span><span><i className="beamkey" />Taller means more launches in {thisYear()}</span></div></div></div>
    <div className="choices" id="sitelist" ref={side}>{a ? <div id="area"><button type="button" className="back" onClick={() => { pick(''); requestAnimationFrame(() => side.current?.querySelector('button')?.focus({ preventScroll: true })); }}><Arrow />All sites</button><div className="area-head"><h3>{a.name}</h3><p>{a.text}</p><p className="src"><Cite id={a.src} asOf={a.as_of} /></p></div>{areaPlaces(area).map(p => <Place key={p.id} p={p} open={p.id === place} pick={() => pick(area, p.id === place ? '' : p.id)} />)}<p className="note">Satellite photo from {day(a.photo.date)}.</p></div> : <div id="areas">{areas.map(list)}</div>}</div></div></div>
    <div className="tile lanes finds"><div className="lane"><h3>Find a Starship</h3><div className="chips">{tracked.map(v => <button type="button" className="chip" key={v.id} aria-pressed={ship === v.id && placeOf(v)?.id === place} onClick={() => { const p = placeOf(v)!; pick(p.area, p.id, v.id); glide(root.current); }}>{v.id}</button>)}</div></div></div>
    <Foot>Satellite photos: contains modified Copernicus Sentinel data 2026, taken {shortDay(photos[0])} to {shortDay(photos.at(-1)!)}. Building positions are read off the photos, so they are approximate. Vehicles: <Cite id="starshipdesk" asOf={D.starship_fleet.as_of} />. Falcon boosters are not on the map because nobody publishes where each one is. Sites: <Srcs ids={[...areas, ...D.spacex_sites.places, ...D.launch_sites].map((x: Row) => x.src)} />.</Foot></>;
}
export function Sites() {
  const areas = siteAreas(), pads = D.launch_sites as Row[], best = [...pads].sort((a, b) => padCount(b.id) - padCount(a.id))[0], tracked = D.starship_fleet.vehicles.filter(placeOf), planned = areas.find(a => a.status === 'planned');
  return <>
    <PageTop title="SpaceX map" text="Where rockets are built, tested and launched, and where each Starship is now." pic="orbit" lead={tracked.length} label="ships and boosters on the map" button={<Button href="#sites-where">Open the map</Button>} cells={[
      { label: 'Active pads', value: pads.filter(p => p.status === 'active').length }, { label: 'Pads being built', value: pads.filter(p => p.status === 'construction').length },
      { label: 'Busiest pad', value: padCount(best.id) ? best.name : 'None yet', note: `${plural(padCount(best.id), 'launch', 'launches')} in ${thisYear()}`, href: `#sites-${best.id}` }, planned && { label: 'Proposed', value: planned.name.replace('Starbase ', ''), note: planned.where, href: `#sites-${planned.id}` }]} />
    <Section title="Explore the sites" id="where" note="Pick a site to fly in. Pick a building or pad to see what is there."><Explorer /></Section>
    <Section title="By month" id="months"><MonthChart /></Section>
  </>;
}
export function prepSites(arg: string) {
  const p = allPlaces().find(x => x.id === arg), a = siteAreas().find(x => x.id === arg);
  if (p) { ui.set('site', p.area); ui.set('place', p.id); } else if (a) { ui.set('site', a.id); ui.set('place', ''); }
  return p || a || arg === 'where' ? '#where' : arg === 'months' ? '#months' : '';
}
export { nextLaunch, still };
