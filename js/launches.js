'use strict';
// Launch schedule, calendar and countdown.
// One rule for every launch list and countdown: the visitor's own date and time first, UTC second. Only the launch-day calendar is in UTC, because the launch history is, and it says so.
const thisYear = () => String(D.launches.counts.year);
const padCount = id => D.launch_history.rows.filter(r => r[2] === id && r[0].startsWith(thisYear())).length;
const utcDay = l => l.net.slice(0, 10);
const dated = l => l.precision === 'time' || l.precision === 'day';
const quarterOf = l => `Q${Math.floor(new Date(l.net).getUTCMonth() / 3) + 1}`;
const ownDay = l => l.precision === 'time' ? new Date(l.net).toLocaleDateString('sv-SE') : utcDay(l);
const launchDate = l => dated(l) ? { iso: ownDay(l) } : { when: l.precision === 'month' ? [new Date(l.net).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long' }), l.net.slice(0, 4)] : [`${quarterOf(l)} ${l.net.slice(0, 4)}`, ''] };
// A launch known only by month or quarter sorts after the dated ones in that period.
const sortKey = l => { const d = new Date(l.net), y = d.getUTCFullYear(), m = d.getUTCMonth(); return dated(l) ? +d : l.precision === 'month' ? Date.UTC(y, m + 1, 0) : Date.UTC(y, Math.floor(m / 3) * 3 + 3, 1); };
const upcoming = () => D.launches.upcoming.filter(l => l.precision !== 'time' || new Date(l.net) > Date.now() - 36 * 36e5).sort((a, b) => sortKey(a) - sortKey(b));
const nextLaunch = () => upcoming().find(l => l.precision === 'time' && new Date(l.net) > Date.now());
const hm = (d, timeZone) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone });
const zone = (style = 'short', d = new Date()) => new Intl.DateTimeFormat('en-US', { timeZoneName: style }).formatToParts(d).find(p => p.type === 'timeZoneName').value;
const inUtc = l => !new Date(l.net).getTimezoneOffset();
const utcTime = l => inUtc(l) ? '' : `${ownDay(l) === utcDay(l) ? '' : shortDay(utcDay(l)) + ', '}${hm(new Date(l.net), 'UTC')} UTC`;
const ownTime = l => `${hm(new Date(l.net))} ${zone('short', new Date(l.net))}`;
const clockLine = l => l.precision === 'time' ? `<span class="own">${ownTime(l)}${utcTime(l) ? ` <small>${utcTime(l)}</small>` : ''}</span>` : '';
const timeNote = () => `Times are ${new Date().getTimezoneOffset() ? `yours, ${zone('long')}` : `in ${zone()}`}. They often slip.`;
// The pad: from the history when the launch has flown, else the pad at that site that flies this rocket.
function padOf(l) {
  const flown = D.launch_history.rows.find(r => r[0] === utcDay(l) && r[1] === l.vehicle && D.launch_sites.find(s => s.id === r[2])?.site.startsWith(l.site.split(/[ ,]/)[0]));
  const a = D.launch_sites.filter(s => s.site.split(/[ ,]/)[0] === l.site.split(/[ ,]/)[0]);
  return D.launch_sites.find(s => s.id === flown?.[2]) || a.find(s => s.status === 'active' && s.vehicles.includes(l.vehicle)) || a.find(s => s.vehicles.includes(l.vehicle)) || a[0];
}
const siteLink = l => { const p = padOf(l); return p ? `<a href="#sites-${esc(p.id)}">${esc(l.site)}</a>` : esc(l.site); };
const launchRow = l => ({ ...launchDate(l), id: l.id, title: esc(l.mission), line: l.note ? esc(l.note) : '', meta: `${clockLine(l)}<span>${esc(l.vehicle)}, ${siteLink(l)}</span>`, status: l.precision === 'time' && new Date(l.net) < Date.now() ? status('tbd', 'Awaiting result') : status(l.status) });
const flownRow = l => ({ ...launchRow(l), status: l.status === 'success' ? '' : status(l.status) });

