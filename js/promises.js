'use strict';
// Musk's public predictions: a timeline of all of them, and a guessing card for the settled ones.
const settled = () => D.promises.items.filter(p => p.state !== 'open'), open = () => D.promises.items.filter(p => p.state === 'open');
const bySoonest = a => [...a].sort((x, y) => (x.target || '9') < (y.target || '9') ? -1 : 1);
const link = s => `<a href="${safe(s.url)}">${esc(s.name)}</a>`;
const gap = (a, b) => { const m = Math.max(1, Math.round((localDay(b) - localDay(a)) / 2629800000)); return m < 24 ? plural(m, 'month') : `${(m / 12).toFixed(m < 100 ? 1 : 0).replace('.0', '')} years`; };
const lateBy = p => p.state === 'late' ? `${gap(p.target, p.done)} late` : STATUS[p.state][1];
const daysTo = d => Math.round((localDay(d) - localDay(usDay(Date.now()))) / 864e5);
const dueIn = p => { const n = daysTo(p.target); return n < 0 ? 'Past its target' : n === 0 ? 'Due today' : n < 100 ? `${plural(n, 'day')} left` : `${gap(usDay(Date.now()), p.target)} left`; };
const dueNext = () => { const a = bySoonest(open().filter(p => p.target)); return a.filter(p => daysTo(p.target) >= 0).concat(a.filter(p => daysTo(p.target) < 0)); };
const isLate = p => daysTo(p.target) < 0;
// One bar per settled prediction, from the day he said it. Grey is the time he gave himself, colour is what came after: the overrun, or nothing when it was on time.
// The labels and marks stand in the order things happened, so an early arrival comes before its target.
const spanBar = p => {
  const ok = p.state === 'on-time', end = [p.target, p.done, p.state === 'missed' ? D.promises.as_of : null].filter(Boolean).sort().at(-1), at = d => `${Math.max(2, Math.round((localDay(d) - localDay(p.said)) / (localDay(end) - localDay(p.said)) * 100))}%`;
  const marks = [[p.said, `Said ${monthYear(p.said)}`], [p.target, `Target ${esc(p.target_text)}`], p.done ? [p.done, `Happened ${monthYear(p.done)}`] : ['9', 'Not yet']].sort((x, y) => x[0] < y[0] ? -1 : 1);
  return `<div class="span ${STATUS[p.state][0]}" aria-hidden="true"><i style="width:${at(ok ? p.done : p.target)}" class="${ok ? 'late' : ''}"></i>${ok ? '' : '<i class="late rest"></i>'}</div><p class="ends">${marks.map(m => `<span>${m[1]}</span>`).join('')}</p>`;
};
const quoted = p => p.quote ? `<blockquote>“${esc(p.quote)}”</blockquote>` : '';
// A short form for company pages: no quote, linked to the full entry.
const promiseShort = p => ({ when: p.target ? [p.target_text, dueIn(p)] : ['No date', ''], title: `<a href="#promises-${esc(p.id)}">${esc(p.title)}</a>`, line: esc(p.text), status: status(p.stage) });

