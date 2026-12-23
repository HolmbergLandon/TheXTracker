'use strict';
// The SpaceX map: launch, production, test and proposed sites, the Starships parked at each, and what flies next from each pad.
// Places come from spacex_sites.json, pads from launch_sites.json, vehicles from starship_fleet.json, so a vehicle that moves in the data moves here.
const KIND = { launch: ['blue', 'Launch'], build: ['cab', 'Build'], test: ['good', 'Test'] };
const siteAreas = () => D.spacex_sites.areas;
const areaPlaces = id => [...(D.spacex_sites.pads[id] || []).map(p => ({ ...D.launch_sites.find(s => s.id === p), kind: 'launch', area: id, pad: true })), ...D.spacex_sites.places.filter(p => p.area === id)];
const allPlaces = () => siteAreas().flatMap(a => areaPlaces(a.id));
const parkedAt = p => D.starship_fleet.vehicles.filter(v => v.location && p.match?.includes(v.location));
const placeOf = v => D.spacex_sites.places.find(p => p.match?.includes(v.location));
const nextFrom = id => upcoming().find(l => padOf(l)?.id === id && !(l.precision === 'time' && new Date(l.net) < Date.now()));
const whenOf = l => { const d = launchDate(l); return d.iso ? `${shortDay(d.iso)}${l.precision === 'time' ? `, ${ownTime(l)}` : ''}` : d.when.filter(Boolean).join(' '); };

function spacexMapView() {
  const areas = siteAreas(), pads = D.launch_sites, best = [...pads].sort((a, b) => padCount(b.id) - padCount(a.id))[0], tracked = D.starship_fleet.vehicles.filter(placeOf), planned = areas.filter(a => a.status === 'planned');
  const row = a => {
    const here = areaPlaces(a.id), n = here.flatMap(parkedAt).length, flew = here.reduce((t, p) => t + (p.pad ? padCount(p.id) : 0), 0);
    return `<button type="button" data-area="${esc(a.id)}" aria-pressed="false"><b>${esc(a.name)}</b>${status(a.status)}<span>${esc(a.where)}</span><span class="n">${[flew ? plural(flew, 'launch', 'launches') : '', n ? plural(n, 'Starship vehicle') : ''].filter(Boolean).join(', ')}</span></button>`;
  };
  return pageTop({ title: 'SpaceX map', text: 'Where rockets are built, tested and launched, and where each Starship is now.', pic: 'orbit', lead: tracked.length, label: 'ships and boosters on the map', button: button('#sites-where', 'Open the map'), cells: [
    { label: 'Active pads', value: pads.filter(p => p.status === 'active').length }, { label: 'Pads being built', value: pads.filter(p => p.status === 'construction').length },
    { label: 'Busiest pad', value: padCount(best.id) ? esc(best.name) : 'None yet', note: `${plural(padCount(best.id), 'launch', 'launches')} in ${thisYear()}`, href: `#sites-${esc(best.id)}` },
    planned[0] && { label: 'Proposed', value: esc(planned[0].name.replace('Starbase ', '')), note: esc(planned[0].where), href: `#sites-${esc(planned[0].id)}` }] }) +
    section('Explore the sites', `<div class="tile night split map-split" id="sitemap" data-theme="dark"><div class="mapcol"><div class="map"></div><div class="growth"><div class="key">${Object.entries(KIND).map(([, [c, t]]) => `<span><i class="dotkey" style="background:${tone(c)}"></i>${t}</span>`).join('')}<span><i class="dotkey ring"></i>Proposed or being built</span></div></div></div><div class="choices" id="sitelist"><div id="areas">${areas.map(row).join('')}</div><div id="area" hidden></div></div></div>` +
      `<div class="tile lanes finds"><div class="lane"><h3>Find a Starship</h3><div class="chips">${tracked.map(v => `<button type="button" class="chip" data-find="${esc(v.id)}" aria-pressed="false">${esc(v.id)}</button>`).join('')}</div></div></div>` +
      foot(`Satellite photos: contains modified Copernicus Sentinel data 2026, taken ${shortDay(areas.map(a => a.photo.date).sort()[0])} to ${shortDay(areas.map(a => a.photo.date).sort().at(-1))}. Building positions are read off the photos, so they are approximate. Vehicles: ${cite('starshipdesk', D.starship_fleet.as_of)}. Falcon boosters are not on the map because nobody publishes where each one is. Sites: ${sourcesOf([...areas, ...D.spacex_sites.places, ...pads].map(x => x.src))}.`),
      { id: 'where', note: 'Pick a site to fly in. Pick a building or pad to see what is there.' }) +
    section('By month', monthChart(), { id: 'months' });
}

