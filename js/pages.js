'use strict';
const fmtK = v => v == null ? 'n/a' : Math.round(v / 1000) + 'k', fmt1 = v => v == null ? 'n/a' : v.toFixed(1), last = (k, f) => r => f(r.filter(x => x[k] != null).at(-1)?.[k]);
const pct = s => (s.close - s.prev_close) / s.prev_close * 100;
const move = s => { const p = pct(s); return `<span class="${p >= 0 ? 'up' : 'down'}">${p >= 0 ? 'Up' : 'Down'} ${Math.abs(p).toFixed(1)}%</span>`; };
const launchRows = a => table(['When', 'Mission', 'Rocket', 'From', 'Status'], a.map(l => [when(l), `<strong>${esc(l.mission)}</strong>${l.note ? `<small>${esc(l.note)}</small>` : ''}<small>${cite(l.src)}</small>`, esc(l.vehicle), esc(l.site), pill(l.status)]));
const rollouts = a => `<div class="cards">${a.map(r => `<article class="card">${r.photo ? photo(r.photo, 'loading="lazy"') : ''}${pill(r.status)}<h3>${esc(r.name)}</h3><p>${esc(r.text)}</p>${cite(r.src, r.as_of)}</article>`).join('')}</div>`;

const fleetChart = () => {
  const rows = D.robotaxi.fleet_history.map(r => ({ ...r, label: day(r.date) })), ranges = [['All', 0], ['30 days', 31], ['14 days', 14]];
  const weekly = rows.slice(1).map((r, i) => ({ label: shortDay(r.date), n: r.total - rows[i].total, src: r.src })).slice(-8);
  return chart('fleet', [
    { tab: 'Total', title: 'Tesla robotaxis registered in Texas', sub: D.robotaxi.fleet_note, kind: 'area', fmt: num, ranges, headline: r => num(r.at(-1).total), rows, series: [{ key: 'model_y', name: 'Model Y', color: 'blue' }, { key: 'cybercab', name: 'Cybercab', color: 'gold' }, ...(rows.some(r => r.unlabeled) ? [{ key: 'unlabeled', name: 'Model not known', color: 'teal' }] : [])] },
    { tab: 'Added', title: 'Vehicles added since the count before', sub: 'Counts are about a week apart, but not evenly spaced.', kind: 'bars', fmt: num, headline: r => '+' + num(r.at(-1).n), rows: weekly, series: [{ key: 'n', name: 'Added', color: 'white' }] }
  ]);
};
function paceChart() {
  const y = D.launch_history.as_of.slice(0, 4), p = String(y - 1), cum = yr => { const m = {}; let n = 0; D.launch_history.rows.forEach(r => { if (r[0].startsWith(yr)) m[r[0].slice(5)] = ++n; }); return m; }, a = cum(y), b = cum(p), rows = []; let ca = 0, cb = 0;
  for (let i = 0; i < 365; i++) { const d = new Date(2025, 0, 1 + i), k = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; ca = a[k] ?? ca; cb = b[k] ?? cb; const f = `2025-${k}`; rows.push({ date: f, label: shortDay(f), a: k <= D.launch_history.as_of.slice(5) ? ca : null, b: cb }); }
  return chart('pace', [{ title: `Launches so far in ${y}`, sub: `Running total, against ${p}. Falcon 9, Falcon Heavy and Starship.`, kind: 'lines', fmt: num, src: D.launch_history.src, headline: () => num(ca), rows, tableRows: rows.filter((r, i) => i === 364 || rows[i + 1].date.endsWith('-01')), series: [{ key: 'b', name: p, color: 'dim' }, { key: 'a', name: y, color: 'gold' }] }]);
}
function monthChart() {
  const y = D.launch_history.as_of.slice(0, 4), g = [['slc-4e', 'Vandenberg'], ['cape', 'Florida'], ['starbase', 'Starbase']], rows = [...Array(12)].map((_, i) => ({ label: new Date(2025, i, 1).toLocaleDateString('en-US', { month: 'short' }), 'slc-4e': 0, cape: 0, starbase: 0 }));
  D.launch_history.rows.filter(r => r[0].startsWith(y)).forEach(r => { rows[+r[0].slice(5, 7) - 1][r[2].startsWith('starbase') ? 'starbase' : r[2] === 'slc-4e' ? 'slc-4e' : 'cape']++; });
  return chart('months', [{ title: `Launches by month and site, ${y}`, kind: 'bars', fmt: num, src: D.launch_history.src, rows, series: [{ key: 'slc-4e', name: g[0][1], color: 'blue' }, { key: 'cape', name: g[1][1], color: 'gold' }, { key: 'starbase', name: g[2][1], color: 'teal' }] }]);
}

