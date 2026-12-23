'use strict';
// Maps run on files in map/ (Natural Earth, public domain), so no outside map service is needed.
let mapLib, baseFiles;
const loadLib = () => mapLib ??= new Promise((ok, no) => { const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'vendor/maplibre-gl.css'; const s = document.createElement('script'); s.src = 'vendor/maplibre-gl.js'; s.onload = ok; s.onerror = no; document.head.append(c, s); });
const loadBase = () => baseFiles ??= Promise.all(['land', 'lakes', 'urban', 'states', 'roads', 'places'].map(f => fetch(`map/${f}.json`).then(r => r.json())));
// A circle with a given area in square miles, as a polygon.
function circle([lon, lat], sqmi) {
  const r = Math.sqrt(sqmi / Math.PI) / 69.05, k = Math.cos(lat * Math.PI / 180), p = [];
  for (let i = 0; i <= 72; i++) { const a = i / 72 * 2 * Math.PI; p.push([lon + r * Math.cos(a) / k, lat + r * Math.sin(a)]); }
  return { type: 'Polygon', coordinates: [p] };
}
async function makeMap(el, bounds) {
  await loadLib(); const [land, lakes, urban, states, roads, places] = await loadBase();
  if (!el.isConnected) return null;
  const src = d => ({ type: 'geojson', data: d }), water = '#0a0b0d';
  const map = new maplibregl.Map({
    container: el, bounds, fitBoundsOptions: { padding: 30 }, minZoom: 2, maxZoom: 13.5, attributionControl: false, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false,
    style: { version: 8, sources: { land: src(land), lakes: src(lakes), urban: src(urban), states: src(states), roads: src(roads) }, layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': water } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': ['match', ['get', 'c'], 'USA', '#19191c', '#121214'] } },
      { id: 'urban', type: 'fill', source: 'urban', paint: { 'fill-color': '#26262a', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0, 7, 1] } },
      { id: 'lakes', type: 'fill', source: 'lakes', paint: { 'fill-color': water } },
      { id: 'states', type: 'line', source: 'states', paint: { 'line-color': '#35353a', 'line-width': 1 } },
      { id: 'roads', type: 'line', source: 'roads', paint: { 'line-color': ['case', ['==', ['get', 'm'], 1], '#4c4c53', '#37373c'], 'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['case', ['==', ['get', 'm'], 1], .4, 0], 9, ['case', ['==', ['get', 'm'], 1], 1.8, .9], 13, 4] } }
    ] }
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'Base map: <a href="https://www.naturalearthdata.com/">Natural Earth</a>' }));
  places.filter(p => p[3] > 90000).forEach(p => { const d = document.createElement('div'); d.className = 'town'; d.textContent = p[0]; new maplibregl.Marker({ element: d }).setLngLat([p[1], p[2]]).addTo(map); });
  const z = () => el.classList.toggle('zoomed-out', map.getZoom() < 7.6); map.on('zoom', z); z();
  await new Promise(r => map.on('load', r));
  return map;
}
const mapFail = el => e => { console.error(e); el.innerHTML = '<p class="band">The map could not load in this browser. The list has the same figures.</p>'; };
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const span = g => { const b = new maplibregl.LngLatBounds(); (g.type === 'MultiPolygon' ? g.coordinates.flat() : g.coordinates).flat().forEach(c => b.extend(c)); return b; };

