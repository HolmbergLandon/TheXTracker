'use strict';
// xAI and Terafab: the satellite slider, the money, Grok's releases, the Colossus data centers and the chip factory's timeline. All from xai.json.
const viewFile = (v, n) => `img/sat/${esc(v.id)}-${n}.webp`;

// One colour for each company on this page.
const WHO = { SpaceX: 'c4', Anthropic: 'c5', 'Anthropic and Amazon': 'c5', OpenAI: 'c3', Meta: 'c1', Google: 'c1', Microsoft: 'c2', Perplexity: 'mute', Tesla: 'c2', AgiBot: 'c1', Unitree: 'c3', UBTech: 'c4', '1X': 'c1' }, OURS = ['SpaceX', 'Tesla'];
const HOME_KW = 10791 / 8760;   // An average American home, from the EIA.
const million = k => k >= 1000 ? `${(k / 1000).toFixed(2)}M` : `${k}K`;
const DOT = 10;   // Thousand chips to a dot.

// Horizontal bars with a switch above them. views: [{id, tab, text, src, as_of, rows: [{name, who, n, label, sub}]}]
const duelTile = (id, title, views) => `<div class="tile duel" id="${id}"><div class="tile-head"><h3>${title}</h3><div class="ctl">${seg(id, title, views.map(v => [v.id, v.tab]))}</div></div><p class="what"></p><div class="runs"></div><p class="note"></p></div>`;
function wireDuel(id, views) {
  const box = document.getElementById(id);
  wireSeg(id, k => {
    const v = views.find(z => z.id === k), top = Math.max(...v.rows.map(r => r.n));
    box.querySelector('.what').textContent = v.text;
    box.querySelector('.runs').innerHTML = v.rows.map(r => `<div class="${OURS.includes(r.who) ? 'us' : ''}"><p><b>${esc(r.name)}</b>${r.who === r.name ? '' : `<span>${esc(r.sub ?? r.who)}</span>`}</p><i><s style="--w:${r.n / top * 100}%;background:${tone(WHO[r.who] || 'mute')}"></s></i><b class="n">${esc(r.label)}</b></div>`).join('');
    box.querySelector('.note').innerHTML = `${sourcesOf(v.src)}, ${day(v.as_of)}.`;
  });
}
const siteViews = s => [['now', 'Now', 'now_mw', 'Power for the chips alone, in megawatts. Estimates from satellite photos and permits.'], ['plan', 'When finished', 'plan_mw', 'The five largest that are planned or being built, at full size.']].map(([id, tab, k, text]) => ({ id, tab, text, src: [s.src], as_of: s.as_of,
  rows: s.rows.filter(r => r[k]).sort((a, b) => b[k] - a[k]).map(r => ({ name: r.name, who: r.who, sub: id === 'plan' ? `${r.who}, ${r.plan_by}` : r.who, n: r[k], label: `${num(r[k])} MW` })) }));
const rivalViews = a => a.map(v => ({ ...v, rows: v.rows.map(r => ({ ...r, label: v.unit === '$' ? `$${r.n % 1 ? r.n.toFixed(2) : r.n}` : r.n + v.unit })) }));

const MONTH = 30.4375 * 86400, renters = x => x.customers.filter(c => c.monthly_m);
const cash = m => m < 1000 ? `$${num(m)}M` : usd(m);
const RING = ['c4', 'c3', 'c2'];
// rows: [{name, m, color}]. fmt writes one value, big and small are the words in the middle.
function ring(m, { fmt = cash, big, small = 'in three months' } = {}) {
  const all = m.rows.reduce((a, r) => a + r.m, 0), paint = (r, i) => tone(r.color || RING[i]); let at = 0;
  return `<div class="ringbox"><svg viewBox="0 0 120 120" role="img" aria-label="${esc(m.rows.map(r => `${r.name} ${fmt(r.m)}`).join(', '))}">${m.rows.map((r, i) => { const p = r.m / all * 100, o = `<circle cx="60" cy="60" r="48" pathLength="100" data-tip="${esc(r.name)}: ${fmt(r.m)}${fmt === cash ? `, ${Math.round(p)}%` : ''}" style="stroke:${paint(r, i)};stroke-dasharray:${(p - 1).toFixed(2)} 100;stroke-dashoffset:${-at.toFixed(2)}"/>`; at += p; return o; }).join('')}<text x="60" y="60">${big || usd(all)}</text><text x="60" y="73" class="s">${small}</text></svg><div class="keys">${m.rows.map((r, i) => `<p><i style="background:${paint(r, i)}"></i><span>${esc(r.name)}</span><b>${fmt(r.m)}</b></p>`).join('')}</div></div>`;
}

