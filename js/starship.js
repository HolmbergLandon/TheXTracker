'use strict';
// Starship fleet: every ship and booster, tracked now or known from the flight log.
const STAGES = [['building', 'Building'], ['stacked', 'Stacked'], ['testing', 'Testing'], ['recovered', 'Recovered'], ['expended', 'Expended']];
const FATE = { caught: 'Caught', splashdown: 'Splashed down', lost: 'Lost on return', none: 'Destroyed in flight' };
const flown = () => D.spacex.starship.filter(f => f.launch !== 'planned');
const flightsOf = id => flown().filter(f => f.ship === id || f.booster === id);
const resultOf = (f, id) => f.ship === id ? f.ship_result : f.booster_result;
// A vehicle the fleet list no longer carries still gets a record, made only from the flight log.
function vehicle(id) {
  const v = D.starship_fleet.vehicles.find(x => x.id === id); if (v) return v;
  const a = flightsOf(id), f = a.at(-1); if (!f) return null;
  const end = resultOf(f, id);
  return { id, kind: id[0] === 'S' ? 'ship' : 'booster', stage: end === 'caught' ? 'recovered' : 'expended', note: `${a.length > 1 ? `Flew ${a.length} times. ` : ''}${FATE[end]} on Flight ${f.n}.`, location: null, as_of: f.date, src: f.src, logged: true };
}
const allVehicles = () => { const now = D.starship_fleet.vehicles, ids = new Set(now.map(v => v.id)); return [...now, ...[...new Set(flown().flatMap(f => [f.booster, f.ship]))].filter(id => !ids.has(id)).reverse().map(vehicle)]; };
const vLink = id => vehicle(id) ? `<a href="#starship-${esc(id.toLowerCase())}">${esc(id)}</a>` : esc(id);
// Its own photo when we have one, by number or by the flight it flew on; otherwise one that shows the stage.
const ownPhoto = v => { const named = `${v.kind === 'ship' ? 'Ship' : 'Booster'} ${v.id.slice(1)} `, on = flightsOf(v.id).map(f => f.n); return [`vehicle-${v.id.toLowerCase()}`, v.id === 'B24' && 'b24', ...Object.keys(IMG)].find(k => IMG[k] && (k === `vehicle-${v.id.toLowerCase()}` || IMG[k].alt.startsWith(named) || (v.kind === 'booster' || !/^Super Heavy/.test(IMG[k].alt)) && on.some(n => new RegExp(`Flight ${n}\\b`).test(IMG[k].alt)))); };
const stagePhoto = v => [v.kind === 'ship' && ['building', 'stacked', 'testing'].includes(v.stage) && 'ship-bay', v.kind === 'booster' && v.stage === 'recovered' && 'catch', v.kind === 'booster' && v.stage !== 'expended' && 'b24-mono', v.stage === 'recovered' && 'orbit', 'liftoff'].find(k => IMG[k]);

