'use strict';
// xAI and Terafab: the satellite slider, the money, Grok's releases, the Colossus data centers and the chip factory's timeline. All from xai.json.
const viewFile = (v, n) => `img/sat/${esc(v.id)}-${n}.webp`;

function xaiView() {
  const x = D.xai, q = x.quarters, last = q.at(-1), t = x.terafab, money = lastOf(D.spacex.quarters, 'ai_m'), newest = x.models.at(-1), bot = x.users.find(u => u.label === 'Grok Bot');
  const rowsFor = (k, scale = 1) => q.map(r => ({ src: r.src, label: qName(r.q), n: r[k] == null ? null : r[k] * scale })), one = (tab, title, k, fmt, color, note) => ({ tab, title, note, kind: 'bars', fmt, series: [{ key: 'n', name: tab, color }], rows: rowsFor(k) });
  const gw = v => v == null ? 'n/a' : `${v.toFixed(1)} GW`, goal = x.compute_goal;
  const top = Math.max(...x.colossus.map(c => c.gpus)), all = x.colossus.reduce((a, c) => a + c.gpus, 0), years = [...new Set(x.models.map(m => m.date.slice(0, 4)))];
  return pageTop({ title: 'xAI and Terafab', text: 'Grok, the computers behind it, and the factory meant to make its chips. xAI is part of SpaceX, now called SpaceX Super Intelligence.', lead: gw(last.compute_gw), label: `of AI computers installed, ${qName(last.q)}`, pic: 'terafab', cells: [
    { label: 'Revenue', value: usd(money.ai_m), note: `${qName(money.q)}, the AI unit` }, { label: 'Operating profit', value: usd(last.operating_m), note: `${qName(last.q)}, from ${usd(q.at(-2).operating_m)} in ${qName(q.at(-2).q)}` },
    { label: 'Newest model', value: esc(newest.name), note: nearDay(newest.date), href: '#xai-grok' }, { label: 'Terafab', value: 'Site cleared', note: 'permits under review', href: '#xai-terafab' }] }) +
    section('Watch them get built', `<div class="tile night compare-box" data-theme="dark"><div class="compare-head"><div><h3 data-t></h3><p data-p></p></div>${seg('site', 'Place', x.views.map(v => [v.id, v.name]))}</div>
      <div class="slider" id="slider"><img data-after alt=""><img data-before alt=""><i></i><span data-b></span><span data-a></span><input type="range" min="0" max="100" value="50" aria-label="Slide between before and after"></div><p class="note" data-s></p></div>`, { id: 'above', note: 'Drag across the photo to go from before to now.' }) +
    section('Terafab', `${stats(t.facts, `Sources: ${sourcesOf(t.src)}.`)}<ol class="tile path gap">${t.steps.map((s, i) => `<li class="${s.done ? 'done' : ''}${!s.done && t.steps[i - 1]?.done ? ' now' : ''}"><i></i><span>${esc(s.when)}</span><b>${esc(s.title)}</b><p>${esc(s.text)}</p>${cite(s.src)}</li>`).join('')}</ol>`, { id: 'terafab', note: 'A chip factory by SpaceX and Tesla, for robots, cars and computers in orbit.' }) +
    section('The numbers', `<div class="grid two">${chart('x-gw', [one('Computing', 'Computing power installed', 'compute_gw', gw, 'blue', `Musk’s target is ${goal.low} to ${goal.high} GW by the end of 2026. This is what is installed, not the power in use.`), one('Spending', 'Spent on building it', 'capex_m', usd, 'blue', 'A quarter with no bar was not reported by itself.')])}${chart('x-rev', [{ tab: 'Revenue', title: 'Revenue from AI', note: 'Includes X, rented computing, and Cursor since August 14, 2026.', kind: 'bars', fmt: usd, series: [{ key: 'ai_m', name: 'AI', color: 'cab' }], rows: D.spacex.quarters.map(r => ({ src: r.src, label: qName(r.q), ai_m: r.ai_m })) }, one('Profit', 'Operating profit or loss', 'operating_m', usd, 'cab', '')])}</div>`, { id: 'numbers' }) +
    section('Deals', stats([...x.customers.map(c => ({ label: esc(c.name), value: esc(c.value), note: esc(c.note) }))], from(x.customers)), { note: 'SpaceX rents computing out to other AI companies, and leases chips for itself.' }) +
    section('Colossus', `<div class="tile"><div class="lead"><b>${fmtK(all)}</b><span>Nvidia chips in the plan, across ${x.colossus.length} sites around Memphis.</span></div><div class="halls">${x.colossus.map(c => `<div><p><b>${esc(c.name)}</b><span>${esc(c.where)}</span></p><i><s class="${c.status === 'active' ? '' : 'soon'}" style="width:${c.gpus / top * 100}%"></s></i><b class="n">${fmtK(c.gpus)}</b>${status(c.status)}${c.text ? `<small>${esc(c.text)}</small>` : ''}</div>`).join('')}</div>${foot(`Counts are what SpaceX and Musk have said, not what is switched on. Sources: ${sourcesOf(x.colossus.map(c => c.src))}.`)}</div>`, { id: 'colossus' }) +
    section('Grok', `<div class="grid eight"><div class="tile"><div class="pickm" id="models"><div class="big"><b></b><p></p></div>${years.map(y => `<div class="yr"><span>${y}</span><div>${x.models.filter(m => m.date.startsWith(y)).map(m => `<button type="button" data-m="${esc(m.name)}" aria-pressed="false">${esc(m.name.replace('Grok ', ''))}</button>`).join('')}</div></div>`).join('')}</div></div><div class="tile list">${tileHead('Next')}${rows(x.next.map(n => ({ when: [n.when, ''], title: esc(n.name), line: esc(n.text), meta: cite(n.src) })))}</div></div><div class="gap">${stats(x.users.map(u => ({ label: esc(u.label), value: u.value + esc(u.unit), note: esc(u.note) })), from(x.users))}</div>`, { id: 'grok' }) +
    section('Power and pollution', tile(rows(x.power.map(p => ({ iso: p.date, title: esc(p.title), line: esc(p.text), meta: cite(p.src) }))), 'list'), { id: 'power', note: 'Colossus 2 runs partly on its own gas turbines, and that is in court.' }) +
    section('How it got here', tile(rows(x.story.map(p => ({ iso: p.date, title: esc(p.title), line: esc(p.text), meta: cite(p.src) }))), 'list'), { id: 'story' });
}