const pathOf = steps => `<ol class="tile path gap">${steps.map((s, i) => `<li class="${s.done ? 'done' : ''}${!s.done && steps[i - 1]?.done ? ' now' : ''}"><i></i><span>${esc(s.when)}</span><b>${esc(s.title)}</b><p>${esc(s.text)}</p>${cite(s.src)}</li>`).join('')}</ol>`;

// Two satellite photos of one place with a slider between them. wireSlide() returns the function that shows a view.
const slideTile = (side = '') => `<div class="tile night compare-box" data-theme="dark"><div class="compare-head"><div><h3 data-t></h3><p data-p></p></div>${side}</div>
      <div class="slider"><img data-after alt=""><img data-before alt=""><i></i><span data-b></span><span data-a></span><input type="range" min="0" max="100" value="50" aria-label="Slide between before and after"></div><p class="note" data-s></p></div>`;
function wireSlide(area) {
  const $ = s => area.querySelector(s), box = $('.slider'), range = $('input'), at = v => { box.style.setProperty('--at', v + '%'); range.setAttribute('aria-valuetext', `${v}% before`); };
  range.addEventListener('input', () => at(+range.value));
  return v => {
    $('[data-t]').textContent = v.title; $('[data-p]').textContent = v.text; $('[data-b]').textContent = monthYear(v.before); $('[data-a]').textContent = monthYear(v.after);
    const b = $('[data-before]'), a = $('[data-after]'); b.src = viewFile(v, 1); a.src = viewFile(v, 2); b.alt = `${v.title}, from space on ${day(v.before)}`; a.alt = `${v.title}, from space on ${day(v.after)}`;
    $('[data-s]').innerHTML = `Satellite photos from ${day(v.before)} and ${day(v.after)}, contain modified <a href="${safe(D.sources.copernicus.url)}">Copernicus Sentinel data</a>. ${cite(v.src)}.`;
    range.value = v.at[0]; at(v.at[0]);
  };
}

