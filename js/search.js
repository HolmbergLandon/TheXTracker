'use strict';
// Search runs in the browser over the data already loaded. Every result links to the exact item.
const searchBox = document.getElementById('search');
let searchIndex, vocabulary, found = [], picked = 0;
// Words as people type them: no accents or punctuation, and one form for names with several.
const tidy = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\bft\b/g, 'fort').replace(/\btwitter\b/g, 'x');
const tight = s => tidy(s).replace(/ /g, '');
function buildIndex() {
  // first: searches for which this result belongs at the top. words: other names it goes by.
  const out = [], add = (kind, title, sub, href, words = '', first = []) => out.push({ kind, title, sub, href, first: first.map(tight), hay: tidy(`${title} ${sub} ${words} ${kind}`), names: tidy(`${title} ${words}`).split(' ').join('') });
  add('Page', 'Home', 'Today’s headline and the latest news', '#home');
  const about = { xai: ['Grok, Colossus, Terafab and the numbers', 'ai artificial intelligence chips data center gpu memphis cursor chip factory fab super intelligence benchmark ranking smartest score', ['xai', 'grok', 'terafab', 'colossus', 'spacexsi', 'spacexai', 'grok 5']], tesla: ['Deliveries, revenue, profit, energy', 'earnings results sales income', ['tesla', 'tesla earnings', 'earnings', 'deliveries']], optimus: ['Tesla’s humanoid robot: versions, factories, price', 'robot robots humanoid tesla bot android hand academy', ['optimus', 'robot', 'tesla bot', 'humanoid']], robotaxi: ['Coverage map, fleet, miles, safety', 'cybercab crash crashes cities cars', ['robotaxi', 'robotaxis', 'cybercab', 'map', 'coverage', 'self driving']], spacex: ['Revenue, Starlink, launches', 'earnings results income', ['spacex', 'spacex earnings']], launches: ['Schedule, countdown, calendar', 'rocket next', ['launch', 'launches', 'next launch', 'calendar']], starship: ['Every ship and booster', 'flights caught', ['starship']], falcon: ['Flights per booster', 'falcon 9 reuse', ['falcon', 'falcon 9']], sites: ['Pads and launch counts', 'launch pads map', ['pads', 'launch sites']], stocks: ['TSLA and SPCX prices, market value', 'market cap share price tsla spcx', ['stock', 'stocks', 'market cap', 'tsla', 'spcx', 'share price']], filings: ['SEC reports, 8-K, 10-Q', 'edgar', ['sec', 'filings']], promises: ['Predictions, a timeline and a quiz', 'quiz game guess', ['promises', 'predictions']], companies: ['Neuralink, The Boring Company, xAI', '', ['companies']] };
  Object.values(GROUPS).flat().forEach(([id]) => add('Page', pageName(id), about[id][0], '#' + id, about[id][1], about[id][2]));
  add('Page', 'Credits', 'Photos, data and licenses', '#credits');
  [['Robotaxi safety', 'Crash reports, and miles without a monitor', '#robotaxi-safety', 'crash crashes accident accidents injury nhtsa', ['crash', 'crashes', 'safety', 'accident']], ['Robotaxi miles', 'The curve of autonomous miles', '#robotaxi-miles', 'mileage graph driven', ['miles', 'mileage']], ['To scale', 'What the big numbers look like', '#home-scale', 'satellites how many visual dots', ['to scale', 'how many']], ['Did it happen?', 'Guess how old predictions turned out', '#promises-quiz', 'quiz game guess', ['quiz', 'game']]].forEach(x => add('Section', ...x));
  D.companies.forEach(c => add('Company', c.name, c.what, `#companies-${slug(c.name)}`, `${c.status} ${c.name.startsWith('xAI') ? 'twitter grok x ai' : ''}`, c.name.startsWith('xAI') ? ['twitter', 'x', 'xai'] : [c.name]));
  allVehicles().forEach(v => add(v.kind === 'ship' ? 'Ship' : 'Booster', v.id, `${STATUS[v.stage][1]}. ${v.note}`, `#starship-${v.id.toLowerCase()}`, `starship ${v.kind} ${v.id.slice(1)} ${v.location || ''}`));
  [...flown()].reverse().forEach(f => add('Flight', `Starship Flight ${f.n}`, `${day(f.date)}. ${f.booster} ${FATE[f.booster_result].toLowerCase()}, ${f.ship} ${FATE[f.ship_result].toLowerCase()}`, `#starship-flight-${f.n}`));
  D.falcon_fleet.boosters.forEach(b => add('Falcon booster', b.id, `${plural(b.flights, 'flight')}${b.last_flight ? `, last on ${day(b.last_flight)}` : ''}`, `#falcon-${b.id.toLowerCase()}`, 'falcon 9'));
  upcoming().forEach(l => add('Launch', l.mission, `Coming, ${dated(l) ? day(ownDay(l)) : launchDate(l).when.join(' ').trim()}. ${l.vehicle}, ${l.site}`, `#launches-${l.id}`, l.note || ''));
  // A recent launch also answers to the longer name the launch history has for it.
  const seen = new Map(D.launch_history.rows.map(r => [r[0] + r[1], r[4]])), listed = new Set(D.launches.recent.map(l => utcDay(l) + l.vehicle));
  D.launches.recent.forEach(l => add('Launch', l.mission, `${day(ownDay(l))}. ${l.vehicle}, ${l.site}`, `#launches-${l.id}`, `${l.note || ''} ${seen.get(utcDay(l) + l.vehicle) || ''}`));
  [...D.launch_history.rows].reverse().filter(r => !listed.has(r[0] + r[1])).forEach(r => add('Launch', r[4], `${day(r[0])}. ${r[1]}, ${D.launch_sites.find(s => s.id === r[2])?.name}`, `#launches-day-${r[0]}`));
  D.spacex_sites.areas.forEach(s => add('Site', s.name, `${s.where}. ${s.text}`, `#sites-${s.id}`, 'spacex map site', [s.name]));
  D.spacex_sites.places.filter(p => p.id !== 'louisiana-port').forEach(p => add('Site', p.name, p.text, `#sites-${p.id}`, 'spacex building factory map', [p.name]));
  D.launch_sites.forEach(s => add('Pad', s.name, s.site, `#sites-${s.id}`, `${s.vehicles.join(' ')} launch pad ${s.name.replace(/^S?LC-/, '')}`, [`pad ${s.name.replace(/^S?LC-/, '')}`, s.name]));
  Object.entries(STATES).forEach(([k, v]) => { const a = D.robotaxi.cities.filter(c => c.state === k); if (a.length) add('Robotaxi areas', v, a.map(c => c.name).join(', '), `#robotaxi-${slug(v)}`, '', [v]); });
  D.robotaxi.cities.forEach(c => add('Robotaxi city', c.name, `${STATES[c.state] || c.state}. ${STATUS[c.status][1]}`, `#robotaxi-${slug(c.name)}`, c.state + ' ' + c.vehicles.join(' ')));
  D.promises.items.forEach(p => add('Promise', p.title, `${p.company}. Target ${p.target_text.toLowerCase().startsWith('no') ? 'not dated' : p.target_text}`, `#promises-${p.id}`, p.text + ' ' + (p.quote || '')));
  D.filings.forEach(f => add('Filing', f.title, `${f.company} ${f.form}, ${day(f.filed)}`, `#filings-${filingId(f)}`, `${f.form} ${f.summary || ''}`));
  return out;
}
// Every word must be somewhere in the entry. Letters and numbers typed together or apart are the same thing: "b 22" is B22, "slc4e" is SLC-4E.
function match(q) {
  const words = tidy(q).split(' ').filter(Boolean), all = words.join(''), hits = [];
  searchIndex.forEach((x, i) => {
    const name = tight(x.title), top = x.first.includes(all), code = /\d/.test(all) && all.length > 1 && x.names.includes(all);
    if (!top && !code && !words.every(w => x.hay.includes(w))) return;
    const t = tidy(x.title), phrase = words.join(' '), whole = w => ` ${x.hay} `.includes(` ${w} `);
    hits.push([(top ? 200 : 0) + (name === all ? 150 : code && name.endsWith(all) ? 90 : t.startsWith(phrase) ? 50 : t.includes(phrase) ? 30 : code ? 25 : 0) + (words.every(whole) ? 20 : 0) + (words.length > 1 && x.hay.includes(words.slice(-2).join(' ')) ? 15 : 0) + (x.kind === 'Page' ? 8 : 0) - i / 1e4, x]);
  });
  return hits.sort((a, b) => b[0] - a[0]).slice(0, 40).map(h => h[1]);
}
// Nothing found: swap each unknown word for the closest one we know, then look again.
function search(q) {
  if (!tidy(q)) return { hits: searchIndex.filter(x => x.kind === 'Page') };
  const hits = match(q); if (hits.length) return { hits };
  vocabulary ??= searchIndex.reduce((m, x) => { x.hay.split(' ').forEach(w => { if (w.length > 3 && !/\d/.test(w)) m.set(w, (m.get(w) || 0) + (x.kind === 'Page' ? 50 : 1)); }); return m; }, new Map());
  const fix = w => { if (w.length < 4 || /\d/.test(w) || searchIndex.some(x => x.hay.includes(w))) return w; const max = w.length < 5 ? 1 : 2; return [...vocabulary].map(([v, n]) => [slips(w, v, max), -n, v]).filter(c => c[0] <= max).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0]?.[2] || w; };
  const said = tidy(q).split(' ').map(fix).join(' ');
  return said === tidy(q) ? { hits } : { hits: match(said), said };
}
function drawResults() {
  const q = searchBox.querySelector('input').value, list = searchBox.querySelector('[role=listbox]'); const r = search(q); found = r.hits; picked = 0;
  list.innerHTML = found.map((x, i) => `<a role="option" id="r${i}" href="${esc(x.href)}" tabindex="-1" aria-selected="${!i}"><span><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></span><em>${esc(x.kind)}</em></a>`).join('');
  searchBox.querySelector('[role=status]').textContent = q.trim() ? found.length ? `${r.said ? `Showing “${r.said}”. ` : ''}${plural(found.length, 'result')}${found.length === 40 ? ', the best ones first' : ''}` : 'Nothing found. Try a ship, a mission, a city or a company.' : 'Pages';
  mark();
}
function mark() { const a = [...searchBox.querySelectorAll('[role=option]')]; a.forEach((e, i) => e.setAttribute('aria-selected', i === picked)); const e = a[picked], i = searchBox.querySelector('input'); e ? i.setAttribute('aria-activedescendant', e.id) : i.removeAttribute('aria-activedescendant'); e?.scrollIntoView({ block: 'nearest' }); }
function openSearch() {
  if (searchBox.open || !D.promises || !D.meta || !main.querySelector('section')) return;
  searchIndex ??= buildIndex();
  searchBox.innerHTML = `<div class="field"><input type="search" role="combobox" aria-expanded="true" aria-controls="results" aria-autocomplete="list" placeholder="B22, Flight 15, Starlink, Texas" aria-label="Search" autocomplete="off" spellcheck="false"><button type="button" class="btn alt">Close</button></div><p role="status"></p><div id="results" role="listbox" aria-label="Results"></div>`;
  const input = searchBox.querySelector('input'); openDialog(searchBox); input.focus(); drawResults();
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
  menu.innerHTML = `<div class="sheet"><div class="tile-head"><h2>All pages</h2><button type="button" class="btn alt">Close</button></div>${[['Tesla', GROUPS.tesla], ['SpaceX', GROUPS.spacex], ['Money', GROUPS.money], ['More', [...GROUPS.xai, ...GROUPS.promises, ...GROUPS.companies, ['credits', 'Credits'], ['home', 'Home']]]].map(([t, l]) => `<h3>${t}</h3><div>${l.map(a).join('')}</div>`).join('')}</div>`;
  menu.querySelector('button').onclick = () => menu.close(); openDialog(menu);
});
// An open dialog has its own history entry, so Back closes it and stays on the page. Following a link inside replaces that entry.
function openDialog(d) { d.showModal(); history.pushState({ k: here, dialog: true }, ''); }
[menu, searchBox].forEach(d => {
  d.addEventListener('click', e => {
    const a = e.target.closest('a'); if (e.target === d) return d.close();
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); savePlace();
    if (a.hash === location.hash) { d.addEventListener('close', () => setTimeout(goAgain, 60), { once: true }); return d.close(); }
    location.replace(a.hash); d.close();
  });
  d.addEventListener('close', () => { if (history.state?.dialog) history.back(); });
});
addEventListener('popstate', () => { if (!history.state?.dialog) [menu, searchBox].forEach(d => d.open && d.close()); });
