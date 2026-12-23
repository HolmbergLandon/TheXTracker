'use strict';
// Search runs in the browser over the data already loaded. Every result links to the exact item.
const searchBox = document.getElementById('search');
let searchIndex, found = [], picked = 0;
function buildIndex() {
  const out = [], add = (kind, title, sub, href, words = '') => out.push({ kind, title, sub, href, hay: `${title} ${sub} ${words} ${kind}`.toLowerCase() });
  add('Page', 'Home', 'Today’s headline and the latest news', '#home');
  const about = { tesla: 'Deliveries, revenue, profit, energy', robotaxi: 'Coverage map, fleet, safety', spacex: 'Revenue, Starlink, launches', launches: 'Schedule, countdown, calendar', starship: 'Every ship and booster', falcon: 'Flights per booster', sites: 'Pads and launch counts', stocks: 'TSLA and SPCX prices', filings: 'SEC reports, 8-K, 10-Q', promises: 'Predictions and the guessing game', companies: 'Neuralink, The Boring Company, xAI' };
  Object.values(GROUPS).flat().forEach(([id]) => add('Page', pageName(id), about[id], '#' + id));
  add('Page', 'Credits', 'Photos, data and licenses', '#credits');
  D.companies.forEach(c => add('Company', c.name, c.what, `#companies-${slug(c.name)}`, c.status));
  allVehicles().forEach(v => add(v.kind === 'ship' ? 'Ship' : 'Booster', v.id, `${STATUS[v.stage][1]}. ${v.note}`, `#starship-${v.id.toLowerCase()}`, `starship ${v.kind} ${v.id.slice(1)} ${v.location || ''}`));
  [...flown()].reverse().forEach(f => add('Flight', `Starship Flight ${f.n}`, `${day(f.date)}. ${f.booster} ${FATE[f.booster_result].toLowerCase()}, ${f.ship} ${FATE[f.ship_result].toLowerCase()}`, `#starship-flight-${f.n}`));
  D.falcon_fleet.boosters.forEach(b => add('Falcon booster', b.id, `${plural(b.flights, 'flight')}${b.last_flight ? `, last on ${day(b.last_flight)}` : ''}`, `#falcon-${b.id.toLowerCase()}`, 'falcon 9'));
  upcoming().forEach(l => add('Launch', l.mission, `Coming, ${dated(l) ? day(utcDay(l)) : launchDate(l).when.join(' ').trim()}. ${l.vehicle}, ${l.site}`, `#launches-${l.id}`, l.note || ''));
  const seen = new Set(D.launches.recent.map(l => utcDay(l) + l.vehicle));
  D.launches.recent.forEach(l => add('Launch', l.mission, `${day(utcDay(l))}. ${l.vehicle}, ${l.site}`, `#launches-${l.id}`, l.note || ''));
  [...D.launch_history.rows].reverse().filter(r => !seen.has(r[0] + r[1])).forEach(r => add('Launch', r[4], `${day(r[0])}. ${r[1]}, ${D.launch_sites.find(s => s.id === r[2])?.name}`, `#launches-day-${r[0]}`));
  D.launch_sites.forEach(s => add('Pad', s.name, s.site, `#sites-${s.id}`, s.vehicles.join(' ')));
  D.robotaxi.cities.forEach(c => add('Robotaxi city', c.name, `${STATES[c.state] || c.state}. ${STATUS[c.status][1]}`, `#robotaxi-${slug(c.name)}`, c.state + ' ' + c.vehicles.join(' ')));
  D.promises.items.forEach(p => add('Promise', p.title, `${p.company}. Target ${p.target_text.toLowerCase().startsWith('no') ? 'not dated' : p.target_text}`, `#promises-${p.id}`, p.text + ' ' + (p.quote || '')));
  D.filings.forEach(f => add('Filing', f.title, `${f.company} ${f.form}, ${day(f.filed)}`, `#filings-${filingId(f)}`, f.summary || ''));
  return out;
}
function search(q) {
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean); if (!words.length) return searchIndex.filter(x => x.kind === 'Page');
  const phrase = words.join(' '), hits = [];
  searchIndex.forEach((x, i) => {
    if (!words.every(w => x.hay.includes(w))) return;
    const t = x.title.toLowerCase(), whole = w => new RegExp(`(^|[^a-z0-9])${w.replace(/[^a-z0-9]/g, '\\$&')}($|[^a-z0-9])`).test(x.hay);
    hits.push([(t === phrase ? 100 : t.endsWith(' ' + phrase) ? 60 : t.startsWith(phrase) ? 50 : t.includes(phrase) ? 30 : 0) + (words.every(whole) ? 20 : 0) + (x.kind === 'Page' ? 8 : 0) - i / 1e4, x]);
  });
  return hits.sort((a, b) => b[0] - a[0]).slice(0, 40).map(h => h[1]);
}
function drawResults() {
  const q = searchBox.querySelector('input').value, list = searchBox.querySelector('[role=listbox]'); found = search(q); picked = 0;
  list.innerHTML = found.map((x, i) => `<a role="option" id="r${i}" href="${esc(x.href)}" tabindex="-1" aria-selected="${!i}"><span><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></span><em>${esc(x.kind)}</em></a>`).join('');
  searchBox.querySelector('[role=status]').textContent = q.trim() ? found.length ? `${plural(found.length, 'result')}${found.length === 40 ? ', the best ones first' : ''}` : 'Nothing found. Try a ship, a mission, a city or a company.' : 'Pages';
  mark();
}
function mark() { const a = [...searchBox.querySelectorAll('[role=option]')]; a.forEach((e, i) => e.setAttribute('aria-selected', i === picked)); const e = a[picked], i = searchBox.querySelector('input'); e ? i.setAttribute('aria-activedescendant', e.id) : i.removeAttribute('aria-activedescendant'); e?.scrollIntoView({ block: 'nearest' }); }
function openSearch() {
  if (searchBox.open || !D.promises || !D.meta || !main.querySelector('section')) return;
  searchIndex ??= buildIndex();
  searchBox.innerHTML = `<div class="field"><input type="search" role="combobox" aria-expanded="true" aria-controls="results" aria-autocomplete="list" placeholder="B22, Flight 15, Starlink, Texas" aria-label="Search" autocomplete="off" spellcheck="false"><button type="button" class="btn alt">Close</button></div><p role="status"></p><div id="results" role="listbox" aria-label="Results"></div>`;
  const input = searchBox.querySelector('input'); searchBox.showModal(); input.focus(); drawResults();
  input.addEventListener('input', drawResults);
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (found.length) { picked = (picked + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; mark(); } }
    else if (e.key === 'Enter') { e.preventDefault(); searchBox.querySelectorAll('[role=option]')[picked]?.click(); }
    else if (e.key === 'Escape') { e.preventDefault(); searchBox.close(); }
  });
  searchBox.querySelector('button').onclick = () => searchBox.close();
}
document.getElementById('open-search').addEventListener('click', openSearch);
document.addEventListener('keydown', e => { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.target.closest('input,textarea,select,dialog')) { e.preventDefault(); openSearch(); } });

/* The phone menu lists every page */
const menu = document.getElementById('menu');
document.getElementById('open-menu').addEventListener('click', () => {
  const now = location.hash.slice(1).split('-')[0] || 'home', a = ([id, name]) => `<a href="#${id}" ${id === now ? 'aria-current="page"' : ''}>${name}</a>`;
  menu.innerHTML = `<div class="sheet"><div class="tile-head"><h2>All pages</h2><button type="button" class="btn alt">Close</button></div>${[['Tesla', GROUPS.tesla], ['SpaceX', GROUPS.spacex], ['Money', GROUPS.money], ['More', [...GROUPS.promises, ...GROUPS.companies, ['credits', 'Credits'], ['home', 'Home']]]].map(([t, l]) => `<h3>${t}</h3><div>${l.map(a).join('')}</div>`).join('')}</div>`;
  menu.querySelector('button').onclick = () => menu.close(); menu.showModal();
});
// Both dialogs close on a tap outside or when a link inside is followed; the browser returns focus to the button.
[menu, searchBox].forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('a')) d.close(); }));