function xaiView() {
  const x = D.xai, q = x.quarters, last = q.at(-1), t = x.terafab, money = lastOf(D.spacex.quarters, 'ai_m'), newest = x.models.at(-1), bot = x.users.find(u => u.label === 'Grok Bot');
  const rowsFor = (k, scale = 1) => q.map(r => ({ src: r.src, label: qName(r.q), n: r[k] == null ? null : r[k] * scale })), one = (tab, title, k, fmt, color, note) => ({ tab, title, note, kind: 'bars', down: true, fmt, series: [{ key: 'n', name: tab, color }], rows: rowsFor(k) });
  const gw = v => v == null ? 'n/a' : `${v.toFixed(1)} GW`, goal = x.compute_goal;
  const top = Math.max(...x.colossus.map(c => c.gpus)), all = x.colossus.reduce((a, c) => a + c.gpus, 0), years = [...new Set(x.models.map(m => m.date.slice(0, 4)))];
  return pageTop({ title: 'xAI and Terafab', text: 'Grok, the computers behind it, and the factory meant to make its chips. xAI is part of SpaceX, now called SpaceX Super Intelligence.', lead: gw(last.compute_gw), label: `of AI computers installed, ${qName(last.q)}`, pic: 'terafab', cells: [
    { label: 'Revenue', value: usd(money.ai_m), note: `${qName(money.q)}, the AI unit` }, { label: 'Operating profit', value: usd(last.operating_m), note: `${qName(last.q)}, from ${usd(q.at(-2).operating_m)} in ${qName(q.at(-2).q)}` },
    { label: 'Newest model', value: esc(newest.name), note: nearDay(newest.date), href: '#xai-grok' }, { label: 'Terafab', value: 'Site cleared', note: 'permits under review', href: '#xai-terafab' }] }) +
    section('Watch them get built', `${slideTile(seg('site', 'Place', x.views.map(v => [v.id, v.name])))}`, { id: 'above', note: 'Drag across the photo to go from before to now.' }) +
    section('Colossus 2, chip by chip', `<div class="tile night" data-theme="dark" id="growbox"><div class="figs"><div class="lead"><b></b><span></span></div><dl></dl></div><div class="gpus" role="img"></div><div class="stops"><button type="button" class="btn" data-play>Play</button><div role="group" aria-label="Date">${x.growth.rows.map((r, i) => `<button type="button" data-i="${i}" aria-pressed="false"><b>${monthYear(r.date)}</b><span>${r.date > x.as_of ? 'expected' : `${num(r.mw)} MW`}</span></button>`).join('')}</div></div><p class="note">Each dot is ${DOT},000 chips, counted as Nvidia H100s, a common yardstick for AI chips. Estimates. Power is for the chips alone, and an average American home uses ${num(10791)} kWh a year. Sources: ${sourcesOf([x.growth.src, 'eia-home'])}.</p></div>`, { id: 'growth', note: 'How fast the biggest AI data center in the world is filling up.' }) +
    rankSection() +
    section('Against the rest', `<div class="grid two">${duelTile('race', 'Largest AI data centers', siteViews(x.sites))}${duelTile('versus', 'Price and users', rivalViews(x.rivals))}</div>`, { id: 'race-both' }) +
    section('Terafab', `<div class="tile" id="sizebox"><div class="figs"><div class="lead"><b></b><span></span></div>${seg('size', 'Building', t.size.rows.map(r => [r.name, r.name]))}</div><div class="blocks" role="img"></div><p class="note">The plan is for more than ${t.size.sqft_m} million square feet. One shape is one whole building, and the last may be a part of one. Source: ${cite(t.size.src)}.</p></div><div class="gap">${stats(t.facts, `Sources: ${sourcesOf(t.src)}.`)}</div>${pathOf(t.steps)}`, { id: 'terafab', note: 'A chip factory by SpaceX and Tesla, for robots, cars and computers in orbit.' }) +
    section('The numbers', `<div class="grid two">${chart('x-gw', [one('Computing', 'Computing power installed', 'compute_gw', gw, 'c1', `Musk’s target is ${goal.low} to ${goal.high} GW by the end of 2026. This is what is installed, not the power in use.`), one('Spending', 'Spent on building it', 'capex_m', usd, 'c2', 'A quarter with no bar was not reported by itself.')])}${chart('x-rev', [{ tab: 'Revenue', title: 'Revenue from AI', note: 'Includes X, rented computing, and Cursor since August 14, 2026.', kind: 'bars', fmt: usd, series: [{ key: 'ai_m', name: 'AI', color: 'c4' }], rows: D.spacex.quarters.map(r => ({ src: r.src, label: qName(r.q), ai_m: r.ai_m })) }, one('Profit', 'Operating profit or loss', 'operating_m', usd, 'c4', '')])}</div>`, { id: 'numbers' }) +
    section('Where the money comes from', `<div class="grid two"><div class="tile split-money">${tileHead(`AI revenue, ${qName(x.money.q)}`)}${ring(x.money)}<p class="note">${esc(x.money.text)} ${cite(x.money.src)}.</p></div><div class="tile meter">${tileHead('Rent coming in')}<div class="lead"><b data-rent>$0</b><span>from Anthropic and Google since you opened this page</span></div><div class="legend">${renters(x).map(c => `<span><i style="background:${tone(WHO[c.name])}"></i>${esc(c.name)} <b>$${num(Math.round(c.monthly_m * 1e6 / MONTH))} a second</b></span>`).join('')}</div><p class="note">Worked out from the monthly prices SpaceX has disclosed. ${from(renters(x))}</p></div></div>`, { id: 'money' }) +
    section('What Musk says is next', `<div class="tile" id="aheadbox"><div class="tile-head"><p></p>${seg('ahead', 'Show', x.ahead.map(a => [a.id, a.tab]))}</div><div class="orbs"></div><p class="note"></p></div>`, { id: 'ahead', note: 'His dates often slip.' }) +
    section('Deals', stats([...x.customers.map(c => ({ label: esc(c.name), value: esc(c.value), note: esc(c.note) }))], from(x.customers)), { note: 'SpaceX rents computing out to other AI companies, and leases chips for itself.' }) +
    section('Colossus', `<div class="tile"><div class="lead"><b>${fmtK(all)}</b><span>Nvidia chips in the plan, across ${x.colossus.length} sites around Memphis.</span></div><div class="halls">${x.colossus.map(c => `<div><p><b>${esc(c.name)}</b><span>${esc(c.where)}</span></p><i><s class="${c.status === 'active' ? '' : 'soon'}" style="width:${c.gpus / top * 100}%"></s></i><b class="n">${fmtK(c.gpus)}</b>${status(c.status)}${c.text ? `<small>${esc(c.text)}</small>` : ''}</div>`).join('')}</div>${foot(`Counts are what SpaceX and Musk have said, not what is switched on. Sources: ${sourcesOf(x.colossus.map(c => c.src))}.`)}</div>`, { id: 'colossus' }) +
    section('Grok', `<div class="grid eight"><div class="tile"><div class="pickm" id="models"><div class="big"><b></b><p></p></div>${years.map(y => `<div class="yr"><span>${y}</span><div>${x.models.filter(m => m.date.startsWith(y)).map(m => `<button type="button" data-m="${esc(m.name)}" aria-pressed="false">${esc(m.name.replace('Grok ', ''))}</button>`).join('')}</div></div>`).join('')}</div></div><div class="tile list">${tileHead('Next')}${rows(x.next.map(n => ({ when: [n.when, ''], title: esc(n.name), line: esc(n.text), meta: cite(n.src) })))}</div></div><div class="gap">${stats(x.users.map(u => ({ label: esc(u.label), value: u.value + esc(u.unit), note: esc(u.note) })), from(x.users))}</div>`, { id: 'grok' }) +
    section('Power and pollution', tile(rows(x.power.map(p => ({ iso: p.date, title: esc(p.title), line: esc(p.text), meta: cite(p.src) }))), 'list'), { id: 'power', note: 'Colossus 2 runs partly on its own gas turbines, and that is in court.' }) +
    section('How it got here', tile(rows(x.story.map(p => ({ iso: p.date, title: esc(p.title), line: esc(p.text), meta: cite(p.src) }))), 'list'), { id: 'story' });
}

