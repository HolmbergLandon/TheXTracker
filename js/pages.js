'use strict';
// One function per page. Each returns the page's HTML; WIRE[page] then connects its controls and returns the element a deep link points at.
const GROUPS = {
  tesla: [['tesla', 'Overview', 'Tesla'], ['robotaxi', 'Robotaxi']],
  spacex: [['spacex', 'Overview', 'SpaceX'], ['launches', 'Launches'], ['starship', 'Starship'], ['falcon', 'Falcon'], ['sites', 'Launch sites']],
  money: [['stocks', 'Stocks'], ['filings', 'Filings']],
  promises: [['promises', 'Promises']], companies: [['companies', 'Companies']]
};
const pageName = id => { const p = Object.values(GROUPS).flat().find(x => x[0] === id); return p ? p[2] || p[1] : id === 'credits' ? 'Credits' : 'Home'; };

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
const filingRow = f => ({ iso: f.filed, id: filingId(f), title: `<a href="${safe(f.url)}">${esc(f.title)}</a>`, line: f.summary ? esc(f.summary) : '', meta: `<span class="tag">${esc(f.company)}</span><span>${esc(f.form)}</span>` });
function latest(name) {
  const news = newsOf(name).slice(0, 4), f = D.filings.find(x => x.company === name), p = bySoonest(open().filter(x => x.company === name)).slice(0, 3), n = open().filter(x => x.company === name).length;
  return section('Latest', `<div class="grid two"><div class="tile list">${tileHead('News')}${rows(news.map(newsRow))}</div><div class="stack"><div class="tile list">${tileHead('Latest filing', more('#filings', 'All filings'))}${f ? rows([filingRow(f)]) : ''}</div><div class="tile list">${tileHead('Promises', more('#promises', `All ${n}`))}${rows(p.map(promiseShort))}</div></div></div>`);
}

const doors = {
  robotaxi: () => ({ href: '#robotaxi', name: 'Robotaxi', pic: 'cybercab', stage: true, fact: `<b>${num(D.robotaxi.fleet_history.at(-1).total)}</b> registered` }),
  launches: () => ({ href: '#launches', name: 'Launches', pic: 'streak', fact: `<b>${num(D.launches.counts.total)}</b> in ${thisYear()}` }),
  starship: () => ({ href: '#starship', name: 'Starship', pic: 'ship-bay', fact: `<b>${D.starship_fleet.vehicles.length}</b> tracked` }),
  falcon: () => ({ href: '#falcon', name: 'Falcon', pic: 'falcon-landing', fact: `<b>${Math.max(...D.falcon_fleet.boosters.map(b => b.flights))}</b> flights, the record` }),
  sites: () => ({ href: '#sites', name: 'Launch sites', pic: 'liftoff', fact: `<b>${D.launch_sites.filter(s => s.status === 'active').length}</b> active pads` }),
  stocks: () => ({ href: '#stocks', name: 'Stocks', pic: 'orbit', fact: `<b>$${D.stocks.TSLA.close.toFixed(2)}</b> TSLA` }),
  filings: () => ({ href: '#filings', name: 'Filings', pic: 'b24-mono', fact: `<b>${shortDay(D.filings[0].filed)}</b> latest` }),
  promises: () => ({ href: '#promises', name: 'Promises', pic: 'catch', fact: `<b>${open().length}</b> still open` })
};
const directory = ids => `<div class="grid four">${ids.map(id => door(doors[id]())).join('')}</div>`;

