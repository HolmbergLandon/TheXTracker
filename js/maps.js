'use strict';
// Maps run on files in map/ (Natural Earth, public domain), so no outside map service is needed.
let mapLib, baseFiles;
const loadLib = () => mapLib ??= new Promise((ok, no) => { const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'vendor/maplibre-gl.css'; const s = document.createElement('script'); s.src = 'vendor/maplibre-gl.js'; const both = Promise.all([c, s].map(x => new Promise((y, n) => { x.onload = y; x.onerror = n; }))); document.head.append(c, s); both.then(ok, no); });
const loadBase = () => baseFiles ??= Promise.all(['land', 'lakes', 'urban', 'states', 'roads', 'places'].map(f => fetch(`map/${f}.json`).then(r => r.json())));
async function makeMap(el, bounds) {
  await loadLib(); const [land, lakes, urban, states, roads, places] = await loadBase();
  if (!el.isConnected) return null;
  const src = d => ({ type: 'geojson', data: d }), water = '#000';
  const map = new maplibregl.Map({
    container: el, bounds, fitBoundsOptions: { padding: 30 }, minZoom: 2, maxZoom: 13.5, attributionControl: false, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false,
    style: { version: 8, sources: { land: src(land), lakes: src(lakes), urban: src(urban), states: src(states), roads: src(roads) }, layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': water } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': ['match', ['get', 'c'], 'USA', '#151517', '#0d0d0e'] } },
      { id: 'urban', type: 'fill', source: 'urban', paint: { 'fill-color': '#222226', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0, 7, 1] } },
      { id: 'lakes', type: 'fill', source: 'lakes', paint: { 'fill-color': water } },
      { id: 'states', type: 'line', source: 'states', paint: { 'line-color': '#2c2c30', 'line-width': 1 } },
      { id: 'roads', type: 'line', source: 'roads', paint: { 'line-color': ['case', ['==', ['get', 'm'], 1], '#414147', '#2c2c30'], 'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['case', ['==', ['get', 'm'], 1], .4, 0], 9, ['case', ['==', ['get', 'm'], 1], 1.8, .9], 13, 4] } }
    ] }
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'Base map: <a href="https://www.naturalearthdata.com/">Natural Earth</a>' }));
  places.filter(p => p[3] > 90000).forEach(p => { const d = document.createElement('div'); d.className = 'town'; d.textContent = p[0]; new maplibregl.Marker({ element: d }).setLngLat([p[1], p[2]]).addTo(map); });
  const z = () => { el.classList.toggle('zoomed-out', map.getZoom() < 7.6); el.classList.toggle('far', map.getZoom() < 4); }; map.on('zoom', z); z();
  await new Promise(r => map.on('load', r)); map.resize(); map.fitBounds(bounds, { padding: 30, duration: 0 });
  return map;
}
const mapFail = el => e => { console.error(e); el.innerHTML = '<p class="band">The map could not load in this browser. The list has the same figures.</p>'; el.closest('.mapwrap').querySelectorAll('.side button').forEach(b => { b.disabled = true; }); };
// The list works at once. A choice made while the map loads is applied when it is ready.
function listFirst(root, key) {
  const state = { want: null, go: null, press(id) { root.querySelectorAll('.side button').forEach(b => { const on = b.dataset[key] === id; b.setAttribute('aria-pressed', on); if (on) b.parentNode.scrollTop = b.offsetTop - 80; }); } };
  root.querySelectorAll('.side button').forEach(b => { b.onclick = () => { const id = b.dataset[key]; state.press(id); state.go ? state.go(id) : state.want = id; if (innerWidth <= 1000) root.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); }; });
  return state;
}
const span = g => { const b = new maplibregl.LngLatBounds(); (g.type === 'MultiPolygon' ? g.coordinates.flat() : g.coordinates).flat().forEach(c => b.extend(c)); return b; };

// Every outline a city has had, stacked: the oldest on top and darkest, the newest underneath and lightest.
const GROWTH = { gold: ['#6e4a12', '#b98a35', '#f2dba6'], slate: ['#41566f', '#8ea6c4', '#8ea6c4'] };
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const shade = (i, n, set) => { const t = n > 1 ? i / (n - 1) : .7, [a, b, c] = GROWTH[set]; return t < .5 ? mix(a, b, t * 2) : mix(b, c, t * 2 - 1); };
const growthOf = city => D.coverage_history.features.filter(f => f.properties.city === city);
const addedOn = p => `${p.date_kind === 'announced' ? 'Added' : 'First seen'} ${day(p.added)}`;
const miles = n => num(Math.round(n)) + ' sq mi';