function dueCard() {
  const a = dueNext(), p = a[0]; if (!p) return tile(tileHead('Due next') + '<p class="empty">No dated promise is open.</p>');
  const same = a.filter(x => x.target === p.target).length - 1, n = daysTo(p.target);
  return tile(`${tileHead('Due next', status(p.stage))}<div class="big"><b>${n < 0 ? 'Past due' : n === 0 ? 'Today' : plural(n, 'day')}</b><span>${esc(p.target_text)}</span></div><h4>${esc(p.title)}</h4>${quoted(p)}<p>${esc(p.text)}</p><p class="src">${esc(p.company)}. ${p.said_src ? `Said ${day(p.said)}: ${link(p.said_src)}` : `Source: ${link(p.src)}`}</p>${more(`#promises-${a[same ? 1 : 0].id}`, same ? `${same} more due the same day` : 'See it in the list')}`, 'due');
}

// Guesses stay in this browser. Private windows can refuse storage, so every use is guarded.
let guesses = {}; try { guesses = JSON.parse(localStorage.getItem('guesses')) || {}; } catch {}
const keep = () => { try { localStorage.setItem('guesses', JSON.stringify(guesses)); } catch {} };
let deck, shownCard;
function guessCard(box) {
  const all = settled(), left = () => deck.filter(p => !guesses[p.id]), GUESS = [['on-time', 'On time'], ['late', 'Late'], ['missed', 'Never']];
  deck ??= all.map(p => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const score = () => { const a = all.filter(p => guesses[p.id]), n = a.filter(p => guesses[p.id] === p.state).length; return a.length ? `${n} right out of ${a.length}` : `${all.length} predictions`; };
  const draw = (p, move) => {
    shownCard = p?.id;
    if (!p) {
      box.innerHTML = `<div class="tile split guess done"><div><h3>Did it happen?</h3><div class="big"><b>${score()}</b><span>You have done all ${all.length}</span></div><button type="button" class="btn" data-again>Start again</button></div></div>`;
      box.querySelector('[data-again]').onclick = () => { guesses = {}; deck = null; keep(); guessCard(box); box.querySelector('[data-g]').focus(); };
    } else {
      const g = guesses[p.id];
      box.innerHTML = `<div class="tile split guess"><div class="ask"><h3>Did it happen?</h3><p class="topic">${esc(p.title)}</p><blockquote>“${esc(p.quote)}”</blockquote><p>Elon Musk, ${day(p.said)}. Target: <strong>${esc(p.target_text)}</strong>.</p><p class="src">${esc(p.company)}. ${link(p.said_src)}</p></div>` +
        `<div class="answer" aria-live="polite">${g ? `<p class="src">${g === p.state ? 'You got it' : `You said ${GUESS.find(x => x[0] === g)[1].toLowerCase()}`}</p><div class="verdict ${STATUS[p.state][0]}">${lateBy(p)}</div><p>${esc(p.text)}</p>${spanBar(p)}<p class="src">${link(p.src)}, ${day(p.as_of)}</p>` : `<h4>What happened?</h4>${GUESS.map(([v, t]) => `<button type="button" class="btn alt" data-g="${v}">${t}</button>`).join('')}`}` +
        `<div class="score"><span>${score()}</span>${g ? `<button type="button" class="btn" data-next>${left().length ? 'Next' : 'See your score'}</button>` : left().length > 1 ? '<button type="button" class="btn alt" data-skip>Skip</button>' : ''}</div></div></div>`;
      box.querySelectorAll('[data-g]').forEach(b => { b.onclick = () => { guesses[p.id] = b.dataset.g; keep(); draw(p, true); }; });
      box.querySelector('[data-next]')?.addEventListener('click', () => draw(left()[0], true));
      box.querySelector('[data-skip]')?.addEventListener('click', () => { deck.push(deck.splice(deck.indexOf(p), 1)[0]); draw(left()[0], true); });
    }
    if (move) box.querySelector('[data-next],[data-g],[data-again]')?.focus({ preventScroll: true });
  };
  draw(all.find(p => p.id === shownCard) || left()[0]);
}
const promiseDuo = () => `<div class="grid duo">${dueCard()}<div id="guess"></div></div>`;

/* Timeline. Coming: a strip of dots by date with the same promises listed below it. Past: every settled one on a single set of years. */
// Columns: this year, the next two, then everything later and everything undated. A year with nothing in it is left out.
function promiseGroups(a) {
  const y = +usDay(Date.now()).slice(0, 4), of = p => !p.target ? 'No date' : isLate(p) ? 'Past due' : +p.target.slice(0, 4) <= y ? String(y) : +p.target.slice(0, 4) <= y + 2 ? p.target.slice(0, 4) : 'Later';
  return ['Past due', String(y), String(y + 1), String(y + 2), 'Later', 'No date'].map(name => ({ name, id: 'g-' + slug(name), list: a.filter(p => of(p) === name) })).filter(g => g.list.length);
}
const HIT = 40, STACK = 4;
function strip(groups, width) {
  const now = usDay(Date.now()), y = now.slice(0, 4), weigh = g => Math.max(1.5, Math.min(4, g.list.length * .45)), sum = groups.reduce((n, g) => n + weigh(g), 0), t = d => +localDay(d);
  const cols = groups.map(g => {
    const w = weigh(g) / sum * width, later = g.name === 'Later', year = /^\d/.test(g.name), undated = g.name === 'No date' || g.name === 'Past due';
    const t0 = later ? t(`${+y + 3}-01-01`) : t(g.name === y ? now : `${g.name}-01-01`), t1 = later ? t(g.list.at(-1).target) : year ? t(`${g.name}-12-31`) : 0, lo = HIT / 2 + 2, hi = w - HIT / 2 - 6;
    const place = d => lo + Math.max(0, Math.min(1, (t(d) - t0) / (t1 - t0 || 1))) * (hi - lo), put = [];
    g.list.forEach((p, i) => {
      let x = undated ? Math.min(lo + i * (HIT + 4), hi) : place(p.target), up = 0; const clash = () => put.some(q => q.up === up && Math.abs(q.x - x) < HIT);
      while (clash()) if (++up === STACK) { up = 0; x += x - HIT < lo ? HIT : -HIT; }
      put.push({ p, x, up });
    });
    const ticks = g.name === String(+y + 1) ? ['04-01', '07-01', '10-01'].map(d => `<u style="left:${place(`${g.name}-${d}`)}px"></u>`).join('') : '';
    return { g, w, put, undated, ticks };
  });
  const tall = Math.max(...cols.flatMap(c => c.put.map(q => q.up))) + 1;
  return `<div class="strip" style="--tall:${tall * HIT}px"><p class="now" style="margin-left:${groups[0].name === 'Past due' ? cols[0].w : 0}px">Today</p>${cols.map(c => `<div class="col${c.undated ? ' undated' : ''}" style="flex:0 0 ${c.w}px"><div class="dots">${c.put.map(q => `<button type="button" class="${STATUS[q.p.stage][0]}" data-open="${esc(q.p.id)}" data-tip="${esc(q.p.title)}\n${esc(q.p.target_text)}" aria-label="${esc(q.p.title)}, ${esc(q.p.target_text)}" style="left:${q.x - HIT / 2}px;bottom:${q.up * HIT}px"></button>`).join('')}</div><div class="rule">${c.ticks}</div><p><b>${c.g.name}</b> ${c.g.list.length}</p></div>`).join('')}</div>`;
}
const words = p => `${quoted(p)}<p class="src">${p.said_src ? `Said ${day(p.said)}: ${link(p.said_src)}. ` : ''}${p.said_src?.url === p.src.url ? '' : `Status on ${day(p.as_of)}: ${link(p.src)}.`}</p>`;
function comingRow(p, before) {
  const again = before && before.target_text === p.target_text, date = p.target ? `<b>${esc(p.target_text)}</b><span class="${isLate(p) ? 'bad' : ''}">${dueIn(p)}</span>` : '';
  return `<details class="due-row ${STATUS[p.stage][0]}" data-id="${esc(p.id)}"><summary><span class="by${again ? ' again' : ''}">${date}</span><span class="name"><b>${esc(p.title)}</b><span>${esc(p.text)}</span></span><span class="who">${esc(p.company)}</span>${status(p.stage)}</summary><div class="body"><p class="full">${esc(p.text)}</p>${words(p)}</div></details>`;
}
const coming = a => promiseGroups(a).map(g => `<section class="span-year" id="${g.id}"><h3>${g.name}<span>${g.list.length}</span></h3><div class="rail">${g.list.map((p, i) => comingRow(p, g.list[i - 1])).join('')}</div></section>`).join('');

function record(a) {
  const end = D.promises.as_of, first = Math.min(...settled().map(p => +p.said.slice(0, 4))), last = +end.slice(0, 4), t0 = +localDay(`${first}-01-01`), t1 = Math.max(...[end, ...settled().map(p => p.target)].map(d => +localDay(d))), x = d => Math.max(0, Math.min(100, (localDay(d) - t0) / (t1 - t0) * 100)).toFixed(2) + '%';
  const years = []; for (let y = first; y <= last; y++) years.push(y); const every = Math.ceil(years.length / 6), lines = years.filter(y => (y - first) % every === 0);
  const track = p => { const ok = p.state === 'on-time', stop = p.done || end; return `<span class="track" aria-hidden="true">${lines.map(y => `<u style="left:${x(`${y}-01-01`)}"></u>`).join('')}<i class="given" style="left:${x(p.said)};right:calc(100% - ${x(ok ? p.done : p.target)})"></i>${ok ? '' : `<i style="left:${x(p.target)};right:calc(100% - ${x(stop)})"></i>`}<s style="left:${x(p.said)}"></s><q style="left:${x(p.target)}"></q>${p.done ? `<em style="left:${x(p.done)}"></em>` : ''}</span>`; };
  return `<div class="legend marks"><span><s></s>Said</span><span><q></q>Target</span><span><em></em>Happened</span><span>${status('on-time')}</span><span>${status('late')}</span><span>${status('missed')}</span></div><div class="axis" aria-hidden="true"><div>${lines.map(y => `<span style="left:${x(`${y}-01-01`)}">${y}</span>`).join('')}</div></div>` +
    [...a].sort((p, q) => p.said < q.said ? 1 : -1).map(p => `<details class="past-row ${STATUS[p.state][0]}" data-id="${esc(p.id)}"><summary><span class="name">${esc(p.title)}</span>${track(p)}${status(p.state, lateBy(p))}</summary><div class="body"><p>${esc(p.text)}</p><p>${[[p.said, `Said ${day(p.said)}`], [p.target, `target ${esc(p.target_text)}`], ...(p.done ? [[p.done, `happened ${day(p.done)}`]] : [])].sort((m, n) => m[0] < n[0] ? -1 : 1).map(m => m[1]).join(', ')}.</p>${words(p)}</div></details>`).join('');
}

const promisesView = () => {
  const a = settled(), n = s => a.filter(p => p.state === s).length, o = open(), next = dueNext()[0], by = [...new Set(o.map(p => p.company))].map(c => ({ label: c, n: o.filter(p => p.company === c).length })).sort((x, y) => y.n - x.n);
  return pageTop({ title: 'Promises', text: 'What Elon Musk and his companies say is coming, and how past predictions turned out.', lead: o.length, label: 'still open', chart: barsOf(by, 'ink'), pic: 'catch', cells: [
    { label: 'On time', value: n('on-time'), note: `of ${a.length} settled` }, { label: 'Late', value: n('late'), note: `of ${a.length} settled` }, { label: 'Did not happen', value: n('missed'), note: `of ${a.length} settled` },
    next && { label: 'Due next', value: isLate(next) ? 'Past due' : plural(daysTo(next.target), 'day'), note: esc(next.title), href: `#promises-${next.id}` }] }) +
    section('Timeline', '<div id="plist"></div>', { id: 'promise-list', side: seg('promises', 'Coming or past', [['coming', 'Coming', o.length], ['past', 'Past', a.length]]) }) +
    section('Up now', promiseDuo(), { id: 'quiz' });
};
function wirePromises(arg) {
  guessCard(document.getElementById('guess'));
  const want = arg && D.promises.items.find(p => p.id === arg), out = document.getElementById('plist');
  if (want) { UI.promises = want.state === 'open' ? 'coming' : 'past'; UI.who = 'all'; UI.opened = [want.id]; }
  UI.opened ??= dueNext().slice(0, 1).map(p => p.id);
  let stripOf, was; const box = () => document.getElementById('prows');
  const reveal = id => { const d = byId(id); d.open = true; land(d); d.querySelector('summary').focus({ preventScroll: true }); };
  wireSeg('promises', tab => {
    const past = tab === 'past', a = past ? settled() : bySoonest(open()), by = [...new Set(a.map(p => p.company))], count = c => a.filter(p => p.company === c).length;
    if (!by.includes(UI.who)) UI.who = 'all';
    out.innerHTML = `<div class="filters">${seg('who', 'Company', [['all', 'All', a.length], ...by.sort((x, y) => count(y) - count(x)).map(c => [c, c, count(c)])])}</div><div class="tile timeline" id="prows"></div>${past ? foot('Newest first. A chosen set, not every prediction, so the counts are not a success rate. “Late” means it happened after the target. “Did not happen” means not by the target and not since, or dropped. Most quotes and dates come from <a href="https://twoweeks.lol">twoweeks.lol</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), shortened.') : ''}`;
    wireSeg('who', c => {
      const b = a.filter(p => c === 'all' || p.company === c), groups = past ? [] : promiseGroups(b);
      box().innerHTML = past ? record(b) : `<div id="strip"></div><nav class="jump" aria-label="Jump to a year">${groups.map(g => `<button type="button" data-jump="${g.id}">${g.name}<span>${g.list.length}</span></button>`).join('')}</nav>${coming(b)}`;
      box().querySelectorAll('details').forEach(d => { d.open = UI.opened.includes(d.dataset.id); d.addEventListener('toggle', () => { UI.opened = UI.opened.filter(i => i !== d.dataset.id).concat(d.open ? d.dataset.id : []); }); });
      box().querySelectorAll('[data-jump]').forEach(j => { j.onclick = () => { const g = document.getElementById(j.dataset.jump); g.scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); g.querySelector('summary').focus({ preventScroll: true }); }; });
      stripOf = groups; drawStrip();
    });
  });
  function drawStrip() { const s = document.getElementById('strip'); was = box().clientWidth; if (!s || !s.clientWidth) return; s.innerHTML = strip(stripOf, s.clientWidth); s.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => { hideTip(); reveal(b.dataset.open); }; }); }
  const o = new ResizeObserver(() => { if (box().clientWidth !== was) drawStrip(); }); o.observe(out); leaving.push(() => o.disconnect());
  return want ? byId(want.id) : arg === 'quiz' ? document.getElementById('quiz') : null;
}