/* Tesla against SpaceX, last quarter both have reported */
function lastQuarter() {
  const [a, b] = [D.tesla.quarters, D.spacex.quarters], q = a.findLast(r => r.revenue_m != null && b.some(x => x.q === r.q && x.revenue_m != null))?.q; if (!q) return null;
  const of = s => { const i = s.findIndex(r => r.q === q); return [s[i], s[i - 1]]; }; return { q, t: of(a), s: of(b) };
}
const growth = ([r, p]) => p?.revenue_m ? `${r.revenue_m >= p.revenue_m ? '+' : '−'}${Math.abs((r.revenue_m - p.revenue_m) / p.revenue_m * 100).toFixed(0)}%` : 'n/a';
const matchTile = () => {
  const x = lastQuarter(); if (!x) return '';
  const pair = (label, key) => { const v = [x.t[0][key], x.s[0][key]], m = Math.max(...v.map(n => Math.abs(n || 0)), 1); return `<div class="match"><h3>${label}</h3>${[['Tesla', 'ink'], ['SpaceX', 'blue']].map(([n, c], i) => `<div class="bar"><span>${n}</span><i><s style="width:${Math.abs(v[i] || 0) / m * 100}%;background:${tone(c)}"></s></i><b>${usd(v[i])}</b></div>`).join('')}</div>`; };
  return tile(`<div class="grid two">${pair('Revenue', 'revenue_m')}${pair('Net income', 'net_income_m')}</div>${foot(`${qName(x.q)}. Source: ${sourcesOf([x.t[0].src, x.s[0].src])}.`)}`);
};