const calLink = l => { const z = d => d.toISOString().replace(/[-:]|\.\d+/g, ''), t = new Date(l.net); return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(l.mission + ' launch')}&dates=${z(t)}/${z(new Date(+t + 36e5))}&location=${encodeURIComponent(l.site)}&details=${encodeURIComponent(l.vehicle + '. Launch times often slip.')}`; };
const pad2 = n => String(n).padStart(2, '0');
const left = l => { const s = Math.max(0, (new Date(l.net) - Date.now()) / 1000 | 0), d = s / 86400 | 0; return `${d ? d + 'd ' : ''}${pad2(s % 86400 / 3600 | 0)}:${pad2(s % 3600 / 60 | 0)}:${pad2(s % 60)}`; };
const clockHtml = l => { const s = Math.max(0, (new Date(l.net) - Date.now()) / 1000 | 0); const days = s / 86400 | 0; return [...(days ? [['days', days]] : []), ['hours', s % 86400 / 3600 | 0], ['min', s % 3600 / 60 | 0], ['sec', s % 60]].map(([u, v]) => `<div><b>${pad2(v)}</b><span>${u}</span></div>`).join(''); };

/* Launch days of the year. Wide screens show the whole year, narrow ones a month at a time; a day lists its missions. */
const launchesOn = () => { const by = {}; D.launch_history.rows.forEach(r => (by[r[0]] ??= []).push(r)); return by; };
function calendar(box) {
  const by = launchesOn(), year = UI.year || thisYear(), days = Object.keys(by).filter(d => d.startsWith(year)), wide = box.clientWidth >= 1000;
  if (!days.length) { box.innerHTML = `<p class="empty">No launches yet in ${year}.</p>`; return; }
  if (!UI.day?.startsWith(year)) UI.day = days.at(-1);
  const on = UI.day, month = UI.month?.startsWith(year) ? UI.month : on.slice(0, 7), n = days.reduce((a, d) => a + by[d].length, 0), at = days.indexOf(on);
  const cell = d => { const a = by[d]; return a ? `<button data-tip="${esc(`${shortDay(d)}: ${a.map(r => r[4]).join(', ')}`)}" type="button" class="d x${Math.min(3, a.length)}" data-day="${d}" aria-pressed="${d === on}" aria-label="${day(d)}, ${plural(a.length, 'launch', 'launches')}"><span>${+d.slice(8)}</span></button>` : `<i class="d"><span>${+d.slice(8)}</span></i>`; };
  const iso = (m, d) => `${year}-${pad2(m + 1)}-${pad2(d)}`, len = m => new Date(+year, m + 1, 0).getDate(), first = m => new Date(+year, m, 1).getDay();
  const months = [...Array(12)].map((_, m) => days.filter(d => +d.slice(5, 7) === m + 1).reduce((a, d) => a + by[d].length, 0)), top = months.indexOf(Math.max(...months));
  const gap = days.slice(1).reduce((g, d, i) => Math.max(g, Math.round((localDay(d) - localDay(days[i])) / 864e5) - 1), 0);
  let grid;
  if (wide) {
    let heads = '', cells = '';
    for (let m = 0; m < 12; m++) { const doy = Math.round((new Date(+year, m, 1) - new Date(+year, 0, 1)) / 864e5), col = Math.floor((doy + first(0)) / 7) + 1; heads += `<span style="grid-column:${col + (first(m) ? 1 : 0)}/span 4">${part(iso(m, 1), { month: 'short' })}</span>`; for (let d = 1; d <= len(m); d++) cells += cell(iso(m, d)); }
    grid = `<div class="yeargrid"><div class="weekdays" aria-hidden="true">${['', 'Mon', '', 'Wed', '', 'Fri', ''].map(w => `<span>${w}</span>`).join('')}</div><div><div class="months">${heads}</div><div class="year"><u style="grid-row:span ${first(0) || 1};${first(0) ? '' : 'display:none'}"></u>${cells}</div></div></div>`;
  } else {
    const m = +month.slice(5) - 1, blank = '<u></u>'.repeat(first(m));
    grid = `<div class="mhead"><button type="button" class="icon" data-month="-1" ${m ? '' : 'disabled'} aria-label="Previous month">${arrow}</button><b>${part(iso(m, 1), { month: 'long', year: 'numeric' })}</b><button type="button" class="icon" data-month="1" ${m < 11 && `${year}-${pad2(m + 2)}` <= D.launch_history.as_of.slice(0, 7) ? '' : 'disabled'} aria-label="Next month">${arrow}</button></div><div class="month">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(w => `<em>${w}</em>`).join('')}${blank}${[...Array(len(m))].map((_, d) => cell(iso(m, d + 1))).join('')}</div>`;
  }
  box.innerHTML = `<div class="cal${wide ? ' wide' : ''}"><div><div class="sum"><div><b>${num(n)}</b><span>${n === 1 ? 'launch' : 'launches'} in ${year}</span></div><div><b>${num(days.length)}</b><span>days with one</span></div><div><b>${part(iso(top, 1), { month: wide ? 'long' : 'short' })}</b><span>busiest month, ${months[top]}</span></div><div><b>${plural(gap, 'day')}</b><span>longest wait</span></div></div>${grid}<div class="legend"><span>None</span><i class="d"></i><i class="x1"></i><i class="x2"></i><i class="x3"></i><span>3 or more in a day</span></div></div><div class="on" aria-live="polite"><div class="onhead"><h3>${part(on, { weekday: 'long', month: 'long', day: 'numeric' })}</h3></div><ul>${by[on].map(r => { const p = D.launch_sites.find(s => s.id === r[2]); return `<li><div class="t">${esc(r[4])}</div><p>${esc(r[1])} from <a href="#sites-${esc(p.id)}">${esc(p.name)}</a></p>${status(r[3])}</li>`; }).join('')}</ul><div class="step"><button type="button" class="icon" data-go="-1" ${at > 0 ? '' : 'disabled'} aria-label="Previous launch day">${arrow}</button><button type="button" class="icon" data-go="1" ${at < days.length - 1 ? '' : 'disabled'} aria-label="Next launch day">${arrow}</button></div></div></div>` + foot(`Days are in UTC. Source: ${sourcesOf([D.launch_history.src])}.`);
  const set = (d, sel) => { UI.day = d; UI.month = d.slice(0, 7); calendar(box); focusOn(box, sel); };
  box.querySelectorAll('[data-day]').forEach(b => { b.onclick = () => set(b.dataset.day, `[data-day="${b.dataset.day}"]`); });
  box.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => set(days[at + +b.dataset.go], `[data-go="${b.dataset.go}"]`); });
  box.querySelectorAll('[data-month]').forEach(b => { b.onclick = () => { const m = +month.slice(5) + +b.dataset.month; UI.month = `${year}-${pad2(m)}`; const d = days.findLast(x => x.startsWith(UI.month)); if (d) UI.day = d; calendar(box); focusOn(box, `[data-month="${b.dataset.month}"]`); }; });
}
// At either end of the year the button just used is off, so the one beside it takes the focus.
const focusOn = (box, sel) => { const b = box.querySelector(sel); (b?.disabled ? b.parentElement.querySelector('button:not(:disabled)') : b)?.focus({ preventScroll: true }); };

const launchesView = () => {
  const n = nextLaunch(), c = D.launches.counts, y = thisYear();
  return pageTop({ title: 'Launches', text: n ? `Next is <span class="nb">${esc(n.mission)}</span>, on a ${esc(n.vehicle)} from ${esc(n.site)}.` : 'No launch has a set time right now.', pic: 'streak', ...(n ? {} : { lead: num(c.total), label: `launches in ${y}` }),
    leadRow: n ? `<div class="clock" data-clock>${clockHtml(n)}</div><span>until ${esc(n.mission)} lifts off</span>` : '', button: n ? button(esc(calLink(n)), 'Add to calendar', 'target="_blank" rel="noopener"') : '',
    cells: [n && { label: 'Lifts off', value: hm(new Date(n.net)), note: `${zone('short', new Date(n.net))}, ${part(ownDay(n), { weekday: 'short', month: 'short', day: 'numeric' })}${utcTime(n) ? `<br>${utcTime(n)}` : ''}` }, n && { label: 'From', value: esc(padOf(n)?.name || n.site), note: esc(n.site), href: `#sites-${padOf(n)?.id}` }, { label: `Launches in ${y}`, value: num(c.total), note: `${num(c.falcon_9)} Falcon 9, ${num(c.falcon_heavy)} Falcon Heavy, ${num(c.starship)} Starship` }, { label: `Failures in ${y}`, value: num(c.failures) }], src: from([c])
  }) +
    section('Up next', '<div class="tile list" id="lout"></div>', { note: timeNote(), side: seg('rocket', 'Rocket', [['all', 'All'], ...[...new Set(D.launches.upcoming.map(l => l.vehicle))].map(v => [v, v])]) }) +
    section('Launch days', `<div class="tile night" data-theme="dark" id="calendar"></div>`, { id: 'launch-days', note: 'Pick a day to see what flew.', side: seg('year', 'Year', [[y, y], [String(y - 1), String(y - 1)]]) }) +
    section('Every year', yearsTile(), { id: 'years', note: 'SpaceX launches from January to December, since the first one in 2006.', side: seg('yearsas', 'Show', [['total', 'Running total'], ['month', 'Month by month']]) }) +
    section('Pace', paceChart(), { side: more('#sites-months', 'By month and pad') }) +
    section('Just flown', '<div class="tile list" id="flown"></div>', { note: 'Every one a success unless marked.' });
};
function wireLaunches(arg) {
  const m = arg?.match(/^day-(\d{4}-\d\d-\d\d)$/), hit = m && launchesOn()[m[1]] ? m[1] : null, box = document.getElementById('calendar');
  if (hit) { UI.year = hit.slice(0, 4); UI.day = hit; UI.month = hit.slice(0, 7); }
  const next = document.getElementById('lout'), past = document.getElementById('flown'), recent = D.launches.recent, NEXT = 6, PAST = 5;
  if (upcoming().findIndex(l => l.id === arg) >= NEXT) UI.allNext = true;
  if (recent.findIndex(l => l.id === arg) >= PAST) UI.allPast = true;
  const drawNext = () => { const v = UI.rocket || 'all', a = upcoming().filter(l => v === 'all' || l.vehicle === v); next.innerHTML = rows(firstOf(a, NEXT, 'allNext').map(launchRow), 'Nothing listed for this rocket right now.') + allButton(a, NEXT, 'allNext') + foot(`Source: ${sourcesOf(D.launches.upcoming.map(l => l.src))}.`); wireAll(next, 'allNext', NEXT, '.row', drawNext); };
  const drawPast = () => { past.innerHTML = rows(firstOf(recent, PAST, 'allPast').map(flownRow)) + allButton(recent, PAST, 'allPast') + foot(`Source: ${sourcesOf(recent.map(l => l.src))}.`); wireAll(past, 'allPast', PAST, '.row', drawPast); };
  wireSeg('rocket', drawNext); drawPast();
  wireSeg('year', y => { UI.year = y; calendar(box); });
  let was = box.clientWidth; const o = new ResizeObserver(() => { if ((was >= 1000) !== (box.clientWidth >= 1000)) calendar(box); was = box.clientWidth; }); o.observe(box); leaving.push(() => o.disconnect());
  wireYears();
  return arg === 'years' ? document.getElementById('years') : hit ? document.getElementById('launch-days') : arg ? byId(arg) : null;
}

