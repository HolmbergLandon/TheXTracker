// The robotaxi map itself: every outline a city has had, stacked like terraces. The oldest is darkest and tallest.
import { D, STATUS, type Row, num, still } from '../lib/core';
import { css } from '../lib/store';
import { fitPad, makeMap, maplibregl, span, spot } from '../ui/map';
import { addedOn, growthOf, shade, sqmi, watched } from './areas';

const US: any = [[-124.5, 24.6], [-78.5, 41]];
export type Shown = { city: string; step: number | null; seen: string[] | null; playing: boolean };

export async function coverageMap(el: HTMLElement, pick: (c: string) => void) {
  const map = await makeMap(el, US); if (!map) return null;
  const areas = D.robotaxi_coverage.features as Row[]; let state: Shown = { city: '', step: null, seen: null, playing: false }, rising = 0, id = 0;
  const stages = (): any => { let n = 0; return { type: 'FeatureCollection', features: areas.flatMap(a => { const c = a.properties.city, g = growthOf(c), tall = Math.sqrt(a.properties.area_sq_mi * 2.59e6) * (g.length > 1 ? .2 : .08); return g.map((f, i) => ({ type: 'Feature', id: ++n, geometry: f.geometry, properties: { ...f.properties, i, n: g.length, before: i ? g[i - 1].properties.area_sq_mi : 0, color: shade(i, g.length, watched(c)), h: tall * (g.length - i) / g.length } })); }) }; };
  let data = stages(); map.addSource('cov', { type: 'geojson', data });
  map.addLayer({ id: 'cov', type: 'fill', source: 'cov', layout: { 'fill-sort-key': ['-', ['get', 'i']] }, paint: { 'fill-color': ['get', 'color'], 'fill-opacity': .88, 'fill-antialias': false } }, 'roads');
  map.addLayer({ id: 'seams', type: 'line', source: 'cov', paint: { 'line-color': css('--tile'), 'line-width': 1, 'line-opacity': .7 } });
  map.addLayer({ id: 'edge', type: 'line', source: 'cov', paint: { 'line-color': css('--ink'), 'line-width': 1.25 } });
  map.addLayer({ id: 'land3d', type: 'fill-extrusion', source: 'cov', minzoom: 7, paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['*', ['get', 'h'], ['coalesce', ['feature-state', 'k'], 1]], 'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0, 8, .92], 'fill-extrusion-vertical-gradient': true } });
  map.setLight({ anchor: 'map', position: [1.4, 205, 40], intensity: .38, color: '#ffffff' });
  // On the tour a city shows up once it has had its turn.
  const grow = () => {
    const { city, step, seen: tour } = state, last: any = ['==', ['get', 'i'], ['-', ['get', 'n'], 1]], here: any = ['==', ['get', 'city'], city], upTo = city && step != null, others: any = tour ? ['in', ['get', 'city'], ['literal', tour]] : ['!', here];
    const seen: any = upTo ? ['any', others, ['all', here, ['<=', ['get', 'i'], step]]] : true, edge: any = upTo ? ['any', ['all', others, last], ['all', here, ['==', ['get', 'i'], step]]] : last;
    for (const l of ['cov', 'seams', 'land3d']) map.setFilter(l, ['all', seen]); map.setFilter('edge', edge);
  };
  // A new outline rises out of the ground, a little past its height and back.
  const rise = () => {
    cancelAnimationFrame(rising); const f = data.features.find((x: Row) => x.properties.city === state.city && x.properties.i === state.step); if (!f || still) return;
    if (id && id !== f.id) map.setFeatureState({ source: 'cov', id }, { k: 1 }); id = f.id; const t0 = performance.now();
    const go = (n: number) => { if (!el.isConnected) return; const t = Math.min(1, Math.max(0, (n - t0) / 650)), k = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; map.setFeatureState({ source: 'cov', id }, { k: t < 1 ? k : 1 }); if (t < 1) rising = requestAnimationFrame(go); }; go(t0);
  };
  const look = (ms: number, tour = false) => {
    const { city } = state; el.querySelectorAll<HTMLElement>('.town').forEach(t => { t.style.opacity = t.textContent === city ? '0' : ''; });
    const f = areas.find(a => a.properties.city === city), c = D.robotaxi.cities.find((a: Row) => a.name === city), turn = still ? 0 : -24 + (city.length * 13) % 48;
    if (f) { const cam = map.cameraForBounds(span(f.geometry), { padding: innerWidth < 760 ? 30 : 46, maxZoom: 10.4 })!; map.flyTo({ center: cam.center, zoom: cam.zoom! - .1, pitch: 54, bearing: turn, duration: ms, curve: 1.5, essential: true }); if (tour && !still) map.once('moveend', () => { if (state.city === city && state.playing) map.easeTo({ bearing: turn + 26, duration: 9000, easing: t => t }); }); }
    else if (c?.lat) map.flyTo({ center: [c.lon, c.lat], zoom: 8.5, pitch: 0, bearing: 0, duration: ms });
    else map.fitBounds(US, { padding: fitPad(), pitch: 0, bearing: 0, duration: ms });
  };
  [...D.robotaxi.cities].sort((a: Row, b: Row) => (a.status === 'announced' ? 1 : 0) - (b.status === 'announced' ? 1 : 0)).filter((c: Row) => c.lat).forEach((c: Row) => {
    const small = el.clientWidth < 500, side = small && ['San Francisco Bay Area', 'Phoenix', 'Houston'].includes(c.name) ? 'below' : ['Fort Worth', 'Austin', 'San Antonio', 'Tampa', 'Jacksonville', ...(small ? ['Miami'] : [])].includes(c.name) ? 'left' : 'right';
    const b = spot(map, { name: small ? c.name.replace('San Francisco ', '') : c.name, label: `${c.name}, ${STATUS[c.status][1].toLowerCase()}`, lon: c.lon, lat: c.lat, size: c.status === 'announced' ? 9 : 13, color: c.status === 'announced' ? 'soft' : c.status === 'safety-driver' ? 'mute' : 'blue', side, nudge: ({ ...(small ? { Jacksonville: -10, Tampa: 2 } : { Houston: 7 }), Dallas: -7, 'Fort Worth': -7, Austin: small ? -10 : -6, 'San Antonio': 10, Orlando: -3, Miami: 4 } as any)[c.name] || 0, max: 7.4, onclick: () => pick(c.name) });
    if (c.status === 'driverless') b.classList.add('live');
    const vis = () => { b.style.display = map.getZoom() < 7.4 ? '' : 'none'; }; map.on('zoom', vis); vis();
  });
  map.tidy();
  const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'lite', maxWidth: '260px' });
  const tell = (e: any) => { const p = e.features[0].properties, box = document.createElement('div'), b = document.createElement('b'); b.textContent = addedOn(p); box.append(b, document.createElement('br'), p.before ? `${p.city} grew from ${num(Math.round(p.before))} to ${sqmi(p.area_sq_mi)}` : `${p.city}’s first area, ${sqmi(p.area_sq_mi)}`); pop.setLngLat(e.lngLat).setDOMContent(box).addTo(map); map.getCanvas().style.cursor = 'pointer'; };
  for (const l of ['cov', 'land3d']) { map.on('mousemove', l, tell); map.on('click', l, tell); map.on('mouseleave', l, () => { pop.remove(); map.getCanvas().style.cursor = ''; }); }
  map.on('click', e => { if (!map.queryRenderedFeatures(e.point, { layers: ['cov'] }).length) pop.remove(); });
  return {
    map,
    show(next: Shown, tour: boolean) { const moved = next.city !== state.city, stepped = next.step !== state.step || moved; state = next; grow(); if (moved) look(still ? 0 : tour ? 2000 : 1400, tour); if (stepped && next.playing && next.step! >= 0) rise(); },
    // Several matches: the map shows them all and nothing is picked.
    fit(names: string[]) { const b = new maplibregl.LngLatBounds(); D.robotaxi.cities.filter((c: Row) => names.includes(c.name) && c.lat).forEach((c: Row) => b.extend([c.lon, c.lat])); map.fitBounds(b, { padding: 70, maxZoom: 7, pitch: 0, bearing: 0, duration: still ? 0 : 1100 }); },
    repaint() { map.recolor(); data = stages(); (map.getSource('cov') as any).setData(data); map.setPaintProperty('seams', 'line-color', css('--tile')); map.setPaintProperty('edge', 'line-color', css('--ink')); },
    remove() { cancelAnimationFrame(rising); map.remove(); }
  };
}