const VIEWS = {
  home() {
    const h = D.meta.headline, k = homePhoto(), n = nextLaunch(), f = D.robotaxi.fleet_history.at(-1);
    const go = { tesla: ['#robotaxi', 'Open Robotaxi'], 'starship-catch': ['#starship', 'Open Starship'], 'starship-flight': ['#starship', 'Open Starship'], 'starship-ground': ['#starship', 'Open Starship'], 'falcon-launch': ['#launches', 'Open Launches'], 'falcon-landing': ['#falcon', 'Open Falcon'] }[h.theme];
    return pageTop({ title: esc(h.title), text: `${esc(h.text)} ${cite(h.src)}`, button: go ? button(...go) : '', pic: k, cap: `File photo: ${credit(k)}`, cells: [
      n ? { label: 'Next launch', value: `<span data-left>${left(n)}</span>`, note: esc(n.mission), href: '#launches' } : { label: `Launches in ${thisYear()}`, value: num(D.launches.counts.total), href: '#launches' },
      { label: 'Robotaxis in Texas', value: num(f.total), note: 'registered', href: '#robotaxi' }, stockCell('TSLA'), stockCell('SPCX')] }) +
      section('Explore', directory(['robotaxi', 'launches', 'starship', 'falcon', 'sites', 'stocks', 'filings', 'promises'])) +
      `<section class="wrap block"><div class="grid news"><div><div class="head"><h2>What’s new</h2><div class="side">${seg('topic', 'Topic', [['all', 'All'], ...[...new Set(D.updates.map(u => u.topic))].map(t => [t, TOPIC[t][0]])])}</div></div><div class="tile list" id="nout"></div></div><div><div class="head"><h2>Next launches</h2></div><div class="tile list">${rows(upcoming().slice(0, 5).map(l => ({ ...launchRow(l), line: '' })))}${more('#launches', 'Full schedule')}</div>${foot(utcNote)}</div></div></section>` +
      section('Robotaxi miles', `<div class="well car"><div class="say"><div class="lead"><b data-miles data-live>${num(milesNow())}</b><span>miles driven autonomously, and counting</span></div><dl><dt>Every minute</dt><dd>+${num(pace().minute)}</dd><dt>Every day</dt><dd>+${num(pace().day)}</dd><dt>Driverless areas</dt><dd>${driverless().length}</dd></dl>${button('#robotaxi', 'See where it runs')}</div>${car()}</div>${foot(`The counter is an estimate from ${cite('tesla-robotaxi')}. ${credit('cybercab')}, background removed.`)}`) +
      section('Tesla and SpaceX, last quarter', matchTile(), { side: more('#stocks', 'Every quarter') }) +
      section('Promises', promiseDuo(), { side: more('#promises', 'All promises') }) +
      section('Other companies', `<div class="cards c3">${companyCards()}</div>`, { side: more('#companies', 'All companies') });
  },
  tesla() {
    const t = D.tesla, q = t.quarters, v = (...a) => quarterView(...a), d = lastOf(q, 'deliveries');
    return pageTop({ title: 'Tesla', text: 'Cars, energy and autonomy, by the quarter.', lead: num(d.deliveries), label: `vehicles delivered, ${qName(d.q)}`, pic: 'cybercab-front', cells: [quarterCell(q, 'revenue_m', 'Revenue', usd), quarterCell(q, 'net_income_m', 'Net income', usd), quarterCell(q, 'storage_gwh', 'Energy storage', x => `${fmt1(x)} GWh`), stockCell('TSLA')] }) +
      section('By the quarter', `<div class="grid two">${chart('t-del', [v('Deliveries', 'Deliveries', 'deliveries', q, fmtK, 'ink', 'Cars handed to customers.')])}${chart('t-rev', [segmentView(q, [{ key: 'automotive_m', name: 'Cars', color: 'ink' }, { key: 'energy_m', name: 'Energy', color: 'blue' }, { key: 'services_m', name: 'Services', color: 'mute' }], ['tsla-q2-deck', 'tsla-10q-q3'], 'Cars includes leasing and regulatory credits. Services includes Supercharging, repairs, used cars and insurance.')])}${chart('t-net', [v('Net income', 'Net income', 'net_income_m', q, usd, 'ink', 'Profit after all costs and taxes.')])}${chart('t-sto', [v('Storage', 'Energy storage, GWh', 'storage_gwh', q, fmt1, 'ink', 'Megapack and Powerwall deployed.')])}</div>`) +
      section('More measures', chart('t-more', [v('Operating income', 'Operating income', 'operating_income_m', q, usd, 'ink'), v('Free cash flow', 'Free cash flow', 'free_cash_flow_m', q, usd, 'ink'), v('FSD', 'FSD subscriptions, millions', 'fsd_subs_m', q, x => x == null ? 'n/a' : x.toFixed(2), 'ink'), v('Production', 'Vehicles built', 'production', q, fmtK, 'ink'), v('Superchargers', 'Supercharger connectors', 'connectors', q, fmtK, 'ink')])) +
      section('Key figures', facts(t.latest.filter(m => !['deliveries', 'storage'].includes(m.id)))) + section('Rollouts', rollouts(t.rollouts, ['cybercab-front'])) + latest('Tesla');
  },
  spacex() {
    const s = D.spacex, q = s.quarters, v = (...a) => quarterView(...a), c = D.launches.counts;
    return pageTop({ title: 'SpaceX', text: 'Launch, Starlink and AI.', lead: num(c.total), label: `launches in ${c.year}, to ${shortDay(c.as_of)}`, pic: 'approach', cells: [quarterCell(q, 'revenue_m', 'Revenue', usd), quarterCell(q, 'net_income_m', 'Net income', usd), quarterCell(q, 'starlink_subs_m', 'Starlink', x => `${fmt1(x)}M`, 'subscribers, '), stockCell('SPCX')] }) +
      section('Explore', directory(['launches', 'starship', 'falcon', 'sites'])) +
      section('By the quarter', `<div class="grid two">${chart('s-rev', [segmentView(q, [{ key: 'connectivity_m', name: 'Starlink', color: 'blue' }, { key: 'ai_m', name: 'AI', color: 'ink' }, { key: 'space_m', name: 'Space', color: 'mute' }], ['spcx-q2', 'spcx-10q-q3', 'spcx-prospectus'], '2025 includes xAI, bought in February 2026. Q4 2025 is the full year minus the first nine months.')])}${chart('s-net', [v('Net income', 'Net income', 'net_income_m', q, usd, 'blue', 'Q1 2026 is worked out from the six-month total, and Q4 2025 from the full year minus the first nine months.')])}</div>`) +
      section('More measures', chart('s-more', [v('Subscribers', 'Starlink subscribers, millions', 'starlink_subs_m', q, fmt1, 'blue'), v('Launches', 'Launches by quarter', 'launches', q, x => x == null ? 'n/a' : String(x), 'blue')])) +
      section('Key figures', facts(s.latest.filter(m => !['launches', 'revenue', 'subs'].includes(m.id)))) + section('Rollouts', rollouts(s.rollouts, ['approach', 'streak', 'ship-bay', 'falcon-landing', 'liftoff'])) + latest('SpaceX');
  },
  robotaxi() {
    const r = D.robotaxi, on = running(), cov = coverage(), size = c => cov[c.name]?.area_sq_mi || 0, by = [...r.cities].sort((a, b) => size(b) - size(a)), s = D.safety_report, h = r.fleet_history, dates = Object.values(cov).map(c => c.as_of).sort();
    const since = k => { const a = h.at(-1), b = h.findLast(x => x.date < a.date && x[k] !== a[k]); return b ? `+${num(a[k] - b[k])} since ${shortDay(h[h.indexOf(b)].date)}` : ''; }, fleetNote = { fleet: since('total'), cybercabs: since('cybercab') };
    const per = u => { const n = pace()[u]; return { label: `Per ${u}`, value: `+${n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : num(n)}`, note: 'miles' }; };
    return pageTop({ title: 'Robotaxi', text: `Tesla’s own ride service. ${driverless().length} areas run with nobody at the wheel.`, lead: `<span data-miles data-live>${num(milesNow())}</span>`, label: 'miles driven autonomously', art: car(), cap: `Estimate from ${cite('tesla-robotaxi', usDay(D.robotaxi_miles.read_at))}, ${D.robotaxi_miles.pace ? 'at the pace of the last 24 hours' : 'at Tesla’s stated pace'}. ${credit('cybercab')}, background removed.`, cells: ['minute', 'hour', 'day', 'week', 'month', 'year'].map(per) }) +
      section('Where can I ride?', `<div class="tile split map-split" id="covmap"><div class="mapcol"><div class="map"></div><div class="growth"></div></div><div class="choices">${choice('', 'All areas', `${num(Math.round(Object.values(cov).reduce((a, c) => a + c.area_sq_mi, 0)))} sq mi`, `<span>${on.length} running, ${r.cities.length - on.length} announced</span>`, true)}${by.map(c => choice(c.name, esc(c.name), size(c) ? sqmi(size(c)) : '', status(c.status))).join('')}</div></div><div class="gap">${seg('cities', 'Status', [['all', 'All', r.cities.length], ['driverless', 'Driverless', driverless().length], ['cab', 'Has Cybercab', r.cities.filter(c => c.vehicles.includes('Cybercab')).length], ['announced', 'Announced', r.cities.length - on.length]])}</div><div class="tile list" id="cities"></div>` +
        foot(`Cities: ${sourcesOf(['tesla-robotaxi', ...r.cities.map(c => c.src)])}. Outlines: <a href="https://github.com/EwoutH/robotaxi_stats">EwoutH/robotaxi_stats</a> and <a href="https://github.com/Robotaxi-Tracker/robotaxi-service-areas">Robotaxi Tracker</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), in effect from ${shortDay(dates[0])} to ${day(dates.at(-1))}. ${Object.values(cov).filter(c => c.exact === false).length} are traced from Tesla’s map images, so edges are approximate. Dates are when Tesla announced an expansion, or when a tracker first saw it.`),
        { id: 'where', side: `<div class="finder"><input id="findcity" type="search" placeholder="City or state" aria-label="Find your city or state" autocomplete="off"></div><button type="button" class="btn alt" id="grow">Watch it grow</button>`, note: '<span id="found" role="status">Type your city to see if it is covered.</span>' }) +
      section('Fleet', stats(r.metrics.map(m => ({ label: esc(m.label), value: esc(m.display), note: `${fleetNote[m.id] ? `<strong>${fleetNote[m.id]}</strong><br>` : ''}${m.note ? `${esc(m.note)}<br>` : ''}${cite(m.src, m.as_of)}` }))) + `<div class="gap">${fleetChart()}</div>`) +
      section('Safety', `<div class="grid seven">${safetyChart()}<div class="tile vs">${tileHead('Tesla against its human-driver estimate')}<p>${fmtK(s.total)} miles with no safety monitor, ${shortDay(s.period_start)} to ${day(s.as_of)}.</p>${s.safety.map(x => { const m = Math.max(x.value, x.human_estimate); return `<div class="match"><h4>${esc(x.label)}</h4>${[['Robotaxi', x.value, 'ink'], ['Human estimate', x.human_estimate, 'mute']].map(([n, v, c]) => `<div class="bar"><span>${n}</span><i><s style="width:${v / m * 100}%;background:${tone(c)}"></s></i><b>${num(v)}</b></div>`).join('')}</div>`; }).join('')}${foot(`Tesla’s own figures. Source: ${cite(s.src, s.as_of)}.`)}</div></div>` +
        `<div class="gap">${stats([...[['After dark', 'after_dark'], ['Rush hour', 'rush_hour'], ['Rain', 'rain']].map(([l, k]) => ({ label: l, value: fmtK(s.conditions[k]), note: `miles, no monitor<br>${cite(s.src, s.as_of)}` })), ...r.safety.map(m => ({ label: esc(m.label), value: esc(m.display), note: `${m.note ? `${esc(m.note)}<br>` : ''}${cite(m.src, m.as_of)}` }))])}</div>`,
        { note: `Tesla’s own report to ${day(s.as_of)}, then newer federal crash reports. They cover different dates and miles, so they do not match.` }) +
      `${D.robotaxi_miles.history.length > 2 ? section('Miles, day by day', milesChart()) : ''}` +
      section('Milestones', tile(rows([...r.timeline].reverse().map(t => ({ iso: t.date, title: esc(t.title), line: esc(t.text), meta: cite(t.src) }))), 'list'));
  },
  launches: launchesView, starship: starshipView, promises: promisesView,
  falcon() {
    const f = D.falcon_fleet, b = f.boosters, sum = k => b.reduce((a, x) => a + x[k], 0), best = [...b].sort((x, y) => y.flights - x.flights)[0], last = [...b].sort((x, y) => (y.last_flight || '') < (x.last_flight || '') ? -1 : 1)[0];
    return pageTop({ title: 'Falcon', text: 'Land, check, fly again.', lead: best.flights, label: `flights by ${esc(best.id)}, the most of any active booster`, pic: 'falcon-landing', cells: [{ label: 'Active boosters', value: b.length }, { label: 'Flights', value: num(sum('flights')), note: 'between them' }, { label: 'Landings', value: num(sum('landings')), note: 'between them' }, { label: 'Latest to fly', value: esc(last.id), note: day(last.last_flight), href: `#falcon-${esc(last.id.toLowerCase())}` }] }) +
      section('Boosters', `<div class="tile list" id="fbars"></div>${foot(`${cite(f.src, f.as_of)}. Boosters with 0 flights are listed as active but have not flown.`)}`, { side: seg('falcons', 'Sort by', [['flights', 'Most flown'], ['last', 'Latest flight'], ['id', 'Serial number']]) });
  },
  sites() {
    const s = D.launch_sites, sorted = [...s].sort((a, b) => padCount(b.id) - padCount(a.id)), n = k => s.filter(x => x.status === k).length, best = sorted[0];
    return pageTop({ title: 'Launch sites', text: 'Where every SpaceX rocket leaves from.', lead: n('active'), label: 'active pads', pic: 'liftoff', cells: [{ label: 'Busiest pad', value: padCount(best.id) ? esc(best.name) : 'None yet', note: `${plural(padCount(best.id), 'launch', 'launches')} in ${thisYear()}`, href: `#sites-${esc(best.id)}` }, { label: `Launches in ${thisYear()}`, value: num(D.launches.counts.total), href: '#launches' }, { label: 'Being built', value: n('construction') }, { label: 'Idle', value: n('idle') }] }) +
      section('Map', `<div class="tile split map-split" id="sitemap"><div class="mapcol"><div class="map"></div><div class="growth"><div class="key"><i class="dotkey" aria-hidden="true"></i><span>Bigger dot, more launches in ${thisYear()}</span></div></div></div><div class="choices">${choice('', 'All launch sites', num(s.reduce((a, x) => a + padCount(x.id), 0)), `<span>launches in ${thisYear()}</span>`, true)}${sorted.map(x => choice(x.id, esc(x.name), num(padCount(x.id)), `<span>${esc(x.site)}</span>${status(x.status)}`)).join('')}</div></div>`, { id: 'where', note: 'Pick a pad to zoom in.' }) +
      section('By month', monthChart()) +
      section('Pads', tile(table(['Pad', 'Site', 'Status', `Launches in ${thisYear()}`, 'Rockets', 'Notes', 'Source'], sorted.map(x => [esc(x.name), esc(x.site), status(x.status), num(padCount(x.id)), esc(x.vehicles.join(', ')), esc(x.note), cite(x.src, x.as_of)]), { st: 2, ids: sorted.map(x => x.id) }), 'list'));
  },
  stocks() {
    const x = lastQuarter();
    const company = (k, page, all) => { const v = D.stocks[k], r = lastOf(all, 'revenue_m'); return `<article class="tile company">${tileHead(`<a href="#${page}">${esc(v.name)}</a>`, `<span class="tag">${esc(v.exchange)}: ${esc(k)}</span>`)}<div class="lead"><b>$${v.close.toFixed(2)}</b><span>${moveOf(v)} from the day before. Close on ${shortDay(v.as_of)}, ${cite(v.src)}</span></div><dl><dt>Market value</dt><dd>$${(v.market_cap / 1e12).toFixed(2)}T ${cite(v.market_cap_src, v.market_cap_as_of)}</dd><dt>Revenue, ${qName(r.q)}</dt><dd>${usd(r.revenue_m)} ${cite(r.src)}</dd><dt>Net income, ${qName(r.q)}</dt><dd>${usd(r.net_income_m)} ${cite(r.src)}</dd></dl>${v.note ? foot(esc(v.note)) : ''}</article>`; };
    return pageTop({ title: 'Stocks', text: 'Tesla and SpaceX, side by side.' }) + `<section class="wrap close" aria-label="Prices"><div class="grid two">${company('TSLA', 'tesla', D.tesla.quarters)}${company('SPCX', 'spacex', D.spacex.quarters)}</div></section>` +
      section('Price charts', `<div class="grid two">${Object.entries(D.stocks).map(([k, v]) => tile(`${tileHead(esc(v.name), `<span class="tag">${esc(k)}</span>`)}<div class="tv" data-tv="${esc(v.exchange)}:${esc(k)}"></div>`)).join('')}</div>`, { note: 'Live from TradingView.' }) +
      section('Quarter by quarter', versusCharts()) +
      (x ? section(`${qName(x.q)} compared`, tile(table(['Measure', '<a href="#tesla">Tesla</a>', '<a href="#spacex">SpaceX</a>'], [['Revenue', usd(x.t[0].revenue_m), usd(x.s[0].revenue_m)], ['Change on the quarter before', growth(x.t), growth(x.s)], ['Net income', usd(x.t[0].net_income_m), usd(x.s[0].net_income_m)]], { cls: 'versus' }) + foot(`Source: ${sourcesOf([x.t[0].src, x.s[0].src])}.`), 'list')) : '');
  },
  filings() {
    const f = D.filings, forms = [...new Set(f.map(x => x.form))].sort((a, b) => f.filter(x => x.form === b).length - f.filter(x => x.form === a).length), cell = (c, form) => { const x = f.find(y => y.company === c && (!form || y.form === form)); return x && { label: form ? `${c} quarterly report` : `Latest from ${c}`, value: shortDay(x.filed), note: esc(x.title), href: safe(x.url) }; }, by = c => f.filter(x => x.company === c).length;
    return pageTop({ title: 'SEC filings', text: 'What Tesla and SpaceX have told the regulator, newest first.', lead: shortDay(f[0].filed), label: `latest filing, ${esc(f[0].title.charAt(0).toLowerCase() + f[0].title.slice(1))}`, pic: 'b24-mono', cells: [cell('Tesla'), cell('SpaceX'), cell('Tesla', '10-Q'), cell('SpaceX', '10-Q')] }) +
      section('All filings', `<div class="filters">${seg('company', 'Company', [['all', 'Both', f.length], ['Tesla', 'Tesla', by('Tesla')], ['SpaceX', 'SpaceX', by('SpaceX')]])}${seg('form', 'Form', [['all', 'All forms'], ...forms.map(x => [x, x])])}<input id="f-q" type="search" placeholder="Search filings" aria-label="Search filings"></div><div class="tile list" id="f-out"></div>${foot('A selection. Full lists on EDGAR: <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1318605">Tesla</a>, <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1181412">SpaceX</a>.')}`);
  },
  companies() {
    const a = D.companies;
    return pageTop({ title: 'Companies', text: 'The rest of Elon Musk’s businesses. Tesla and SpaceX have their own pages.', lead: a.length, label: 'more companies followed here', pic: 'orbit', cells: a.map(c => ({ label: esc(c.name), value: `${companyPromises(c).length}`, note: 'open promises', href: `#companies-${slug(c.name)}` })) }) +
      a.map(c => { const news = newsOf(c.name).slice(0, 4), p = bySoonest(companyPromises(c)); return section(esc(c.name), `<div class="grid three">${tile(`${tileHead('About')}<p class="said">${esc(c.status)}</p><dl><dt>What</dt><dd>${esc(c.what)}</dd>${c.name.startsWith('xAI') ? '<dt>Owner</dt><dd><a href="#spacex">SpaceX</a></dd>' : ''}<dt>Site</dt><dd><a href="${safe(c.link)}">${esc(c.link.replace(/^https:\/\/(www\.)?/, ''))}</a></dd><dt>Source</dt><dd>${cite(c.src, c.as_of)}</dd></dl>`)}<div class="tile list">${tileHead('Promises')}${rows(p.map(promiseShort), 'No open promise on our list.')}</div><div class="tile list">${tileHead('News')}${rows(news.map(newsRow), 'No news in the last few weeks.')}</div></div>`, { id: 'c-' + slug(c.name) }); }).join('');
  },
  credits() {
    return pageTop({ title: 'Credits', text: 'Photos are cropped and compressed. NASA photos do not imply NASA endorses this site.' }) + `<section class="wrap close">${tile(table(['Photo', 'By', 'License', 'Changes'], Object.values(IMG).map(p => [`<a href="${safe(p.url)}">${esc(p.alt)}</a>`, esc(p.credit), esc(p.license), esc(p.changes)])), 'list')}</section>` +
      section('Data and tools', tile(table(['What', 'From', 'Terms'], [['Robotaxi outlines', '<a href="https://github.com/EwoutH/robotaxi_stats">EwoutH/robotaxi_stats</a> and <a href="https://robotaxitracker.com">Robotaxi Tracker</a>', '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> (Robotaxi Tracker)'], ['Starship status', '<a href="https://starshipdesk.com/vehicles/">Starship Desk</a>', ''], ['Launch data', '<a href="https://thespacedevs.com/">The Space Devs</a>', ''], ['Base map', '<a href="https://www.naturalearthdata.com/">Natural Earth</a>, drawn with MapLibre', 'Public domain'], ['Most promise quotes', '<a href="https://twoweeks.lol">twoweeks.lol</a>, shortened', '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'], ['Typeface', 'Geist, by Vercel', '']]), 'list'));
  }
};
const companyPromises = c => open().filter(p => c.name.includes(p.company));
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
  const at = (c, d) => c.weeks.filter(w => w[0] <= d).at(-1)?.[1] || 0, view = (tab, cs) => ({ tab, title: 'Miles with no safety monitor in the car', note: 'A count from Tesla’s safety report. The live counter at the top is an estimate of all autonomous miles.', kind: 'area', fmt: fmtK, src: s.src, series: [{ key: 'm', name: 'Miles', color: 'ink' }], rows: dates.map(d => ({ date: d, label: `Total through the week of ${day(d)}`, m: cs.reduce((a, c) => a + at(c, d), 0) })) });
  return chart('safe', [view('All', s.cities), ...s.cities.map(c => view(c.city, [c]))]);
}
const milesChart = () => chart('miles', [{ title: 'Tesla’s mile counter', kind: 'area', fmt: v => v == null ? 'n/a' : (v / 1e6).toFixed(1) + 'M', src: D.robotaxi_miles.src, series: [{ key: 'm', name: 'Miles', color: 'ink' }], rows: D.robotaxi_miles.history.map(([t, m]) => ({ date: usDay(t), label: day(usDay(t)), m })) }]);

