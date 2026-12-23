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
  const cell = d => { const a = by[d]; return a ? `<button type="button" class="d x${Math.min(3, a.length)}" data-day="${d}" aria-pressed="${d === on}" aria-label="${day(d)}, ${plural(a.length, 'launch', 'launches')}"><span>${+d.slice(8)}</span></button>` : `<i class="d"><span>${+d.slice(8)}</span></i>`; };
  const iso = (m, d) => `${year}-${pad2(m + 1)}-${pad2(d)}`, len = m => new Date(+year, m + 1, 0).getDate(), first = m => new Date(+year, m, 1).getDay();
  let grid;
  if (wide) {
    let col = 1, months = '', cells = '';
    for (let m = 0; m < 12; m++) { const doy = Math.round((new Date(+year, m, 1) - new Date(+year, 0, 1)) / 864e5); col = Math.floor((doy + first(0)) / 7) + 1; months += `<span style="grid-column:${col + (first(m) ? 1 : 0)}/span 4">${part(iso(m, 1), { month: 'short' })}</span>`; for (let d = 1; d <= len(m); d++) cells += cell(iso(m, d)); }
    grid = `<div class="months">${months}</div><div class="year"><u style="grid-row:span ${first(0) || 1};${first(0) ? '' : 'display:none'}"></u>${cells}</div>`;
  } else {
    const m = +month.slice(5) - 1, blank = '<u></u>'.repeat(first(m));
    grid = `<div class="mhead"><button type="button" class="icon" data-month="-1" ${m ? '' : 'disabled'} aria-label="Previous month">${arrow}</button><b>${part(iso(m, 1), { month: 'long', year: 'numeric' })}</b><button type="button" class="icon" data-month="1" ${m < 11 && `${year}-${pad2(m + 2)}` <= D.launch_history.as_of.slice(0, 7) ? '' : 'disabled'} aria-label="Next month">${arrow}</button></div><div class="month">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(w => `<em>${w}</em>`).join('')}${blank}${[...Array(len(m))].map((_, d) => cell(iso(m, d + 1))).join('')}</div>`;
  }
  box.innerHTML = `<div class="cal${wide ? ' wide' : ''}"><div>${grid}<div class="legend"><span><i class="x1"></i>1 launch</span><span><i class="x2"></i>2</span><span><i class="x3"></i>3 or more</span></div></div><div class="on" aria-live="polite"><div class="onhead"><h3>${part(on, { weekday: 'long', month: 'long', day: 'numeric' })}</h3><div class="step"><button type="button" class="icon" data-go="-1" ${at > 0 ? '' : 'disabled'} aria-label="Previous launch day">${arrow}</button><button type="button" class="icon" data-go="1" ${at < days.length - 1 ? '' : 'disabled'} aria-label="Next launch day">${arrow}</button></div></div><ul>${by[on].map(r => { const p = D.launch_sites.find(s => s.id === r[2]); return `<li><div class="t">${esc(r[4])}</div><p>${esc(r[1])} from <a href="#sites-${esc(p.id)}">${esc(p.name)}</a></p>${status(r[3])}</li>`; }).join('')}</ul></div></div>` + foot(`${plural(n, 'launch', 'launches')} on ${days.length} days of ${year}. Days are in UTC. Source: ${sourcesOf([D.launch_history.src])}.`);
  const set = (d, sel) => { UI.day = d; UI.month = d.slice(0, 7); calendar(box); focusOn(box, sel); };
  box.querySelectorAll('[data-day]').forEach(b => { b.onclick = () => set(b.dataset.day, `[data-day="${b.dataset.day}"]`); });
  box.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => set(days[at + +b.dataset.go], `[data-go="${b.dataset.go}"]`); });
  box.querySelectorAll('[data-month]').forEach(b => { b.onclick = () => { const m = +month.slice(5) + +b.dataset.month; UI.month = `${year}-${pad2(m)}`; const d = days.findLast(x => x.startsWith(UI.month)); if (d) UI.day = d; calendar(box); focusOn(box, `[data-month="${b.dataset.month}"]`); }; });
}
// At either end of the year the button just used is off, so the one beside it takes the focus.
const focusOn = (box, sel) => { const b = box.querySelector(sel); (b?.disabled ? b.parentElement.querySelector('button:not(:disabled)') : b)?.focus({ preventScroll: true }); };

const launchesView = () => {
  const n = nextLaunch(), c = D.launches.counts, y = thisYear();
  return pageTop({
    wide: true, title: 'Launches', text: n ? `Next is <span class="nb">${esc(n.mission)}</span>, on a ${esc(n.vehicle)} from ${esc(n.site)}.` : 'No launch has a set time right now.', pic: 'streak', ...(n ? {} : { lead: num(c.total), label: `launches in ${y}` }),
    leadRow: n ? `<div class="clock" data-clock>${clockHtml(n)}</div><span>until ${esc(n.mission)} lifts off</span>` : '', button: n ? button(esc(calLink(n)), 'Add to calendar', 'target="_blank" rel="noopener"') : '',
    cells: [n && { label: 'Lifts off', value: hm(new Date(n.net)), note: `${zone('short', new Date(n.net))}, ${part(ownDay(n), { weekday: 'short', month: 'short', day: 'numeric' })}${utcTime(n) ? `<br>${utcTime(n)}` : ''}` }, n && { label: 'From', value: esc(padOf(n)?.name || n.site), note: esc(n.site), href: `#sites-${padOf(n)?.id}` }, { label: `Launches in ${y}`, value: num(c.total), note: `${num(c.falcon_9)} Falcon 9, ${num(c.falcon_heavy)} Falcon Heavy, ${num(c.starship)} Starship` }, { label: `Failures in ${y}`, value: num(c.failures) }], src: from([c])
  }) +
    section('Up next', '<div class="tile list" id="lout"></div>', { note: timeNote(), side: seg('rocket', 'Rocket', [['all', 'All'], ...[...new Set(D.launches.upcoming.map(l => l.vehicle))].map(v => [v, v])]) }) +
    section('Launch days', `<div class="tile" id="calendar"></div>`, { id: 'launch-days', note: 'Pick a day to see what flew.', side: seg('year', 'Year', [[y, y], [String(y - 1), String(y - 1)]]) }) +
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
  return hit ? document.getElementById('launch-days') : arg ? byId(arg) : null;
}