const SX = [['spacex', 'Overview'], ['starship', 'Starship fleet'], ['falcon', 'Falcon boosters'], ['sites', 'Launch sites']];
const sxTabs = on => `<div class="tabs" role="navigation" aria-label="SpaceX pages">${SX.map(([k, t]) => `<a href="#${k}" ${k === on ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div>`;

const STAGES = [['building', 'Building'], ['stacked', 'Stacked'], ['testing', 'Testing'], ['recovered', 'Flown and recovered'], ['expended', 'Expended']];
const vPhoto = v => [`vehicle-${v.id.toLowerCase()}`, v.id === 'B24' && 'b24', v.kind === 'ship' && ['building', 'stacked', 'testing'].includes(v.stage) && 'ship-bay', v.kind === 'booster' && v.stage === 'recovered' && 'catch', v.kind === 'booster' && v.stage !== 'expended' && 'b24-mono', v.stage === 'recovered' && 'orbit', 'liftoff'].find(k => IMG[k]);
function showVehicle(id) {
  const v = D.starship_fleet.vehicles.find(x => x.id === id), k = vPhoto(v), at = STAGES.findIndex(s => s[0] === v.stage), own = IMG[k]?.alt.includes(v.kind === 'ship' ? `Ship ${v.id.slice(1)} ` : `Booster ${v.id.slice(1)} `);
  const flight = D.spacex.starship.filter(f => f.ship === v.id || f.booster === v.id);
  document.getElementById('viewer').innerHTML = `<figure>${photo(k)}<figcaption>${own ? '' : `Not ${esc(v.id)} itself. `}${credit(k)}</figcaption></figure><div class="info"><div><p class="src">${v.kind === 'ship' ? 'Starship upper stage' : 'Super Heavy booster'}</p><div class="id">${esc(v.id)}</div></div><ol class="steps ${v.stage === 'expended' ? 'out' : ''}">${[...STAGES.slice(0, 3), v.stage === 'expended' ? STAGES[4] : STAGES[3]].map(([s, t], i) => `<li class="${s === v.stage ? 'now' : i < at ? 'done' : ''}">${t}</li>`).join('')}</ol><p style="font-size:19px;line-height:1.45">${esc(v.note)}</p><dl><dt>Where</dt><dd>${esc(v.location || 'No longer exists')}</dd><dt>Flights</dt><dd>${flight.length ? flight.map(f => `Flight ${f.n}, ${day(f.date)}`).join('<br>') : v.flights ? v.flights : 'None yet'}</dd><dt>Last seen</dt><dd>${day(v.as_of)}</dd><dt>Source</dt><dd><a href="${safe(v.url)}">Starship Desk</a></dd></dl><div class="arrows"><button type="button" data-step="-1" aria-label="Previous vehicle">←</button><button type="button" data-step="1" aria-label="Next vehicle">→</button></div></div>`;
  document.querySelectorAll('.tile').forEach(t => t.setAttribute('aria-pressed', t.dataset.id === id));
  document.querySelectorAll('[data-step]').forEach(b => { b.onclick = () => { const a = [...document.querySelectorAll('.tile:not([hidden])')].map(t => t.dataset.id); showVehicle(a[(a.indexOf(id) + +b.dataset.step + a.length) % a.length]); document.querySelector(`[data-step="${b.dataset.step}"]`).focus(); }; });
}

const VIEWS = {
  home() {
    const h = D.meta.headline, n = nextLaunch(), f = D.robotaxi.fleet_history.at(-1), st = D.stocks, run = D.robotaxi.cities.filter(c => c.status !== 'announced'), area = D.robotaxi_coverage.features.filter(c => c.properties.shape !== 'earlier').reduce((a, c) => a + c.properties.area_sq_mi, 0);
    const q = k => `<a href="#stocks"><span>${esc(st[k].name)} (${k})</span><b>$${st[k].close.toFixed(2)}</b><span>${move(st[k])} on ${shortDay(st[k].as_of)}</span></a>`;
    return `<section class="hero home">${photo('catch', 'fetchpriority="high"')}<h1>${esc(h.title)}</h1><p>${esc(h.text)}</p><p><a class="btn" style="margin:8px 0 0" href="#starship">See every ship and booster</a></p>
      <div class="stats">${n ? `<a href="#launches"><span>Next launch, ${esc(n.mission)}</span><b data-left>${left(n)}</b><span>${when(n)}</span></a>` : '<a href="#launches"><span>Next launch</span><b>Not set</b><span>See the schedule</span></a>'}<a href="#launches"><span>SpaceX launches in ${D.launches.counts.year}</span><b>${num(D.launches.counts.total)}</b><span>${D.launches.counts.failures ? num(D.launches.counts.failures) + ' failed' : 'None failed'}</span></a>${q('TSLA')}${q('SPCX')}</div><p class="cap" style="margin:0 0 18px">${credit('catch')}. Headline source: ${cite(h.src)}</p></section>
    <section class="stage"><div class="row"><div><h2>${num(f.cybercab)} Cybercabs are registered in Texas</h2><p class="lead">Tesla’s robotaxi service runs in ${run.length} areas and covers about ${num(Math.round(area / 10) * 10)} square miles.</p><p style="margin-top:26px"><a class="btn" href="#robotaxi">Open the coverage map</a></p></div><div class="car">${photo('cybercab')}${photo('cybercab', 'aria-hidden="true"').replace(/alt="[^"]*"/, 'alt=""')}</div></div><p class="src" style="margin-top:clamp(60px,9vw,130px);position:relative">${credit('cybercab')}, background removed.</p></section>` +
    band(`<div class="two"><div>${fleetChart()}</div><div>${paceChart()}</div></div>`) +
    band(`<div class="two"><div>${head('What changed')}${feed(D.updates.slice(0, 5))}</div><div>${head('Next on the pad', '<a href="#launches">Full schedule</a>')}<ul class="feed">${upcoming().slice(0, 5).map(l => `<li><h3>${esc(l.mission)}</h3><p>${esc(l.vehicle)} from ${esc(l.site)}. ${esc(l.note)}</p><small>${when(l)}, </small>${cite(l.src)}</li>`).join('')}</ul></div></div>`, 'tight');
  },
  tesla() {
    const t = D.tesla, q = t.quarters, v = quarterView;
    return hero('cybercab-front', 'Tesla', 'Quarterly numbers and where each product stands.') + band(stats(t.latest)) +
      band(chart('tq', [v('Deliveries', 'Vehicles delivered', 'deliveries', q, fmtK), v('Revenue', 'Revenue', 'revenue_m', q, usd), v('Net income', 'Net income', 'net_income_m', q, usd), v('Operating income', 'Operating income', 'operating_income_m', q, usd), v('Free cash flow', 'Free cash flow', 'free_cash_flow_m', q, usd), v('Storage', 'Energy storage deployed, GWh', 'storage_gwh', q, fmt1), v('FSD', 'Active FSD subscriptions, millions', 'fsd_subs_m', q, x => x == null ? 'n/a' : x.toFixed(2))].map(x => ({ ...x, headline: last(x.series[0].key, x.fmt) }))), 'tight') +
      band(head('Rollouts') + rollouts(t.rollouts), 'tight');
  },
  spacex() {
    const s = D.spacex, q = s.quarters, v = quarterView;
    return sxTabs('spacex') + hero('approach', 'SpaceX', 'Launch, Starlink and AI. A public company since June 12, 2026.') + band(stats(s.latest)) +
      band(chart('sq', [{ tab: 'Revenue', title: 'Revenue by segment', sub: '2025 figures include xAI, which SpaceX bought in February 2026.', kind: 'bars', fmt: usd, headline: r => usd(r.at(-1).revenue_m), rows: q.map(r => ({ ...r, label: qName(r.q) })), series: [{ key: 'connectivity_m', name: 'Connectivity (Starlink)', color: 'blue' }, { key: 'ai_m', name: 'AI', color: 'gold' }, { key: 'space_m', name: 'Space', color: 'teal' }] }, ...[v('Net income', 'Net income', 'net_income_m', q, usd, 'Q1 2026 is worked out from the six-month total.'), v('Subscribers', 'Starlink consumer subscribers, millions', 'starlink_subs_m', q, fmt1), v('Launches', 'Launches, by quarter', 'launches', q, x => x == null ? 'n/a' : String(x), 'As reported in quarterly results.')].map(x => ({ ...x, headline: last(x.series[0].key, x.fmt) }))]), 'tight') +
      band(head('Rollouts') + rollouts(s.rollouts), 'tight');
  },
  starship() {
    const all = D.starship_fleet.vehicles, flying = all.filter(v => v.stage !== 'expended'), sf = D.spacex.starship, year = sf.at(-1).date.slice(0, 4);
    return sxTabs('starship') + band(`<div class="head"><div><h1 style="font-size:clamp(34px,5vw,60px)">${flying.length} ships and boosters, from first parts to flown</h1><p class="lead">Pick one to see its stage, where it was last seen and what it has done.</p></div><div id="kind">${seg('Vehicle type', [['all', 'All', all.length], ['ship', 'Ships', all.filter(v => v.kind === 'ship').length], ['booster', 'Boosters', all.filter(v => v.kind === 'booster').length]], 'all')}</div></div><div class="viewer" id="viewer" aria-live="polite"></div><div class="lanes">${STAGES.map(([s, t]) => { const a = all.filter(v => v.stage === s); return `<div class="lane"><h3>${t}<span>${a.length}</span></h3>${a.map(v => `<button type="button" class="tile ${s}" data-id="${esc(v.id)}" data-kind="${esc(v.kind)}">${photo(vPhoto(v), 'loading="lazy"').replace(/alt="[^"]*"/, 'alt=""')}${esc(v.id)}<span>${v.kind === 'ship' ? 'Ship' : 'Booster'}</span></button>`).join('')}</div>`; }).join('')}</div><p class="src" style="margin-top:18px">${cite('starshipdesk', D.starship_fleet.as_of)}. Stages are read from its recorded milestones, and some sightings of early parts are months old. Only recently expended vehicles are listed. Tile photos show the stage, not that exact vehicle, unless the photo says so.</p>`) +
      band(head('Flight log', '', `${sf.filter(f => f.date.startsWith(year) && f.launch !== 'planned').length} flights in ${year}. ${sf.filter(f => f.booster_result === 'caught').length} boosters and ${sf.filter(f => f.ship_result === 'caught').length} ships caught so far.`) + table(['Flight', 'Date', 'Launch', 'Booster', 'Ship', 'Source'], [...sf].reverse().map(f => [`<strong>${+f.n}</strong>`, day(f.date), pill(f.launch), `${pill(f.booster_result)}<small>${esc(f.booster)}</small>`, `${pill(f.ship_result)}<small>${esc(f.ship)}</small>`, cite(f.src)])) + '<p class="src" style="margin-top:16px">“Not reached” means the flight ended before that stage could attempt a landing. Flight 15’s booster ran low on fuel and was diverted offshore.</p>', 'tight');
  },
  falcon() {
    const b = D.falcon_fleet.boosters, max = Math.max(...b.map(x => x.flights)), sum = b.reduce((a, x) => a + x.flights, 0);
    return sxTabs('falcon') + hero('falcon-landing', `${b.length} active Falcon boosters, ${num(sum)} flights between them`, `${esc(b[0].id)} leads with ${b[0].flights}. A booster lands, gets checked and flies again.`) +
      band(`<div class="head"><h2>Flights per booster</h2><div id="fsort">${seg('Sort by', [['flights', 'Most flown'], ['last', 'Latest flight'], ['id', 'Serial number']], 'flights')}</div></div><div class="bars" id="fbars" data-max="${max}"></div><p class="src" style="margin-top:20px">${cite(D.falcon_fleet.src, D.falcon_fleet.as_of)}. Boosters with 0 flights are listed as active but have not flown.</p>`);
  },
  sites() {
    const s = D.launch_sites, sorted = [...s].sort((a, b) => padCount(b.id) - padCount(a.id)), act = s.filter(x => x.status === 'active').length;
    return sxTabs('sites') + band(`<h1 style="font-size:clamp(34px,5vw,60px)">${act} active pads, ${s.filter(x => x.status === 'construction').length} being built</h1><p class="lead">Bigger markers mean more launches in ${thisYear()}. Pick a pad to zoom in.</p>`) +
      `<div class="mapwrap" id="sitemap"><div style="position:relative"><div class="map"></div></div><div class="side"><button type="button" data-id="" aria-pressed="true"><b>All launch sites</b><span class="n">${num(s.reduce((a, x) => a + padCount(x.id), 0))}</span><span>United States</span><span>launches in ${thisYear()}</span></button>${sorted.map(x => `<button type="button" data-id="${esc(x.id)}" aria-pressed="false"><b>${esc(x.name)}</b><span class="n">${num(padCount(x.id))}</span><span>${esc(x.site)}</span>${pill(x.status)}</button>`).join('')}</div></div>` +
      band(monthChart()) + band(head('Pad details') + table(['Pad', 'Status', 'Rockets', 'Notes'], sorted.map(x => [`<strong>${esc(x.name)}</strong><small>${esc(x.site)}</small>`, pill(x.status), esc(x.vehicles.join(', ')), `${esc(x.note)} <small>${cite(x.src, x.as_of)}</small>`])), 'tight');
  },
  robotaxi() {
    const r = D.robotaxi, on = r.cities.filter(c => c.status !== 'announced'), cov = Object.fromEntries(D.robotaxi_coverage.features.filter(f => f.properties.shape !== 'earlier').map(f => [f.properties.city, f.properties])), size = c => cov[c.name]?.area_sq_mi || 0, by = [...r.cities].sort((a, b) => size(b) - size(a)), total = by.reduce((a, c) => a + size(c), 0);
    return band(`<h1 style="font-size:clamp(34px,5vw,60px)">Tesla robotaxis run in ${on.length} areas</h1><p class="lead">${r.cities.length - on.length} more are announced. Pick a city to zoom in.</p>`) +
      `<div class="mapwrap" id="covmap"><div style="position:relative"><div class="map"></div><div class="mapkey"><span><i class="o"></i>Exact service area</span><span><i class="c"></i>Right size, not the exact shape</span><span><i class="e"></i>Outline in September 2026</span></div></div><div class="side"><button type="button" data-city="" aria-pressed="true"><b>All areas</b><span class="n">${num(Math.round(total))}</span><span>${on.length} running</span><span>square miles</span></button>${by.map(c => `<button type="button" data-city="${esc(c.name)}" aria-pressed="false"><b>${esc(c.name)}, ${esc(c.state)}</b><span class="n">${size(c) ? num(Math.round(size(c))) : ''}</span>${pill(c.status)}<span>${size(c) ? 'sq mi' : ''}</span></button>`).join('')}</div></div>` +
      band(`<p class="src">Areas: ${cite('ewouth-areas')} and Tesla’s posted maps. Exact and September outlines: <a href="https://robotaxitracker.com">Robotaxi Tracker</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, simplified. Dashed circles are drawn from the published size only.</p>`, 'tight').replace('band tight', 'band tight" style="padding-top:18px;padding-bottom:0') +
      band(stats(r.metrics, '')) + band(fleetChart(), 'tight') +
      band(`<div class="head"><h2>Every city</h2><div id="cfilter">${seg('Status', [['all', 'All', r.cities.length], ['driverless', 'Driverless', r.cities.filter(c => c.status === 'driverless').length], ['cab', 'Has Cybercab', r.cities.filter(c => c.vehicles.includes('Cybercab')).length], ['announced', 'Announced', r.cities.length - on.length]], 'all')}</div></div><div id="cities"></div>`, 'tight') +
      band(`<div class="two"><div>${head('Safety record')}<ul class="feed">${r.safety.map(m => `<li><h3>${esc(m.label)}</h3><div class="big">${esc(m.display)}</div><p>${esc(m.note)}</p>${cite(m.src, m.as_of)}</li>`).join('')}</ul></div><div>${head('How it got here')}${feed([...r.timeline].reverse())}</div></div>`, 'tight');
  },
  launches() {
    const n = nextLaunch(), c = D.launches.counts, y = D.launch_history.as_of.slice(0, 4);
    return `<section class="hero">${photo('streak', 'fetchpriority="high"')}<p style="margin:0">Next launch</p>${n ? `<h1 style="max-width:18ch;font-size:clamp(30px,4vw,50px)">${esc(n.mission)} on ${esc(n.vehicle)}</h1><div class="clock" data-left style="margin-top:14px">${left(n)}</div><p>${when(n)} from ${esc(n.site)}. Launch times often slip.</p>` : '<h1>No dated launch right now</h1>'}<p class="cap" style="padding-bottom:22px">${credit('streak')}</p></section>` +
      band(head('Launch schedule', `<div id="lfilter">${seg('Rocket', [['all', 'All'], ...[...new Set(D.launches.upcoming.map(l => l.vehicle))].map(v => [v, v])], 'all')}</div>`, `Times are in your time zone. Schedule checked ${day(D.launches.as_of)}.`) + '<div id="lout"></div>') +
      band(head('Every launch day', `<div id="year">${seg('Year', [[y, y], [String(y - 1), String(y - 1)]], y)}</div>`, `${num(c.total)} launches in ${c.year}: ${num(c.falcon_9)} Falcon 9, ${num(c.falcon_heavy)} Falcon Heavy and ${num(c.starship)} Starship.`) + `<div id="cal">${calendar(y)}</div><p style="margin-top:10px">${cite(D.launch_history.src, D.launch_history.as_of)}</p>`, 'tight') +
      band(`<div class="two"><div>${paceChart()}</div><div>${monthChart()}</div></div>`, 'tight') + band(head('Recently flown') + launchRows(D.launches.recent), 'tight');
  },
  stocks() {
    return band(`<h1 style="font-size:clamp(34px,5vw,60px)">Stocks</h1><p class="lead">Last checked closing prices, with live charts from TradingView.</p>`) + band(`<div class="two quotes">${Object.entries(D.stocks).map(([k, v]) => `<div><h3>${esc(v.name)} <small>${esc(v.exchange)}: ${esc(k)}</small></h3><b>$${v.close.toFixed(2)}</b><p>${move(v)} from $${v.prev_close.toFixed(2)}. ${cite(v.src, v.as_of)}</p><p>Market value about $${(v.market_cap / 1e12).toFixed(2)} trillion. ${cite(v.market_cap_src, v.market_cap_as_of)}</p>${v.note ? `<p>${esc(v.note)}</p>` : ''}<div class="tv" data-tv="${esc(v.exchange)}:${esc(k)}"></div></div>`).join('')}</div>`, 'tight');
  },
  filings() {
    const forms = [...new Set(D.filings.map(f => f.form))].sort();
    return band(`<h1 style="font-size:clamp(34px,5vw,60px)">SEC filings</h1><p class="lead">Tesla and SpaceX, newest first. Each title opens the document on sec.gov.</p>`) + band(`<div class="tools"><input id="f-q" type="search" placeholder="Search filings" aria-label="Search filings"><select id="f-c" aria-label="Company"><option value="">Both companies</option><option>Tesla</option><option>SpaceX</option></select><select id="f-f" aria-label="Form"><option value="">All forms</option>${forms.map(f => `<option>${esc(f)}</option>`).join('')}</select></div><div id="f-out"></div><p class="src" style="margin-top:18px">Full lists on EDGAR: <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1318605">Tesla</a>, <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1181412">SpaceX</a>. This page holds selected filings, not every one.</p>`, 'tight');
  },
  companies() {
    return band(`<h1 style="font-size:clamp(34px,5vw,60px)">Other companies</h1><p class="lead">The rest of Elon Musk’s businesses.</p>`) + band(table(['Company', 'What it does', 'Latest'], D.companies.map(c => [`<strong><a href="${safe(c.link)}">${esc(c.name)}</a></strong>`, esc(c.what), `${esc(c.status)} <small>${cite(c.src, c.as_of)}</small>`])), 'tight');
  },
  credits() {
    return band(`<h1 style="font-size:clamp(34px,5vw,60px)">Credits</h1><p class="lead">Photos are cropped and compressed. NASA photos do not imply NASA endorses this site.</p>`) + band(table(['Photo', 'By', 'License'], Object.values(IMG).map(p => [`<a href="${safe(p.url)}">${esc(p.alt)}</a>${p.changes ? `<small>${esc(p.changes)}</small>` : ''}`, esc(p.credit), esc(p.license)])) + `<p style="margin-top:28px">Service area outlines by <a href="https://robotaxitracker.com">Robotaxi Tracker</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Starship status from <a href="https://starshipdesk.com/vehicles/">Starship Desk</a>. Launch data from <a href="https://thespacedevs.com/">The Space Devs</a>. Base map from <a href="https://www.naturalearthdata.com/">Natural Earth</a>, drawn with MapLibre. Typeface: Geist, by Vercel.</p>`, 'tight');
  }
};

