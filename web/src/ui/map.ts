// Maps run on files in map/ (Natural Earth, public domain), so no outside map service is needed. Loaded only by the pages that show a map.
import maplibregl, { type Map as GL } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { css } from '../lib/store';
import { mix } from '../features/areas';
import { loadBase } from './base';

export { maplibregl };
export type Label = { el: HTMLElement; text: HTMLElement; near?: boolean; min?: number; max?: number };
export type SiteMap = GL & { labels: Label[]; tidy: () => void; recolor: () => void };
const basePaint = (el: Element): Record<string, any> => { const c = (n: string) => css(n, el), sea = c('--ground'), land = c('--tile'), line = c('--line'); return { bg: { 'background-color': sea }, world: { 'fill-color': mix(land, sea, .55) }, land: { 'fill-color': ['match', ['get', 'c'], 'USA', land, mix(land, sea, .55)] }, urban: { 'fill-color': c('--well') }, lakes: { 'fill-color': sea }, states: { 'line-color': mix(line, c('--mute'), .35) }, roads: { 'line-color': ['case', ['==', ['get', 'm'], 1], mix(line, c('--mute'), .5), line] } }; };
const roadWidth: any = ['interpolate', ['linear'], ['zoom'], 5, ['case', ['==', ['get', 'm'], 1], .4, 0], 9, ['case', ['==', ['get', 'm'], 1], 1.8, .9], 13, 4];
export const fitPad = () => innerWidth < 760 ? { top: 16, bottom: 20, left: 18, right: 62 } : { top: 24, bottom: 24, left: 24, right: 48 };

// far: start on the whole globe, so the page can fly in from space.
export async function makeMap(el: HTMLElement, bounds: any, { maxZoom = 13.5, far = false } = {}): Promise<SiteMap | null> {
  const [land, lakes, urban, states, roads, places, world] = await loadBase(); if (!el.isConnected) return null;
  const src = (d: any): any => ({ type: 'geojson', data: d }), p = basePaint(el);
  const map = new maplibregl.Map({
    container: el, ...(far ? { center: [-60, 12] as any, zoom: 1.4 } : { bounds, fitBoundsOptions: { padding: 24 } }), minZoom: 1.2, maxZoom, maxPitch: 68, attributionControl: false, cooperativeGestures: true,
    style: { version: 8, projection: { type: 'globe' }, sources: { world: src(world), land: src(land), lakes: src(lakes), urban: src(urban), states: src(states), roads: src(roads) }, layers: [
      { id: 'bg', type: 'background', paint: p.bg },
      { id: 'world', type: 'fill', source: 'world', paint: p.world },
      { id: 'land', type: 'fill', source: 'land', paint: p.land },
      { id: 'urban', type: 'fill', source: 'urban', paint: { ...p.urban, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0, 7, 1] } },
      { id: 'lakes', type: 'fill', source: 'lakes', paint: p.lakes },
      { id: 'states', type: 'line', source: 'states', paint: { ...p.states, 'line-width': 1 } },
      { id: 'roads', type: 'line', source: 'roads', paint: { ...p.roads, 'line-width': roadWidth } }
    ] } as any
  }) as unknown as SiteMap;
  map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'top-right');
  map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: 'Base map: <a href="https://www.naturalearthdata.com/">Natural Earth</a>' }));
  map.labels = [];
  places.filter((q: any) => q[3] > 90000).forEach((q: any) => { const d = document.createElement('div'); d.className = 'town'; d.textContent = q[0].replace('Ft.  ', 'Fort '); d.setAttribute('role', 'presentation'); new maplibregl.Marker({ element: d, opacityWhenCovered: '0' }).setLngLat([q[1], q[2]]).addTo(map); d.removeAttribute('aria-label'); d.setAttribute('aria-hidden', 'true'); map.labels.push({ el: d, text: d, near: true }); });
  // Labels never overlap: the first ones added after the towns win, and a label with no room is hidden until you zoom in.
  let queued = false;
  map.tidy = () => { if (queued) return; queued = true; requestAnimationFrame(() => {
    queued = false; if (!el.isConnected) return; const taken: DOMRect[] = [], z = map.getZoom();
    [...map.labels].sort((a, b) => (a.near ? 1 : 0) - (b.near ? 1 : 0)).forEach(l => {
      const off = l.near ? z < 7.4 : l.max && z >= l.max || l.min && z < l.min; if (off || z < 2.6) { l.text.style.visibility = 'hidden'; return; }
      const r = l.text.getBoundingClientRect(), dots = map.labels.filter(x => x !== l && x.el.className.startsWith('spot') && x.el.style.display !== 'none').map(x => x.el.firstElementChild!.getBoundingClientRect()), hit = taken.concat(dots).some(t => r.left < t.right + 4 && r.right > t.left - 4 && r.top < t.bottom && r.bottom > t.top); l.text.style.visibility = hit ? 'hidden' : 'visible'; if (!hit) taken.push(r);
    });
  }); };
  map.on('move', map.tidy);
  map.recolor = () => { const q = basePaint(el); for (const [layer, paint] of Object.entries(q)) for (const [k, v] of Object.entries(paint as any)) map.setPaintProperty(layer, k as any, v as any); };
  await new Promise(r => map.on('load', r)); if (!el.isConnected) { map.remove(); return null; }
  map.resize(); if (!far) map.fitBounds(bounds, { padding: fitPad(), duration: 0 });
  return map;
}
// A marker is a 44px button with a dot in it and its name beside or below the dot.
export function spot(map: SiteMap, { name, label, lon, lat, size, color, side = 'right', nudge = 0, onclick, small, ...rules }: any): HTMLButtonElement {
  const b = document.createElement('button'), i = document.createElement('i'), t = document.createElement('span');
  b.type = 'button'; b.className = 'spot ' + side; b.style.setProperty('--c', `var(--${color})`); i.style.width = i.style.height = size + 'px'; t.textContent = name; t.style.setProperty('--gap', `${size / 2 + 6}px`); t.style.setProperty('--nudge', nudge + 'px'); if (small) { const s = document.createElement('small'); s.textContent = small; t.append(s); } b.append(i, t); b.onclick = onclick;
  new maplibregl.Marker({ element: b, opacityWhenCovered: '0' }).setLngLat([lon, lat]).addTo(map); b.setAttribute('aria-label', label || name);
  map.labels.push({ el: b, text: t, ...rules }); return b;
}
export const span = (g: any) => { const b = new maplibregl.LngLatBounds(); (g.type === 'MultiPolygon' ? g.coordinates.flat() : g.coordinates).flat().forEach((c: any) => b.extend(c)); return b; };
