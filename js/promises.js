'use strict';
// Musk's public predictions: a guessing card for the settled ones, dated rows for all of them.
const settled = () => D.promises.items.filter(p => p.state !== 'open'), open = () => D.promises.items.filter(p => p.state === 'open');
const bySoonest = a => [...a].sort((x, y) => (x.target || '9') < (y.target || '9') ? -1 : 1);
const link = s => `<a href="${safe(s.url)}">${esc(s.name)}</a>`;
const gap = (a, b) => { const m = Math.max(1, Math.round((localDay(b) - localDay(a)) / 2629800000)); return m < 24 ? plural(m, 'month') : `${(m / 12).toFixed(m < 100 ? 1 : 0).replace('.0', '')} years`; };
const lateBy = p => p.state === 'late' ? `${gap(p.target, p.done)} late` : STATUS[p.state][1];
const daysTo = d => Math.round((localDay(d) - localDay(usDay(Date.now()))) / 864e5);
const dueIn = p => { const n = daysTo(p.target); return n < 0 ? 'Past its target' : n === 0 ? 'Due today' : n < 100 ? `${plural(n, 'day')} left` : `${gap(usDay(Date.now()), p.target)} left`; };
const dueNext = () => { const a = bySoonest(open().filter(p => p.target)); return a.filter(p => daysTo(p.target) >= 0).concat(a.filter(p => daysTo(p.target) < 0)); };
// Grey runs from the day he said it to the target, colour from there to the day it happened.
const spanBar = p => {
  const end = [p.target, p.done, p.state === 'missed' ? D.promises.as_of : null].filter(Boolean).sort().at(-1), at = d => `${Math.max(2, Math.round((localDay(d) - localDay(p.said)) / (localDay(end) - localDay(p.said)) * 100))}%`, ok = p.state === 'on-time';
  return `<div class="span ${STATUS[p.state][0]}" aria-hidden="true"><i style="width:${ok ? at(p.done) : at(p.target)}" class="${ok ? 'late' : ''}"></i>${ok ? '' : '<i class="late rest"></i>'}</div><p class="ends"><span>Said ${monthYear(p.said)}</span><span>Target ${esc(p.target_text)}</span><span>${p.done ? `Happened ${monthYear(p.done)}` : 'Not yet'}</span></p>`;
};
const proof = p => `<details><summary>Sources</summary><p class="src">${p.said_src ? `Said ${day(p.said)}: ${link(p.said_src)}` : ''}${p.said_src?.url === p.src.url ? '' : `${p.said_src ? '<br>' : ''}Status on ${day(p.as_of)}: ${link(p.src)}`}</p></details>`;
const quoted = p => p.quote ? `<blockquote>“${esc(p.quote)}”</blockquote>` : '';
const promiseRow = p => p.state === 'open'
  ? { id: p.id, when: p.target ? [p.target_text, dueIn(p)] : ['No date', ''], title: esc(p.title), line: esc(p.text), extra: quoted(p) + proof(p), meta: `<span>${esc(p.company)}</span>`, status: status(p.stage) }
  : { id: p.id, when: [p.target_text, 'target'], title: esc(p.title), line: esc(p.text), extra: quoted(p) + spanBar(p) + proof(p), meta: `<span>${esc(p.company)}</span>`, status: status(p.state, lateBy(p)) };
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

const promisesView = () => {
  const a = settled(), n = s => a.filter(p => p.state === s).length, o = open(), next = dueNext()[0];
  return pageTop({ title: 'Promises', text: 'What Elon Musk and his companies say is coming, and how past predictions turned out.', lead: o.length, label: 'still open', pic: 'catch', cells: [
    { label: 'On time', value: n('on-time'), note: `of ${a.length} settled` }, { label: 'Late', value: n('late'), note: `of ${a.length} settled` }, { label: 'Did not happen', value: n('missed'), note: `of ${a.length} settled` },
    next && { label: 'Due next', value: daysTo(next.target) < 0 ? 'Past due' : plural(daysTo(next.target), 'day'), note: esc(next.title), href: `#promises-${next.id}` }] }) +
    section('Up now', promiseDuo()) +
    section('Every promise', '<div id="plist"></div>', { id: 'promise-list', side: seg('promises', 'Coming or past', [['coming', 'Coming', o.length], ['past', 'Past', a.length]]) });
};
function wirePromises(arg) {
  guessCard(document.getElementById('guess'));
  const want = arg && D.promises.items.find(p => p.id === arg), out = document.getElementById('plist');
  if (want) { UI.promises = want.state === 'open' ? 'coming' : 'past'; UI.who = 'all'; }
  wireSeg('promises', tab => {
    const past = tab === 'past', a = past ? [...settled()].sort((x, y) => x.target < y.target ? 1 : -1) : bySoonest(open()), by = [...new Set(a.map(p => p.company))], count = c => a.filter(p => p.company === c).length;
    if (!by.includes(UI.who)) UI.who = 'all';
    out.innerHTML = `<div class="filters">${seg('who', 'Company', [['all', 'All', a.length], ...by.sort((x, y) => count(y) - count(x)).map(c => [c, c, count(c)])])}</div><div class="tile list" id="prows"></div>${past ? foot('Newest first. A chosen set, not every prediction, so the counts are not a success rate. “Late” means it happened after the target. “Did not happen” means not by the target and not since, or dropped. Most quotes and dates come from <a href="https://twoweeks.lol">twoweeks.lol</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), shortened.') : foot('Soonest first.')}`;
    wireSeg('who', c => { const b = a.filter(p => c === 'all' || p.company === c); document.getElementById('prows').innerHTML = rows(b.map(promiseRow)); });
  });
  return want ? byId(want.id) : null;
}