// Page behavior, run after each view is on screen.
const onSeg = (id, fn) => { const box = document.getElementById(id); box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; press(box, b.dataset.v); fn(b.dataset.v); }); };
const WIRE = {
  starship() {
    onSeg('kind', k => { const t = [...document.querySelectorAll('.tile')]; t.forEach(x => { x.hidden = k !== 'all' && x.dataset.kind !== k; }); document.querySelectorAll('.lane').forEach(l => { l.querySelector('h3 span').textContent = l.querySelectorAll('.tile:not([hidden])').length; }); const p = document.querySelector('.tile[aria-pressed=true]'); if (p.hidden) showVehicle(t.find(x => !x.hidden).dataset.id); });
    document.querySelectorAll('.tile').forEach(t => { t.onclick = () => { showVehicle(t.dataset.id); document.getElementById('viewer').scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); }; });
    showVehicle((D.starship_fleet.vehicles.find(v => v.id === 'B24') || D.starship_fleet.vehicles[0]).id);
  },
  falcon() {
    const box = document.getElementById('fbars'), go = k => { box.innerHTML = [...D.falcon_fleet.boosters].sort((a, b) => k === 'id' ? (a.id < b.id ? -1 : 1) : k === 'last' ? ((b.last_flight || '') < (a.last_flight || '') ? -1 : 1) : b.flights - a.flights).map(b => `<button type="button" data-tip="${esc(`${b.id}\n${b.flights} flights, ${b.landings} landings\n${b.last_flight ? 'Last flew ' + day(b.last_flight) : 'Not flown yet'}`)}"><span>${esc(b.id)}</span><s style="width:${b.flights / box.dataset.max * 100}%"></s><em><b>${+b.flights}</b>${b.last_flight ? ` last ${shortDay(b.last_flight)}${b.last_flight.slice(0, 4) !== D.falcon_fleet.as_of.slice(0, 4) ? ' ’' + b.last_flight.slice(2, 4) : ''}` : ''}</em></button>`).join(''); };
    onSeg('fsort', go); go('flights');
  },
  sites() { const r = document.getElementById('sitemap'); sitesMap(r).catch(mapFail(r.querySelector('.map'))); },
  robotaxi() {
    const r = document.getElementById('covmap'); coverageMap(r).catch(mapFail(r.querySelector('.map')));
    const cov = Object.fromEntries(D.robotaxi_coverage.features.filter(f => f.properties.shape !== 'earlier').map(f => [f.properties.city, f.properties]));
    const go = k => { document.getElementById('cities').innerHTML = table(['Area', 'Status', 'Size', 'Since', 'Vehicles', 'Notes'], D.robotaxi.cities.filter(c => k === 'all' || c.status === k || (k === 'cab' && c.vehicles.includes('Cybercab'))).map(c => [`<strong>${esc(c.name)}</strong>, ${esc(c.state)}`, pill(c.status), cov[c.name] ? `<span class="nw">${num(Math.round(cov[c.name].area_sq_mi))} sq mi</span><small>${day(cov[c.name].as_of)}</small>` : '', c.since ? `<span class="nw">${day(c.since)}</span>` : '', c.vehicles.map(v => `<span class="nw">${esc(v)}</span>`).join(', '), `${esc(c.note)} <small>${cite(c.src, c.as_of)}</small>`])); };
    onSeg('cfilter', go); go('all');
  },
  launches() {
    const go = v => { document.getElementById('lout').innerHTML = launchRows(upcoming().filter(l => v === 'all' || l.vehicle === v)); };
    onSeg('lfilter', go); go('all'); onSeg('year', y => { document.getElementById('cal').innerHTML = calendar(y); });
  },
  stocks() { main.querySelectorAll('[data-tv]').forEach(priceChart); },
  filings() { listFilings(); main.querySelectorAll('.tools > *').forEach(e => e.addEventListener('input', listFilings)); }
};
function listFilings() {
  const v = i => document.getElementById(i).value, q = v('f-q').toLowerCase(), c = v('f-c'), f = v('f-f');
  const a = D.filings.filter(x => (!c || x.company === c) && (!f || x.form === f) && (!q || `${x.title} ${x.summary || ''} ${x.form} ${x.company}`.toLowerCase().includes(q)));
  document.getElementById('f-out').innerHTML = a.length ? table(['Filed', 'Company', 'Form', 'Document'], a.map(x => [day(x.filed), esc(x.company), esc(x.form), `<a href="${safe(x.url)}">${esc(x.title)}</a>${x.summary ? `<small>${esc(x.summary)}</small>` : ''}`])) : '<p>No filings match. Clear the search or pick another form.</p>';
}
function priceChart(box) {
  const s = document.createElement('script'), w = document.createElement('div');
  s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js'; s.async = true; s.onerror = () => { box.className = 'tv no'; box.innerHTML = '<p>The live price chart could not load here.</p>'; };
  s.textContent = JSON.stringify({ symbols: [[box.dataset.tv + '|6M']], width: '100%', height: '100%', locale: 'en', colorTheme: 'dark', isTransparent: true, chartType: 'area' });
  w.className = 'tradingview-widget-container'; w.style.cssText = 'width:100%;height:100%'; w.innerHTML = '<div class="tradingview-widget-container__widget"></div>'; w.append(s); box.append(w);
}

