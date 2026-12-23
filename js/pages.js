'use strict';
// One function per page. Each returns the page's HTML; WIRE[page] then connects its controls and returns the element a deep link points at.

const moveOf = s => { const p = (s.close - s.prev_close) / s.prev_close * 100; return `<span class="${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '+' : '−'}${Math.abs(p).toFixed(1)}%</span>`; };
const stockCell = k => { const s = D.stocks[k]; return { label: `${esc(s.name)} stock`, value: `$${s.close.toFixed(2)}`, note: `${moveOf(s)} on ${shortDay(s.as_of)}`, href: '#stocks' }; };
const lastOf = (q, k) => q.findLast(r => r[k] != null) || q.at(-1);
const quarterCell = (q, k, label, fmt, note = '') => { const r = lastOf(q, k); return { label, value: fmt(r[k]), note: `${note}${qName(r.q)}` }; };
// The daily update names a theme for the headline; img/home.json turns it into one of a few checked photos.
const homePhoto = () => (HOME[D.meta.headline.theme] || HOME.general).photo;
const running = () => D.robotaxi.cities.filter(c => c.status !== 'announced'), driverless = () => D.robotaxi.cities.filter(c => c.status === 'driverless');
const coverage = () => Object.fromEntries(D.robotaxi_coverage.features.map(f => [f.properties.city, f.properties]));

/* What the company pages end with: latest news, latest filing, promises */
const filingId = f => f.url.split('/').at(-2);
const filingRow = f => ({ iso: f.filed, id: filingId(f), title: `<span class="tag">${esc(f.company)}</span> <a href="${safe(f.url)}">${esc(f.title)}</a>`, line: f.summary ? esc(f.summary) : '', meta: `<span>${esc(f.form)}${FORMS[f.form] ? `, ${FORMS[f.form]}` : ''}</span>` });
const FORMS = { '8-K': 'event report', '10-Q': 'quarterly report', '10-K': 'yearly report', 'DEF 14A': 'proxy statement', '424B4': 'prospectus' };
function latest(name) {
  const news = newsOf(name).slice(0, 4), f = D.filings.find(x => x.company === name), p = bySoonest(open().filter(x => x.company === name)).slice(0, 3), n = open().filter(x => x.company === name).length;
  return section('Latest', `<div class="grid two"><div class="tile list">${tileHead('News')}${rows(news.map(newsRow))}</div><div class="stack"><div class="tile list">${tileHead('Latest filing', more('#filings', 'All filings'))}${f ? rows([filingRow(f)]) : ''}</div><div class="tile list">${tileHead('Promises', more('#promises', `All ${n}`))}${rows(p.map(promiseShort))}</div></div></div>`);
}

const doors = {
  robotaxi: () => ({ href: '#robotaxi', name: 'Robotaxi', ...(homePhoto() === 'cybercab-front' ? { pic: 'cybercab', stage: true } : { pic: 'cybercab-front' }), fact: `<b>${num(D.robotaxi.fleet_history.at(-1).total)}</b> registered` }),
  launches: () => ({ href: '#launches', name: 'Launches', pic: 'streak', fact: `<b>${num(D.launches.counts.total)}</b> in ${thisYear()}` }),
  starship: () => ({ href: '#starship', name: 'Starship', pic: 'ship-bay', fact: `<b>${D.starship_fleet.vehicles.length}</b> current vehicles` }),
  falcon: () => ({ href: '#falcon', name: 'Falcon', pic: 'falcon-landing', fact: `<b>${Math.max(...D.falcon_fleet.boosters.map(b => b.flights))}</b> flights, the record` }),
  sites: () => ({ href: '#sites', name: 'Launch sites', pic: 'liftoff', fact: `<b>${D.launch_sites.filter(s => s.status === 'active').length}</b> active pads` }),
  stocks: () => ({ href: '#stocks', name: 'Stocks', pic: 'orbit', fact: `<b>$${D.stocks.TSLA.close.toFixed(2)}</b> TSLA` }),
  filings: () => ({ href: '#filings', name: 'Filings', pic: 'b24-mono', fact: `<b>${shortDay(D.filings[0].filed)}</b> latest` }),
  promises: () => ({ href: '#promises', name: 'Promises', pic: 'catch', fact: `<b>${open().length}</b> still open` })
};
const directory = ids => `<div class="grid four">${ids.map(id => door(doors[id]())).join('')}</div>`;
// Home: two large doors, then the rest in one row.
const explore = () => `<div class="grid two lead-doors">${['robotaxi', 'starship'].map(id => door(doors[id](), 'large')).join('')}</div><div class="grid six">${['launches', 'falcon', 'sites', 'stocks', 'filings', 'promises'].map(id => door(doors[id]())).join('')}</div>`;
// Tesla never repeats the photo the headline is using.
const teslaPhoto = () => homePhoto() === 'cybercab-front' ? { art: car(), cap: `${credit('cybercab')}, background removed.` } : { pic: 'cybercab-front' };