/* Every year since 2006, January to December. Closed years come from launch_years.json, the last two from the launch history. */
function yearCounts() {
  const out = Object.fromEntries(Object.entries(D.launch_years.years).map(([y, a]) => [y, [...a]])), have = new Set(D.launch_history.rows.map(r => r[0].slice(0, 4)).filter(y => !out[y] || y === thisYear()));
  have.forEach(y => { out[y] = Array(12).fill(0); }); D.launch_history.rows.forEach(r => { const y = r[0].slice(0, 4); if (have.has(y)) out[y][+r[0].slice(5, 7) - 1]++; });
  const as = D.launch_history.as_of, now = out[as.slice(0, 4)]; if (now) for (let m = +as.slice(5, 7); m < 12; m++) now[m] = null;
  return out;
}
const yearsTile = () => `<div class="tile night" data-theme="dark" id="yearsbox"><div class="figs"><div class="lead"><b></b><span></span></div><p></p></div><svg role="img" tabindex="0"></svg><div class="years" role="group" aria-label="Year"></div><p class="note">Falcon 1, Falcon 9, Falcon Heavy and Starship. Early Starship test hops are not counted. Source: ${sourcesOf([D.launch_years.src])}, ${nearDay(D.launch_history.as_of)}.</p></div>`;
function wireYears() {
  const box = document.getElementById('yearsbox'), svg = box.querySelector('svg'), all = yearCounts(), names = Object.keys(all).sort(), sum = y => all[y].reduce((a, n) => a + (n || 0), 0), MON = [...Array(12)].map((_, m) => new Date(2025, m, 1).toLocaleDateString('en-US', { month: 'long' }));
  // One colour a year, in rainbow order. The busy recent years, whose lines stand apart, get most of the range.
  const RAMP = [[139, 123, 255], [79, 155, 255], [44, 201, 192], [111, 211, 95], [242, 214, 75], [255, 154, 61], [255, 93, 115]], hue = y => { const p = (names.indexOf(y) / (names.length - 1 || 1)) ** 1.7 * (RAMP.length - 1), i = Math.min(RAMP.length - 2, p | 0); return `rgb(${RAMP[i].map((c, k) => Math.round(c + (RAMP[i + 1][k] - c) * (p - i))).join(' ')})`; };
  let on = all[UI.bigYear] ? UI.bigYear : names.at(-1), how = 'total', lines = {};
  box.querySelector('.years').innerHTML = names.map(y => `<button type="button" data-y="${y}" style="--y:${hue(y)}"><b>${y}</b><span>${sum(y)}</span></button>`).join('');
  const draw = () => {
    const W = svg.clientWidth, H = svg.clientHeight; if (!W) return; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const L = 36, R = W < 560 ? 40 : 92, T = 14, B = 28, run = y => { let t = 0; return [0, ...all[y].map(n => n == null ? null : t += n)]; }, top = how === 'total' ? Math.max(...names.map(sum)) : Math.max(...names.flatMap(y => all[y]).map(n => n || 0)), g = niceStep(top), yy = n => T + (1 - n / top) * (H - T - B), text = (x, y, t, c = '', a = 'middle') => `<text x="${x}" y="${y}" class="${c}" text-anchor="${a}">${t}</text>`;
    let o = ''; for (let q = 0; q <= top; q += g) o += `<line class="${q ? 'grid' : 'base'}" x1="${L}" x2="${W - R}" y1="${yy(q)}" y2="${yy(q)}"/>${text(L - 8, yy(q) + 4, q, '', 'end')}`;
    lines = {};
    if (how === 'total') {
      const x = m => L + m / 12 * (W - L - R), path = y => run(y).map((n, m) => n == null ? null : [x(m), yy(n)]).filter(Boolean);
      MON.forEach((m, i) => { if (W > 700 || i % 2 === 0) o += text(x(i + .5), H - 6, m.slice(0, 3)); });
      const order = names.filter(y => y !== on).concat(on), taken = [];
      order.forEach(y => { const p = lines[y] = path(y); o += `<polyline points="${p.map(q => q.map(z => z.toFixed(1)).join()).join(' ')}" style="stroke:${hue(y)};stroke-width:${y === on ? 5 : 2}" opacity="${y === on ? 1 : .85}"/>`; });
      [on, ...names.filter(y => y !== on).reverse()].forEach(y => { const e = lines[y].at(-1), ty = Math.max(T + 4, e[1]); if (taken.some(t => Math.abs(t - ty) < 15)) return; taken.push(ty); o += text(e[0] + 8, ty + 4, W < 560 ? y : `${y}: ${sum(y)}`, y === on ? 'on' : '', 'start').replace('<text', `<text style="fill:${hue(y)}"`); });
      const e = lines[on].at(-1); o += `<circle cx="${e[0]}" cy="${e[1]}" r="6" style="fill:${hue(on)}"/>`;
    } else {
      const step = (W - L - 8) / 12, bw = Math.min(64, step * .62), before = names[names.indexOf(on) - 1];
      all[on].forEach((n, m) => { const cx = L + step * (m + .5); o += text(cx, H - 6, W < 560 ? MON[m][0] : MON[m].slice(0, 3)); if (before && all[before][m]) o += `<path d="${bar(cx - bw / 2, yy(all[before][m]), bw, yy(0) - yy(all[before][m]), 4, true)}" style="fill:${hue(before)}" opacity=".38"/>`; if (n) o += `<path d="${bar(cx - bw / 2 + 5, yy(n), bw - 10, yy(0) - yy(n), 4, true)}" style="fill:${hue(on)}"/>${text(cx, yy(n) - 7, n, 'on')}`; });
    }
    svg.innerHTML = o + `<rect width="${W}" height="${H}" fill="transparent"/>`;
  };
  const say = () => {
    const a = all[on], n = sum(on), top = Math.max(...a.map(x => x || 0)), i = names.indexOf(on), was = names[i - 1], best = a.findIndex(x => x === top);
    box.querySelector('.lead b').textContent = n; box.querySelector('.lead span').textContent = `${n === 1 ? 'launch' : 'launches'} in ${on}${on === D.launch_history.as_of.slice(0, 4) ? ' so far' : ''}`;
    box.querySelector('.figs>p').textContent = !n ? 'No launches that year.' : `${n > 9 ? `Busiest month: ${MON[best]}, with ${top}. ` : ''}${was && sum(was) ? `The year before had ${sum(was)}.` : ''}${how === 'month' && was ? ` The faded bars are ${was}.` : ''}`;
    box.querySelectorAll('[data-y]').forEach(b => b.setAttribute('aria-pressed', b.dataset.y === on)); svg.setAttribute('aria-label', `${on}: ${a.map((x, m) => x == null ? '' : `${MON[m]} ${x}`).filter(Boolean).join(', ')}. Use the arrow keys to change the year.`);
  };
  const pick = y => { if (y === on) return; on = UI.bigYear = y; say(); draw(); };
  box.querySelectorAll('[data-y]').forEach(b => { b.onclick = () => pick(b.dataset.y); });
  svg.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); const y = names[names.indexOf(on) + d]; if (y) pick(y); });
  // The nearest line under the pointer is the one that lights up.
  const near = e => { if (how !== 'total') return; const r = svg.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, far = 28; for (const [k, p] of Object.entries(lines)) for (let i = 1; i < p.length; i++) { if (x < p[i - 1][0] || x > p[i][0]) continue; const at = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0]), d = Math.abs(at - y); if (d < far) { far = d; best = k; } } if (best) pick(best); };
  svg.addEventListener('pointermove', near); svg.addEventListener('pointerdown', near);
  wireSeg('yearsas', k => { how = k; say(); draw(); });
  const o = new ResizeObserver(draw); o.observe(svg); leaving.push(() => o.disconnect());
}
