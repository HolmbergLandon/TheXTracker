'use strict';
{
const FILES = ['meta', 'sources', 'updates', 'stocks', 'tesla', 'spacex', 'robotaxi', 'launches', 'filings', 'companies'];
const D = {};
const main = document.getElementById('main'), tip = document.getElementById('tip');

// Text helpers. Everything from data/ goes through esc() before it reaches the page.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const safe = u => /^https:\/\//.test(u || '') ? esc(u) : '#';
const num = n => n == null ? 'n/a' : n.toLocaleString('en-US');
const usd = m => m == null ? 'n/a' : (m < 0 ? '−' : '') + '$' + (Math.abs(m) / 1000).toFixed(1) + 'B';
const day = d => { const [y, m, x] = d.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
const cite = (id, asOf) => { const s = D.sources[id]; return `<span class="src">${s ? `<a href="${safe(s.url)}">${esc(s.name)}</a>` : 'Source missing'}${asOf ? `, as of ${day(asOf)}` : ''}</span>`; };
const qName = q => q.replace(/(\d+)-Q(\d)/, 'Q$2 $1');

const PILL = { live: ['on', 'Running'], driverless: ['on', 'Driverless'], ramping: ['mid', 'Ramping up'], testing: ['mid', 'Testing'], 'safety-driver': ['mid', 'Safety driver'], planned: ['off', 'Planned'], announced: ['off', 'Announced'], delayed: ['bad', 'Delayed'], go: ['on', 'Go'], tbc: ['mid', 'To be confirmed'], tbd: ['off', 'Date not set'], success: ['on', 'Success'], failure: ['bad', 'Failure'], partial: ['bad', 'Partial failure'], caught: ['on', 'Caught'], splashdown: ['mid', 'Splashed down'], lost: ['bad', 'Lost'], none: ['off', 'Not reached'] };
const pill = s => { const [c, t] = PILL[s] || ['off', s]; return `<span class="pill ${c}">${esc(t)}</span>`; };

const when = l => {
  const d = new Date(l.net), utc = { timeZone: 'UTC' };
  if (l.precision === 'time') return d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  if (l.precision === 'day') return day(l.net);
  if (l.precision === 'month') return d.toLocaleDateString('en-US', { ...utc, month: 'long', year: 'numeric' });
  return `Q${Math.floor(d.getUTCMonth() / 3) + 1} ${d.getUTCFullYear()}`;
};
const nextLaunch = () => D.launches.upcoming.filter(l => l.precision === 'time' && new Date(l.net) > Date.now()).sort((a, b) => a.net < b.net ? -1 : 1)[0];
const left = l => { const s = Math.max(0, (new Date(l.net) - Date.now()) / 1000 | 0), d = s / 86400 | 0, h = s % 86400 / 3600 | 0, m = s % 3600 / 60 | 0; return `${d ? d + 'd ' : ''}${h}h ${String(m).padStart(2, '0')}m`; };

const metrics = a => `<div class="metrics">${a.map(m => `<div><span>${esc(m.label)}</span><b>${esc(m.display)}</b>${m.note ? `<p>${esc(m.note)}</p>` : ''}${cite(m.src, m.as_of)}</div>`).join('')}</div>`;
const table = (heads, rows, cls = 'stack') => `<table class="${cls}"><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${heads[i]}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const rollouts = a => table(['Program', 'Status', 'Where it stands'], a.map(r => [`<strong>${esc(r.name)}</strong>`, pill(r.status), `${esc(r.text)} <small>${cite(r.src, r.as_of)}</small>`]));
const feed = a => `<ul class="feed">${a.map(u => `<li><h3>${esc(u.title)}</h3><p>${esc(u.text)}</p><small>${day(u.date)}. </small>${cite(u.src)}${u.post_url ? ` <a class="src" href="${safe(u.post_url)}">See the post</a>` : ''}</li>`).join('')}</ul>`;
const band = (html, cls = '') => `<section class="band ${cls}">${html}</section>`;
const top = (t, l) => band(`<h1>${t}</h1><p class="lead">${l}</p>`);
const launchTable = a => table(['When', 'Mission', 'Rocket', 'From', 'Status'], a.map(l => [when(l), `<strong>${esc(l.mission)}</strong>${l.note ? `<small>${esc(l.note)}</small>` : ''}<small>${cite(l.src)}</small>`, esc(l.vehicle), esc(l.site), pill(l.status)]));

// Charts. Each is registered here, then drawn at its real width and redrawn on resize.
const charts = {};
const COL = { blue: 'var(--blue)', gold: 'var(--gold)', red: 'var(--red)' };
function chart(id, c) {
  charts[id] = c;
  const srcs = [...new Set(c.rows.map(r => r.src).filter(Boolean))].map(s => cite(s)).join('; ');
  return `<figure><h3>${esc(c.title)}</h3>${c.sub ? `<p class="src">${esc(c.sub)}</p>` : ''}${c.series.length > 1 ? `<div class="leg">${c.series.map(s => `<span><i style="background:${COL[s.color]}"></i>${esc(s.name)}</span>`).join('')}</div>` : ''}<svg data-chart="${id}" role="img" aria-label="${esc(c.title)}. The table below has every value."></svg><details><summary>Show as a table</summary><div class="scroll">${table(['Period', ...c.series.map(s => esc(s.name))], c.rows.map(r => [esc(r.label), ...c.series.map(s => c.fmt(r[s.key]))]), '')}</div></details><span class="src">${srcs}</span></figure>`;
}
function draw(svg) {
  const c = charts[svg.dataset.chart]; if (!c) return;
  const W = svg.clientWidth, H = 260, L = 4, R = 4, T = 26, B = 28; if (!W) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const sum = r => c.series.reduce((a, s) => a + (r[s.key] || 0), 0);
  const vals = c.rows.map(sum), max = Math.max(0, ...vals), min = Math.min(0, ...vals);
  const pad = min < 0 ? 18 : 0, y = v => T + (max - v) / (max - min || 1) * (H - T - B - pad), n = c.rows.length;
  const text = (x, yy, t, cls = '', a = 'middle') => `<text x="${x}" y="${yy}" text-anchor="${a}" class="${cls}">${esc(t)}</text>`;
  let o = `<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--rule)"/>`;
  if (c.kind === 'area') {
    const t0 = +new Date(c.rows[0].date), t1 = +new Date(c.rows[n - 1].date), x = r => L + (new Date(r.date) - t0) / (t1 - t0) * (W - L - R);
    const base = c.rows.map(() => 0);
    for (const s of c.series) {
      const lo = base.slice(); c.rows.forEach((r, i) => base[i] += r[s.key] || 0);
      const up = c.rows.map((r, i) => `${x(r)},${y(base[i])}`), dn = c.rows.map((r, i) => `${x(r)},${y(lo[i])}`).reverse();
      o += `<polygon points="${up.concat(dn).join(' ')}" fill="${COL[s.color]}" stroke="var(--bg)" stroke-width="2"/>`;
    }
    o += text(L, y(vals[0]) - 9, c.fmt(vals[0]), 'v', 'start') + text(W - R, y(vals[n - 1]) - 9, c.fmt(vals[n - 1]), 'v', 'end') + text(L, H - 6, c.rows[0].label, '', 'start') + text(W - R, H - 6, c.rows[n - 1].label, '', 'end');
    c.rows.forEach((r, i) => { const a = i ? (x(c.rows[i - 1]) + x(r)) / 2 : 0, b = i < n - 1 ? (x(r) + x(c.rows[i + 1])) / 2 : W; o += `<rect data-i="${i}" x="${a}" y="0" width="${b - a}" height="${H}" fill="transparent"/>`; });
  } else {
    const step = W / n, w = Math.min(64, step * .62);
    c.rows.forEach((r, i) => {
      const cx = step * (i + .5), v = vals[i], empty = c.series.every(s => r[s.key] == null);
      let acc = 0;
      if (!empty) c.series.forEach((s, k) => {
        const q = r[s.key] || 0; if (!q) return;
        const a = y(Math.max(acc, acc + q)), h = Math.max(1, Math.abs(y(acc + q) - y(acc)) - (k ? 2 : 0)), last = k === c.series.length - 1, rr = last ? Math.min(4, h) : 0; acc += q;
        const x = cx - w / 2, yb = a + h;
        o += q > 0 ? `<path d="M${x} ${yb}V${a + rr}q0 ${-rr} ${rr} ${-rr}h${w - 2 * rr}q${rr} 0 ${rr} ${rr}V${yb}z" fill="${COL[s.color]}"/>` : `<path d="M${x} ${a}V${yb - rr}q0 ${rr} ${rr} ${rr}h${w - 2 * rr}q${rr} 0 ${rr} ${-rr}V${a}z" fill="${COL.red}"/>`;
      });
      o += empty ? text(cx, y(0) - 8, 'n/a') : text(cx, v < 0 ? y(v) + 16 : y(v) - 8, c.fmt(v), 'v');
      o += text(cx, H - 6, step < 62 ? r.label.replace(/ 20/, ' ’') : r.label) + `<rect data-i="${i}" x="${step * i}" y="0" width="${step}" height="${H}" fill="transparent"/>`;
    });
  }
  svg.innerHTML = o;
}
const resize = new ResizeObserver(es => es.forEach(e => draw(e.target)));
const hideTip = () => { tip.hidden = true; };
document.addEventListener('pointermove', e => {
  const i = e.target.dataset?.i, svg = e.target.closest?.('[data-chart]');
  if (i == null || !svg) return hideTip();
  const c = charts[svg.dataset.chart], r = c.rows[i];
  tip.textContent = [r.label, ...c.series.map(s => `${s.name}: ${c.fmt(r[s.key])}`)].join('\n');
  tip.hidden = false;
  tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + 'px';
});
addEventListener('scroll', hideTip, { passive: true });