/* Tesla against SpaceX, last quarter both have reported */
function lastQuarter() {
  const [a, b] = [D.tesla.quarters, D.spacex.quarters], q = a.findLast(r => r.revenue_m != null && b.some(x => x.q === r.q && x.revenue_m != null))?.q; if (!q) return null;
  const of = s => { const i = s.findIndex(r => r.q === q); return [s[i], s[i - 1]]; }; return { q, t: of(a), s: of(b) };
}
const matchTile = () => {
  const x = lastQuarter(); if (!x) return '';
  const pair = (label, key) => { const v = [x.t[0][key], x.s[0][key]], m = Math.max(...v.map(n => Math.abs(n || 0)), 1); return `<div class="match"><h3>${label}</h3>${[['Tesla', 'ink'], ['SpaceX', 'blue']].map(([n, c], i) => `<div class="bar"><span>${n}</span><i><s style="width:${Math.abs(v[i] || 0) / m * 100}%;background:${tone(c)}"></s></i><b>${usd(v[i])}</b></div>`).join('')}</div>`; };
  return tile(`<div class="grid two">${pair('Revenue', 'revenue_m')}${pair('Net income', 'net_income_m')}</div>${foot(`${qName(x.q)}. Source: ${sourcesOf([x.t[0].src, x.s[0].src])}.`)}`);
};