const resize = new ResizeObserver(es => es.forEach(e => draw(e.target)));
const NAV = { starship: 'spacex', falcon: 'spacex', sites: 'spacex' };
let first = true;
function show() {
  const id = location.hash.slice(1), v = Object.hasOwn(VIEWS, id) ? id : 'home';
  if (id === 'main') return main.focus();
  resize.disconnect(); hideTip(); main.innerHTML = VIEWS[v]();
  const nav = NAV[v] || v, link = document.querySelector(`nav a[href="#${nav}"]`);
  document.title = v === 'home' ? 'TheXTracker' : `${SX.find(s => s[0] === v && v !== 'spacex')?.[1] || link?.textContent.replace('More', 'Other companies') || 'Credits'} | TheXTracker`;
  document.querySelectorAll('nav a').forEach(a => a === link ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  main.querySelectorAll('[data-fig]').forEach(f => {
    const c = charts[f.dataset.fig]; fillChart(f); resize.observe(f.querySelector('svg'));
    f.querySelectorAll('.seg').forEach(s => s.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; press(s, b.dataset.v); if (s.hasAttribute('data-range')) c.range = +b.dataset.v; else { c.tab = +b.dataset.v; const r = f.querySelector('[data-range]'); if (r) r.style.display = c.views[c.tab].ranges ? '' : 'none'; } c.hot = null; fillChart(f); }));
  });
  WIRE[v]?.();
  if (!first) { scrollTo(0, 0); main.focus({ preventScroll: true }); } first = false;
}
const FILES = ['meta', 'sources', 'updates', 'stocks', 'tesla', 'spacex', 'robotaxi', 'launches', 'filings', 'companies', 'starship_fleet', 'falcon_fleet', 'launch_sites', 'launch_history', 'robotaxi_coverage'];
const get = async p => { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(p); return r.json(); };
Promise.all([get('img/photos.json').then(p => Object.assign(IMG, p)), ...FILES.map(async f => { D[f] = await get(`data/${f}.json`); })]).then(() => {
  document.getElementById('stamp').textContent = `Data last updated ${new Date(D.meta.updated).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}.`;
  addEventListener('hashchange', show); show();
  setInterval(() => { const n = nextLaunch(); if (n) document.querySelectorAll('[data-left]').forEach(e => { e.textContent = left(n); }); }, 1000);
}).catch(e => { console.error(e); main.innerHTML = '<p class="band">The data could not be loaded. Reload the page to try again.</p>'; });