/* Page behaviour */
const WIRE = {
  home() {
    const now = today(), y = new Date(); y.setDate(y.getDate() - 1); const yest = y.toLocaleDateString('sv-SE');
    const out = document.getElementById('nout'), draw = () => { const t = UI.topic || 'all', a = D.updates.filter(u => t === 'all' || u.topic === t), n = UI.allNews ? a.length : 6; out.innerHTML = grouped(a.slice(0, n).map(newsRow), r => r.iso >= now ? 'Today' : r.iso === yest ? 'Yesterday' : 'Earlier') + (a.length > n ? `<button type="button" class="btn alt all">Show all ${a.length}</button>` : ''); const b = out.querySelector('.all'); if (b) b.onclick = () => { UI.allNews = true; draw(); out.querySelectorAll('.t a')[6]?.focus({ preventScroll: true }); }; };
    wireSeg('topic', t => { UI.topic = t; draw(); }); guessCard(document.getElementById('guess'));
  },
  robotaxi(arg) {
    const root = document.getElementById('covmap'), list = coverageMap(root), cov = coverage(), say = document.getElementById('found'), hint = say.textContent;
    wireSeg('cities', k => {
      const a = D.robotaxi.cities.filter(c => k === 'all' || c.status === k || (k === 'cab' && c.vehicles.includes('Cybercab')));
      document.getElementById('cities').innerHTML = table(['Area', 'Status', 'Size', 'Open since', 'Latest expansion', 'Vehicles', 'Notes'], a.map(c => { const g = growthOf(c.name).at(-1)?.properties, n = growthOf(c.name).length; return [`${esc(c.name)}, ${esc(c.state)}`, status(c.status), cov[c.name] ? sqmi(cov[c.name].area_sq_mi) : '', c.since ? day(c.since) : '', n > 1 ? day(g.added) : '', c.vehicles.map(esc).join(', '), esc(c.note)]; }), { st: 1, ids: a.map(c => slug(c.name)) });
    });
    const show = c => { UI.city = c; list.pick(c); };
    const find = document.getElementById('findcity'); let wait;
    const look = async () => {
      const q = find.value, r = findCity(q), names = r.hits?.map(c => c.name);
      root.querySelectorAll('.choices button').forEach(b => { b.hidden = !!names?.length && !names.includes(b.dataset.pick); });
      if (r.all) { say.textContent = hint; return show(''); }
      if (r.hits.length === 1) { const c = r.hits[0]; say.textContent = c.status === 'announced' ? `${c.name} is announced, but not open yet.` : c.status === 'driverless' ? `Yes. ${c.name} is open, with nobody at the wheel.` : `${c.name} is open, with a safety driver on board.`; return show(c.name); }
      if (r.hits.length) { say.textContent = r.say || `${r.hits.length} matches. Pick one from the list.`; return; }
      if (r.say) { say.textContent = r.say; return; }
      const n = await nearestTo(r.q); if (find.value !== q) return;
      say.textContent = n.say || n; if (n.city) show(n.city);
    };
    find.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(look, 300); });
    find.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(wait); look().then(() => { if (innerWidth < 900) root.scrollIntoView({ block: 'start' }); }); } });
    leaving.push(() => clearTimeout(wait));
    const want = arg && D.robotaxi.cities.find(c => slug(c.name) === arg);
    if (want || UI.city) show(want ? want.name : UI.city);
    if (want) byId(arg)?.classList.add('hit');
    return want ? document.getElementById('where') : null;
  },
  sites(arg) {
    const list = sitesMap(document.getElementById('sitemap')), want = D.launch_sites.find(s => s.id === arg);
    if (!want) return null; list.pick(want.id); byId(want.id)?.classList.add('hit'); return document.getElementById('where');
  },
  falcon(arg) {
    const all = D.falcon_fleet.boosters, want = arg && all.find(b => b.id.toLowerCase() === arg), max = Math.max(...all.map(b => b.flights)), box = document.getElementById('fbars');
    const sort = { flights: (a, b) => b.flights - a.flights, last: (a, b) => (b.last_flight || '') < (a.last_flight || '') ? -1 : 1, id: (a, b) => a.id < b.id ? -1 : 1 };
    const draw = () => {
      const a = [...all].sort(sort[UI.falcons || 'flights']), n = UI.allFalcons || want && a.indexOf(want) > 9 ? a.length : 10;
      box.innerHTML = `<div class="fleet head"><span>Booster</span><span>Flights</span><span></span><span>Landings</span><span>Last flight</span></div>${a.slice(0, n).map(b => `<div class="fleet" data-id="${esc(b.id)}"><b>${esc(b.id)}</b><b class="n">${+b.flights}</b><i><s style="width:${b.flights / max * 100}%"></s></i><span class="l">${+b.landings}<em> landings</em></span><span class="d">${b.last_flight ? day(b.last_flight) : 'Not flown yet'}</span></div>`).join('')}${a.length > n ? `<button type="button" class="btn alt all">Show all ${a.length}</button>` : ''}`;
      const b = box.querySelector('.all'); if (b) b.onclick = () => { UI.allFalcons = true; draw(); };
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