const VIEWS = {
  home() {
    const h = D.meta.headline, k = homePhoto(), n = nextLaunch(), f = D.robotaxi.fleet_history.at(-1), view = milesView();
    const go = { tesla: ['#robotaxi', 'Open Robotaxi'], 'starship-catch': ['#starship', 'Open Starship'], 'starship-flight': ['#starship', 'Open Starship'], 'starship-ground': ['#starship', 'Open Starship'], 'falcon-launch': ['#launches', 'Open Launches'], 'falcon-landing': ['#falcon', 'Open Falcon'] }[h.theme];
    return pageTop({ title: esc(h.title), text: `${esc(h.text)} ${cite(h.src)}`, button: go ? button(...go) : '', pic: k, cap: `File photo: ${credit(k)}`, cells: [
      n ? { label: 'Next launch', value: `<span data-left>${left(n)}</span>`, note: esc(n.mission), href: '#launches' } : { label: `Launches in ${thisYear()}`, value: num(D.launches.counts.total), href: '#launches' },
      { label: 'Robotaxis in Texas', value: num(f.total), note: 'registered', href: '#robotaxi' }, stockCell('TSLA'), stockCell('SPCX')] }) +
      section('Robotaxi miles', `<div class="well car"><div class="lead"><b data-miles data-live>${num(milesNow())}</b><span>miles driven autonomously, and counting. ${view.fact}</span>${button('#robotaxi', 'See where it runs')}</div>${car()}${chart('home-miles', [view], { bare: true })}</div>${foot(`${view.note} Sources: ${sourcesOf(view.src)}. ${credit('cybercab')}, background removed.`)}`) +
      section('To scale', scaleTile(), { note: 'Big numbers, one mark at a time.', side: seg('scale', 'Number', Object.entries(SCALE).map(([k, s]) => [k, s.name])), id: 'scale' }) +
      section('Explore', explore()) +
      `<section class="wrap block"><div class="grid news"><div><div class="head"><h2>What’s new</h2><div class="side">${seg('topic', 'Topic', [['all', 'All'], ...[...new Set(D.updates.map(u => u.topic))].map(t => [t, TOPIC[t][0]])])}</div></div><div class="tile list" id="nout"></div></div><div><div class="head"><h2>Next launches</h2></div><div class="tile list">${rows(upcoming().slice(0, 5).map(l => ({ ...launchRow(l), line: '' })))}${more('#launches', 'Full schedule')}</div>${foot(timeNote())}</div></div></section>` +
      section('Tesla vs SpaceX', matchTile(), { side: more('#stocks', 'Every quarter') }) +
      section('Promises', promiseDuo(), { side: more('#promises', 'All promises') }) +
      section('Other companies', `<div class="cards c3">${companyCards()}</div>`, { side: more('#companies', 'All companies') });
  },
  tesla() {
    const t = D.tesla, q = t.quarters, v = (...a) => quarterView(...a), d = lastOf(q, 'deliveries');
    return pageTop({ title: 'Tesla', text: 'Cars, energy and autonomy, by the quarter.', lead: num(d.deliveries), label: `vehicles delivered, ${qName(d.q)}`, chart: columns(q.slice(-6).map(r => ({ label: qName(r.q).replace(/ 20/, ' ’'), n: r.deliveries, text: fmtK(r.deliveries) })), 'Deliveries by quarter'), ...teslaPhoto(), cells: [quarterCell(q, 'revenue_m', 'Revenue', usd), quarterCell(q, 'net_income_m', 'Net income', usd), quarterCell(q, 'storage_gwh', 'Energy storage', x => `${fmt1(x)} GWh`), stockCell('TSLA')] }) +
      section('By the quarter', `<div class="grid two">${chart('t-del', [v('Deliveries', 'Deliveries', 'deliveries', q, fmtK, 'ink', 'Cars handed to customers.')])}${chart('t-rev', [segmentView(q, [{ key: 'automotive_m', name: 'Cars', color: 'ink' }, { key: 'energy_m', name: 'Energy', color: 'blue' }, { key: 'services_m', name: 'Services', color: 'mute' }], ['tsla-q2-deck', 'tsla-10q-q3'], 'Cars includes leasing and regulatory credits. Services includes Supercharging, repairs, used cars and insurance.')])}${chart('t-net', [v('Net income', 'Net income', 'net_income_m', q, usd, 'ink', 'Profit after all costs and taxes.')])}${chart('t-sto', [v('Storage', 'Energy storage, GWh', 'storage_gwh', q, fmt1, 'ink', 'Megapack and Powerwall deployed.')])}</div>`) +
      section('More measures', chart('t-more', [v('Operating income', 'Operating income', 'operating_income_m', q, usd, 'ink'), v('Free cash flow', 'Free cash flow', 'free_cash_flow_m', q, usd, 'ink'), v('FSD', 'FSD subscriptions, millions', 'fsd_subs_m', q, x => x == null ? 'n/a' : x.toFixed(2), 'ink'), v('Production', 'Vehicles built', 'production', q, fmtK, 'ink'), v('Superchargers', 'Supercharger connectors', 'connectors', q, fmtK, 'ink')])) +
      section('Key figures', facts(t.latest.filter(m => !['deliveries', 'storage'].includes(m.id)))) + section('Rollouts', rollouts(t.rollouts, ['cybercab-front', 'cybercab'])) + latest('Tesla');
  },
  spacex() {
    const s = D.spacex, q = s.quarters, v = (...a) => quarterView(...a), c = D.launches.counts;
    return pageTop({ wide: true, title: 'SpaceX', text: 'Launch, Starlink and AI.', lead: num(c.total), label: `${c.total === 1 ? 'launch' : 'launches'} in ${c.year}, to ${shortDay(c.as_of)}`, pic: 'approach', cells: [quarterCell(q, 'revenue_m', 'Revenue', usd), quarterCell(q, 'net_income_m', 'Net income', usd), quarterCell(q, 'starlink_subs_m', 'Starlink', x => `${fmt1(x)}M`, 'subscribers, '), stockCell('SPCX')] }) +
      section('Explore', directory(['launches', 'starship', 'falcon', 'sites'])) +
      section('By the quarter', `<div class="grid two">${chart('s-rev', [segmentView(q, [{ key: 'connectivity_m', name: 'Starlink', color: 'blue' }, { key: 'ai_m', name: 'AI', color: 'ink' }, { key: 'space_m', name: 'Space', color: 'mute' }], ['spcx-q2', 'spcx-10q-q3', 'spcx-prospectus'], '2025 includes xAI, bought in February 2026. Q4 2025 is the full year minus the first nine months.')])}${chart('s-net', [v('Net income', 'Net income', 'net_income_m', q, usd, 'blue', 'Q1 2026 is worked out from the six-month total, and Q4 2025 from the full year minus the first nine months.')])}</div>`) +
      section('More measures', chart('s-more', [v('Subscribers', 'Starlink subscribers, millions', 'starlink_subs_m', q, fmt1, 'blue'), v('Launches', 'Launches by quarter', 'launches', q, x => x == null ? 'n/a' : String(x), 'blue')])) +
      section('Key figures', facts(s.latest.filter(m => !['launches', 'revenue', 'subs'].includes(m.id)))) + section('Rollouts', rollouts(s.rollouts, ['approach', 'streak', 'ship-bay', 'falcon-landing', 'liftoff'])) + latest('SpaceX');
  },
  robotaxi() {
    const r = D.robotaxi, on = running(), cov = coverage(), size = c => cov[c.name]?.area_sq_mi || 0, by = [...r.cities].sort((a, b) => size(b) - size(a)), s = D.safety_report, h = r.fleet_history, dates = Object.values(cov).map(c => c.as_of).sort();
    const since = k => { const a = h.at(-1), b = h.findLast(x => x.date < a.date && x[k] !== a[k]); return b ? `+${num(a[k] - b[k])} since ${shortDay(h[h.indexOf(b)].date)}` : ''; }, fleetNote = { fleet: since('total'), cybercabs: since('cybercab') };
    const per = u => { const n = pace()[u]; return { label: `Per ${u}`, value: `+${n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : num(n)}`, note: 'miles' }; };
    const about = c => { const g = growthOf(c.name); return [['Open since', openSince(c)], ['Grew last', g.length > 1 ? day(g.at(-1).properties.added) : ''], ['Vehicles', c.vehicles.map(esc).join(', ')], ['Notes', esc(c.note)], ['Checked', `${day(c.as_of)}, ${cite(c.src)}`]]; };
    const miles = section('Autonomous miles', chart('miles', [milesView()], { cls: 'tall' }), { id: 'miles' });
    const where = section('Where can I ride?', `<div class="tile split map-split" id="covmap"><div class="mapcol"><div class="map"></div><div class="growth"></div></div><div class="choices">${choice('', 'All areas', `${num(Math.round(Object.values(cov).reduce((a, c) => a + c.area_sq_mi, 0)))} sq mi`, `<span>${on.length} running, ${r.cities.length - on.length} announced</span>`, true)}${by.map(c => choice(c.name, esc(c.name), size(c) ? sqmi(size(c)) : '', status(c.status), false, about(c))).join('')}</div></div><details class="tile compare"><summary>Compare all areas</summary>${seg('cities', 'Status', [['all', 'All', r.cities.length], ['driverless', 'Driverless', driverless().length], ['cab', 'Has Cybercab', r.cities.filter(c => c.vehicles.includes('Cybercab')).length], ['announced', 'Announced', r.cities.length - on.length]])}<div class="list" id="cities"></div></details>` +
      foot(`Cities checked up to ${day(r.cities.map(c => c.as_of).sort().at(-1))}: ${sourcesOf(['tesla-robotaxi', ...r.cities.map(c => c.src)])}. Outlines: <a href="https://github.com/EwoutH/robotaxi_stats">EwoutH/robotaxi_stats</a> and <a href="https://github.com/Robotaxi-Tracker/robotaxi-service-areas">Robotaxi Tracker</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), in effect from ${shortDay(dates[0])} to ${day(dates.at(-1))}. ${Object.values(cov).filter(c => c.exact === false).length} are traced from Tesla’s map images, so edges are approximate. Dates are when Tesla announced an expansion, or when a tracker first saw it.`),
      { id: 'where', side: `<div class="finder"><input id="findcity" type="search" placeholder="City or state" aria-label="Find your city or state" autocomplete="off"></div><button type="button" class="btn alt" id="grow">Watch every city grow</button>`, note: '<span id="found" role="status">Type your city to see if it is covered.</span>' });
    return pageTop({ title: 'Robotaxi', text: `Tesla’s own ride service. ${driverless().length} areas run with nobody at the wheel.`, lead: `<span data-miles data-live>${num(milesNow())}</span>`, label: 'miles driven autonomously', button: button('#robotaxi-where', 'Find your city'), art: car(), cap: `Estimate from ${cite('tesla-robotaxi', usDay(D.robotaxi_miles.read_at))}, ${D.robotaxi_miles.pace ? 'at the pace of the last 24 hours' : 'at Tesla’s stated pace'}. ${credit('cybercab')}, background removed.`, cells: ['minute', 'hour', 'day', 'week', 'month', 'year'].map(per) }) +
      // On a phone the city finder comes first, because that is what people open the page for.
      (innerWidth < 760 ? where + miles : miles + where) +
      section('Fleet', stats(r.metrics.map(m => ({ label: esc(m.label), value: esc(m.display), note: `${fleetNote[m.id] ? `<strong>${fleetNote[m.id]}</strong><br>` : ''}${esc(m.note)}` })), from(r.metrics)) + `<div class="gap">${fleetChart()}</div>`) +
      section('Safety', `<div class="grid seven">${safetyChart()}<div class="tile vs">${tileHead('Tesla against its human-driver estimate')}<p>${fmtK(s.total)} miles with no safety monitor, ${shortDay(s.period_start)} to ${day(s.as_of)}.</p>${s.safety.map(x => { const m = Math.max(x.value, x.human_estimate); return `<div class="match"><h4>${esc(x.label)}</h4>${[['Robotaxi', x.value, 'ink'], ['Human estimate', x.human_estimate, 'mute']].map(([n, v, c]) => `<div class="bar"><span>${n}</span><i><s style="width:${v / m * 100}%;background:${tone(c)}"></s></i><b>${num(v)}</b></div>`).join('')}</div>`; }).join('')}${foot(`Tesla’s own figures. Source: ${cite(s.src, s.as_of)}.`)}</div></div>` +
        `<div class="gap">${stats([...[['After dark', 'after_dark'], ['Rush hour', 'rush_hour'], ['Rain', 'rain']].map(([l, k]) => ({ label: l, value: fmtK(s.conditions[k]), note: 'miles, no monitor' })), ...r.safety.map(m => ({ label: esc(m.label), value: esc(m.display), note: esc(m.note) }))], from([s, ...r.safety]))}</div>`,
        { id: 'safety', note: `Tesla’s own report to ${day(s.as_of)}, then newer federal crash reports. They cover different dates and miles, so they do not match.` }) +
      section('Milestones', tile(rows([...r.timeline].reverse().map(t => ({ iso: t.date, title: esc(t.title), line: esc(t.text), meta: cite(t.src) }))), 'list'));
  },
  launches: launchesView, starship: starshipView, promises: promisesView,
  falcon() {
    const f = D.falcon_fleet, b = f.boosters, sum = k => b.reduce((a, x) => a + x[k], 0), best = [...b].sort((x, y) => y.flights - x.flights)[0], last = [...b].sort((x, y) => (y.last_flight || '') < (x.last_flight || '') ? -1 : 1)[0];
    return pageTop({ title: 'Falcon', text: 'Land, check, fly again.', lead: best.flights, label: `flights by ${esc(best.id)}, the most of any active booster`, chart: barsOf([...b].sort((x, y) => y.flights - x.flights).slice(0, 3).map(x => ({ label: x.id, n: x.flights })), 'blue'), pic: 'falcon-landing', cells: [{ label: 'Active boosters', value: b.length }, { label: 'Flights', value: num(sum('flights')), note: 'between them' }, { label: 'Landings', value: num(sum('landings')), note: 'between them' }, { label: 'Latest to fly', value: esc(last.id), note: day(last.last_flight), href: `#falcon-${esc(last.id.toLowerCase())}` }] }) +
      section('Boosters', `<div class="tile list" id="fbars"></div>${foot(`${cite(f.src, f.as_of)}. Boosters with 0 flights are listed as active but have not flown.`)}`, { side: seg('falcons', 'Sort by', [['flights', 'Most flown'], ['last', 'Latest flight'], ['id', 'Serial number']]) });
  },
  sites() {
    const s = D.launch_sites, sorted = [...s].sort((a, b) => padCount(b.id) - padCount(a.id)), n = k => s.filter(x => x.status === k).length, best = sorted[0], about = x => [['Rockets', esc(x.vehicles.join(', '))], ['Notes', esc(x.note)], ['Checked', `${day(x.as_of)}, ${cite(x.src)}`]];
    return pageTop({ wide: true, title: 'Launch sites', text: 'Where every SpaceX rocket leaves from.', lead: n('active'), label: 'active pads', pic: 'liftoff', cells: [{ label: 'Busiest pad', value: padCount(best.id) ? esc(best.name) : 'None yet', note: `${plural(padCount(best.id), 'launch', 'launches')} in ${thisYear()}`, href: `#sites-${esc(best.id)}` }, { label: `Launches in ${thisYear()}`, value: num(D.launches.counts.total), href: '#launches' }, { label: 'Being built', value: n('construction') }, { label: 'Idle', value: n('idle') }] }) +
      section('Map', `<div class="tile split map-split" id="sitemap"><div class="mapcol"><div class="map"></div><div class="growth"><div class="key"><i class="dotkey" aria-hidden="true"></i><span>Bigger dot, more launches in ${thisYear()}</span></div></div></div><div class="choices">${choice('', 'All launch sites', num(s.reduce((a, x) => a + padCount(x.id), 0)), `<span>launches in ${thisYear()}</span>`, true)}${sorted.map(x => choice(x.id, esc(x.name), num(padCount(x.id)), `<span>${esc(x.site)}</span>${status(x.status)}`, false, about(x))).join('')}</div></div>`, { id: 'where', note: 'Pick a pad to zoom in and read about it.' }) +
      section('By month', monthChart(), { id: 'months' });
  },
  stocks() {
    // A percentage only makes sense between two profits; otherwise the earlier figure is given.
    const change = (r, p, k) => p?.[k] == null ? '' : p[k] > 0 && r[k] > 0 ? `<span class="${r[k] >= p[k] ? 'up' : 'down'}">${r[k] >= p[k] ? '+' : '−'}${Math.abs((r[k] - p[k]) / p[k] * 100).toFixed(0)}%</span> on ${qName(p.q)}` : `from ${usd(p[k])} in ${qName(p.q)}`;
    const company = (k, page, all) => { const v = D.stocks[k], r = lastOf(all, 'revenue_m'), p = all[all.indexOf(r) - 1]; return `<article class="tile company">${tileHead(`<a href="#${page}">${esc(v.name)}</a>`, `<span class="tag">${esc(v.exchange)}: ${esc(k)}</span>`)}<div class="lead"><b>$${v.close.toFixed(2)}</b><span>${moveOf(v)} from the day before. Close on ${shortDay(v.as_of)}.</span></div><dl><dt>Market value</dt><dd>$${(v.market_cap / 1e12).toFixed(2)}T</dd><dt>Revenue, ${qName(r.q)}</dt><dd>${usd(r.revenue_m)}<small>${change(r, p, 'revenue_m')}</small></dd><dt>Net income, ${qName(r.q)}</dt><dd>${usd(r.net_income_m)}<small>${change(r, p, 'net_income_m')}</small></dd></dl>${foot(`${v.note ? esc(v.note) + ' ' : ''}${from([v, { src: v.market_cap_src, as_of: v.market_cap_as_of }, { src: r.src }])}`)}</article>`; };
    return pageTop({ title: 'Stocks', text: 'Tesla and SpaceX, side by side.' }) + `<section class="wrap close" aria-label="Prices"><h2 class="vh">Prices</h2><div class="grid two">${company('TSLA', 'tesla', D.tesla.quarters)}${company('SPCX', 'spacex', D.spacex.quarters)}</div></section>` +
      section('Price charts', `<div class="grid two">${Object.entries(D.stocks).map(([k, v]) => tile(`${tileHead(esc(v.name), `<span class="tag">${esc(k)}</span>`)}<div class="tv" data-tv="${esc(v.exchange)}:${esc(k)}"></div>`)).join('')}</div>`, { note: 'Live from TradingView.' }) +
      section('Quarter by quarter', versusCharts());
  },
  filings() {
    const f = D.filings, forms = [...new Set(f.map(x => x.form))].sort((a, b) => f.filter(x => x.form === b).length - f.filter(x => x.form === a).length), by = c => f.filter(x => x.company === c).length;
    const newest = c => { const x = f.find(y => y.company === c), q = f.find(y => y.company === c && y.form === '10-Q'); return x ? `<article class="tile filed">${tileHead(esc(c), `<span class="tag">${esc(x.form)}</span>`)}<div><p class="title"><a href="${safe(x.url)}">${esc(x.title)}</a></p>${x.summary ? `<p>${esc(x.summary)}</p>` : ''}<p class="src">Filed ${day(x.filed)}</p></div>${q ? `<p class="also"><span>Latest quarterly report</span><span><a href="${safe(q.url)}">${esc(q.title.replace('Quarterly report, ', ''))}</a>, filed ${day(q.filed)}</span></p>` : ''}</article>` : ''; };
    return pageTop({ title: 'SEC filings', text: 'What Tesla and SpaceX have told the regulator.' }) + `<section class="wrap close" aria-label="Latest from each"><h2 class="vh">Latest from each</h2><div class="grid two">${newest('Tesla')}${newest('SpaceX')}</div></section>` +
      section('All filings', `<div class="filters">${seg('company', 'Company', [['all', 'Both', f.length], ['Tesla', 'Tesla', by('Tesla')], ['SpaceX', 'SpaceX', by('SpaceX')]])}${seg('form', 'Form', [['all', 'All forms'], ...forms.map(x => [x, x])])}<input id="f-q" type="search" placeholder="Search filings" aria-label="Search filings"></div><div class="tile list" id="f-out"></div>${foot('A selection, newest first. Full lists on EDGAR: <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1318605">Tesla</a>, <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1181412">SpaceX</a>.')}`);
  },
  companies() {
    const column = c => {
      const news = newsOf(c.name).slice(0, 3), p = bySoonest(companyPromises(c));
      return `<article class="tile company-col" id="c-${slug(c.name)}" data-id="${slug(c.name)}"><div><h2>${esc(c.name)}</h2><p class="what-it-does">${esc(c.what)}${c.name.startsWith('xAI') ? ', owned by <a href="#spacex">SpaceX</a>' : ''}</p><p class="said">${esc(c.status)}</p></div>` +
        `${p.length ? `<div><h3>${p[0].target ? 'Next promise' : 'Promised, no date'}</h3>${rows(p.map(x => p[0].target ? promiseShort(x) : { ...promiseShort(x), when: null }))}</div>` : ''}${news.length ? `<div><h3>Latest news</h3>${rows(news.map(newsRow))}</div>` : ''}<p class="src">${cite(c.src, c.as_of)}. <a href="${safe(c.link)}">${esc(c.link.replace(/^https:\/\/(www\.)?/, ''))}</a></p></article>`;
    };
    return pageTop({ title: 'Companies', text: 'The rest of Elon Musk’s businesses. Tesla and SpaceX have their own pages.' }) + `<section class="wrap close" aria-label="Companies"><div class="grid three columns">${D.companies.map(column).join('')}</div></section>`;
  },
  credits() {
    return pageTop({ title: 'Credits', text: 'Photos are cropped, toned and compressed. NASA photos do not imply NASA endorses this site.' }) + `<section class="wrap close">${tile(table(['Photo', 'By', 'License', 'Changes'], Object.values(IMG).map(p => [`<a href="${safe(p.url)}">${esc(p.alt)}</a>`, esc(p.credit), esc(p.license), esc(p.changes)])), 'list')}</section>` +
      section('Data and tools', tile(table(['What', 'From', 'Terms'], [['Robotaxi outlines', '<a href="https://github.com/EwoutH/robotaxi_stats">EwoutH/robotaxi_stats</a> and <a href="https://robotaxitracker.com">Robotaxi Tracker</a>', '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> (Robotaxi Tracker)'], ['Starship status', '<a href="https://starshipdesk.com/vehicles/">Starship Desk</a>', ''], ['Launch data', '<a href="https://thespacedevs.com/">The Space Devs</a>', ''], ['Base map', '<a href="https://www.naturalearthdata.com/">Natural Earth</a>, drawn with MapLibre', 'Public domain'], ['Most promise quotes', '<a href="https://twoweeks.lol">twoweeks.lol</a>, shortened', '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'], ['Typeface', 'Geist, by Vercel', '']]), 'list'));
  }
};
const companyPromises = c => open().filter(p => c.name.includes(p.company));
const openSince = c => c.since ? day(c.since) : c.status === 'announced' ? 'Not open yet' : 'Not known';
const companyCards = () => D.companies.map(c => card({ title: esc(c.name), href: `#companies-${slug(c.name)}`, line: esc(c.status), src: cite(c.src, c.as_of) })).join('');

