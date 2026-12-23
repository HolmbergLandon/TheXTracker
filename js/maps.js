'use strict';
// Maps run on files in map/ (Natural Earth, public domain), so no outside map service is needed.
let mapLib, baseFiles;
const loadLib = () => mapLib ??= new Promise((ok, no) => { const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'vendor/maplibre-gl.css'; const s = document.createElement('script'); s.src = 'vendor/maplibre-gl.js'; const both = Promise.all([c, s].map(x => new Promise((y, n) => { x.onload = y; x.onerror = n; }))); document.head.prepend(c); document.head.append(s); both.then(ok, no); });
const loadBase = () => baseFiles ??= Promise.all(['land', 'lakes', 'urban', 'states', 'roads', 'places'].map(f => fetch(`map/${f}.json`).then(r => r.json())));
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const basePaint = () => { const sea = css('--ground'), land = css('--tile'), line = css('--line'); return { bg: { 'background-color': sea }, land: { 'fill-color': ['match', ['get', 'c'], 'USA', land, mix(land, sea, .55)] }, urban: { 'fill-color': css('--well') }, lakes: { 'fill-color': sea }, states: { 'line-color': mix(line, css('--mute'), .35) }, roads: { 'line-color': ['case', ['==', ['get', 'm'], 1], mix(line, css('--mute'), .5), line] } }; };
const roadWidth = ['interpolate', ['linear'], ['zoom'], 5, ['case', ['==', ['get', 'm'], 1], .4, 0], 9, ['case', ['==', ['get', 'm'], 1], 1.8, .9], 13, 4];

