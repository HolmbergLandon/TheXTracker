// The map of SpaceX sites: it starts as a globe, flies in, and turns to satellite photos up close. Each pad carries a column as tall as its launches this year.
import { D, type Row, still } from '../lib/core';
import { padCount } from './launches';
import { fitPad, makeMap, maplibregl, spot } from '../ui/map';
import { allPlaces, areaPlaces, parkedAt, siteAreas } from './places';
import { KIND } from './spacexmap';

export async function siteMap(el: HTMLElement, pick: (area: string, place?: string) => void) {
  const start: any = [[-124, 24.8], [-78, 48.6]], ms = still ? 0 : 2200, map = await makeMap(el, start, { maxZoom: 15.4, far: !still }); if (!map) return null;
  // Columns of light over the pads.
  const ring = (lon: number, lat: number, m: number) => [...Array(25)].map((_, i) => { const a = i / 24 * Math.PI * 2; return [lon + Math.cos(a) * m / 111320 / Math.cos(lat * Math.PI / 180), lat + Math.sin(a) * m / 110540]; });
  map.addSource('beams', { type: 'geojson', data: { type: 'FeatureCollection', features: D.launch_sites.filter((p: Row) => padCount(p.id)).map((p: Row) => ({ type: 'Feature', properties: { h: 60 + padCount(p.id) * 16 }, geometry: { type: 'Polygon', coordinates: [ring(p.lon, p.lat, 46)] } })) } as any });
  map.addLayer({ id: 'beams', type: 'fill-extrusion', source: 'beams', minzoom: 10, paint: { 'fill-extrusion-color': '#8AA4FF', 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': .62 } });
  // A site's photo is fetched only when the map gets near it.
  const photos = () => { if (map.getZoom() < 7) return; const c = map.getCenter(); siteAreas().forEach(a => {
    if (map.getSource('sat-' + a.id) || Math.abs(c.lng - a.lon) > 1.2 || Math.abs(c.lat - a.lat) > 1.2) return;
    const [w, s, e, n] = a.photo.box; map.addSource('sat-' + a.id, { type: 'image', url: a.photo.file, coordinates: [[w, n], [e, n], [e, s], [w, s]] });
    map.addLayer({ id: 'sat-' + a.id, type: 'raster', source: 'sat-' + a.id, paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 8.4, 0, 9.8, 1], 'raster-fade-duration': 300 } }, 'beams');
  }); };
  const near = () => el.classList.toggle('sat', map.getZoom() > 9.4);
  map.on('move', () => { photos(); near(); });
  siteAreas().forEach(a => {
    const n = areaPlaces(a.id).flatMap(parkedAt).length, kinds = areaPlaces(a.id).map(p => p.kind), launch = kinds.includes('launch');
    const b = spot(map, { name: a.name, label: `${a.name}, ${a.where}. Zoom in`, lon: a.lon, lat: a.lat, size: launch ? 17 : 12, color: launch ? 'blue' : KIND[kinds[0]][0], side: ['bastrop', 'florida', 'mcgregor'].includes(a.id) ? 'left' : 'right', max: 8.6, onclick: () => pick(a.id) });
    if (a.status === 'planned') b.classList.add('ring'); else if (launch) b.classList.add('live'); if (n) b.dataset.n = String(n);
    const vis = () => { b.style.display = map.getZoom() < 8.6 ? '' : 'none'; }; map.on('zoom', vis); vis();
  });
  allPlaces().forEach(p => {
    const v = parkedAt(p), b = spot(map, { name: p.name, small: v.map(x => x.id).join(' '), label: `${p.name}${v.length ? `, ${v.map(x => x.id).join(', ')}` : ''}`, lon: p.lon, lat: p.lat, size: 14, color: KIND[p.kind][0], side: /-1$|lc-39a|mega-bays|gigabay$/.test(p.id) ? 'left' : 'right', nudge: ({ gigabay: 12, 'mega-bays': -8, starfactory: -6 } as any)[p.id] || 0, min: 8.6, onclick: () => pick(p.area, p.id) });
    if (['construction', 'planned'].includes(p.status)) b.classList.add('ring');
    const vis = () => { b.style.display = map.getZoom() < 8.6 ? 'none' : ''; }; map.on('zoom', vis); vis(); b.dataset.at = p.id;
  });
  near(); map.tidy();
  return {
    map,
    fly(area: string, place: string) {
      const p = allPlaces().find(x => x.id === place), a = siteAreas().find(x => x.id === area), small = innerWidth < 760, tilt = still ? 0 : 48;
      el.querySelectorAll<HTMLElement>('[data-at]').forEach(b => b.classList.toggle('on', b.dataset.at === place));
      if (p) map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(a!.zoom, a!.id === 'starbase' ? 14.4 : 13.4), pitch: tilt + 8, bearing: still ? 0 : -18, duration: ms });
      else if (a) { const here = areaPlaces(area); let to: any = { center: [a.lon, a.lat], zoom: a.zoom }; if (here.length > 1) { const b = new maplibregl.LngLatBounds(); here.forEach(x => b.extend([x.lon, x.lat])); const cam = map.cameraForBounds(b, { padding: small ? 48 : { top: 70, bottom: 60, left: 120, right: 130 }, maxZoom: 13.4 })!; to = { center: cam.center, zoom: cam.zoom! - (tilt ? .15 : 0) }; } map.flyTo({ ...to, pitch: tilt, bearing: still ? 0 : -12, duration: ms }); }
      else map.fitBounds(start, { padding: fitPad(), pitch: 0, bearing: 0, duration: ms });
    },
    remove: () => map.remove()
  };
}