/* Robotaxi charts */
const fleetChart = () => {
  const all = D.robotaxi.fleet_history.map(r => ({ ...r, label: day(r.date) })), ranges = [['All', 0], ['30 days', 31]];
  return chart('fleet', [
    { tab: 'Total', title: 'Robotaxis registered in Texas', note: D.robotaxi.fleet_note, kind: 'area', fmt: num, ranges, rows: all, series: [{ key: 'model_y', name: 'Model Y', color: 'ink' }, { key: 'cybercab', name: 'Cybercab', color: 'cab' }, ...(all.some(r => r.unlabeled) ? [{ key: 'unlabeled', name: 'Model not known', color: 'mute' }] : [])] },
    { tab: 'Added', title: 'Added since the count before', note: 'Counts are about a week apart, but not evenly spaced.', kind: 'bars', flat: true, fmt: v => v == null ? 'n/a' : '+' + num(v), rows: all.slice(1).map((r, i) => ({ label: shortDay(r.date), n: r.total - all[i].total, src: r.src })).slice(-8), series: [{ key: 'n', name: 'Added', color: 'ink' }] }
  ]);
};
function safetyChart() {
  const s = D.safety_report, dates = [...new Set(s.cities.flatMap(c => c.weeks.map(w => w[0])))].filter(d => d >= s.period_start.slice(0, 8)).sort();
  const at = (c, d) => c.weeks.filter(w => w[0] <= d).at(-1)?.[1] || 0, view = c => ({ tab: c.city, title: 'Counted miles in each area', note: 'Miles with no safety monitor in the car, from Tesla’s safety report.', kind: 'area', fmt: v => v == null ? 'n/a' : v < 1000 ? num(v) : fmtK(v), src: s.src, series: [{ key: 'm', name: 'Miles', color: 'ink' }], rows: dates.filter(d => d >= c.weeks[0][0]).map(d => ({ date: d, label: `Through the week of ${day(d)}`, m: at(c, d) })) });
  return chart('safe', s.cities.map(view));
}