async function makeMap(el, bounds) {
  await loadLib(); const [land, lakes, urban, states, roads, places] = await loadBase();
  if (!el.isConnected) return null;
  const src = d => ({ type: 'geojson', data: d }), p = basePaint();
  const map = new maplibregl.Map({
    container: el, bounds, fitBoundsOptions: { padding: 24 }, minZoom: 1.5, maxZoom: 13.5, attributionControl: false, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false,
    style: { version: 8, sources: { land: src(land), lakes: src(lakes), urban: src(urban), states: src(states), roads: src(roads) }, layers: [
      { id: 'bg', type: 'background', paint: p.bg },
      { id: 'land', type: 'fill', source: 'land', paint: p.land },
      { id: 'urban', type: 'fill', source: 'urban', paint: { ...p.urban, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0, 7, 1] } },
      { id: 'lakes', type: 'fill', source: 'lakes', paint: p.lakes },
      { id: 'states', type: 'line', source: 'states', paint: { ...p.states, 'line-width': 1 } },
      { id: 'roads', type: 'line', source: 'roads', paint: { ...p.roads, 'line-width': roadWidth } }
    ] }
  });
  leaving.push(() => map.remove());
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: 'Base map: <a href="https://www.naturalearthdata.com/">Natural Earth</a>' }));
  map.labels = [];
  places.filter(q => q[3] > 90000).forEach(q => { const d = document.createElement('div'); d.className = 'town'; d.textContent = q[0].replace('Ft.  ', 'Fort '); d.setAttribute('role', 'presentation'); new maplibregl.Marker({ element: d }).setLngLat([q[1], q[2]]).addTo(map); d.removeAttribute('aria-label'); d.setAttribute('aria-hidden', 'true'); map.labels.push({ el: d, text: d, near: true }); });
  // Labels never overlap: the first ones added after the towns win, and a label with no room is hidden until you zoom in.
  let queued = false;
  map.tidy = () => { if (queued) return; queued = true; requestAnimationFrame(() => {
    queued = false; if (!el.isConnected) return; const taken = [], z = map.getZoom();
    [...map.labels].sort((a, b) => (a.near ? 1 : 0) - (b.near ? 1 : 0)).forEach(l => {
      const off = l.near ? z < 7.4 : l.max && z >= l.max || l.min && z < l.min; if (off) { l.text.style.visibility = 'hidden'; return; }
      const r = l.text.getBoundingClientRect(), dots = map.labels.filter(x => x !== l && x.el.className.startsWith('spot') && x.el.style.display !== 'none').map(x => x.el.firstChild.getBoundingClientRect()), hit = taken.concat(dots).some(t => r.left < t.right + 4 && r.right > t.left - 4 && r.top < t.bottom && r.bottom > t.top); l.text.style.visibility = hit ? 'hidden' : 'visible'; if (!hit) taken.push(r);
    });
  }); };
  map.on('move', map.tidy);
  onTheme.push(() => { const q = basePaint(); for (const [layer, paint] of Object.entries(q)) for (const [k, v] of Object.entries(paint)) map.setPaintProperty(layer, k, v); });
  await new Promise(r => map.on('load', r)); map.resize(); map.fitBounds(bounds, { padding: fitPad(), duration: 0 });
  return map;
}
// A marker is a 44px button with a dot in it and its name beside or below the dot.
function spot(map, { name, label, lon, lat, size, color, side = 'right', nudge = 0, onclick, ...rules }) {
  const b = document.createElement('button'), i = document.createElement('i'), t = document.createElement('span');
  b.type = 'button'; b.className = 'spot ' + side; b.style.setProperty('--c', `var(--${color})`); i.style.width = i.style.height = size + 'px'; t.textContent = name; t.style.setProperty('--gap', `${size / 2 + 6}px`); t.style.setProperty('--nudge', nudge + 'px'); b.append(i, t); b.onclick = onclick;
  new maplibregl.Marker({ element: b }).setLngLat([lon, lat]).addTo(map); b.setAttribute('aria-label', label || name);
  map.labels.push({ el: b, text: t, ...rules }); return b;
}
const mapFail = root => e => { console.error(e); const el = root.querySelector('.map'); if (!el) return; el.innerHTML = '<p class="empty">The map could not load in this browser. The list has the same figures.</p>'; };
// The list works at once and holds each place's full details, open under the one picked. A choice made while the map loads is applied when it is ready.
// `key` keeps the choice for this visit, so Back and reload bring it back.
function listFirst(root, key) {
  const list = root.querySelector('.choices'), state = {
    want: null, go: null, fit: () => {},
    press(id) { list.querySelectorAll('button').forEach(b => { const on = b.dataset.pick === id; b.setAttribute('aria-pressed', on); if (on) list.scrollTop = b.offsetTop - list.offsetTop - 80; }); },
    pick(id) { UI[key] = id; state.press(id); state.go ? state.go(id) : state.want = id; }
  };
  list.querySelectorAll('button').forEach(b => { b.onclick = () => { state.pick(b.dataset.pick); if (innerWidth < 900) root.querySelector('.map').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); }; });
  return state;
}
const choice = (id, name, n, sub, on = false, details = []) => `<button type="button" data-pick="${esc(id)}" aria-pressed="${on}"><b>${name}</b><b class="n">${n}</b>${sub}</button>${details.length ? `<dl class="facts">${details.filter(d => d[1]).map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>` : ''}`;
const span = g => { const b = new maplibregl.LngLatBounds(); (g.type === 'MultiPolygon' ? g.coordinates.flat() : g.coordinates).flat().forEach(c => b.extend(c)); return b; };

/* Coverage: every outline a city has had, stacked. The oldest is darkest and on top. */
const shade = (i, n, watched) => { const [a, b] = watched ? [css('--mute'), css('--mute')] : [css('--age-old'), css('--age-new')]; return mix(a, b, n > 1 ? i / (n - 1) : .55); };
const growthOf = city => D.coverage_history.features.filter(f => f.properties.city === city);
const addedOn = p => `${p.date_kind === 'announced' ? 'Added' : 'First seen'} ${day(p.added)}`;
const sqmi = n => num(Math.round(n)) + '\u00a0sq\u00a0mi';
const US = [[-124.5, 24.6], [-78.5, 41]], fitPad = () => innerWidth < 760 ? { top: 16, bottom: 20, left: 18, right: 62 } : { top: 24, bottom: 24, left: 24, right: 48 };

function coverageMap(root) {
  const list = listFirst(root, 'city'), el = root.querySelector('.map'), key = root.querySelector('.growth'), areas = D.robotaxi_coverage.features;
  let step = null, timer, city = '', grow = () => {}, size = () => {};
  const watched = c => D.robotaxi.cities.find(x => x.name === c)?.status === 'safety-driver';
  const label = on => { document.getElementById('grow').textContent = on ? 'Stop' : `Watch ${growthOf(city).length ? city.replace('San Francisco ', '') : 'every city'} grow`; };
  const stop = () => { clearInterval(timer); timer = null; label(false); };
  leaving.push(() => clearInterval(timer));
  // One frame per outline for a city, one per date for the whole country. Both come from the data, so a new city or expansion plays by itself.
  const frames = () => {
    if (city) return growthOf(city).map((f, i, g) => { const p = f.properties, extra = i ? p.area_sq_mi - g[i - 1].properties.area_sq_mi : 0; return { date: p.added, area: p.area_sq_mi, text: `<b>${sqmi(p.area_sq_mi)}</b> ${addedOn(p)}${extra > 0 ? `, +${num(Math.round(extra))}` : ''}`, name: `${addedOn(p)}, ${sqmi(p.area_sq_mi)}` }; });
    const now = {}, all = D.coverage_history.features.map(f => f.properties);
    return [...new Set(all.map(p => p.added))].sort().map(date => {
      const said = all.filter(p => p.added === date).map(p => { const old = now[p.city]; now[p.city] = p.area_sq_mi; return `${esc(p.city)} ${old ? 'grows to' : p.date_kind === 'announced' ? 'opens with' : 'first seen at'} ${sqmi(p.area_sq_mi)}`; });
      const total = Object.values(now).reduce((a, n) => a + n, 0);
      return { date, sizes: { ...now }, text: `<b>${day(date)}</b> ${said.join(', ')}. <b>${sqmi(total)}</b> in ${plural(Object.keys(now).length, 'area')}`, name: `${day(date)}, ${sqmi(total)}` };
    });
  };
  // Step -1 is the empty map before the first area opened.
  const setStep = i => {
    const g = frames(); step = i; grow(); size(g[i]?.sizes || (city ? null : {})); if (!g.length) return;
    key.querySelector('[data-now]').innerHTML = i < 0 ? `Before ${day(g[0].date)}: no service` : g[i].text;
    key.querySelectorAll('[data-i]').forEach((b, n) => { b.setAttribute('aria-pressed', n === i); b.classList.toggle('off', n > i); });
  };
  const play = (from = -1) => { const n = frames().length; stop(); if (!city) drawSteps(); if (still) return setStep(n - 1); setStep(from); label(true); timer = setInterval(() => { if (step < n - 1) setStep(step + 1); if (step >= n - 1) stop(); }, city ? 900 : 1100); };
  const drawSteps = () => {
    const g = frames(), n = g.length;
    key.innerHTML = `<p>${city ? `<strong>${esc(city)}</strong> ` : ''}<span data-now aria-live="polite"></span></p>${n > 1 ? `<div class="ages" role="group" aria-label="Expansions, oldest first">${g.map((f, i) => `<button type="button" data-i="${i}" style="--c:${shade(i, n, city && watched(city))}" aria-label="${esc(f.name)}"></button>`).join('')}</div><div class="ends"><span>${monthYear(g[0].date)}</span><span>${monthYear(g.at(-1).date)}</span></div>` : ''}`;
    key.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { stop(); setStep(+b.dataset.i); }; });
  };
  const drawKey = () => {
    stop(); size(null); const n = growthOf(city).length;
    if (!city) { key.innerHTML = `<div class="key"><span>Opened first</span><i class="ramp" aria-hidden="true"></i><span>Newest</span></div><div class="key"><i class="sw" style="background:var(--mute)" aria-hidden="true"></i><span>Safety driver on board</span></div>`; return; }
    if (!n) { key.innerHTML = `<p><b>${esc(city)}</b> Announced. No service area yet.</p>`; return; }
    drawSteps(); setStep(n - 1);
  };
  drawKey();
  // The heading button plays the city on screen, or the whole country when none is picked.
  document.getElementById('grow').onclick = () => {
    if (timer) return stop();
    if (city && !growthOf(city).length) { list.pick(''); setTimeout(() => city || play(), still ? 0 : 1200); } else play();
    if (innerWidth < 900) el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  };
  const ready = async () => {
    const map = await makeMap(el, US); if (!map) return;
    const stages = () => ({ type: 'FeatureCollection', features: areas.flatMap(a => { const c = a.properties.city, g = growthOf(c); return g.map((f, i) => ({ type: 'Feature', geometry: f.geometry, properties: { ...f.properties, i, n: g.length, before: i ? g[i - 1].properties.area_sq_mi : 0, color: shade(i, g.length, watched(c)) } })); }) });
    map.addSource('cov', { type: 'geojson', data: stages() });
    map.addLayer({ id: 'cov', type: 'fill', source: 'cov', layout: { 'fill-sort-key': ['-', ['get', 'i']] }, paint: { 'fill-color': ['get', 'color'], 'fill-opacity': .88, 'fill-antialias': false } }, 'roads');
    map.addLayer({ id: 'seams', type: 'line', source: 'cov', paint: { 'line-color': css('--tile'), 'line-width': 1, 'line-opacity': .7 } });
    map.addLayer({ id: 'edge', type: 'line', source: 'cov', paint: { 'line-color': css('--ink'), 'line-width': 1.25 } });
    onTheme.push(() => { map.getSource('cov').setData(stages()); map.setPaintProperty('seams', 'line-color', css('--tile')); map.setPaintProperty('edge', 'line-color', css('--ink')); const s = step, on = timer; drawKey(); if (s != null) { if (!city) drawSteps(); on ? play(s) : setStep(s); } });
    grow = () => {
      const last = ['==', ['get', 'i'], ['-', ['get', 'n'], 1]], here = ['==', ['get', 'city'], city], upTo = city && step != null;
      if (!city && step != null) { const f = ['<=', ['get', 'added'], frames()[step]?.date || '']; map.setFilter('cov', f); map.setFilter('seams', f); map.setFilter('edge', ['==', ['get', 'i'], -1]); return; }
      const seen = upTo ? ['any', ['!', here], ['<=', ['get', 'i'], step]] : true, edge = upTo ? ['any', ['all', ['!', here], last], ['all', here, ['==', ['get', 'i'], step]]] : last;
      map.setFilter('cov', ['all', seen]); map.setFilter('seams', ['all', seen]); map.setFilter('edge', edge);
    };
    // While the whole country plays, each dot is as big as its area, and a city is not there before it opens.
    const dots = {}, most = Math.max(...areas.map(a => a.properties.area_sq_mi));
    size = now => Object.entries(dots).forEach(([name, [b, usual]]) => { const px = now ? 10 + 30 * Math.sqrt((now[name] || 0) / most) : usual, off = now && !now[name], i = b.firstChild; i.style.width = i.style.height = px + 'px'; b.lastChild.style.setProperty('--gap', `${px / 2 + 6}px`); b.style.opacity = off ? 0 : ''; b.inert = !!off; });
    grow();
    const pick = name => {
      city = name; step = null; drawKey(); grow(); el.querySelectorAll('.town').forEach(t => { t.style.opacity = t.textContent === city ? 0 : ''; });
      const f = areas.find(a => a.properties.city === city), c = D.robotaxi.cities.find(a => a.name === city), ms = still ? 0 : 1100;
      if (f) map.fitBounds(span(f.geometry), { padding: 36, maxZoom: 10.6, duration: ms });
      else if (c?.lat) map.flyTo({ center: [c.lon, c.lat], zoom: 8.5, duration: ms });
      else map.fitBounds(US, { padding: fitPad(), duration: ms });
    };
    [...D.robotaxi.cities].sort((a, b) => (a.status === 'announced') - (b.status === 'announced')).filter(c => c.lat).forEach(c => {
      const small = el.clientWidth < 500, side = small && ['San Francisco Bay Area', 'Phoenix', 'Houston'].includes(c.name) ? 'below' : ['Fort Worth', 'Austin', 'San Antonio', 'Tampa', 'Jacksonville', ...(small ? ['Miami'] : [])].includes(c.name) ? 'left' : 'right', b = spot(map, { name: small ? c.name.replace('San Francisco ', '') : c.name, label: `${c.name}, ${STATUS[c.status][1].toLowerCase()}`, lon: c.lon, lat: c.lat, size: c.status === 'announced' ? 9 : 13, color: c.status === 'announced' ? 'soft' : c.status === 'safety-driver' ? 'mute' : 'blue', side, nudge: { ...(small ? { Jacksonville: -10, Tampa: 2 } : { Houston: 7 }), Dallas: -7, 'Fort Worth': -7, Austin: small ? -10 : -6, 'San Antonio': 10, Orlando: -3, Miami: 4 }[c.name] || 0, max: 7.4, onclick: () => list.pick(c.name) });
      const vis = () => { b.style.display = map.getZoom() < 7.4 ? '' : 'none'; }; map.on('zoom', vis); vis(); dots[c.name] = [b, c.status === 'announced' ? 9 : 13];
    });
    map.tidy(); if (!city && step != null) setStep(step);
    const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'lite', maxWidth: '260px' });
    const tell = e => { const p = e.features[0].properties, box = document.createElement('div'), b = document.createElement('b'); b.textContent = addedOn(p); box.append(b, document.createElement('br'), p.before ? `${p.city} grew from ${num(Math.round(p.before))} to ${sqmi(p.area_sq_mi)}` : `${p.city}’s first area, ${sqmi(p.area_sq_mi)}`); pop.setLngLat(e.lngLat).setDOMContent(box).addTo(map); map.getCanvas().style.cursor = 'pointer'; };
    map.on('mousemove', 'cov', tell); map.on('click', 'cov', tell); map.on('mouseleave', 'cov', () => { pop.remove(); map.getCanvas().style.cursor = ''; });
    map.on('click', e => { if (!map.queryRenderedFeatures(e.point, { layers: ['cov'] }).length) pop.remove(); });
    // Several matches: the map shows them all and nothing is picked.
    list.fit = names => { const b = new maplibregl.LngLatBounds(); D.robotaxi.cities.filter(c => names.includes(c.name) && c.lat).forEach(c => b.extend([c.lon, c.lat])); map.fitBounds(b, { padding: 70, maxZoom: 7, duration: still ? 0 : 1100 }); };
    list.go = pick; if (list.want != null) pick(list.want); if (list.names) list.fit(list.names);
  };
  ready().catch(mapFail(root));
  return list;
}

