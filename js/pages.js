'use strict';
const fmtK = v => v == null ? 'n/a' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.round(v / 1000) + 'K', fmt1 = v => v == null ? 'n/a' : v.toFixed(1);
const pct = s => (s.close - s.prev_close) / s.prev_close * 100;
const move = s => { const p = pct(s); return `<span class="${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '+' : '−'}${Math.abs(p).toFixed(1)}%</span>`; };
const quote = k => { const s = D.stocks[k]; return [`${esc(s.name)} (${k})`, `$${s.close.toFixed(2)}`, `${move(s)} on ${shortDay(s.as_of)}`, '#stocks']; };
const launchDate = l => l.precision === 'time' ? shortDay(new Date(l.net).toLocaleDateString('sv-SE')) : l.precision === 'day' ? shortDay(l.net) : l.precision === 'month' ? new Date(l.net).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short' }) : when(l).slice(0, 2);
const clockTime = l => l.precision === 'time' ? new Date(l.net).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '';
const zone = () => new Date().toLocaleTimeString('en-US', { timeZoneName: 'long' }).split(' ').slice(2).join(' ');
const launchIso = l => l.precision === 'time' ? new Date(l.net).toLocaleDateString('sv-SE') : l.net.slice(0, 10);
const launchRows = a => !a.length ? '<p>Nothing listed for this rocket right now.</p>' : dated(a.map(l => ({ ...l, iso: launchIso(l), open: l.precision !== 'time' && l.precision !== 'day' })), 'month', l => `<div><h4>${esc(l.mission)}</h4>${l.note ? `<p>${esc(l.note)}</p>` : ''}</div><div class="from"><b>${esc(l.vehicle)}</b><span>${esc(l.site)}</span></div><div class="at">${clockTime(l)}</div><div class="st">${pill(l.status)}</div>`, 'flights') + `<p class="src foot">Times are in your time zone${zone() ? ` (${esc(zone())})` : ''}. TBD means only the month or quarter is known. Source: ${sourcesOf(a)}.</p>`;
// Rollouts share one track, so a glance shows how far along each is.
const TRACK = ['planned', 'testing', 'ramping', 'live'];
const rollouts = a => { const pics = a.filter(r => IMG[r.photo]).length >= a.length - 1; return `<div class="cards">${a.map(r => { const at = TRACK.indexOf(r.status === 'delayed' ? 'planned' : r.status); return `<article class="card panel">${pics && r.photo ? photo(r.photo, 'loading="lazy"') : ''}<h3>${esc(r.name)}</h3><p>${esc(r.text)}</p><div class="track" role="img" aria-label="${PILL[r.status][1]}">${TRACK.map((s, i) => `<i class="${i === at ? 'now' : i < at ? 'done' : ''}"></i>`).join('')}</div>${pill(r.status)}${cite(r.src, r.as_of)}${pics && r.photo ? `<p class="src file">File photo: ${credit(r.photo)}</p>` : ''}</article>`; }).join('')}</div>`; };
const versusChart = () => {
  const [a, b] = [D.tesla.quarters, D.spacex.quarters], all = [...new Set([...a, ...b].map(r => r.q))].sort(), src = [...new Set([...a, ...b].map(r => r.src))];
  const view = (tab, title, key) => ({ tab, title, sub: 'n/a means we have no sourced figure for that quarter. A figure with a minus sign is a loss.', kind: 'bars', group: true, fmt: usd, src, rows: all.map(q => ({ label: qName(q), t: a.find(r => r.q === q)?.[key], s: b.find(r => r.q === q)?.[key] })), series: [{ key: 't', name: 'Tesla', color: 'white' }, { key: 's', name: 'SpaceX', color: 'gold' }] });
  return chart('versus', [view('Revenue', 'Revenue by quarter', 'revenue_m'), view('Profit', 'Net income by quarter', 'net_income_m')]);
};
// The daily update names a theme for the headline; img/home.json turns it into one of a few checked photos.
const homePhoto = () => (HOME[D.meta.headline.theme] || HOME.general).photo;
const calLink = l => { const z = d => d.toISOString().replace(/[-:]|\.\d+/g, ''), t = new Date(l.net); return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(l.mission + ' launch')}&dates=${z(t)}/${z(new Date(+t + 36e5))}&location=${encodeURIComponent(l.site)}&details=${encodeURIComponent(l.vehicle + '. Launch times often slip.')}`; };
const covered = () => D.robotaxi_coverage.features.reduce((a, f) => a + f.properties.area_sq_mi, 0);
const driverless = () => D.robotaxi.cities.filter(c => c.status === 'driverless');
const coveredBy = cs => D.robotaxi_coverage.features.filter(f => cs.some(c => c.name === f.properties.city)).reduce((a, f) => a + f.properties.area_sq_mi, 0);
const running = () => D.robotaxi.cities.filter(c => c.status !== 'announced');

const fleetChart = () => {
  const all = D.robotaxi.fleet_history.map(r => ({ ...r, label: day(r.date) })), ranges = [['All', 0], ['30 days', 31]];
  return chart('fleet', [
    { tab: 'Total', title: 'Robotaxis registered in Texas', sub: D.robotaxi.fleet_note, kind: 'area', fmt: num, ranges, rows: all, series: [{ key: 'model_y', name: 'Model Y', color: 'white' }, { key: 'cybercab', name: 'Cybercab', color: 'gold' }, ...(all.some(r => r.unlabeled) ? [{ key: 'unlabeled', name: 'Model not known', color: 'slate' }] : [])] },
    { tab: 'Added', title: 'Added since the count before', sub: 'Counts are about a week apart, but not evenly spaced.', kind: 'bars', flat: true, fmt: v => v == null ? 'n/a' : '+' + num(v), rows: all.slice(1).map((r, i) => ({ label: shortDay(r.date), n: r.total - all[i].total, src: r.src })).slice(-8), series: [{ key: 'n', name: 'Added', color: 'gold' }] }
  ]);
};
function paceChart() {
  const y = thisYear(), p = String(y - 1), cum = yr => { const m = {}; let n = 0; D.launch_history.rows.forEach(r => { if (r[0].startsWith(yr)) m[r[0].slice(5)] = ++n; }); return m; }, a = cum(y), b = cum(p), out = []; let ca = 0, cb = 0; const upTo = D.launch_history.as_of.startsWith(y) ? D.launch_history.as_of.slice(5) : '12-31';
  for (let i = 0; i < 365; i++) { const d = new Date(2025, 0, 1 + i), k = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; ca = a[k] ?? ca; cb = b[k] ?? cb; const f = `2025-${k}`; out.push({ date: f, label: shortDay(f), a: k <= upTo ? ca : null, b: cb }); }
  return chart('pace', [{ title: `Launches in ${y}`, sub: `Running total against ${p}. Falcon 9, Falcon Heavy and Starship.`, kind: 'lines', fmt: num, src: D.launch_history.src, rows: out, tableRows: out.filter((r, i) => i === 364 || out[i + 1].date.endsWith('-01')), series: [{ key: 'b', name: p, color: 'dim' }, { key: 'a', name: y, color: 'gold' }] }]);
}
function monthChart() {
  const y = thisYear(), last = D.launch_history.as_of.startsWith(y) ? +D.launch_history.as_of.slice(5, 7) : 12, out = [...Array(last)].map((_, i) => ({ label: new Date(2025, i, 1).toLocaleDateString('en-US', { month: 'short' }), west: 0, cape: 0, base: 0 }));
  D.launch_history.rows.filter(r => r[0].startsWith(y)).forEach(r => { out[+r[0].slice(5, 7) - 1][r[2].startsWith('starbase') ? 'base' : /Vandenberg/.test(D.launch_sites.find(s => s.id === r[2])?.site) ? 'west' : 'cape']++; });
  return chart('months', [{ title: 'Launches by month', kind: 'bars', flat: true, fmt: num, src: D.launch_history.src, rows: out, series: [{ key: 'west', name: 'Vandenberg', color: 'white' }, { key: 'cape', name: 'Florida', color: 'slate' }, { key: 'base', name: 'Starbase', color: 'gold' }] }]);
}
function safetyChart() {
  const s = D.safety_report, dates = [...new Set(s.cities.flatMap(c => c.weeks.map(w => w[0])))].filter(d => d >= s.period_start.slice(0, 8)).sort();
  const at = (c, d) => c.weeks.filter(w => w[0] <= d).at(-1)?.[1] || 0, view = (tab, cs) => ({ tab, title: 'Total miles with no safety monitor in the car', sub: s.note, kind: 'area', fmt: fmtK, src: s.src, series: [{ key: 'm', name: 'Miles', color: 'gold' }], rows: dates.map(d => ({ date: d, label: `Through the week of ${day(d)}`, m: cs.reduce((a, c) => a + at(c, d), 0) })) });
  return chart('safe', [view('All', s.cities), ...s.cities.map(c => view(c.city, [c]))]);
}
const milesHistory = () => { const h = D.robotaxi_miles.history; return h.length < 3 ? '' : chart('miles', [{ title: 'Tesla’s mile counter, day by day', kind: 'area', fmt: v => (v / 1e6).toFixed(1) + 'M', src: D.robotaxi_miles.src, series: [{ key: 'm', name: 'Miles', color: 'gold' }], rows: h.map(([t, m]) => ({ date: usDay(t), label: day(usDay(t)), m })) }]); };
const paceNote = () => D.robotaxi_miles.pace ? `Measured over the 24 hours to ${shortDay(usDay(D.robotaxi_miles.read_at))}` : 'At Tesla’s stated pace';
const paceStrip = u => strip(u.map(k => [`Per ${k}`, `+${k === 'month' || k === 'year' || k === 'week' ? (pace()[k] / 1e6).toFixed(1) + 'M' : num(pace()[k])}`, 'miles']));

const lastOf = q => k => q.findLast(r => r[k] != null) || q.at(-1);
const SX = [['spacex', 'Overview'], ['starship', 'Starship fleet'], ['falcon', 'Falcon boosters'], ['sites', 'Launch sites']];
const sxTabs = on => `<div class="tabs" role="navigation" aria-label="SpaceX pages">${SX.map(([k, t]) => `<a href="#${k}" ${k === on ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div>`;

const STAGES = [['building', 'Building'], ['stacked', 'Stacked'], ['testing', 'Testing'], ['recovered', 'Flown and recovered'], ['expended', 'Expended']];
const vPhoto = v => [`vehicle-${v.id.toLowerCase()}`, v.id === 'B24' && 'b24', v.kind === 'ship' && ['building', 'stacked', 'testing'].includes(v.stage) && 'ship-bay', v.kind === 'booster' && v.stage === 'recovered' && 'catch', v.kind === 'booster' && v.stage !== 'expended' && 'b24-mono', v.stage === 'recovered' && 'orbit', 'liftoff'].find(k => IMG[k]);
// One square per flight for each half of the rocket, with the totals beside it.
const FATE = [['caught', 'Caught', '✓'], ['splashdown', 'Splashed down', '≈'], ['lost', 'Lost on return', '×'], ['none', 'Destroyed in flight', '×']];
const fateChart = all => {
  const a = all.filter(f => f.launch !== 'planned'), row = (name, id, key) => `<div class="fate"><h3>${name}</h3><ol>${a.map(f => { const t = FATE.find(x => x[0] === f[key]); return t ? `<li><button type="button" class="f-${t[0]}" ${D.starship_fleet.vehicles.some(v => v.id === f[id]) ? `data-go="${esc(f[id])}"` : ''} data-tip="${esc(`Flight ${f.n}, ${day(f.date)}\n${f[id]}: ${t[1].toLowerCase()}`)}" aria-label="${esc(`Flight ${f.n}, ${f[id]}, ${t[1]}`)}"><i>${t[2]}</i></button><span>${+f.n}</span></li>` : ''; }).join('')}</ol><p>${FATE.map(([k, t]) => { const n = a.filter(f => f[key] === k).length; return `<span class="f-${k}"><b>${n}</b> ${t.toLowerCase()}</span>`; }).join('')}</p></div>`;
  return head('How each flight ended', '', 'One square for every Starship flight, oldest to newest.') + `<div class="panel fates">${row('Boosters', 'booster', 'booster_result')}${row('Ships', 'ship', 'ship_result')}<p class="src">Sources: ${sourcesOf(a)}.</p></div>`;
};
const vLink = id => D.starship_fleet.vehicles.some(v => v.id === id) ? `<a href="#starship-${esc(id.toLowerCase())}">${esc(id)}</a>` : esc(id);
// Photos of a single ship or booster mostly live on X and belong to whoever took them, so they are shown as X's own embedded post.
// The stage photo stays until the post has loaded, and for good if X is blocked or the post is gone.
let xLib;
const loadX = () => xLib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://platform.twitter.com/widgets.js'; s.async = true; s.onload = () => twttr.ready(ok); s.onerror = () => { xLib = null; no(new Error('X did not load')); }; document.head.append(s); });
async function showPost(v) {
  const fig = document.querySelector('#viewer figure'), box = fig.querySelector('.post');
  try { const x = await loadX(); if (!box.isConnected) return; const el = await x.widgets.createTweet(v.post_url.split('/').pop(), box, { theme: 'dark', conversation: 'none', dnt: true, align: 'center', width: 440 }); if (el) fig.classList.add('has-post'); } catch { /* the stage photo stays */ }
}
function showVehicle(id, quiet) {
  if (!quiet) try { history.replaceState(null, '', `#starship-${id.toLowerCase()}`); } catch {}
  const v = D.starship_fleet.vehicles.find(x => x.id === id), k = vPhoto(v), at = STAGES.findIndex(s => s[0] === v.stage), own = IMG[k]?.alt.includes(v.kind === 'ship' ? `Ship ${v.id.slice(1)} ` : `Booster ${v.id.slice(1)} `);
  const flight = D.spacex.starship.filter(f => f.ship === v.id || f.booster === v.id);
  document.getElementById('viewer').innerHTML = `<figure>${photo(k)}${v.post_url && !own ? '<div class="post"></div>' : ''}<figcaption>${own ? '' : `Not ${esc(v.id)} itself. `}${credit(k)}${v.post_url ? ` <a class="onx" href="${safe(v.post_url)}">See ${esc(v.id)} on X</a>` : ''}</figcaption></figure><div class="info"><div><p class="src">${v.kind === 'ship' ? 'Starship upper stage' : 'Super Heavy booster'}</p><div class="id">${esc(v.id)}</div></div><ol class="steps ${v.stage === 'expended' ? 'out' : ''}">${[...STAGES.slice(0, 3), v.stage === 'expended' ? STAGES[4] : STAGES[3]].map(([s, t], i) => `<li class="${s === v.stage ? 'now' : i < at ? 'done' : ''}">${t}</li>`).join('')}</ol><p style="font-size:19px;line-height:1.45">${esc(v.note)}</p><dl><dt>Where</dt><dd>${esc(v.location || 'No longer exists')}</dd><dt>Flights</dt><dd>${flight.length ? flight.map(f => `Flight ${f.n}, ${day(f.date)}`).join('<br>') : v.flights ? v.flights : 'None yet'}</dd><dt>Last seen</dt><dd>${day(v.as_of)}</dd><dt>Source</dt><dd><a href="${safe(v.url)}">Starship Desk</a></dd></dl><div class="arrows"><button type="button" data-step="-1" aria-label="Previous vehicle">←</button><button type="button" data-step="1" aria-label="Next vehicle">→</button></div></div>`;
  if (v.post_url && !own) showPost(v);
  document.querySelectorAll('.tile').forEach(t => t.setAttribute('aria-pressed', t.dataset.id === id));
  document.querySelectorAll('[data-step]').forEach(b => { b.onclick = () => { const a = [...document.querySelectorAll('.tile:not([hidden])')].map(t => t.dataset.id); showVehicle(a[(a.indexOf(id) + +b.dataset.step + a.length) % a.length]); document.querySelector(`[data-step="${b.dataset.step}"]`).focus(); }; });
}

const panel = (k, title, text, href, label, nums, art) => `<section class="hero full">${art || photo(k, 'loading="lazy"')}<div class="say"><h2>${title}</h2><p>${text}</p><a class="btn" href="${href}">${label}</a></div>${nums}<p class="cap">${credit(k)}</p></section>`;
const VIEWS = {
  home() {
    const h = D.meta.headline, k = homePhoto(), n = nextLaunch(), f = D.robotaxi.fleet_history.at(-1), v = D.starship_fleet.vehicles, st = s => v.filter(x => x.stage === s).length, c = D.launches.counts;
    return hero(k, esc(h.title), esc(h.text), { cls: 'full home', extra: '<p class="acts"><a class="btn solid" href="#starship">Explore Starship</a><a class="btn" href="#robotaxi">Explore Robotaxi</a></p>', cap: `File photo: ${credit(k)}. News: ${cite(h.src)}`, nums: strip([n ? ['Next launch', `<span data-left>${left(n)}</span>`, esc(n.mission), '#launches'] : null, ['Robotaxis in Texas', num(f.total), 'registered', '#robotaxi'], quote('TSLA'), quote('SPCX')]) }) +
      `<section class="hero full stagebg"><div class="say mid"><p class="over">Miles driven autonomously</p><div class="count" data-miles>${num(milesNow())}</div></div>${car()}<p class="center"><a class="btn" href="#robotaxi">See the coverage map</a></p>${strip([['Per minute', '+' + num(pace().minute), 'miles'], ['Per day', '+' + num(pace().day), 'miles'], ['Driverless areas', driverless().length, `${num(Math.round(coveredBy(driverless())))} square miles`], ['Cybercabs in Texas', num(f.cybercab), 'registered']])}<p class="cap">Counter is an estimate from ${cite('tesla-robotaxi')}. ${credit('cybercab')}, background removed.</p></section>` +
      band(head('What’s new', `<div id="nfilter">${seg('Topic', [['all', 'All'], ...[...new Set(D.updates.map(u => u.topic))].map(t => [t, TOPIC[t]])], 'all')}</div>`) + '<div id="nout"></div>') +
      panel('b24', 'Every Starship, stage by stage', 'From first parts to flown and caught.', '#starship', 'Open the fleet', strip([['Building', st('building')], ['Stacked', st('stacked')], ['Testing', st('testing')], ['Recovered', st('recovered')]])) +
      band(head('Did it happen?', '<a class="btn" href="#promises">All promises and plans</a>', 'Elon Musk said it. Guess how it turned out.') + '<div id="guess"></div>') +
      band(head('By the numbers') + `<div class="two">${fleetChart()}${paceChart()}</div>`) +
      panel(k === 'streak' ? 'falcon-landing' : 'streak', n ? `<span class="nw">${esc(n.mission)}</span>` : 'Launch schedule', n ? `Next launch. ${esc(n.vehicle)} from ${esc(n.site)}, ${when(n)}.</p><div class="clock" data-clock></div><p>` : 'No dated launch right now.', '#launches', 'See the schedule', strip(upcoming().filter(l => l !== n).slice(0, 4).map(l => [launchDate(l), esc(l.mission), esc(l.vehicle), '#launches'])));
  },
  tesla() {
    const t = D.tesla, q = t.quarters, v = quarterView, last = lastOf(q);
    return hero('cybercab-front', 'Tesla', 'Cars, energy and autonomy, by the quarter.', { nums: strip([['Delivered', num(last('deliveries').deliveries), qName(last('deliveries').q)], ['Revenue', usd(last('revenue_m').revenue_m), qName(last('revenue_m').q)], ['Net income', usd(last('net_income_m').net_income_m), qName(last('net_income_m').q)], quote('TSLA')]) }) +
      band(chart('tq', [v('Deliveries', 'Vehicles delivered', 'deliveries', q, fmtK), { tab: 'Revenue', title: 'Revenue', kind: 'bars', fmt: usd, rows: q.map(r => ({ ...r, label: qName(r.q) })), series: [{ key: 'automotive_m', name: 'Cars', color: 'white' }, { key: 'energy_m', name: 'Energy', color: 'gold' }, { key: 'services_m', name: 'Services', color: 'slate' }], sub: 'Cars includes sales, leasing and regulatory credits. Services includes Supercharging, repairs, used cars and insurance.', src: ['tsla-q2-deck', 'tsla-10q-q3'] }, v('Net income', 'Net income', 'net_income_m', q, usd), v('Operating', 'Operating income', 'operating_income_m', q, usd), v('Cash flow', 'Free cash flow', 'free_cash_flow_m', q, usd), v('Storage', 'Energy storage deployed, GWh', 'storage_gwh', q, fmt1), v('FSD', 'FSD subscriptions, millions', 'fsd_subs_m', q, x => x == null ? 'n/a' : x.toFixed(2))])) +
      band(head('Key figures') + facts(t.latest.filter(m => m.id !== 'deliveries')), 'tight') + band(head('Rollouts') + rollouts(t.rollouts), 'tight');
  },
  spacex() {
    const s = D.spacex, q = s.quarters, v = quarterView, last = lastOf(q);
    return hero('approach', 'SpaceX', 'Launch, Starlink and AI.', { nums: strip([[`Launches in ${D.launches.counts.year}`, num(D.launches.counts.total), 'Falcon and Starship', '#launches'], ['Revenue', usd(last('revenue_m').revenue_m), qName(last('revenue_m').q)], ['Starlink', `${fmt1(last('starlink_subs_m').starlink_subs_m)}M`, 'subscribers'], quote('SPCX')]) }) + sxTabs('spacex') +
      band(chart('sq', [{ tab: 'Revenue', title: 'Revenue', sub: '2025 figures include xAI, which SpaceX bought in February 2026. SpaceX has not published Q4 2025 by itself: it is the full year minus the first nine months.', src: ['spcx-q2', 'spcx-10q-q3', 'spcx-prospectus'], kind: 'bars', fmt: usd, rows: q.map(r => ({ ...r, label: qName(r.q) })), series: [{ key: 'connectivity_m', name: 'Starlink', color: 'white' }, { key: 'ai_m', name: 'AI', color: 'gold' }, { key: 'space_m', name: 'Space', color: 'slate' }] }, v('Net income', 'Net income', 'net_income_m', q, usd, 'Q1 2026 is worked out from the six-month total, and Q4 2025 from the full year minus the first nine months.'), v('Subscribers', 'Starlink subscribers, millions', 'starlink_subs_m', q, fmt1), v('Launches', 'Launches by quarter', 'launches', q, x => x == null ? 'n/a' : String(x))])) +
      band(head('Key figures') + facts(s.latest.filter(m => !['launches', 'revenue'].includes(m.id))), 'tight') + band(head('Rollouts') + rollouts(s.rollouts), 'tight');
  },
  starship() {
    const all = D.starship_fleet.vehicles, sf = D.spacex.starship, yr = sf.at(-1).date.slice(0, 4), st = s => all.filter(v => v.stage === s).length;
    return hero('ship-bay', 'Starship fleet', 'S is a ship, B is a booster. Pick one to see where it stands.', { nums: strip([['Building', st('building')], ['Stacked', st('stacked')], ['Testing', st('testing')], ['Recovered', st('recovered')]]) }) + sxTabs('starship') +
      band(head('Ships and boosters', `<div id="kind">${seg('Vehicle type', [['all', 'All', all.length], ['ship', 'Ships', all.filter(v => v.kind === 'ship').length], ['booster', 'Boosters', all.filter(v => v.kind === 'booster').length]], 'all')}</div>`) + `<div class="viewer panel" id="viewer" aria-live="polite"></div><div class="lanes">${STAGES.map(([s, t]) => { const a = all.filter(v => v.stage === s); return `<div class="lane"><h3>${t}<span>${a.length}</span></h3><div>${a.map((v, i) => `<button type="button" class="tile ${s}" data-id="${esc(v.id)}" data-kind="${esc(v.kind)}">${a.findIndex(x => vPhoto(x) === vPhoto(v)) === i ? photo(vPhoto(v), 'loading="lazy"').replace(/alt="[^"]*"/, 'alt=""') : ''}${esc(v.id)}<span>${v.kind === 'ship' ? 'Ship' : 'Booster'}</span></button>`).join('')}</div></div>`; }).join('')}</div><p class="src foot">${cite('starshipdesk', D.starship_fleet.as_of)}. Tile photos show the stage, not that exact vehicle. Pick one for its own photo, where X has one. Only recently expended vehicles are listed.</p>`) +
      band(fateChart(sf)) + band(head('Flight log', '', `${sf.filter(f => f.date.startsWith(yr) && f.launch !== 'planned').length} flights in ${yr}. ${sf.filter(f => f.booster_result === 'caught').length} boosters and ${sf.filter(f => f.ship_result === 'caught').length} ships caught so far.`) + table(['Flight', 'Date', 'Launch', 'Booster', 'Ship', 'Source'], [...sf].reverse().map(f => [`<strong>${+f.n}</strong>`, day(f.date), pill(f.launch), `${pill(f.booster_result)}<small>${vLink(f.booster)}</small>`, `${pill(f.ship_result)}<small>${vLink(f.ship)}</small>`, cite(f.src)]), 'stack log') + '<p class="src foot">“Destroyed in flight” means it was lost before it could try to come back. “Lost on return” means it broke up or hit the water too hard on the way down.</p>', 'tight');
  },
  falcon() {
    const b = D.falcon_fleet.boosters, max = Math.max(...b.map(x => x.flights)), sum = b.reduce((a, x) => a + x.flights, 0), top = b.find(x => x.flights === max), last = [...b].sort((x, y) => (y.last_flight || '') < (x.last_flight || '') ? -1 : 1)[0];
    return hero('falcon-landing', 'Falcon boosters', 'Land, check, fly again.', { nums: strip([['Active', b.length, 'boosters'], ['Flights', num(sum), 'between them'], ['Most flown', max, esc(top.id)], ['Latest to fly', esc(last.id), day(last.last_flight)]]) }) + sxTabs('falcon') +
      band(head('Flights per booster', `<div id="fsort">${seg('Sort by', [['flights', 'Most flown'], ['last', 'Latest flight'], ['id', 'Serial number']], 'flights')}</div>`) + `<div class="bars" id="fbars" data-max="${max}"></div><p class="src foot">${cite(D.falcon_fleet.src, D.falcon_fleet.as_of)}. Boosters with 0 flights are listed as active but have not flown.</p>`);
  },
  sites() {
    const s = D.launch_sites, sorted = [...s].sort((a, b) => padCount(b.id) - padCount(a.id)), n = k => s.filter(x => x.status === k).length;
    return hero('liftoff', 'Launch sites', 'Where every SpaceX rocket leaves from.', { nums: strip([['Active pads', n('active')], ['Being built', n('construction')], ['Busiest pad', padCount(sorted[0].id) ? esc(sorted[0].name) : 'None yet', `${padCount(sorted[0].id)} launches in ${thisYear()}`], [`Launches in ${thisYear()}`, num(D.launches.counts.total)]]) }) + sxTabs('sites') +
      `<div class="mapwrap" id="sitemap"><div class="mapbox"><div class="map"></div></div><div class="side"><button type="button" data-id="" aria-pressed="true"><b>All launch sites</b><span class="n">${num(s.reduce((a, x) => a + padCount(x.id), 0))}</span><span>Bigger marker, more launches</span><span>launches</span></button>${sorted.map(x => `<button type="button" data-id="${esc(x.id)}" aria-pressed="false"><b>${esc(x.name)}</b><span class="n">${num(padCount(x.id))}</span><span>${esc(x.site)}</span>${pill(x.status)}</button>`).join('')}</div></div>` +
      band(monthChart()) + band(head('Pads') + table(['Pad', 'Status', 'Rockets', 'Notes'], sorted.map(x => [`<strong>${esc(x.name)}</strong><small>${esc(x.site)}</small>`, pill(x.status), esc(x.vehicles.join(', ')), `${esc(x.note)} <small>${cite(x.src, x.as_of)}</small>`])), 'tight');
  },
  robotaxi() {
    const r = D.robotaxi, on = running(), cov = Object.fromEntries(D.robotaxi_coverage.features.map(f => [f.properties.city, f.properties])), size = c => cov[c.name]?.area_sq_mi || 0, by = [...r.cities].sort((a, b) => size(b) - size(a)), s = D.safety_report;
    return `<section class="hero stagebg"><div class="say mid"><h1 class="over">Tesla Robotaxi, miles driven autonomously</h1><div class="count" data-miles>${num(milesNow())}</div></div>${car()}${paceStrip(['minute', 'hour', 'day', 'week', 'month', 'year']).replace('strip', 'strip six')}<p class="cap">${paceNote()}. The counter is an estimate, from ${cite('tesla-robotaxi', usDay(D.robotaxi_miles.read_at))}. ${credit('cybercab')}, background removed.</p></section>` +
      band(head('Coverage', '', `${driverless().length} areas driverless, ${on.length - driverless().length} with a safety driver, ${r.cities.length - on.length} announced.`).replace('<div class="head">', '<div class="head">').replace(/<\/div>$/, '<input id="findcity" type="search" placeholder="Find your city" aria-label="Find your city"></div>'), 'pre') +
      `<div class="mapwrap" id="covmap"><div class="mapbox"><div class="map"></div><div class="growth"></div></div><div class="side"><button type="button" data-city="" aria-pressed="true"><b>All areas</b><span class="n">${num(Math.round(covered()))}</span><span>${on.length} running</span><span>square miles</span></button>${by.map(c => `<button type="button" data-city="${esc(c.name)}" aria-pressed="false"><b>${esc(c.name)}</b><span class="n">${size(c) ? num(Math.round(size(c))) : ''}</span>${pill(c.status)}<span>${c.since ? `since ${new Date(localDay(c.since)).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}` : size(c) ? 'sq mi' : ''}</span></button>`).join('')}<p id="nocity" hidden>Not on Tesla’s list yet. ${on.length} areas are running and ${r.cities.length - on.length} are announced.</p></div></div><p class="src under">Outlines: <a href="https://github.com/EwoutH/robotaxi_stats">EwoutH/robotaxi_stats</a> and <a href="https://github.com/Robotaxi-Tracker/robotaxi-service-areas">Robotaxi Tracker</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Outlines took effect between ${shortDay(Object.values(cov).map(c => c.as_of).sort()[0])} and ${day(Object.values(cov).map(c => c.as_of).sort().at(-1))}; pick a city to see its dates. Expansion dates are when Tesla announced them, or when a tracker first saw them. ${Object.values(cov).filter(c => c.exact === false).length} are traced from Tesla’s map images, so edges are approximate. City list: ${cite('tesla-robotaxi', D.tesla_cities.as_of)}.</p>` +
      band(head('Fleet') + facts(r.metrics) + `<div class="gap">${fleetChart()}</div>`) +
      band(head('Safety', '', `Tesla’s own report to ${day(s.as_of)}, then newer federal crash reports. They cover different dates and miles, so they do not match.`) + `<div class="two wide"><div class="stackcol">${safetyChart()}<p class="src foot">A count to ${day(s.as_of)}. The ${(milesNow() / 1e6).toFixed(1)}M at the top is Tesla’s live estimate of all autonomous miles.</p></div><div class="panel vs"><div><h3>Tesla’s count against its human-driver estimate</h3><p>${day(s.period_start)} to ${day(s.as_of)}, ${fmtK(s.total)} miles with no safety monitor. Tesla’s own figures.</p></div>${s.safety.map(x => `<div><span>${esc(x.label)}</span><p><b>${num(x.value)}</b> robotaxi</p><s style="--w:${Math.max(1, x.human_estimate / Math.max(...s.safety.map(z => z.human_estimate)) * 100)}%"></s><p><b>${x.human_estimate}</b> human estimate</p></div>`).join('')}${cite(s.src, s.as_of)}</div></div><div class="gap">${strip([['After dark', fmtK(s.conditions.after_dark), `<i>miles, no monitor</i>${cite(s.src, s.as_of)}`], ['Rush hour', fmtK(s.conditions.rush_hour), `<i>miles, no monitor</i>${cite(s.src, s.as_of)}`], ['Rain', fmtK(s.conditions.rain), `<i>miles, no monitor</i>${cite(s.src, s.as_of)}`]])}</div><div class="gap">${facts(r.safety)}</div>`, 'tight') +
      `${milesHistory() ? band(milesHistory(), 'tight') : ''}` +
      band(head('Every city', `<div id="cfilter">${seg('Status', [['all', 'All', r.cities.length], ['driverless', 'Driverless', r.cities.filter(c => c.status === 'driverless').length], ['cab', 'Has Cybercab', r.cities.filter(c => c.vehicles.includes('Cybercab')).length], ['announced', 'Announced', r.cities.length - on.length]], 'all')}</div>`) + '<div id="cities"></div>', 'tight') +
      band(head('Milestones') + news([...r.timeline].reverse()), 'tight');
  },
  launches() {
    const n = nextLaunch(), c = D.launches.counts, y = thisYear();
    return `<section class="hero full">${photo('streak', 'fetchpriority="high"')}<div class="say">${n ? `<p class="over">Next launch</p><h1>${esc(n.mission)}</h1><div class="clock" data-clock></div><a class="btn" href="${calLink(n)}" target="_blank" rel="noopener">Add to Google Calendar</a>` : '<h1>No dated launch right now</h1>'}</div>${n ? strip([['Rocket', esc(n.vehicle)], ['From', esc(n.site.split(',')[0]), esc(n.site.split(',').slice(1).join(',').trim())], ['Lifts off', new Date(n.net).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }), `${new Date(n.net).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}, your time`], ['Status', PILL[n.status][1], 'Times often slip']]) : ''}<p class="cap">${credit('streak')}</p></section>` +
      band(head('Up next', `<div id="lfilter">${seg('Rocket', [['all', 'All'], ...[...new Set(D.launches.upcoming.map(l => l.vehicle))].map(v => [v, v])], 'all')}</div>`) + '<div id="lout"></div>') +
      band(head(`${y} so far`) + strip([['Launches', num(c.total), c.failures ? `${num(c.failures)} failed` : 'None failed'], ['Falcon 9', num(c.falcon_9)], ['Falcon Heavy', num(c.falcon_heavy)], ['Starship', num(c.starship)]]) + `<div class="panel gap"><div class="fh"><h3>Every launch day</h3><div id="year">${seg('Year', [[y, y], [String(y - 1), String(y - 1)]], y)}</div></div><div id="cal">${calendar(y)}</div></div><div class="two gap">${paceChart()}${monthChart()}</div>`, 'tight') + band(head('Just flown') + launchRows(D.launches.recent.slice(0, 8)), 'tight');
  },
  stocks() {
    const [a, b] = [D.tesla.quarters, D.spacex.quarters], q = a.findLast(r => r.revenue_m != null && b.some(x => x.q === r.q && x.revenue_m != null))?.q, both = f => [a, b].map(s => f(s.find(r => r.q === q), s[s.findIndex(r => r.q === q) - 1])), ch = (r, p) => p?.revenue_m ? `${r.revenue_m >= p.revenue_m ? '+' : '−'}${Math.abs((r.revenue_m - p.revenue_m) / p.revenue_m * 100).toFixed(0)}%` : 'n/a';
    const report = (k, page, pic, all) => { const v = D.stocks[k], r = all.findLast(x => x.revenue_m != null), line = (label, value, from) => `<div><dt>${label}</dt><dd>${value}</dd><dd class="src">${from}</dd></div>`; return `<article class="${page}">${photo(pic, 'fetchpriority="high"')}<div class="tick"><h2><a href="#${page}">${esc(v.name)}</a></h2><span class="tag">${esc(v.exchange)}: ${esc(k)}</span></div><p class="price">$${v.close.toFixed(2)}</p><p class="move">${move(v)} from the day before</p><dl>${line('Closing price from', shortDay(v.as_of), cite(v.src))}${line('Market value', `$${(v.market_cap / 1e12).toFixed(2)}T`, cite(v.market_cap_src, v.market_cap_as_of))}${line(`Revenue, ${qName(r.q)}`, usd(r.revenue_m), cite(r.src))}${line(`Net income, ${qName(r.q)}`, usd(r.net_income_m), cite(r.src))}</dl></article>`; };
    return `<section class="duo"><h1>Stocks</h1><div>${report('TSLA', 'tesla', 'cybercab-front', a)}${report('SPCX', 'spacex', 'approach', b)}</div><p class="cap">${credit('cybercab-front')}. ${credit('approach')}.</p></section>` + band(head('Price charts') +
      `<div class="two">${Object.entries(D.stocks).map(([k, v]) => `<div class="panel"><h3>${esc(v.name)} <small>${esc(v.exchange)}: ${esc(k)}</small></h3>${v.note ? `<p class="src">${esc(v.note)}</p>` : ''}<div class="tv" data-tv="${esc(v.exchange)}:${esc(k)}"></div></div>`).join('')}</div>`) +
      (q ? band(head('Side by side', '', 'Tesla and SpaceX, quarter by quarter.') + versusChart() + `<h3 class="gap">${qName(q)}</h3><table class="versus"><thead><tr><th scope="col"></th><th scope="col"><a href="#tesla">Tesla</a></th><th scope="col"><a href="#spacex">SpaceX</a></th></tr></thead><tbody>${[['Revenue', both(r => usd(r.revenue_m))], ['On the quarter before', both(ch)], ['Net income', both(r => usd(r.net_income_m))]].map(([l, v]) => `<tr><th scope="row">${l}</th>${v.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="src foot">${cite(a.find(r => r.q === q).src)}, ${cite(b.find(r => r.q === q).src)}</p>`, 'tight') : '');
  },
  filings() {
    const forms = [...new Set(D.filings.map(f => f.form))].sort();
    return hero('b24-mono', 'SEC filings', 'Tesla and SpaceX, newest first.', { cls: 'low' }) + band(`<div class="tools"><input id="f-q" type="search" placeholder="Search filings" aria-label="Search filings"><select id="f-c" aria-label="Company"><option value="">Both companies</option><option>Tesla</option><option>SpaceX</option></select><select id="f-f" aria-label="Form"><option value="">All forms</option>${forms.map(f => `<option>${esc(f)}</option>`).join('')}</select></div><div id="f-out"></div><p class="src foot">Selected filings. Full lists on EDGAR: <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1318605">Tesla</a>, <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1181412">SpaceX</a>.</p>`);
  },
  companies() {
    return hero('orbit', 'More companies', 'The rest of Elon Musk’s businesses.', { cls: 'low' }) + band(`<div class="cards">${D.companies.map(c => `<article class="card panel"><p class="over">${esc(c.what)}</p><h3><a href="${safe(c.link)}">${esc(c.name)}</a></h3><p>${esc(c.status)}</p>${cite(c.src, c.as_of)}</article>`).join('')}</div>`);
  },
  promises: promisesPage,
  credits() {
    return hero('orbit', 'Credits', 'Photos are cropped, toned and compressed. NASA photos do not imply NASA endorses this site.', { cls: 'low' }) + band(table(['Photo', 'By', 'License'], Object.values(IMG).map(p => [`<a href="${safe(p.url)}">${esc(p.alt)}</a>${p.changes ? `<small>${esc(p.changes)}</small>` : ''}`, esc(p.credit), esc(p.license)])) + `<p class="foot">Robotaxi outlines from <a href="https://github.com/EwoutH/robotaxi_stats">EwoutH/robotaxi_stats</a> and <a href="https://robotaxitracker.com">Robotaxi Tracker</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Starship status from <a href="https://starshipdesk.com/vehicles/">Starship Desk</a>. Launch data from <a href="https://thespacedevs.com/">The Space Devs</a>. Base map from <a href="https://www.naturalearthdata.com/">Natural Earth</a>, drawn with MapLibre. Typeface: Geist, by Vercel. Most quotes on the Promises page from <a href="https://twoweeks.lol">twoweeks.lol</a>, CC BY 4.0, shortened.</p>`);
  }
};

// Page behavior, run after each view is on screen.
const onSeg = (id, fn) => { const box = document.getElementById(id); box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; press(box, b.dataset.v); fn(b.dataset.v); }); };
const LEAD = { launch: ['liftoff', 'approach'], spacex: ['approach'], robotaxi: ['cybercab-front'], tesla: ['cybercab-front'] };
const WIRE = {
  promises: wirePromises,
  home() {
    let all = false, topic = 'all'; const out = document.getElementById('nout'), go = () => { const a = D.updates.filter(u => topic === 'all' || u.topic === topic), n = all ? a.length : 6; out.innerHTML = `<div class="cards news">${a.slice(0, n).map((u, i) => { const k = !i && topic === 'all' && LEAD[u.topic]?.find(p => p !== homePhoto()); return `<article class="card panel${k ? ' lead' : ''}">${k ? photo(k) : ''}<p class="src"><span class="tag">${TOPIC[u.topic]}</span>${rowDay(u.date)}</p><h3>${headline(u)}</h3><p>${esc(u.text)}</p>${cite(u.src)}${k ? `<p class="src file">File photo: ${credit(k)}</p>` : ''}</article>`; }).join('')}</div>${a.length > n ? `<p class="center"><button type="button" class="btn">Show all ${a.length}</button></p>` : ''}`; const b = out.querySelector('button'); if (b) b.onclick = () => { all = true; go(); out.querySelectorAll('.card')[6]?.querySelector('a')?.focus(); }; };
    onSeg('nfilter', t => { topic = t; go(); }); go(); guessCard(document.getElementById('guess'));
  },
  starship(arg) {
    onSeg('kind', k => { const t = [...document.querySelectorAll('.tile')]; t.forEach(x => { x.hidden = k !== 'all' && x.dataset.kind !== k; }); document.querySelectorAll('.lane').forEach(l => { l.querySelector('h3 span').textContent = l.querySelectorAll('.tile:not([hidden])').length; }); const p = document.querySelector('.tile[aria-pressed=true]'); if (p.hidden) showVehicle(t.find(x => !x.hidden).dataset.id); });
    main.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { showVehicle(b.dataset.go); document.getElementById('viewer').scrollIntoView({ block: innerWidth <= 1000 ? 'start' : 'nearest', behavior: still ? 'auto' : 'smooth' }); }; });
    document.querySelectorAll('.tile').forEach(t => { t.onclick = () => { showVehicle(t.dataset.id); document.getElementById('viewer').scrollIntoView({ block: innerWidth <= 1000 ? 'start' : 'nearest', behavior: still ? 'auto' : 'smooth' }); }; });
    const vs = D.starship_fleet.vehicles, want = vs.find(v => v.id.toLowerCase() === arg);
    showVehicle((want || vs.find(v => v.id === 'B24') || vs[0]).id, true); if (want) document.getElementById('viewer').scrollIntoView();
    main.querySelectorAll('td a[href^="#starship-"]').forEach(a => a.addEventListener('click', e => { if (a.hash === location.hash) { e.preventDefault(); document.getElementById('viewer').scrollIntoView(); } }));
  },
  falcon() {
    const box = document.getElementById('fbars'), go = k => { box.innerHTML = [...D.falcon_fleet.boosters].sort((a, b) => k === 'id' ? (a.id < b.id ? -1 : 1) : k === 'last' ? ((b.last_flight || '') < (a.last_flight || '') ? -1 : 1) : b.flights - a.flights).map(b => `<button type="button" data-tip="${esc(`${b.id}\n${b.flights} flights, ${b.landings} landings\n${b.last_flight ? 'Last flew ' + day(b.last_flight) : 'Not flown yet'}`)}"><span>${esc(b.id)}</span><s style="width:${b.flights / box.dataset.max * 100}%"></s><em><b>${+b.flights}</b>${b.last_flight ? ` last ${shortDay(b.last_flight)}${b.last_flight.slice(0, 4) !== D.falcon_fleet.as_of.slice(0, 4) ? ' ’' + b.last_flight.slice(2, 4) : ''}` : ''}</em></button>`).join(''); };
    onSeg('fsort', go); go('flights');
  },
  sites() { const r = document.getElementById('sitemap'); sitesMap(r).catch(mapFail(r.querySelector('.map'))); },
  robotaxi() {
    const r = document.getElementById('covmap'); coverageMap(r).catch(mapFail(r.querySelector('.map')));
    const cov = Object.fromEntries(D.robotaxi_coverage.features.map(f => [f.properties.city, f.properties]));
    const go = k => { document.getElementById('cities').innerHTML = table(['Area', 'Status', 'Size', 'Open since', 'Vehicles', 'Notes'], D.robotaxi.cities.filter(c => k === 'all' || c.status === k || (k === 'cab' && c.vehicles.includes('Cybercab'))).map(c => [`<strong>${esc(c.name)}</strong>, ${esc(c.state)}`, pill(c.status), cov[c.name] ? `<span class="nw">${num(Math.round(cov[c.name].area_sq_mi))} sq mi</span>` : '', c.since ? `<span class="nw">${day(c.since)}</span>` : '', c.vehicles.map(v => `<span class="nw">${esc(v)}</span>`).join(', '), esc(c.note)]), 'stack area') + `<p class="src foot">Sources: ${sourcesOf(D.robotaxi.cities)}. Checked up to ${day(D.robotaxi.cities.map(c => c.as_of).sort().at(-1))}. The map has the date of every expansion.</p>`; };
    onSeg('cfilter', go); go('all');
    const find = document.getElementById('findcity'); find.addEventListener('input', () => { const q = find.value.trim().toLowerCase(); let hits = 0; r.querySelectorAll('.side button').forEach(b => { const c = D.robotaxi.cities.find(x => x.name === b.dataset.city), ok = !q || (!!c && `${c.name}, ${c.state}`.toLowerCase().includes(q)); b.hidden = !ok; hits += ok; }); document.getElementById('nocity').hidden = hits > 0; });
    find.addEventListener('keydown', e => { if (e.key === 'Enter') r.querySelector('.side button:not([hidden])')?.click(); });
  },
  launches() {
    const late = () => { const c = document.querySelector('#cal .scroll'); if (c && document.querySelector('#year [aria-pressed=true]').dataset.v === thisYear() && +D.launch_history.as_of.slice(5, 7) > 5) c.scrollLeft = c.scrollWidth; }; late();
    const go = v => { document.getElementById('lout').innerHTML = launchRows(upcoming().filter(l => v === 'all' || l.vehicle === v)); };
    onSeg('lfilter', go); go('all'); onSeg('year', y => { document.getElementById('cal').innerHTML = calendar(y); late(); });
  },
  stocks() { main.querySelectorAll('[data-tv]').forEach(priceChart); },
  filings() { listFilings(); main.querySelectorAll('.tools > *').forEach(e => e.addEventListener('input', listFilings)); }
};
function listFilings() {
  const v = i => document.getElementById(i).value, q = v('f-q').toLowerCase(), c = v('f-c'), f = v('f-f');
  const a = D.filings.filter(x => (!c || x.company === c) && (!f || x.form === f) && (!q || `${x.title} ${x.summary || ''} ${x.form} ${x.company}`.toLowerCase().includes(q)));
  document.getElementById('f-out').innerHTML = a.length ? rows(a.map(x => ({ iso: x.filed, title: `<a href="${safe(x.url)}">${esc(x.title)}</a>`, text: `${esc(x.company)}${x.summary ? '. ' + esc(x.summary) : ''}`, end: `<span class="tag">${esc(x.form)}</span>` }))) : '<p>No filings match. Clear the search or pick another form.</p>';
}
function priceChart(box) {
  const s = document.createElement('script'), w = document.createElement('div');
  s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js'; s.async = true; s.onerror = () => { box.className = 'tv no'; box.innerHTML = '<p>The live price chart could not load here.</p>'; };
  s.textContent = JSON.stringify({ symbols: [[box.dataset.tv + '|6M']], width: '100%', height: '100%', locale: 'en', colorTheme: 'dark', isTransparent: true, chartType: 'area' });
  w.className = 'tradingview-widget-container'; w.style.cssText = 'width:100%;height:100%'; w.innerHTML = '<div class="tradingview-widget-container__widget"></div>'; w.append(s); box.append(w);
}

const resize = new ResizeObserver(es => es.forEach(e => draw(e.target)));
const NAV = { starship: 'spacex', falcon: 'spacex', sites: 'spacex' };
let first = true, shownNext;
function show() {
  const [id, arg] = location.hash.slice(1).split('-'), v = Object.hasOwn(VIEWS, id) ? id : 'home';
  resize.disconnect(); hideTip(); main.innerHTML = VIEWS[v]();
  const nav = NAV[v] || v, link = document.querySelector(`nav a[href="#${nav}"]`);
  document.title = v === 'home' ? 'TheXTracker' : `${SX.find(s => s[0] === v && v !== 'spacex')?.[1] || link?.textContent.replace('More', 'Other companies') || 'Credits'} | TheXTracker`;
  document.querySelectorAll('nav a').forEach(a => a === link ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  main.querySelectorAll('[data-fig]').forEach(f => {
    const c = charts[f.dataset.fig]; fillChart(f); resize.observe(f.querySelector('svg'));
    f.querySelectorAll('.seg').forEach(s => s.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; press(s, b.dataset.v); if (s.hasAttribute('data-range')) c.range = +b.dataset.v; else { c.tab = +b.dataset.v; const r = f.querySelector('[data-range]'); if (r) r.style.display = c.views[c.tab].ranges ? '' : 'none'; } fillChart(f); }));
  });
  shownNext = nextLaunch()?.id;
  if (!first) { scrollTo(0, 0); main.focus({ preventScroll: true }); } first = false;
  WIRE[v]?.(arg); tick();
  document.querySelectorAll('nav [aria-current], .tabs [aria-current]').forEach(a => { const p = a.parentNode; p.scrollLeft = a.offsetLeft - p.offsetLeft - (p.clientWidth - a.offsetWidth) / 2; });
  fade();
}
// The next launch has passed: draw the page again, but keep the visitor's place and choices.
function refresh() {
  const y = scrollY, inside = main.contains(document.activeElement), kept = [...main.querySelectorAll('.seg')].map(s => s.querySelector('[aria-pressed=true]')?.dataset.v);
  first = true; show();
  main.querySelectorAll('.seg').forEach((s, i) => { const b = [...s.children].find(x => x.dataset.v === kept[i]); if (b?.getAttribute('aria-pressed') === 'false') b.click(); });
  if (inside) main.focus({ preventScroll: true }); scrollTo(0, y);
}
function tick() {
  const n = nextLaunch();
  if (n?.id !== shownNext && document.querySelector('[data-left],[data-clock]')) { refresh(); return; }
  if (!n) return; const s = Math.max(0, (new Date(n.net) - Date.now()) / 1000 | 0);
  document.querySelectorAll('[data-left]').forEach(e => { e.textContent = left(n); });
  document.querySelectorAll('[data-clock]').forEach(e => { e.innerHTML = [['days', s / 86400 | 0], ['hours', s % 86400 / 3600 | 0], ['min', s % 3600 / 60 | 0], ['sec', s % 60]].map(([u, v]) => `<div><b>${String(v).padStart(2, '0')}</b><span>${u}</span></div>`).join(''); });
}
document.querySelector('.skip').addEventListener('click', e => { e.preventDefault(); main.focus(); main.scrollIntoView(); });
document.addEventListener('scroll', e => { if (e.target.classList?.contains('seg')) fade(); }, true); addEventListener('resize', fade);
addEventListener('scroll', () => document.body.classList.toggle('moved', scrollY > 30), { passive: true });
const FILES = ['meta', 'sources', 'updates', 'stocks', 'tesla', 'spacex', 'robotaxi', 'launches', 'filings', 'companies', 'starship_fleet', 'falcon_fleet', 'launch_sites', 'launch_history', 'robotaxi_coverage', 'coverage_history', 'robotaxi_miles', 'safety_report', 'tesla_cities', 'promises'];
const get = async p => { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(p); return r.json(); };
Promise.all([get('img/photos.json').then(p => Object.assign(IMG, p)), get('img/home.json').then(p => Object.assign(HOME, p)), ...FILES.map(async f => { D[f] = await get(`data/${f}.json`); })]).then(() => {
  document.getElementById('stamp').textContent = `Data last updated ${new Date(D.meta.updated).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}.`;
  addEventListener('hashchange', show); show();
  setInterval(tick, 1000); tick();
  setInterval(() => { const m = num(milesNow()); document.querySelectorAll('[data-miles]').forEach(e => { e.textContent = m; }); }, 200);
}).catch(e => { console.error(e); main.innerHTML = '<p class="band">The data could not be loaded. Reload the page to try again.</p>'; });