/* Page behaviour */
const WIRE = {
  home(arg) {
    const now = today(), y = new Date(); y.setDate(y.getDate() - 1); const yest = y.toLocaleDateString('sv-SE');
    const out = document.getElementById('nout'), draw = () => { const t = UI.topic || 'all', a = D.updates.filter(u => t === 'all' || u.topic === t); out.innerHTML = grouped(firstOf(a, 6, 'allNews').map(newsRow), r => r.iso >= now ? 'Today' : r.iso === yest ? 'Yesterday' : 'Earlier', (r, g) => g === 'Earlier' ? r : { ...r, iso: null }) + allButton(a, 6, 'allNews'); wireAll(out, 'allNews', 6, '.t a', draw); };
    wireSeg('topic', t => { UI.topic = t; draw(); }); guessCard(document.getElementById('guess')); wireScale();
    if (arg === 'scale') return document.getElementById('scale');
  },
  robotaxi(arg) {
    const root = document.getElementById('covmap'), list = coverageMap(root), cov = coverage(), say = document.getElementById('found'), hint = say.textContent, find = document.getElementById('findcity'); let wait;
    wireSeg('cities', k => {
      const a = D.robotaxi.cities.filter(c => k === 'all' || c.status === k || (k === 'cab' && c.vehicles.includes('Cybercab')));
      document.getElementById('cities').innerHTML = table(['Area', 'Status', 'Size', 'Open since', 'Latest expansion', 'Vehicles', 'Notes'], a.map(c => { const g = growthOf(c.name); return [`${esc(c.name)}, ${esc(c.state)}`, status(c.status), cov[c.name] ? sqmi(cov[c.name].area_sq_mi) : '', openSince(c).replace(/ (?=\d+,)/, '\u00a0'), g.length > 1 ? day(g.at(-1).properties.added).replace(' ', '\u00a0') : '', c.vehicles.map(esc).join(', '), esc(c.note)]; }), { st: 1 });
    });
    const fold = main.querySelector('.compare'); fold.open = !!UI.compare; fold.addEventListener('toggle', () => { UI.compare = fold.open; });
    const only = names => { list.names = names; root.querySelectorAll('.choices button').forEach(b => { b.hidden = !!names && !names.includes(b.dataset.pick); }); };
    const look = async () => {
      const q = find.value, r = findCity(q); UI.cityText = q; only(null);
      if (r.all) { say.textContent = hint; return list.pick(''); }
      if (r.hits.length === 1 && !r.say) { const c = r.hits[0]; only([c.name]); say.textContent = c.status === 'announced' ? `${c.name} is announced, but not open yet.` : c.status === 'driverless' ? `Yes. ${c.name} is open, with nobody at the wheel.` : `${c.name} is open, with a safety driver on board.`; return list.pick(c.name); }
      list.pick('');
      if (r.hits.length) { const names = r.hits.map(c => c.name); only(names); say.textContent = r.say || `${names.length} matches. Pick one from the list.`; return names.length > 1 ? list.fit(names) : list.pick(names[0]); }
      if (r.say) { say.textContent = r.say; return; }
      const n = await nearestTo(r.q, q.trim()); if (find.value !== q) return;
      say.textContent = n.say; if (n.city) list.pick(n.city);
    };
    find.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(look, 300); });
    find.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(wait); look().then(() => { if (innerWidth < 900) root.scrollIntoView({ block: 'start' }); }); } });
    leaving.push(() => clearTimeout(wait));
    // Picking a place by hand ends the typed search.
    root.addEventListener('click', e => { if (e.target.closest('[data-pick],.spot') && find.value && !(list.names?.length > 1)) { find.value = UI.cityText = ''; only(null); say.textContent = hint; } });
    const city = arg && D.robotaxi.cities.find(c => slug(c.name) === arg), state = arg && !city && Object.values(STATES).find(v => slug(v) === arg), typed = state || (city ? '' : UI.cityText), chosen = city ? city.name : UI.city;
    if (typed) { find.value = typed; look().then(() => { if (chosen && !state && UI.city !== chosen) list.pick(chosen); }); } else { UI.cityText = ''; if (chosen) list.pick(chosen); }
    return city || state ? document.getElementById('where') : ['where', 'miles', 'safety'].includes(arg) ? document.getElementById(arg) : null;
  },
  sites(arg) {
    const list = sitesMap(document.getElementById('sitemap')), want = D.launch_sites.find(s => s.id === arg);
    if (want || UI.site) list.pick(want ? want.id : UI.site);
    return want ? document.getElementById('where') : arg === 'months' ? document.getElementById('months') : null;
  },
  falcon(arg) {
    const all = D.falcon_fleet.boosters, want = arg && all.find(b => b.id.toLowerCase() === arg), kept = want?.id || UI.falcon, max = Math.max(...all.map(b => b.flights)), box = document.getElementById('fbars');
    const sort = { flights: (a, b) => b.flights - a.flights, last: (a, b) => (b.last_flight || '') < (a.last_flight || '') ? -1 : 1, id: (a, b) => a.id < b.id ? -1 : 1 };
    if (want) UI.falcon = want.id;
    const draw = () => {
      const a = [...all].sort(sort[UI.falcons || 'flights']);
      if (a.findIndex(b => b.id === kept) > 9) UI.allFalcons = true;
      box.innerHTML = `<div class="fleet head"><span>Booster</span><span>Flights</span><span></span><span>Landings</span><span>Last flight</span></div>${firstOf(a, 10, 'allFalcons').map(b => `<div class="fleet${b.id === kept ? ' hit' : ''}" data-id="${esc(b.id)}"><b>${esc(b.id)}</b><b class="n">${+b.flights}</b><i><s style="width:${b.flights / max * 100}%"></s></i><span class="l">${+b.landings}<em> landings</em></span><span class="date">${b.last_flight ? day(b.last_flight) : 'Not flown yet'}</span></div>`).join('')}${allButton(a, 10, 'allFalcons')}`;
      wireAll(box, 'allFalcons', 10, '.fleet:not(.head)', draw);
    };
    wireSeg('falcons', k => { UI.falcons = k; draw(); });
    return want ? byId(want.id) : null;
  },
  stocks() { const go = () => main.querySelectorAll('[data-tv]').forEach(priceChart); go(); onTheme.push(go); },
  filings(arg) {
    const q = document.getElementById('f-q'), draw = () => {
      const c = UI.company || 'all', f = UI.form || 'all', s = q.value.trim().toLowerCase(), a = D.filings.filter(x => (c === 'all' || x.company === c) && (f === 'all' || x.form === f) && (!s || `${x.title} ${x.summary || ''} ${x.form} ${x.company}`.toLowerCase().includes(s)));
      document.getElementById('f-out').innerHTML = a.length ? grouped(a.map(filingRow), r => part(r.iso, { month: 'long', year: 'numeric' })) : '<p class="empty">No filings match. Clear the search or pick another form.</p>';
    };
    q.value = UI.q || ''; wireSeg('company', () => draw()); wireSeg('form', () => draw()); q.addEventListener('input', () => { UI.q = q.value; draw(); });
    return arg ? byId(arg) : null;
  },
  companies: arg => arg ? document.getElementById('c-' + arg) : null,
  launches: wireLaunches, starship: wireStarship, promises: wirePromises
};
function priceChart(box) {
  const s = document.createElement('script'), w = document.createElement('div'); box.innerHTML = ''; box.className = 'tv';
  s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js'; s.async = true; s.onerror = () => { box.className = 'tv no'; box.innerHTML = `<p class="empty">The live price chart could not load here. <a href="https://www.tradingview.com/symbols/${esc(box.dataset.tv.replace(':', '-'))}/">Open it on TradingView</a>.</p>`; };
  s.textContent = JSON.stringify({ symbols: [[box.dataset.tv + '|6M']], width: '100%', height: '100%', locale: 'en', colorTheme: document.documentElement.dataset.theme, isTransparent: true, chartType: 'area' });
  w.className = 'tradingview-widget-container'; w.style.cssText = 'width:100%;height:100%'; w.innerHTML = '<div class="tradingview-widget-container__widget"></div>'; w.append(s); box.append(w);
}