/* Launch sites */
function sitesMap(root) {
  const list = listFirst(root, 'site'), start = [[-124.5, 24.8], [-77, 38.5]];
  const ready = async () => {
    const map = await makeMap(root.querySelector('.map'), start); if (!map) return;
    const max = Math.max(1, ...D.launch_sites.map(s => padCount(s.id))), tones = { active: 'blue', idle: 'mute', construction: 'soft' };
    const pick = id => { const s = D.launch_sites.find(x => x.id === id); s ? map.flyTo({ center: [s.lon, s.lat], zoom: 10.4, duration: still ? 0 : 1300 }) : map.fitBounds(start, { padding: fitPad(), duration: still ? 0 : 1100 }); };
    // Zoomed out, pads at one site overlap, so one label stands for each place.
    const place = { Vandenberg: [-120.61, 34.61], Starbase: [-97.157, 25.996], 'Cape Canaveral': [-80.59, 28.57] };
    for (const [name, [lon, lat]] of Object.entries(place)) { const e = document.createElement('div'); e.className = 'place'; e.textContent = name; e.setAttribute('role', 'presentation'); new maplibregl.Marker({ element: e, anchor: 'bottom', offset: [name === 'Cape Canaveral' ? -34 : name === 'Vandenberg' ? 22 : 0, -20] }).setLngLat([lon, lat]).addTo(map); e.removeAttribute('aria-label'); map.labels.push({ el: e, text: e, max: 8.5 }); }
    [...D.launch_sites].sort((a, b) => padCount(b.id) - padCount(a.id)).forEach(s => {
      const n = padCount(s.id), b = spot(map, { name: s.name, label: `${s.name}, ${s.site}, ${plural(n, 'launch', 'launches')} in ${thisYear()}`, lon: s.lon, lat: s.lat, size: 11 + 21 * Math.sqrt(n / max), color: tones[s.status], min: 8.5, side: s.name.endsWith('1') || s.id === 'slc-40' ? 'right' : 'left', onclick: () => list.pick(s.id) });
      const vis = () => { b.style.display = !n && map.getZoom() < 8.5 ? 'none' : ''; }; map.on('zoom', vis); vis();
    });
    map.tidy(); list.go = pick; if (list.want != null) pick(list.want);
  };
  ready().catch(mapFail(root));
  return list;
}