// Photos of a single ship or booster mostly live on X and belong to whoever took them, so they are shown as X's own embedded post.
// While X loads, the frame says so. A photo of another vehicle is never shown in its place: if X is blocked or the post is gone, a link to the post is.
let xLib;
const loadX = () => xLib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://platform.twitter.com/widgets.js'; s.async = true; s.onload = () => twttr.ready(ok); s.onerror = () => { xLib = null; no(new Error('X did not load')); }; document.head.append(s); });
async function showPost(v) {
  const fig = document.querySelector('#viewer figure'), box = fig.querySelector('.post'), wait = fig.querySelector('.waiting p'), fail = () => { if (box.isConnected && !fig.classList.contains('has-post')) { wait.textContent = `The photo of ${v.id} did not load from X.`; fig.classList.add('no-post'); } };
  const late = setTimeout(fail, 25000); leaving.push(() => clearTimeout(late));
  // The post counts as loaded as soon as its frame has a height, which is well before X says it is done.
  const tall = new ResizeObserver(() => { const f = box.querySelector('iframe'); if (f && f.offsetHeight > 120) { fig.classList.remove('no-post'); fig.classList.add('has-post'); tall.disconnect(); } });
  new MutationObserver((m, o) => { const f = box.querySelector('iframe'); if (f) { tall.observe(f); o.disconnect(); } }).observe(box, { childList: true, subtree: true });
  try { const x = await loadX(); if (!box.isConnected) return; const el = await x.widgets.createTweet(v.post_url.split('/').pop(), box, { theme: document.documentElement.dataset.theme, conversation: 'none', dnt: true, align: 'center', width: 440 }); el ? fig.classList.add('has-post') : fail(); } catch { fail(); }
}
let shownVehicle;
function showVehicle(id, quiet) {
  const v = vehicle(id); if (!v) return; shownVehicle = id; UI.vehicle = id;
  if (!quiet) try { history.replaceState(history.state, '', `#starship-${id.toLowerCase()}`); } catch {}
  const own = ownPhoto(v), k = own || stagePhoto(v), out = v.stage === 'expended', path = [...STAGES.slice(0, 3), out ? STAGES[4] : STAGES[3]], at = path.findIndex(s => s[0] === v.stage), a = flightsOf(id), post = v.post_url && !own;
  document.getElementById('viewer').innerHTML = `<figure><div class="frame${post ? ' tall' : ''}">${post ? `<div class="waiting"><b>${esc(v.id)}</b><p>Loading its photo from X</p><a class="btn" href="${safe(v.post_url)}">Open the post on X</a></div><div class="post"></div>` : photo(k, '')}</div><figcaption><span class="stand">${post ? '' : `${own ? '' : `<strong>Not ${esc(v.id)} itself.</strong> `}${credit(k)}`}</span>${post ? `<span class="posted">${esc(v.id)}, in a post on X. <a href="${safe(v.post_url)}">Open the post</a></span>` : ''}</figcaption></figure>` +
    `<div class="info"><div class="tile-head"><div><h3 class="id">${esc(v.id)}</h3><p>${v.kind === 'ship' ? 'Ship, the upper stage' : 'Super Heavy booster'}</p></div>${status(v.stage)}</div>${steps(at, 4, `${path[at][1]}, step ${at + 1} of 4`)}<div class="ends">${path.map(([s, t]) => `<span class="${s === v.stage ? 'now' : ''}">${t}</span>`).join('')}</div><p class="said">${esc(v.note)}</p>` +
    `<dl>${v.logged ? '' : `<dt>Where</dt><dd>${placeOf(v) ? `<a href="#sites-${esc(placeOf(v).id)}">${esc(v.location)}</a>` : esc(v.location || 'No longer exists')}</dd>`}<dt>Flights</dt><dd>${a.length ? a.map(f => `<a href="#starship-flight-${+f.n}">Flight ${+f.n}</a>, ${day(f.date)}`).join('<br>') : v.flights ? +v.flights : 'None yet'}</dd><dt>${v.logged ? 'Last flew' : 'Last seen'}</dt><dd>${day(v.as_of)}</dd><dt>Source</dt><dd>${v.url ? `<a href="${safe(v.url)}">Starship Desk</a>` : cite(v.src)}</dd></dl><div class="step"><button type="button" class="icon" data-step="-1" aria-label="Previous vehicle">${arrow}</button><button type="button" class="icon" data-step="1" aria-label="Next vehicle">${arrow}</button></div></div>`;
  if (post) showPost(v);
  main.querySelectorAll('.chip').forEach(t => t.setAttribute('aria-pressed', t.dataset.id === id));
  main.querySelectorAll('[data-step]').forEach(b => { b.onclick = () => { const all = [...main.querySelectorAll('.chip:not([hidden])')].map(t => t.dataset.id); if (!all.length) return; showVehicle(all[(all.indexOf(id) + +b.dataset.step + all.length) % all.length]); main.querySelector(`[data-step="${b.dataset.step}"]`).focus(); }; });
}