function wireXai(arg) {
  const x = D.xai, slide = wireSlide(main.querySelector('.compare-box'));
  if (x.views.some(v => v.id === arg)) UI.site = arg;
  wireSeg('site', id => { UI.site = id; slide(x.views.find(z => z.id === id)); });
  wireDuel('race', siteViews(x.sites)); wireDuel('versus', rivalViews(x.rivals)); wireRank(); wireGrowth(x); wireSize(x.terafab.size); wireAhead(x.ahead);
  const rent = main.querySelector('[data-rent]'), rate = renters(x).reduce((a, c) => a + c.monthly_m * 1e6 / MONTH, 0), tick = setInterval(() => { rent.textContent = '$' + num(Math.round((Date.now() - OPENED) / 1000 * rate)); }, still ? 1000 : 100); leaving.push(() => clearInterval(tick));
  const models = document.getElementById('models'), pick = n => { const m = x.models.find(z => z.name === n) || x.models.at(-1), i = x.models.indexOf(m), before = x.models[i - 1]; UI.model = m.name;
    models.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m.name));
    models.querySelector('.big b').textContent = m.name; models.querySelector('.big p').innerHTML = `${esc(m.text)}<span>${m.src === 'wiki-grok' && /Out in/.test(m.text) ? monthYear(m.date) : day(m.date)}${before ? `, ${Math.round((localDay(m.date) - localDay(before.date)) / 864e5 / 7)} weeks after ${esc(before.name)}` : ''}. ${cite(m.src)}</span>`; };
  models.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) pick(b.dataset.m); }); pick(UI.model);
  return x.views.some(v => v.id === arg) && arg !== 'terafab' && arg !== 'colossus' ? document.getElementById('above') : arg ? document.getElementById(arg) : null;
}