const bars = (id, title, key, rows, fmt, color = 'blue', sub) => chart(id, { title, sub, fmt, series: [{ key, name: title.split(',')[0], color }], rows: rows.map(q => ({ ...q, label: qName(q.q) })) });
const fleetChart = () => chart('fleet', { kind: 'area', title: 'Tesla robotaxis registered in Texas', sub: D.robotaxi.fleet_note, fmt: num,
  series: [{ key: 'model_y', name: 'Model Y', color: 'blue' }, { key: 'cybercab', name: 'Cybercab', color: 'gold' }, ...(D.robotaxi.fleet_history.some(r => r.unlabeled) ? [{ key: 'unlabeled', name: 'Model not known', color: 'red' }] : [])],
  rows: D.robotaxi.fleet_history.map(r => ({ ...r, label: day(r.date) })) });

const HERO = `<svg viewBox="0 0 640 520" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Drawing of a launch tower catching a steel rocket ship, with a gold two-seat car on the road below"><defs><linearGradient id="st"><stop offset="0" stop-color="#f7fafc"/><stop offset=".45" stop-color="#cfd8df"/><stop offset="1" stop-color="#7f8d98"/></linearGradient><linearGradient id="gd" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#c68f1c"/></linearGradient></defs>
<circle cx="150" cy="120" r="46" fill="#fff3c4"/><path d="M0 250q60-34 120-10 40-40 100-10 60-20 90 20H0zM420 190q50-30 90-6 50-26 130 10v14H420z" fill="#fff" opacity=".55"/>
<path d="M-1600 392h2240v140H-1600z" fill="#3f8f9b"/><path d="M-1600 408H0q160-14 320 0t320-4v126H-1600z" fill="#5d8a5a"/>
<g fill="#33414c"><path d="M430 60h70v350h-70z"/><path d="M500 60h12v350h-12z" fill="#1f2a33"/></g><path d="M430 60l70 58-70 58 70 58-70 58 70 58-70 58M500 60l-70 58 70 58-70 58 70 58-70 58 70 58" fill="none" stroke="#7d909e" stroke-width="5"/><path d="M448 28h34v32h-34z" fill="#33414c"/><path d="M465 4v26" stroke="#c8402c" stroke-width="5"/>
<path d="M262 170q0-70 45-112 45 42 45 112v176h-90z" fill="url(#st)"/><path d="M307 58q45 42 45 112v176h-34V120q0-36-11-62z" fill="#17212a" opacity=".82"/><path d="M262 128l-20 34v34l20-8zM352 128l20 34v34l-20-8zM262 288l-32 38v22h32zM352 288l32 38v22h-32z" fill="#26323c"/><path d="M262 224h56M262 268h56" stroke="#98a5af" stroke-width="2"/>
<path d="M250 200h184v16H250zM238 196h26v24h-26z" fill="#c8402c"/><path d="M250 216h184v6H250z" fill="#8f2919"/>
<path d="M276 346h14l-4 13h-7zM300 346h14l-4 13h-7zM324 346h14l-4 13h-7z" fill="#4b5862"/>
<path d="M-1600 440H0q200-22 640-6v96H-1600z" fill="#3b4248"/><path d="M-1600 482H0q240-16 640-2" fill="none" stroke="#f3f5f6" stroke-width="5" stroke-dasharray="46 34"/>
<ellipse cx="196" cy="494" rx="150" ry="9" fill="#23292d"/><path d="M52 474q-2-30 34-38 40-46 104-46 74 0 122 50 26 6 28 34l-6 14H60z" fill="url(#gd)"/><path d="M106 434q34-32 84-32 56 0 92 36l-84 4z" fill="#1c252c"/><path d="M196 403l4 38M54 462h286" stroke="#a97610" stroke-width="3" fill="none"/><path d="M322 446l16 8-1 5-20-5z" fill="#fff"/><path d="M52 456l16-2v6H52z" fill="#c8402c"/><g fill="#1c252c"><circle cx="106" cy="482" r="23"/><circle cx="288" cy="482" r="23"/></g><g fill="#d9a62e"><circle cx="106" cy="482" r="14"/><circle cx="288" cy="482" r="14"/></g></svg>`;