/* City finder. Places we can place on the map: Tesla's cities, the towns on the base map and the biggest US cities. */
const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
const BIG = [['New York City', -74.006, 40.713], ['Los Angeles', -118.244, 34.052], ['Chicago', -87.63, 41.878], ['Philadelphia', -75.165, 39.953], ['San Diego', -117.161, 32.716], ['Columbus', -82.999, 39.961], ['Charlotte', -80.843, 35.227], ['Indianapolis', -86.158, 39.768], ['Seattle', -122.332, 47.606], ['Denver', -104.99, 39.739], ['Washington DC', -77.037, 38.907], ['Boston', -71.059, 42.36], ['Nashville', -86.781, 36.163], ['Detroit', -83.046, 42.331], ['Portland', -122.679, 45.515], ['Memphis', -90.049, 35.15], ['Louisville', -85.758, 38.253], ['Baltimore', -76.612, 39.29], ['Milwaukee', -87.906, 43.039], ['Albuquerque', -106.65, 35.084], ['Tucson', -110.975, 32.222], ['Fresno', -119.787, 36.738], ['Sacramento', -121.494, 38.582], ['Kansas City', -94.579, 39.1], ['Atlanta', -84.388, 33.749], ['Omaha', -95.935, 41.257], ['Raleigh', -78.638, 35.78], ['Minneapolis', -93.265, 44.978], ['New Orleans', -90.072, 29.951], ['Cleveland', -81.694, 41.499], ['Tulsa', -95.993, 36.154], ['Oklahoma City', -97.516, 35.468], ['El Paso', -106.485, 31.762], ['Salt Lake City', -111.891, 40.761], ['Pittsburgh', -79.996, 40.441], ['Cincinnati', -84.512, 39.103], ['St. Louis', -90.199, 38.627], ['Reno', -119.814, 39.53], ['Corpus Christi', -97.396, 27.801], ['Waco', -97.147, 31.549], ['Lubbock', -101.855, 33.578], ['Tallahassee', -84.281, 30.438], ['Naples', -81.795, 26.142], ['Sarasota', -82.531, 27.336], ['Plano', -96.699, 33.02], ['Frisco', -96.824, 33.151], ['McKinney', -96.615, 33.198], ['Irving', -96.949, 32.814], ['Garland', -96.639, 32.913], ['Round Rock', -97.679, 30.508], ['Cedar Park', -97.82, 30.505], ['Georgetown', -97.678, 30.633], ['Pflugerville', -97.62, 30.439], ['Sugar Land', -95.635, 29.62], ['The Woodlands', -95.49, 30.166], ['Katy', -95.824, 29.786], ['Hialeah', -80.278, 25.858], ['Boca Raton', -80.083, 26.359], ['West Palm Beach', -80.053, 26.715], ['Clearwater', -82.8, 27.966], ['Lakeland', -81.95, 28.039], ['Daytona Beach', -81.023, 29.211], ['Palo Alto', -122.143, 37.442], ['Fremont', -121.989, 37.549], ['Sunnyvale', -122.036, 37.369], ['Henderson', -114.982, 36.04], ['Tempe', -111.94, 33.425], ['Chandler', -111.841, 33.306], ['Laredo', -99.507, 27.506], ['Amarillo', -101.831, 35.222], ['Honolulu', -157.858, 21.307], ['Anchorage', -149.9, 61.218], ['Long Beach', -118.193, 33.77], ['Virginia Beach', -75.978, 36.853], ['Richmond', -77.436, 37.541], ['Birmingham', -86.802, 33.521], ['Boise', -116.202, 43.615], ['Spokane', -117.426, 47.659], ['Des Moines', -93.625, 41.587], ['Madison', -89.401, 43.073], ['Buffalo', -78.878, 42.886]];
const inRing = (x, y, r) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
const inArea = (x, y, g) => (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]).some(p => inRing(x, y, p[0]) && !p.slice(1).some(h => inRing(x, y, h)));
const milesApart = (a, b) => { const r = Math.PI / 180, s = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2; return 7918 * Math.asin(Math.sqrt(s)); };
// People type short names, add the state, and make small mistakes.
const NICK = { sf: 'san francisco', nyc: 'new york city', 'new york': 'new york city', ny: 'new york city', manhattan: 'new york city', la: 'los angeles', 'l a': 'los angeles', vegas: 'las vegas', dfw: 'dallas', philly: 'philadelphia', dc: 'washington dc', 'washington d c': 'washington dc', 'bay area': 'san francisco bay area', 'san fran': 'san francisco', nola: 'new orleans', slc: 'salt lake city', okc: 'oklahoma city', 'st pete': 'st petersburg', 'silicon valley': 'san jose' };
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^ft /, 'fort ').replace(/^saint /, 'st ');
function cityWords(text) {
  let q = plain(text);
  if (NICK[q]) return NICK[q];
  if (Object.values(STATES).some(v => v.toLowerCase() === q)) return q;
  // "Austin Texas" and "Seattle, WA": the state goes when a city is left in front of it.
  for (const [k, v] of Object.entries(STATES)) for (const end of [' ' + k.toLowerCase(), ' ' + v.toLowerCase()]) if (q.endsWith(end) && q !== v.toLowerCase()) { const city = q.slice(0, -end.length); return NICK[city] || city; }
  return q;
}
// The one place that is a small slip away from what was typed, if there is just one.
function meant(q, names) { const max = q.length < 4 ? 0 : q.length < 8 ? 1 : 2, a = names.map(n => [slips(q, plain(n), max), n]).filter(x => x[0] <= max).sort((x, y) => x[0] - y[0]); return a[0]?.[1]; }
function findCity(text) {
  const asked = plain(text); if (!asked) return { all: true };
  let q = cityWords(text); const near = !NICK[asked] && !D.robotaxi.cities.some(c => plain(c.name).includes(q)) && meant(q, [...D.robotaxi.cities.map(c => c.name), ...Object.values(STATES)]); if (near && !BIG.some(b => plain(b[0]).startsWith(q))) q = plain(near);
  const cities = D.robotaxi.cities, st = !NICK[asked] && Object.entries(STATES).find(([k, v]) => v.toLowerCase() === q || k.toLowerCase() === q || q.length > 2 && v.toLowerCase().startsWith(q) && !D.robotaxi.cities.some(c => plain(c.name).startsWith(q)));
  if (st) { const hits = cities.filter(c => c.state === st[0]); return hits.length ? { hits, say: `${plural(hits.filter(c => c.status !== 'announced').length, 'area')} running in ${st[1]}${hits.some(c => c.status === 'announced') ? `, ${hits.filter(c => c.status === 'announced').length} announced` : ''}.` } : { hits, say: `Nothing in ${st[1]} yet.` }; }
  const hits = cities.filter(c => plain(c.name).includes(q));
  if (hits.length) { const exact = hits.filter(c => plain(c.name) === q); return { hits: exact.length ? exact : hits }; }
  return { hits: [], q };
}
async function nearestTo(q, typed) {
  let places = []; try { places = (await loadBase())[5]; } catch {}
  const all = [...places, ...BIG].map(p => [p[0].replace('Ft.  ', 'Fort '), p[1], p[2]]), guess = () => { const n = meant(q, all.map(p => p[0])); return all.find(p => p[0] === n); }, spotOn = all.find(p => plain(p[0]) === q) || (q.length > 3 && all.find(p => plain(p[0]).startsWith(q))) || guess();
  if (!spotOn) return { say: `No match for “${typed}”. Try a bigger city nearby, or a state.` };
  const [name, x, y] = spotOn, inside = D.robotaxi_coverage.features.find(f => inArea(x, y, f.geometry));
  if (inside) return { city: inside.properties.city, say: `Central ${name} is inside the ${inside.properties.city.replace(/ Area$/, '')} area.` };
  const near = D.robotaxi.cities.filter(c => c.status !== 'announced' && c.lat).map(c => [milesApart([x, y], [c.lon, c.lat]), c]).sort((a, b) => a[0] - b[0])[0];
  return { city: near[1].name, say: `${name} is not covered. The nearest open area is ${near[1].name}, about ${num(Math.round(near[0] / 5) * 5 || 5)} miles away.` };
}