const OPENED = Date.now();
// The dots fill up date by date. Dots still to come are drawn as rings.
function wireGrowth(x) {
  const box = document.getElementById('growbox'), a = x.growth.rows, max = Math.ceil(a.at(-1).gpus_k / DOT), chips = box.querySelector('.gpus'), play = box.querySelector('[data-play]'), now = a.findLastIndex(r => r.date <= x.as_of); let timer, on;
  chips.innerHTML = '<i></i>'.repeat(max);
  const show = i => {
    const r = a[i], lit = Math.round(r.gpus_k / DOT), real = Math.round(a[now].gpus_k / DOT), soon = i > now, homes = r.mw * 1000 / HOME_KW; on = i;
    [...chips.children].forEach((d, k) => { d.className = k < lit ? k < real ? 'lit' : 'lit soon' : ''; d.style.transitionDelay = still ? '0s' : `${Math.max(0, k - lit + 60) * 4}ms`; });
    box.querySelector('.lead b').textContent = million(r.gpus_k); box.querySelector('.lead span').textContent = `chips ${soon ? 'expected by' : 'on'} ${day(r.date)}`;
    box.querySelector('dl').innerHTML = [['Power', `${num(r.mw)} MW`], ['Like powering', `${homes >= 1e6 ? (homes / 1e6).toFixed(1) + ' million' : num(Math.round(homes / 1e4) * 1e4)} homes`], ['Cost so far', `$${r.cost_b.toFixed(1)}B`]].map(([k, v]) => `<div><dt>${k === 'Cost so far' && soon ? 'Cost by then' : k}</dt><dd>${v}</dd></div>`).join('');
    chips.setAttribute('aria-label', `${lit} of ${max} dots lit, ${million(r.gpus_k)} chips`); box.querySelectorAll('[data-i]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === i));
  };
  const stop = () => { clearInterval(timer); timer = null; play.textContent = 'Play'; };
  play.onclick = () => { if (timer) return stop(); show(on >= a.length - 1 ? 0 : on === now ? 0 : on); play.textContent = 'Stop'; timer = setInterval(() => { show(on + 1); if (on >= a.length - 1) stop(); }, 1300); };
  box.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { stop(); show(+b.dataset.i); }; }); leaving.push(stop); show(now);
}
function wireSize(z) {
  const box = document.getElementById('sizebox');
  wireSeg('size', k => {
    const b = z.rows.find(r => r.name === k), n = z.sqft_m / b.sqft_m, whole = Math.floor(n + .02), part = n - whole > .05 ? n - whole : 0;
    box.querySelector('.lead b').textContent = Math.round(n); box.querySelector('.lead span').textContent = `${b.many} would fit in the floor space of Terafab`;
    const g = box.querySelector('.blocks'); g.className = `blocks ${b.shape || ''}`; g.style.setProperty('--n', Math.ceil(n) > 24 ? 12 : Math.ceil(n) > 12 ? 8 : 5); g.innerHTML = '<i></i>'.repeat(whole) + (part ? `<i style="clip-path:inset(0 ${((1 - part) * 100).toFixed(0)}% 0 0)"></i>` : ''); g.setAttribute('aria-label', `About ${Math.round(n)} ${b.many}`);
  });
}
function wireAhead(a) {
  const box = document.getElementById('aheadbox');
  wireSeg('ahead', k => {
    const v = a.find(z => z.id === k), top = Math.max(...v.rows.map(r => r.n));
    box.querySelector('.tile-head p').textContent = v.text;
    box.querySelector('.orbs').innerHTML = v.rows.map(r => `<div><i class="${r.done ? 'done' : ''}" style="--d:${Math.sqrt(r.n / top).toFixed(3)}"></i><b>${r.n}${esc(v.unit)}</b><span>${esc(r.name)}</span><small>${esc(r.note)}</small></div>`).join('');
    box.querySelector('.note').innerHTML = `Source${v.src.length > 1 ? 's' : ''}: ${sourcesOf(v.src)}.`;
  });
}