function wireSpacexMap(arg) {
  const root = document.getElementById('sitemap'), el = root.querySelector('.map'), listed = document.getElementById('areas'), panel = document.getElementById('area'), start = [[-124, 24.8], [-78, 48.6]], ms = still ? 0 : 1500;
  let fly = null, area = '', place = '';
  const chips = p => parkedAt(p).map(v => `<a class="tag" href="#starship-${esc(v.id.toLowerCase())}">${esc(v.id)}</a>`).join('');
  const facts = p => {
    const l = p.pad && nextFrom(p.id), n = p.pad ? padCount(p.id) : 0, about = p.pad ? p.note : p.text;
    return `<div class="place-card" data-place="${esc(p.id)}"><button type="button" aria-expanded="${p.id === place}"><i class="dotkey${['construction', 'planned'].includes(p.status) ? ' ring' : ''}" style="--c:${tone(KIND[p.kind][0])}"></i><b>${esc(p.name)}</b>${status(p.status)}</button>${chips(p) ? `<p class="here">${chips(p)}</p>` : ''}` +
      `<div class="more-info" ${p.id === place ? '' : 'hidden'}>${about ? `<p>${esc(about)}</p>` : ''}<dl>${l ? `<dt>Next launch</dt><dd><a href="#launches-${esc(l.id)}">${esc(l.mission)}</a><br>${whenOf(l)}</dd>` : p.pad ? '<dt>Next launch</dt><dd>None listed</dd>' : ''}${p.pad ? `<dt>In ${thisYear()}</dt><dd>${plural(n, 'launch', 'launches')}</dd><dt>Rockets</dt><dd>${esc(p.vehicles.join(', '))}</dd>` : ''}${parkedAt(p).map(v => `<dt>${vLink(v.id)}</dt><dd>${esc(v.note)}</dd>`).join('')}<dt>Checked</dt><dd>${day(p.as_of)}, ${cite(p.src)}</dd></dl></div></div>`;
  };
  const show = () => {
    const a = siteAreas().find(x => x.id === area); listed.hidden = !!a; panel.hidden = !a; root.classList.toggle('near', !!a);
    main.querySelectorAll('[data-find]').forEach(b => { const v = D.starship_fleet.vehicles.find(x => x.id === b.dataset.find); b.setAttribute('aria-pressed', UI.ship === v.id && placeOf(v)?.id === place); });
    if (!a) return;
    panel.innerHTML = `<button type="button" class="back">${arrow}All sites</button><div class="area-head"><h3>${esc(a.name)}</h3><p>${esc(a.text)}</p><p class="src">${cite(a.src, a.as_of)}</p></div>${areaPlaces(area).map(facts).join('')}<p class="note">Satellite photo from ${day(a.photo.date)}.</p>`;
    panel.querySelector('.back').onclick = () => { pick(''); listed.querySelector('button').focus({ preventScroll: true }); };
    panel.querySelectorAll('[data-place]').forEach(c => { c.querySelector('button').onclick = () => { const id = c.dataset.place; pick(area, id === place ? '' : id); panel.querySelector(`[data-place="${id}"] button`)?.focus({ preventScroll: true }); }; });
    const open = place && panel.querySelector(`[data-place="${place}"]`), box = document.getElementById('sitelist'); box.scrollTop = open ? open.offsetTop - box.offsetTop - 12 : 0;
  };
  function pick(a, p = '', ship = '') { area = a; place = p; UI.site = a; UI.place = p; UI.ship = ship; show(); fly?.(); }
  listed.querySelectorAll('[data-area]').forEach(b => { b.onclick = () => { pick(b.dataset.area); if (innerWidth < 900) el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); panel.querySelector('.back').focus({ preventScroll: true }); }; });
  main.querySelectorAll('[data-find]').forEach(b => { b.onclick = () => { const p = placeOf(D.starship_fleet.vehicles.find(v => v.id === b.dataset.find)); pick(p.area, p.id, b.dataset.find); root.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); }; });

  const ready = async () => {
    const map = await makeMap(el, start, 15.4); if (!map) return;
    // A site's photo is fetched only when the map gets near it.
    const photos = () => { if (map.getZoom() < 7) return; const c = map.getCenter(); siteAreas().forEach(a => {
      if (map.getSource('sat-' + a.id) || Math.abs(c.lng - a.lon) > 1.2 || Math.abs(c.lat - a.lat) > 1.2) return;
      const [w, s, e, n] = a.photo.box; map.addSource('sat-' + a.id, { type: 'image', url: a.photo.file, coordinates: [[w, n], [e, n], [e, s], [w, s]] });
      map.addLayer({ id: 'sat-' + a.id, type: 'raster', source: 'sat-' + a.id, paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 8.4, 0, 9.8, 1], 'raster-fade-duration': 300 } });
    }); };
    const near = () => el.classList.toggle('sat', map.getZoom() > 9.4);
    map.on('move', () => { photos(); near(); });
    siteAreas().forEach(a => {
      const n = areaPlaces(a.id).flatMap(parkedAt).length, kinds = areaPlaces(a.id).map(p => p.kind), color = kinds.includes('launch') ? 'blue' : KIND[kinds[0]][0];
      const b = spot(map, { name: a.name, label: `${a.name}, ${a.where}. Zoom in`, lon: a.lon, lat: a.lat, size: kinds.includes('launch') ? 17 : 12, color, side: ['bastrop', 'florida', 'mcgregor'].includes(a.id) ? 'left' : 'right', max: 8.6, onclick: () => pick(a.id) });
      if (a.status === 'planned') b.classList.add('ring'); if (n) b.dataset.n = n;
      const vis = () => { b.style.display = map.getZoom() < 8.6 ? '' : 'none'; }; map.on('zoom', vis); vis();
    });
    allPlaces().forEach(p => {
      const v = parkedAt(p), b = spot(map, { name: p.name, label: `${p.name}${v.length ? `, ${v.map(x => x.id).join(', ')}` : ''}`, lon: p.lon, lat: p.lat, size: 14, color: KIND[p.kind][0], side: /-1$|lc-39a|mega-bays|gigabay$/.test(p.id) ? 'left' : 'right', nudge: { gigabay: 12, 'mega-bays': -8, starfactory: -6 }[p.id] || 0, min: 8.6, onclick: () => pick(p.area, p.id) });
      if (['construction', 'planned'].includes(p.status)) b.classList.add('ring'); if (v.length) b.lastChild.insertAdjacentHTML('beforeend', `<small>${v.map(x => esc(x.id)).join(' ')}</small>`);
      const vis = () => { b.style.display = map.getZoom() < 8.6 ? 'none' : ''; }; map.on('zoom', vis); vis(); b.dataset.at = p.id;
    });
    fly = () => {
      const p = allPlaces().find(x => x.id === place), a = siteAreas().find(x => x.id === area);
      el.querySelectorAll('[data-at]').forEach(b => b.classList.toggle('on', b.dataset.at === place));
      if (p) map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(a.zoom, a.id === 'starbase' ? 14.4 : 13.4), duration: ms });
      else if (a) { const here = areaPlaces(area); if (here.length > 1) { const b = new maplibregl.LngLatBounds(); here.forEach(x => b.extend([x.lon, x.lat])); map.fitBounds(b, { padding: innerWidth < 760 ? 48 : { top: 70, bottom: 60, left: 120, right: 130 }, maxZoom: 13.4, duration: ms }); } else map.flyTo({ center: [a.lon, a.lat], zoom: a.zoom, duration: ms }); }
      else map.fitBounds(start, { padding: fitPad(), duration: ms });
    };
    near(); map.tidy(); if (area) fly();
  };
  ready().catch(mapFail(root));
  const p = allPlaces().find(x => x.id === arg), a = siteAreas().find(x => x.id === arg);
  if (p) pick(p.area, p.id); else if (a) pick(a.id); else if (UI.site) pick(UI.site, UI.place, UI.ship);
  return p || a || arg === 'where' ? document.getElementById('where') : arg === 'months' ? document.getElementById('months') : null;
}