const US = [[-125, 24.2], [-66.5, 49.8]];
async function coverageMap(root) {
  const el = root.querySelector('.map'), all = D.robotaxi_coverage.features, now = all.filter(f => f.properties.shape !== 'earlier');
  const fc = a => ({ type: 'FeatureCollection', features: a });
  const areas = now.map(f => f.geometry.type === 'Point' ? { ...f, geometry: circle(f.geometry.coordinates, f.properties.area_sq_mi) } : f);
  const start = [[-124, 24.4], [-78.5, 39.6]], map = await makeMap(el, start); if (!map) return;
  map.addSource('cov', { type: 'geojson', data: fc(areas) }); map.addSource('old', { type: 'geojson', data: fc(all.filter(f => f.properties.shape === 'earlier')) });
  map.addLayer({ id: 'cov', type: 'fill', source: 'cov', paint: { 'fill-color': '#e3bd72', 'fill-opacity': ['match', ['get', 'shape'], 'outline', .32, .14] } }, 'roads');
  map.addLayer({ id: 'old', type: 'fill', source: 'old', paint: { 'fill-color': '#fff', 'fill-opacity': .1 } });
  map.addLayer({ id: 'oldl', type: 'line', source: 'old', paint: { 'line-color': '#fff', 'line-width': 1.5 } });
  map.addLayer({ id: 'covl', type: 'line', source: 'cov', filter: ['==', ['get', 'shape'], 'outline'], paint: { 'line-color': '#e3bd72', 'line-width': 2 } });
  map.addLayer({ id: 'covd', type: 'line', source: 'cov', filter: ['==', ['get', 'shape'], 'circle'], paint: { 'line-color': '#e3bd72', 'line-width': 2, 'line-dasharray': [3, 2] } });
  const spots = [];
  const pick = city => {
    root.querySelectorAll('.side button').forEach(b => { const on = b.dataset.city === city; b.setAttribute('aria-pressed', on); if (on) b.parentNode.scrollTop = b.offsetTop - 80; });
    const f = areas.find(a => a.properties.city === city), c = D.robotaxi.cities.find(a => a.name === city);
    if (f) map.fitBounds(span(f.geometry), { padding: 60, maxZoom: 10.6, duration: still ? 0 : 1600 });
    else if (c?.lat) map.flyTo({ center: [c.lon, c.lat], zoom: 9, duration: still ? 0 : 1600 });
    else map.fitBounds(start, { padding: 30, duration: still ? 0 : 1200 });
  };
  D.robotaxi.cities.filter(c => c.lat).forEach(c => {
    const b = document.createElement('button'), i = document.createElement('i'); b.className = 'spot'; b.type = 'button';
    const on = c.status !== 'announced', s = on ? 11 : 8; i.style.width = i.style.height = s + 'px'; b.style.setProperty('--c', on ? '#e3bd72' : '#8d8d94'); b.append(i, c.name); b.onclick = () => pick(c.name);
    const west = ['Fort Worth', 'San Antonio', 'Tampa'].includes(c.name); if (west) b.style.flexDirection = 'row-reverse';
    spots.push(b); new maplibregl.Marker({ element: b, anchor: west ? 'right' : 'left', offset: [west ? s / 2 : -s / 2, 0] }).setLngLat([c.lon, c.lat]).addTo(map);
  });
  const vis = () => spots.forEach(s => { s.style.display = map.getZoom() < 7.6 ? '' : 'none'; }); map.on('zoom', vis); vis();
  const pop = new maplibregl.Popup({ closeButton: false });
  map.on('click', 'cov', e => { const p = e.features[0].properties; pop.setLngLat(e.lngLat).setText(`${p.city}: ${num(p.area_sq_mi)} square miles, as of ${day(p.as_of)}`).addTo(map); });
  map.on('mousemove', 'cov', () => { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', 'cov', () => { map.getCanvas().style.cursor = ''; });
  root.querySelectorAll('.side button').forEach(b => { b.onclick = () => pick(b.dataset.city); });
}
async function sitesMap(root) {
  const start = [[-124.5, 24.5], [-77, 38.5]], map = await makeMap(root.querySelector('.map'), start); if (!map) return;
  const max = Math.max(...D.launch_sites.map(s => padCount(s.id))), col = { active: '#e3bd72', idle: '#8d8d94', construction: '#4c8dff' }, marks = [];
  const pick = id => {
    const s = D.launch_sites.find(x => x.id === id); root.querySelectorAll('.side button').forEach(b => { const on = b.dataset.id === id; b.setAttribute('aria-pressed', on); if (on) b.parentNode.scrollTop = b.offsetTop - 80; });
    s ? map.flyTo({ center: [s.lon, s.lat], zoom: 10.4, duration: still ? 0 : 1800 }) : map.fitBounds(start, { padding: 30, duration: still ? 0 : 1200 });
  };
  D.launch_sites.forEach(s => {
    const b = document.createElement('button'), i = document.createElement('i'), t = document.createElement('span'); b.className = 'spot'; b.type = 'button'; b.style.setProperty('--c', col[s.status]);
    i.style.width = i.style.height = 10 + 24 * Math.sqrt(padCount(s.id) / max) + 'px'; t.textContent = s.name; b.append(i, t); b.dataset.tip = `${s.name}, ${s.site}\n${padCount(s.id)} launches in ${thisYear()}`; b.onclick = () => pick(s.id);
    marks.push(t); new maplibregl.Marker({ element: b, anchor: 'left', offset: [-(5 + 12 * Math.sqrt(padCount(s.id) / max)), 0] }).setLngLat([s.lon, s.lat]).addTo(map);
  });
  // Zoomed out, pads at one site overlap, so one label stands for each place.
  const names = [['Vandenberg', -120.6, 34.6], ['Starbase', -97.157, 25.996], ['Cape Canaveral', -80.58, 28.57]].map(([n, x, y]) => { const e = document.createElement('div'); e.className = 'spot'; e.style.pointerEvents = 'none'; e.textContent = n; new maplibregl.Marker({ element: e, anchor: 'bottom', offset: [0, -26] }).setLngLat([x, y]).addTo(map); return e; });
  const vis = () => { const far = map.getZoom() < 8.5; marks.forEach(t => { t.style.display = far ? 'none' : ''; }); names.forEach(e => { e.style.display = far ? '' : 'none'; }); }; map.on('zoom', vis); vis();
  root.querySelectorAll('.side button').forEach(b => { b.onclick = () => pick(b.dataset.id); });
}