const pct = s => (s.close - s.prev_close) / s.prev_close * 100;
const move = s => { const p = pct(s); return `${p >= 0 ? 'up' : 'down'} ${Math.abs(p).toFixed(1)}%`; };

const VIEWS = {
  home() {
    const h = D.meta.headline, n = nextLaunch(), f = D.robotaxi.fleet_history.at(-1), st = D.stocks;
    const q = k => `<a href="#stocks"><span>${esc(st[k].name)} (${k})</span><b>$${st[k].close.toFixed(2)}</b><span>${move(st[k])} at the ${day(st[k].as_of)} close</span></a>`;
    return `<div class="hero"><div><h1>${esc(h.title)}</h1><p>${esc(h.text)}</p><p><a href="${safe(D.sources[h.src]?.url)}">Read more at ${esc(D.sources[h.src]?.name)}</a></p></div>${HERO}</div>
    <div class="band key">${q('TSLA')}${q('SPCX')}<a href="#robotaxi"><span>Robotaxis registered in Texas</span><b>${num(f.total)}</b><span>${num(f.cybercab)} are Cybercabs, ${day(f.date)}</span></a>
    <a href="#launches">${n ? `<span>Next launch, ${esc(n.mission)}</span><b data-left>${left(n)}</b><span>${when(n)}</span>` : '<span>Next launch</span><b>Not set</b><span>See the schedule</span>'}</a></div>` +
    band(`<div class="two"><div><h2 style="margin-bottom:18px">What changed</h2>${feed(D.updates.slice(0, 6))}</div><div>${fleetChart()}<div style="margin-top:36px">${launchesChart()}</div></div></div>`) +
    band(`<div class="head"><h2>Coming up on the pad</h2><a href="#launches">Full schedule</a></div>${launchTable(upcoming().slice(0, 4))}`, 'tint');
  },
  tesla() {
    const t = D.tesla, q = t.quarters;
    return top('Tesla', 'Quarterly numbers and where each product stands.') + band(metrics(t.latest)) +
      band(`<div class="two">${bars('del', 'Vehicles delivered, by quarter', 'deliveries', q, v => v == null ? 'n/a' : Math.round(v / 1000) + 'k')}${bars('sto', 'Energy storage deployed, GWh', 'storage_gwh', q, v => v == null ? 'n/a' : v.toFixed(1), 'gold')}${bars('rev', 'Revenue, by quarter', 'revenue_m', q, usd)}${bars('net', 'Net income, by quarter', 'net_income_m', q, usd, 'gold')}</div>`, 'tint') +
      band(`<h2 style="margin-bottom:14px">Rollouts</h2>${rollouts(t.rollouts)}`);
  },
  spacex() {
    const s = D.spacex, q = s.quarters, sf = s.starship, year = sf.at(-1).date.slice(0, 4), yr = sf.filter(f => f.date.startsWith(year) && f.launch !== 'planned');
    return top('SpaceX', 'Launch, Starlink and AI. A public company since June 12, 2026.') + band(metrics(s.latest)) +
      band(`<div class="two">${chart('seg', { title: 'Revenue by segment', sub: '2025 figures include xAI, which SpaceX bought in February 2026.', fmt: usd, series: [{ key: 'space_m', name: 'Space', color: 'red' }, { key: 'connectivity_m', name: 'Connectivity (Starlink)', color: 'blue' }, { key: 'ai_m', name: 'AI', color: 'gold' }], rows: q.map(r => ({ ...r, label: qName(r.q) })) })}${bars('snet', 'Net income, by quarter', 'net_income_m', q, usd, 'blue', 'Q1 2026 is worked out from the six-month total.')}</div>`, 'tint') +
      band(`<h2 style="margin-bottom:14px">Rollouts</h2>${rollouts(s.rollouts)}`) +
      band(`<div class="head"><div><h2>Starship flight log</h2><p class="lead">${yr.length} flights in ${year}. ${sf.filter(f => f.booster_result === 'caught').length} boosters and ${sf.filter(f => f.ship_result === 'caught').length} ships caught so far.</p></div></div>${table(['Flight', 'Date', 'Launch', 'Booster', 'Ship', 'Source'], [...sf].reverse().map(f => [`<strong>${f.n}</strong>`, day(f.date), pill(f.launch), `${pill(f.booster_result)}<small>${esc(f.booster)}</small>`, `${pill(f.ship_result)}<small>${esc(f.ship)}</small>`, cite(f.src)]))}<p class="src" style="margin-top:12px">“Not reached” means the flight ended before that stage could attempt a landing. Flight 15’s booster ran low on fuel and was diverted offshore.</p>`);
  },
  robotaxi() {
    const r = D.robotaxi, on = r.cities.filter(c => c.status !== 'announced');
    return top('Robotaxi rollout', `Running in ${on.length} areas, with ${r.cities.length - on.length} more announced.`) + band(metrics(r.metrics)) +
      band(fleetChart(), 'tint') +
      band(`<h2 style="margin-bottom:14px">Cities</h2>${table(['Area', 'Status', 'Since', 'Vehicles', 'Notes'], r.cities.map(c => [`<strong>${esc(c.name)}</strong>, ${esc(c.state)}`, pill(c.status), c.since ? `<span class="nw">${day(c.since)}</span>` : '', c.vehicles.map(v => `<span class="nw">${esc(v)}</span>`).join(', '), `${esc(c.note)} <small>${cite(c.src, c.as_of)}</small>`]))}`) +
      band(`<div class="two"><div><h2 style="margin-bottom:18px">Safety record</h2>${r.safety.map(m => `<div style="border-top:1px solid var(--rule);padding:14px 0"><h3>${esc(m.label)}: ${esc(m.display)}</h3><p class="src">${esc(m.note)}</p>${cite(m.src, m.as_of)}</div>`).join('')}</div><div><h2 style="margin-bottom:18px">How it got here</h2>${feed([...r.timeline].reverse())}</div></div>`, 'tint');
  },
  launches() {
    const n = nextLaunch();
    return (n ? `<section class="band count"><p>Next launch: ${esc(n.mission)} on ${esc(n.vehicle)}, from ${esc(n.site)}</p><div class="clock" data-left>${left(n)}</div><p>${when(n)}. Launch times often slip.</p></section>` : top('Launches', 'No dated launch is on the schedule right now.')) +
      band(`<h1 style="font-size:clamp(28px,3.4vw,40px)">Launch schedule</h1><p class="lead" style="margin-bottom:18px">Times are in your time zone. Schedule checked ${day(D.launches.as_of)}.</p>${launchTable(upcoming())}`) +
      band(`<h2>Recently flown</h2><p class="lead" style="margin-bottom:14px">${(c => `${num(c.total)} launches in ${c.year}: ${num(c.falcon_9)} Falcon 9, ${num(c.falcon_heavy)} Falcon Heavy and ${num(c.starship)} Starship. ${c.failures ? num(c.failures) + ' failed.' : 'None failed.'} ${cite(c.src, c.as_of)}`)(D.launches.counts)}</p>${launchTable(D.launches.recent)}`) + band(launchesChart(), 'tint');
  },
  stocks() {
    const s = D.stocks;
    return top('Stocks', 'Last checked closing prices, with live charts from TradingView.') + band(`<div class="two quotes">${Object.entries(s).map(([k, v]) => `<div><h2>${esc(v.name)} <small>${esc(v.exchange)}: ${esc(k)}</small></h2><b>$${v.close.toFixed(2)}</b><p><span class="${pct(v) >= 0 ? 'up' : 'down'}">${move(v)}</span> from $${v.prev_close.toFixed(2)}. ${cite(v.src, v.as_of)}</p><p>Market value about $${(v.market_cap / 1e12).toFixed(2)} trillion. ${cite(v.market_cap_src, v.market_cap_as_of)}</p>${v.note ? `<p>${esc(v.note)}</p>` : ''}<div class="tv" data-tv="${esc(v.exchange)}:${esc(k)}"></div></div>`).join('')}</div>`);
  },
  filings() {
    const forms = [...new Set(D.filings.map(f => f.form))].sort();
    return top('SEC filings', 'Tesla and SpaceX filings, newest first. Each title opens the document on sec.gov.') + band(`<div class="tools"><input id="f-q" type="search" placeholder="Search filings" aria-label="Search filings"><select id="f-c" aria-label="Company"><option value="">Both companies</option><option>Tesla</option><option>SpaceX</option></select><select id="f-f" aria-label="Form"><option value="">All forms</option>${forms.map(f => `<option>${esc(f)}</option>`).join('')}</select></div><div id="f-out"></div><p class="src" style="margin-top:16px">Full lists on EDGAR: <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1318605">Tesla</a>, <a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1181412">SpaceX</a>. This page holds selected filings, not every one.</p>`);
  },
  companies() {
    return top('Other companies', 'The rest of Elon Musk’s businesses.') + band(table(['Company', 'What it does', 'Latest'], D.companies.map(c => [`<strong><a href="${safe(c.link)}">${esc(c.name)}</a></strong>`, esc(c.what), `${esc(c.status)} <small>${cite(c.src, c.as_of)}</small>`])));
  }
};
const upcoming = () => D.launches.upcoming.filter(l => l.precision !== 'time' || new Date(l.net) > Date.now() - 36e5).sort((a, b) => a.net < b.net ? -1 : 1);
const launchesChart = () => bars('lch', 'SpaceX launches, by quarter', 'launches', D.spacex.quarters, v => v == null ? 'n/a' : String(v), 'blue', 'As reported in quarterly results.');