function wireXai(arg) {
  const x = D.xai, area = main.querySelector('.compare-box'), box = document.getElementById('slider'), range = box.querySelector('input'), $ = s => area.querySelector(s);
  const at = v => { box.style.setProperty('--at', v + '%'); range.setAttribute('aria-valuetext', `${v}% before`); };
  range.addEventListener('input', () => at(+range.value));
  if (x.views.some(v => v.id === arg)) UI.site = arg;
  wireSeg('site', id => {
    const v = x.views.find(z => z.id === id); UI.site = id;
    $('[data-t]').textContent = v.title; $('[data-p]').textContent = v.text; $('[data-b]').textContent = monthYear(v.before); $('[data-a]').textContent = monthYear(v.after);
    const b = $('[data-before]'), a = $('[data-after]'); b.src = viewFile(v, 1); a.src = viewFile(v, 2); b.alt = `${v.title}, from space on ${day(v.before)}`; a.alt = `${v.title}, from space on ${day(v.after)}`;
    $('[data-s]').innerHTML = `Satellite photos from ${day(v.before)} and ${day(v.after)}, contain modified <a href="${safe(D.sources.copernicus.url)}">Copernicus Sentinel data</a>. ${cite(v.src)}.`;
    range.value = v.at[0]; at(v.at[0]);
  });
  const models = document.getElementById('models'), pick = n => { const m = x.models.find(z => z.name === n) || x.models.at(-1), i = x.models.indexOf(m), before = x.models[i - 1]; UI.model = m.name;
    models.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m.name));
    models.querySelector('.big b').textContent = m.name; models.querySelector('.big p').innerHTML = `${esc(m.text)}<span>${m.src === 'wiki-grok' && /Out in/.test(m.text) ? monthYear(m.date) : day(m.date)}${before ? `, ${Math.round((localDay(m.date) - localDay(before.date)) / 864e5 / 7)} weeks after ${esc(before.name)}` : ''}. ${cite(m.src)}</span>`; };
  models.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) pick(b.dataset.m); }); pick(UI.model);
  return x.views.some(v => v.id === arg) && arg !== 'terafab' && arg !== 'colossus' ? document.getElementById('above') : arg ? document.getElementById(arg) : null;
}