async function coverageMap(root) {
  const list = listFirst(root, 'city'), el = root.querySelector('.map'), key = root.querySelector('.growth'), areas = D.robotaxi_coverage.features, start = [[-124, 24.4], [-78.5, 39.6]];
  let step = null, timer, city = '', grow = () => {};
  const watched = D.robotaxi.cities.filter(c => c.status === 'safety-driver').map(c => c.name), hue = c => watched.includes(c) ? 'slate' : 'gold';
  const stop = () => { clearInterval(timer); timer = null; const b = key.querySelector('[data-play]'); if (b) b.textContent = 'Play'; };
  const setStep = i => {
    const g = growthOf(city); step = i; grow(); if (!g.length) return;
    const p = g[i].properties, more = i ? p.area_sq_mi - g[i - 1].properties.area_sq_mi : 0;
    key.querySelector('[data-now]').innerHTML = `<b>${miles(p.area_sq_mi)}</b> ${addedOn(p)}${more > 0 ? `, +${num(Math.round(more))}` : ''}`;
    key.querySelectorAll('[data-i]').forEach((b, n) => { b.setAttribute('aria-pressed', n === i); b.classList.toggle('off', n > i); });
  };
  const play = () => { const n = growthOf(city).length; stop(); if (still) return setStep(n - 1); setStep(0); key.querySelector('[data-play]').textContent = 'Stop'; timer = setInterval(() => { if (!el.isConnected) return clearInterval(timer); if (step < n - 1) setStep(step + 1); if (step === n - 1) stop(); }, 900); };
  const drawKey = () => {
    stop(); const g = growthOf(city), n = g.length;
    if (!city) { key.innerHTML = '<p><b>Darker areas opened first</b></p><div class="ramp" aria-hidden="true"></div><p class="ends"><span>Oldest</span><span>Newest</span></p><button type="button" class="btn" data-austin>Watch Austin grow</button>'; key.querySelector('[data-austin]').onclick = () => { list.go ? list.go('Austin') : list.press(list.want = 'Austin'); setTimeout(() => city === 'Austin' && play(), still ? 0 : 1700); }; return; }
    if (!n) { key.innerHTML = `<p><b>${esc(city)}</b> Announced. No service area yet.</p>`; return; }
    key.innerHTML = `<div class="top"><p><strong>${esc(city)}</strong><span data-now aria-live="polite"></span></p>${n > 1 ? '<button type="button" class="btn" data-play>Play</button>' : ''}</div>${n > 1 ? `<div class="stages" role="group" aria-label="Expansions, oldest first">${g.map((f, i) => `<button type="button" data-i="${i}" style="--c:${shade(i, n, hue(city))}" aria-label="${addedOn(f.properties)}, ${miles(f.properties.area_sq_mi)}"></button>`).join('')}</div><p class="ends"><span>${monthYear(g[0].properties.added)}</span><span>${monthYear(g.at(-1).properties.added)}</span></p>` : ''}`;
    key.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { stop(); setStep(+b.dataset.i); }; }); const pb = key.querySelector('[data-play]'); if (pb) pb.onclick = () => timer ? stop() : play();
    setStep(n - 1);
  };
  drawKey();
  const map = await makeMap(el, start); if (!map) return;
  const stages = D.robotaxi_coverage.features.flatMap(a => { const c = a.properties.city, g = growthOf(c); return g.map((f, i) => ({ type: 'Feature', geometry: f.geometry, properties: { ...f.properties, i, n: g.length, before: i ? g[i - 1].properties.area_sq_mi : 0, color: shade(i, g.length, hue(c)) } })); });
  map.addSource('cov', { type: 'geojson', data: { type: 'FeatureCollection', features: stages } });
  map.addLayer({ id: 'cov', type: 'fill', source: 'cov', layout: { 'fill-sort-key': ['-', ['get', 'i']] }, paint: { 'fill-color': ['get', 'color'], 'fill-opacity': .9, 'fill-antialias': false } }, 'roads');
  map.addLayer({ id: 'seams', type: 'line', source: 'cov', paint: { 'line-color': '#000', 'line-width': 1, 'line-opacity': .45 } });
  map.addLayer({ id: 'glow', type: 'line', source: 'cov', paint: { 'line-color': ['get', 'color'], 'line-width': 10, 'line-blur': 10, 'line-opacity': .4 } });
  map.addLayer({ id: 'covl', type: 'line', source: 'cov', paint: { 'line-color': ['get', 'color'], 'line-width': 1.5 } });
  grow = () => {
    const last = ['==', ['get', 'i'], ['-', ['get', 'n'], 1]], here = ['==', ['get', 'city'], city], upTo = city && step != null;
    const seen = upTo ? ['any', ['!', here], ['<=', ['get', 'i'], step]] : true, edge = upTo ? ['any', ['all', ['!', here], last], ['all', here, ['==', ['get', 'i'], step]]] : last;
    map.setFilter('cov', ['all', seen]); map.setFilter('seams', ['all', seen]); map.setFilter('glow', edge); map.setFilter('covl', edge);
  };
  grow();
  const spots = [];
  const pick = name => {
    city = name; step = null; list.press(city); drawKey(); grow();
    const f = areas.find(a => a.properties.city === city), c = D.robotaxi.cities.find(a => a.name === city);
    if (f) map.fitBounds(span(f.geometry), { padding: { top: 50, left: 40, right: 50, bottom: growthOf(city).length > 1 ? 150 : 90 }, maxZoom: 10.6, duration: still ? 0 : 1600 });
    else if (c?.lat) map.flyTo({ center: [c.lon, c.lat], zoom: 9, duration: still ? 0 : 1600 });
    else map.fitBounds(start, { padding: 30, duration: still ? 0 : 1200 });
  };
  D.robotaxi.cities.filter(c => c.lat).forEach(c => {
    const b = document.createElement('button'), i = document.createElement('i'); b.className = 'spot'; b.type = 'button';
    const on = c.status !== 'announced', s = on ? 11 : 8; i.style.width = i.style.height = s + 'px'; b.style.setProperty('--c', on ? (c.status === 'safety-driver' ? '#8ea6c4' : '#e3bd72') : '#8d8d94'); const t = document.createElement('span'); t.textContent = c.name; if (c.name === 'Austin') t.style.transform = 'translateY(-7px)'; b.append(i, t); b.onclick = () => pick(c.name);
    const west = ['Fort Worth', 'San Antonio', 'Tampa'].includes(c.name); if (west) b.style.flexDirection = 'row-reverse';
    spots.push(b); new maplibregl.Marker({ element: b, anchor: west ? 'right' : 'left', offset: [west ? s / 2 : -s / 2, 0] }).setLngLat([c.lon, c.lat]).addTo(map);
  });
  const vis = () => spots.forEach(s => { s.style.display = map.getZoom() < 7.6 ? '' : 'none'; }); map.on('zoom', vis); vis();
  const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'lite', maxWidth: '260px' });
  const tell = e => { const p = e.features[0].properties, box = document.createElement('div'), b = document.createElement('b'); b.textContent = addedOn(p); box.append(b, document.createElement('br'), p.before ? `${p.city} grew from ${num(Math.round(p.before))} to ${miles(p.area_sq_mi)}` : `${p.city}’s first area, ${miles(p.area_sq_mi)}`); pop.setLngLat(e.lngLat).setDOMContent(box).addTo(map); map.getCanvas().style.cursor = 'pointer'; };
  map.on('mousemove', 'cov', tell); map.on('click', 'cov', tell); map.on('mouseleave', 'cov', () => { pop.remove(); map.getCanvas().style.cursor = ''; });
  map.on('click', e => { if (!map.queryRenderedFeatures(e.point, { layers: ['cov'] }).length) pop.remove(); });
  list.go = pick; if (list.want != null) pick(list.want);
}
async function sitesMap(root) {
  const list = listFirst(root, 'id'), start = [[-124.5, 24.5], [-77, 38.5]], map = await makeMap(root.querySelector('.map'), start); if (!map) return;
  const max = Math.max(1, ...D.launch_sites.map(s => padCount(s.id))), col = { active: '#e3bd72', idle: '#8d8d94', construction: '#8ea6c4' }, marks = [];
  const pick = id => {
    const s = D.launch_sites.find(x => x.id === id); list.press(id);
    s ? map.flyTo({ center: [s.lon, s.lat], zoom: 10.4, duration: still ? 0 : 1800 }) : map.fitBounds(start, { padding: 30, duration: still ? 0 : 1200 });
  };
  D.launch_sites.forEach(s => {
    const b = document.createElement('button'), i = document.createElement('i'), t = document.createElement('span'); b.className = 'spot'; b.type = 'button'; b.style.setProperty('--c', col[s.status]);
    i.style.width = i.style.height = 10 + 24 * Math.sqrt(padCount(s.id) / max) + 'px'; t.textContent = s.name; b.append(i, t); b.dataset.tip = `${s.name}, ${s.site}\n${padCount(s.id)} launches in ${thisYear()}`; b.onclick = () => pick(s.id);
    marks.push([t, padCount(s.id) ? null : b]); new maplibregl.Marker({ element: b, anchor: 'left', offset: [-(5 + 12 * Math.sqrt(padCount(s.id) / max)), 0] }).setLngLat([s.lon, s.lat]).addTo(map);
  });
  // Zoomed out, pads at one site overlap, so one label stands for each place.
  const names = [['Vandenberg', -120.6, 34.6], ['Starbase', -97.157, 25.996], ['Cape Canaveral', -80.58, 28.57]].map(([n, x, y]) => { const e = document.createElement('div'); e.className = 'spot'; e.style.pointerEvents = 'none'; e.textContent = n; new maplibregl.Marker({ element: e, anchor: 'bottom', offset: [0, -26] }).setLngLat([x, y]).addTo(map); return e; });
  const vis = () => { const far = map.getZoom() < 8.5; marks.forEach(([t, unused]) => { t.style.display = far ? 'none' : ''; if (unused) unused.hidden = far; }); names.forEach(e => { e.style.display = far ? '' : 'none'; }); }; map.on('zoom', vis); vis();
  list.go = pick; if (list.want != null) pick(list.want);
}