/* How each flight ended: one square per flight for each half of the rocket, with a mark as well as a colour. Tap one for the details. */
const MARK = { caught: 'M4 10.5l4 4 8-9', splashdown: 'M2.5 8.5q2.5-3 5 0t5 0 5 0M2.5 13.5q2.5-3 5 0t5 0 5 0', lost: 'M10 3.5v11M5.5 10l4.5 4.5 4.5-4.5M4 17.5h12', none: 'M5 5l10 10M15 5L5 15' };
const fateMark = k => `<i class="mark ${k}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${MARK[k]}"/></svg></i>`;
const fateChart = () => {
  const a = flown(), line = (name, key) => `<div class="fate"><h3>${name}</h3><div class="squares">${a.map(f => `<button type="button" class="${STATUS[f[key]][0]}" data-flight="${+f.n}" aria-label="Flight ${+f.n}, ${name.toLowerCase().slice(0, -1)} ${FATE[f[key]].toLowerCase()}">${fateMark(f[key])}<span>${+f.n}</span></button>`).join('')}</div><p class="legend fatekey">${Object.entries(FATE).map(([k, t]) => `<span class="${STATUS[k][0]}">${fateMark(k)}${a.filter(f => f[key] === k).length} ${t.toLowerCase()}</span>`).join('')}</p></div>`;
  return tile(`<div class="fates"><div>${line('Boosters', 'booster_result')}${line('Ships', 'ship_result')}</div><div id="flight" class="flight" aria-live="polite"></div></div>${foot(`Source: ${sourcesOf(a.map(f => f.src))}. “Destroyed in flight” means it was lost before it could try to come back. “Lost on return” means it broke up or hit the water too hard on the way down.`)}`);
};
function showFlight(n) {
  const f = flown().find(x => x.n === n); if (!f) return; UI.flight = n;
  document.getElementById('flight').innerHTML = `<h3>Flight ${+f.n}</h3><p>${day(f.date)}</p><dl><dt>Launch</dt><dd>${status(f.launch)}</dd><dt>Booster ${vLink(f.booster)}</dt><dd>${status(f.booster_result)}</dd><dt>Ship ${vLink(f.ship)}</dt><dd>${status(f.ship_result)}</dd></dl>${cite(f.src)}`;
  main.querySelectorAll('[data-flight]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.flight === n));
}

const starshipView = () => {
  const fate = k => status(k).replace(' in flight', '<em> in flight</em>');
  const now = D.starship_fleet.vehicles, all = allVehicles(), sf = flown(), yr = sf.at(-1).date.slice(0, 4), n = s => now.filter(v => v.stage === s).length;
  return pageTop({ title: 'Starship', text: 'Every ship and booster, from first parts to flown and caught. S is a ship, B is a booster.', lead: now.length, label: 'current vehicles', pic: 'ship-bay', cells: STAGES.map(([s, t]) => ({ label: t, value: n(s) })), src: from([{ src: 'starshipdesk', as_of: D.starship_fleet.as_of }]) }) +
    section('How each flight ended', fateChart(), { id: 'flights', note: 'Tap a flight to see what happened.' }) +
    section('Find a ship or booster', `<div class="tile split" id="viewer" aria-live="polite"></div><div class="tile lanes">${[...STAGES, ['earlier', 'Earlier flights']].map(([s, t]) => { const a = all.filter(v => (v.logged ? 'earlier' : v.stage) === s); return `<div class="lane"><h3>${t} <span>${a.length}</span></h3><div class="chips">${a.map(v => `<button type="button" class="chip" data-id="${esc(v.id)}" data-kind="${esc(v.kind)}" aria-pressed="false">${esc(v.id)}</button>`).join('')}</div></div>`; }).join('')}<p class="empty" id="novehicle" hidden>No ship or booster matches.</p></div>${foot('Earlier flights are vehicles long gone, known only from the flight log below.')}`,
      { id: 'finder', side: `<input id="findship" type="search" placeholder="B22, S44, 45" aria-label="Find a ship or booster by number">${seg('kind', 'Vehicle type', [['all', 'All'], ['ship', 'Ships'], ['booster', 'Boosters']])}` }) +
    section('Flight log', tile(table(['Flight', 'Date', 'Launch', 'Booster', 'Ship'], [...sf].reverse().map(f => [`Flight ${+f.n}`, day(f.date), status(f.launch), `<span class="fated">${vLink(f.booster)}${fate(f.booster_result)}</span>`, `<span class="fated">${vLink(f.ship)}${fate(f.ship_result)}</span>`]), { st: 2, cls: 'log' }) + foot(`Source: ${sourcesOf(sf.map(f => f.src))}.`), 'list'), { note: `${plural(sf.filter(f => f.date.startsWith(yr)).length, 'flight')} in ${yr}. ${plural(sf.filter(f => f.booster_result === 'caught').length, 'booster')} and ${plural(sf.filter(f => f.ship_result === 'caught').length, 'ship')} caught so far.` });
};
function wireStarship(arg) {
  const viewer = document.getElementById('viewer'), find = document.getElementById('findship'), flight = +(arg?.match(/^flight-(\d+)$/)?.[1] || 0), want = !flight && arg && vehicle(arg.toUpperCase());
  const see = () => viewer.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  const sift = typed => {
    const q = find.value.trim().toUpperCase().replace(/^(SHIP|BOOSTER)\s*/, (m, k) => k[0]), k = UI.kind || 'all', chips = [...main.querySelectorAll('.chip')];
    chips.forEach(x => { x.hidden = k !== 'all' && x.dataset.kind !== k || !!q && !x.dataset.id.includes(q); });
    main.querySelectorAll('.lane').forEach(l => { const n = l.querySelectorAll('.chip:not([hidden])').length; l.querySelector('h3 span').textContent = n; l.hidden = !n; });
    const seen = chips.filter(x => !x.hidden); document.getElementById('novehicle').hidden = seen.length > 0;
    const exact = typed && (seen.find(x => x.dataset.id === q) || (q && seen.length === 1 && seen[0])); if (exact && exact.dataset.id !== shownVehicle) showVehicle(exact.dataset.id);
    else if (seen.length && !seen.some(x => x.dataset.id === shownVehicle) && !q) showVehicle(seen[0].dataset.id, true);
  };
  find.value = want ? '' : UI.ship || ''; if (want) UI.kind = 'all';
  showVehicle(want ? want.id : vehicle(UI.vehicle) ? UI.vehicle : vehicle('B24') ? 'B24' : D.starship_fleet.vehicles[0].id, true);
  wireSeg('kind', k => { UI.kind = k; sift(); });
  find.addEventListener('input', () => { UI.ship = find.value; sift(true); });
  find.addEventListener('keydown', e => { if (e.key === 'Enter') { const c = main.querySelector('.chip:not([hidden])'); if (c) { showVehicle(c.dataset.id); see(); } } });
  main.querySelectorAll('.chip').forEach(t => { t.onclick = () => { showVehicle(t.dataset.id); see(); }; });
  main.querySelectorAll('[data-flight]').forEach(b => { b.onclick = () => showFlight(+b.dataset.flight); });
  showFlight(flight || UI.flight || flown().at(-1).n);
  onTheme.push(() => showVehicle(shownVehicle, true));
  return flight ? document.getElementById('flights') : want ? document.getElementById('finder') : null;
}