function listFilings() {
  const v = i => document.getElementById(i).value, q = v('f-q').toLowerCase(), c = v('f-c'), f = v('f-f');
  const a = D.filings.filter(x => (!c || x.company === c) && (!f || x.form === f) && (!q || `${x.title} ${x.summary || ''} ${x.form} ${x.company}`.toLowerCase().includes(q)));
  document.getElementById('f-out').innerHTML = a.length ? table(['Filed', 'Company', 'Form', 'Document'], a.map(x => [day(x.filed), esc(x.company), esc(x.form), `<a href="${safe(x.url)}">${esc(x.title)}</a>${x.summary ? `<small>${esc(x.summary)}</small>` : ''}`])) : '<p>No filings match. Clear the search or pick another form.</p>';
}
function priceChart(box) {
  const fail = () => { box.className = 'tv no'; box.innerHTML = '<p>The live price chart could not load here.</p>'; };
  const s = document.createElement('script');
  s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js'; s.async = true; s.onerror = fail;
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  s.textContent = JSON.stringify({ symbols: [[box.dataset.tv + '|6M']], width: '100%', height: '100%', locale: 'en', colorTheme: dark ? 'dark' : 'light', chartType: 'area' });
  const w = document.createElement('div'); w.className = 'tradingview-widget-container'; w.style.cssText = 'width:100%;height:100%';
  w.innerHTML = '<div class="tradingview-widget-container__widget"></div>'; w.append(s); box.append(w);
}
let first = true;
function show() {
  const id = location.hash.slice(1), v = Object.hasOwn(VIEWS, id) ? id : 'home';
  if (id === 'main') return main.focus();
  resize.disconnect(); hideTip(); main.innerHTML = VIEWS[v]();
  document.title = v === 'home' ? 'TheXTracker' : `${document.querySelector(`nav a[href="#${v}"]`).textContent} | TheXTracker`;
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  main.querySelectorAll('[data-chart]').forEach(s => resize.observe(s));
  main.querySelectorAll('[data-tv]').forEach(priceChart);
  if (v === 'filings') { listFilings(); main.querySelectorAll('.tools > *').forEach(e => e.addEventListener('input', listFilings)); }
  if (!first) { scrollTo(0, 0); main.focus({ preventScroll: true }); } first = false;
}
Promise.all(FILES.map(async f => { const r = await fetch(`data/${f}.json`, { cache: 'no-cache' }); if (!r.ok) throw new Error(f); D[f] = await r.json(); })).then(() => {
  document.getElementById('stamp').textContent = `Data last updated ${new Date(D.meta.updated).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}.`;
  addEventListener('hashchange', show); show();
  setInterval(() => { const n = nextLaunch(); if (n) document.querySelectorAll('[data-left]').forEach(e => { e.textContent = left(n); }); }, 15000);
}).catch(e => { console.error(e); main.innerHTML = '<p class="band">The data could not be loaded. Reload the page to try again.</p>'; });
}
